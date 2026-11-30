-- ═════════════════════════════════════════════════════════════════════════
-- GlassHub — Migration 3 : présentoirs, stock, journal d'audit, recherche
--   Règles métier :
--   • Le stock ne se modifie QUE via des fonctions serveur (aucun accès
--     direct en écriture depuis l'application).
--   • Chaque mouvement est définitif (registre) : une erreur se corrige par
--     un mouvement inverse.
--   • Une vente est bloquée si le stock est insuffisant.
--   • Chaque action porte un identifiant unique (anti-doublon réseau).
-- ═════════════════════════════════════════════════════════════════════════

create type public.display_status as enum ('in_stock', 'assigned', 'active', 'retired');
comment on type public.display_status is
  'in_stock = chez SNOWOLF ; assigned = attribué à une boutique ; active = utilisé ; retired = retiré (QR désactivé).';

create type public.stock_movement_type as enum
  ('initial', 'sale', 'manual_in', 'manual_out', 'adjustment', 'order_receipt');

-- ─── Présentoirs ─────────────────────────────────────────────────────────
create table public.displays (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^GH-[0-9]{3,}$'),
  qr_token text not null unique default private.generate_token(),
  layout_id uuid not null references public.display_layouts (id) on delete restrict,
  shop_id uuid references public.shops (id) on delete restrict,
  name text check (char_length(name) <= 60),
  status public.display_status not null default 'in_stock',
  assigned_at timestamptz,
  retired_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint display_shop_consistency check (
    case status
      when 'in_stock' then shop_id is null
      when 'retired' then true
      else shop_id is not null
    end
  )
);
comment on column public.displays.code is 'Code lisible imprimé sous le QR (ex. GH-001).';
comment on column public.displays.qr_token is 'Jeton secret encodé dans le QR. Ne donne accès à rien sans authentification.';
create index displays_shop_idx on public.displays (shop_id);
create trigger displays_updated_at before update on public.displays
  for each row execute function private.set_updated_at();

-- ─── Stock ───────────────────────────────────────────────────────────────
create table public.stock_levels (
  display_id uuid not null references public.displays (id) on delete restrict,
  product_id uuid not null references public.products (id) on delete restrict,
  shop_id uuid not null references public.shops (id) on delete restrict,
  quantity integer not null default 0 check (quantity >= 0),
  alert_threshold integer not null default 2 check (alert_threshold >= 0),
  target_quantity integer check (target_quantity >= 0),
  updated_at timestamptz not null default now(),
  primary key (display_id, product_id)
);
create index stock_levels_shop_idx on public.stock_levels (shop_id);

create table public.stock_movements (
  id bigint generated always as identity primary key,
  shop_id uuid not null references public.shops (id) on delete restrict,
  display_id uuid not null references public.displays (id) on delete restrict,
  product_id uuid not null references public.products (id) on delete restrict,
  movement_type public.stock_movement_type not null,
  quantity_delta integer not null check (quantity_delta <> 0),
  quantity_after integer not null check (quantity_after >= 0),
  reason text check (char_length(reason) <= 300),
  order_id uuid,
  performed_by uuid references auth.users (id) on delete set null,
  performed_at timestamptz not null default now(),
  client_request_id uuid unique
);
create index stock_movements_display_idx on public.stock_movements (display_id, performed_at desc);
create index stock_movements_shop_idx on public.stock_movements (shop_id, performed_at desc);

-- Registre immuable : ni modification ni suppression.
create function private.forbid_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'GH_IMMUTABLE_RECORD' using hint = 'Corriger par un nouveau mouvement.';
end;
$$;
create trigger stock_movements_immutable before update or delete on public.stock_movements
  for each row execute function private.forbid_change();

-- ─── Journal d'audit ─────────────────────────────────────────────────────
create table public.audit_log (
  id bigint generated always as identity primary key,
  shop_id uuid references public.shops (id) on delete set null,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) <= 80),
  entity_type text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_shop_idx on public.audit_log (shop_id, created_at desc);
create trigger audit_log_immutable before update or delete on public.audit_log
  for each row execute function private.forbid_change();

create function private.log_audit(
  p_shop_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_details jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_log (shop_id, actor_id, action, entity_type, entity_id, details)
  values (p_shop_id, (select auth.uid()), p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}'::jsonb));
$$;

-- Crée les lignes de stock (quantité 0) pour chaque case occupée du plan du présentoir.
create function private.ensure_stock_rows(p_display_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  insert into public.stock_levels (display_id, product_id, shop_id)
  select d.id, s.product_id, d.shop_id
  from public.displays d
  join public.display_layout_slots s on s.layout_id = d.layout_id
  where d.id = p_display_id and d.shop_id is not null and s.product_id is not null
  on conflict (display_id, product_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Applique un mouvement de stock de façon atomique (appelée par les fonctions publiques).
create function private.apply_stock_movement(
  p_display_id uuid,
  p_product_id uuid,
  p_type public.stock_movement_type,
  p_delta integer,
  p_reason text,
  p_order_id uuid,
  p_client_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_level public.stock_levels;
  v_new_quantity integer;
  v_movement_id bigint;
begin
  select * into v_level
  from public.stock_levels
  where display_id = p_display_id and product_id = p_product_id
  for update;

  if not found then
    raise exception 'GH_PRODUCT_NOT_IN_DISPLAY';
  end if;

  v_new_quantity := v_level.quantity + p_delta;
  if v_new_quantity < 0 then
    raise exception 'GH_STOCK_INSUFFICIENT' using detail = v_level.quantity::text;
  end if;

  update public.stock_levels
  set quantity = v_new_quantity, updated_at = now()
  where display_id = p_display_id and product_id = p_product_id;

  insert into public.stock_movements (
    shop_id, display_id, product_id, movement_type, quantity_delta, quantity_after,
    reason, order_id, performed_by, client_request_id
  ) values (
    v_level.shop_id, p_display_id, p_product_id, p_type, p_delta, v_new_quantity,
    nullif(trim(p_reason), ''), p_order_id, (select auth.uid()), p_client_request_id
  )
  returning id into v_movement_id;

  return jsonb_build_object('movement_id', v_movement_id, 'quantity', v_new_quantity, 'duplicate', false);
end;
$$;

-- Renvoie le résultat d'une action déjà enregistrée (anti-doublon), sinon null.
create function private.find_duplicate_movement(p_client_request_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('movement_id', m.id, 'quantity', m.quantity_after, 'duplicate', true)
  from public.stock_movements m
  where p_client_request_id is not null and m.client_request_id = p_client_request_id;
$$;

create function private.display_shop(p_display_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.shop_id from public.displays d
  where d.id = p_display_id and d.status in ('assigned', 'active');
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;

-- ─── Fonctions publiques (RPC) ───────────────────────────────────────────

-- Résolution d'un QR de présentoir. Ne divulgue aucune donnée de boutique
-- si l'utilisateur n'est pas connecté ou n'en est pas membre.
create function public.resolve_display_token(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_display public.displays;
begin
  if p_token is null or char_length(p_token) not between 16 and 64 then
    return jsonb_build_object('status', 'invalid');
  end if;

  select * into v_display from public.displays where qr_token = p_token;
  if not found then
    return jsonb_build_object('status', 'invalid');
  end if;
  if v_display.status = 'retired' then
    return jsonb_build_object('status', 'retired');
  end if;
  if (select auth.uid()) is null then
    return jsonb_build_object(
      'status', case when v_display.shop_id is null then 'not_activated' else 'login_required' end
    );
  end if;
  if private.is_platform_staff()
     or v_display.shop_id in (select private.shops_with_permission('stock.read')) then
    return jsonb_build_object(
      'status', 'ok',
      'display_id', v_display.id,
      'display_code', v_display.code,
      'shop_id', v_display.shop_id
    );
  end if;
  return jsonb_build_object('status', 'forbidden');
end;
$$;

-- Déclaration d'une vente (bloquée si le stock est insuffisant).
create function public.record_sale(
  p_display_id uuid,
  p_product_id uuid,
  p_quantity integer default 1,
  p_client_request_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_duplicate jsonb;
begin
  if p_quantity is null or p_quantity not between 1 and 100 then
    raise exception 'GH_INVALID_QUANTITY';
  end if;
  v_shop_id := private.display_shop(p_display_id);
  if v_shop_id is null then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;
  if not private.has_shop_permission(v_shop_id, 'sale.declare') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  v_duplicate := private.find_duplicate_movement(p_client_request_id);
  if v_duplicate is not null then
    return v_duplicate;
  end if;
  return private.apply_stock_movement(
    p_display_id, p_product_id, 'sale', -p_quantity, null, null, p_client_request_id
  );
end;
$$;

-- Entrée, sortie ou ajustement d'inventaire (Administrateur / Responsable).
--   manual_in  : + p_quantity
--   manual_out : - p_quantity (motif obligatoire)
--   adjustment : p_quantity = quantité comptée ; l'écart est enregistré (motif obligatoire)
create function public.record_stock_movement(
  p_display_id uuid,
  p_product_id uuid,
  p_movement_type public.stock_movement_type,
  p_quantity integer,
  p_reason text default null,
  p_client_request_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_duplicate jsonb;
  v_current integer;
  v_delta integer;
begin
  if p_movement_type not in ('manual_in', 'manual_out', 'adjustment') then
    raise exception 'GH_INVALID_MOVEMENT_TYPE';
  end if;
  if p_quantity is null or p_quantity < 0 or p_quantity > 10000
     or (p_movement_type <> 'adjustment' and p_quantity = 0) then
    raise exception 'GH_INVALID_QUANTITY';
  end if;
  if p_movement_type in ('manual_out', 'adjustment') and coalesce(trim(p_reason), '') = '' then
    raise exception 'GH_REASON_REQUIRED';
  end if;
  v_shop_id := private.display_shop(p_display_id);
  if v_shop_id is null then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;
  if not private.has_shop_permission(v_shop_id, 'stock.adjust') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  v_duplicate := private.find_duplicate_movement(p_client_request_id);
  if v_duplicate is not null then
    return v_duplicate;
  end if;

  if p_movement_type = 'adjustment' then
    select quantity into v_current from public.stock_levels
    where display_id = p_display_id and product_id = p_product_id;
    if not found then
      raise exception 'GH_PRODUCT_NOT_IN_DISPLAY';
    end if;
    v_delta := p_quantity - v_current;
    if v_delta = 0 then
      return jsonb_build_object('movement_id', null, 'quantity', v_current, 'duplicate', false);
    end if;
  elsif p_movement_type = 'manual_in' then
    v_delta := p_quantity;
  else
    v_delta := -p_quantity;
  end if;

  return private.apply_stock_movement(
    p_display_id, p_product_id, p_movement_type, v_delta, p_reason, null, p_client_request_id
  );
end;
$$;

-- Seuil d'alerte et quantité cible (Administrateur / Responsable).
create function public.set_stock_settings(
  p_display_id uuid,
  p_product_id uuid,
  p_alert_threshold integer,
  p_target_quantity integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
begin
  if p_alert_threshold is null or p_alert_threshold not between 0 and 1000
     or (p_target_quantity is not null and p_target_quantity not between 0 and 10000) then
    raise exception 'GH_INVALID_QUANTITY';
  end if;
  v_shop_id := private.display_shop(p_display_id);
  if v_shop_id is null then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;
  if not private.has_shop_permission(v_shop_id, 'stock.thresholds') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  update public.stock_levels
  set alert_threshold = p_alert_threshold, target_quantity = p_target_quantity, updated_at = now()
  where display_id = p_display_id and product_id = p_product_id;
  if not found then
    raise exception 'GH_PRODUCT_NOT_IN_DISPLAY';
  end if;
  perform private.log_audit(v_shop_id, 'stock.settings_updated', 'stock_level',
    p_display_id::text || ':' || p_product_id::text,
    jsonb_build_object('alert_threshold', p_alert_threshold, 'target_quantity', p_target_quantity));
end;
$$;

-- Résumé d'un présentoir pour l'écran d'accueil (droits appliqués par RLS).
create function public.get_display_overview(p_display_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'references_total', count(*),
    'out_of_stock', count(*) filter (where sl.quantity = 0),
    'low_stock', count(*) filter (where sl.quantity > 0 and sl.quantity <= sl.alert_threshold),
    'units_total', coalesce(sum(sl.quantity), 0),
    'sales_today', (
      select coalesce(-sum(m.quantity_delta), 0)
      from public.stock_movements m
      where m.display_id = p_display_id and m.movement_type = 'sale'
        and m.performed_at >= date_trunc('day', now() at time zone 'Europe/Paris') at time zone 'Europe/Paris'
    )
  )
  from public.stock_levels sl
  where sl.display_id = p_display_id;
$$;

-- Recherche dans le catalogue : modèle → référence AI → case → stock.
create function public.search_catalog(
  p_query text default null,
  p_brand_id uuid default null,
  p_display_id uuid default null,
  p_limit integer default 60
)
returns table (
  device_model_id uuid,
  model_name text,
  supplier_name text,
  region_variant text,
  brand_id uuid,
  brand_name text,
  product_id uuid,
  product_code text,
  product_status public.product_status,
  slot_number integer,
  compatibility_status public.compatibility_status,
  flag_reasons text[],
  stock_quantity integer,
  alert_threshold integer,
  rank integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select private.compact_search_key(p_query) as term
  ),
  layout as (
    select coalesce(
      (select d.layout_id from public.displays d where d.id = p_display_id),
      (select l.id from public.display_layouts l where l.is_active order by l.created_at limit 1)
    ) as id
  ),
  matches as (
    select
      dm.id as device_model_id,
      dm.display_name as model_name,
      dm.supplier_name,
      dm.region_variant,
      b.id as brand_id,
      b.name as brand_name,
      p.id as product_id,
      p.code as product_code,
      p.status as product_status,
      s.slot_number,
      c.status as compatibility_status,
      c.flag_reasons,
      sl.quantity as stock_quantity,
      sl.alert_threshold,
      case
        when q.term = '' then 1
        when (' ' || dm.search_text || ' ') like ('% ' || q.term || ' %') then 3
        when (' ' || dm.search_text) like ('% ' || q.term || '%') then 2
        else 1
      end as rank,
      coalesce(b.sort_order, 1000) as brand_order,
      char_length(dm.model_key) as key_length
    from public.compatibilities c
    join public.device_models dm on dm.id = c.device_model_id
    join public.products p on p.id = c.product_id
    left join public.brands b on b.id = dm.brand_id
    cross join q
    cross join layout
    left join public.display_layout_slots s on s.layout_id = layout.id and s.product_id = p.id
    left join public.stock_levels sl on sl.display_id = p_display_id and sl.product_id = p.id
    where c.status <> 'rejected'
      and (p_brand_id is null or dm.brand_id = p_brand_id)
      and (q.term = '' or dm.search_text like ('%' || q.term || '%'))
  )
  select device_model_id, model_name, supplier_name, region_variant, brand_id, brand_name,
         product_id, product_code, product_status, slot_number, compatibility_status,
         flag_reasons, stock_quantity, alert_threshold, rank
  from matches
  order by rank desc, key_length, brand_order, model_name, product_code
  limit least(greatest(coalesce(p_limit, 60), 1), 200);
$$;

-- ─── Sécurité (RLS) ──────────────────────────────────────────────────────
alter table public.displays enable row level security;
alter table public.stock_levels enable row level security;
alter table public.stock_movements enable row level security;
alter table public.audit_log enable row level security;

revoke all on public.displays, public.stock_levels, public.stock_movements, public.audit_log
  from anon, authenticated;

grant select on public.displays, public.stock_levels, public.stock_movements to authenticated;
grant insert, update on public.displays to authenticated;

create policy displays_select on public.displays for select to authenticated
  using (
    shop_id in (select private.shops_with_permission('stock.read'))
    or (select private.is_platform_staff())
  );
create policy displays_admin_insert on public.displays for insert to authenticated
  with check ((select private.is_platform_admin()));
create policy displays_admin_update on public.displays for update to authenticated
  using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));

create policy stock_levels_select on public.stock_levels for select to authenticated
  using (
    shop_id in (select private.shops_with_permission('stock.read'))
    or (select private.is_platform_staff())
  );
create policy stock_movements_select on public.stock_movements for select to authenticated
  using (
    shop_id in (select private.shops_with_permission('stock.read'))
    or (select private.is_platform_staff())
  );

grant select on public.audit_log to authenticated;
create policy audit_log_select on public.audit_log for select to authenticated
  using (
    shop_id in (select private.shops_with_permission('activity.read'))
    or (select private.is_platform_staff())
  );

-- Droits d'exécution des fonctions publiques.
revoke all on function public.resolve_display_token(text) from public;
revoke all on function public.record_sale(uuid, uuid, integer, uuid) from public, anon;
revoke all on function public.record_stock_movement(uuid, uuid, public.stock_movement_type, integer, text, uuid) from public, anon;
revoke all on function public.set_stock_settings(uuid, uuid, integer, integer) from public, anon;
revoke all on function public.get_display_overview(uuid) from public, anon;
revoke all on function public.search_catalog(text, uuid, uuid, integer) from public, anon;

grant execute on function public.resolve_display_token(text) to anon, authenticated;
grant execute on function public.record_sale(uuid, uuid, integer, uuid) to authenticated;
grant execute on function public.record_stock_movement(uuid, uuid, public.stock_movement_type, integer, text, uuid) to authenticated;
grant execute on function public.set_stock_settings(uuid, uuid, integer, integer) to authenticated;
grant execute on function public.get_display_overview(uuid) to authenticated;
grant execute on function public.search_catalog(text, uuid, uuid, integer) to authenticated;
