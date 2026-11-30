-- ═════════════════════════════════════════════════════════════════════════
-- GlassHub — Migration 8 : parcours d'administration et de compte
--   • Prix saisis par SNOWOLF, tracés (date, auteur, journal d'audit).
--   • Revue HUMAINE des compatibilités (décision + motif obligatoires, journalisée).
--   • Traitement tracé des anomalies du catalogue.
--   • Stock initial enregistré par un mouvement « initial » dans le registre.
--   • Demande de suppression de compte (exigence Apple 5.1.1(v)) sans effacement
--     automatique de données : la suppression effective reste une opération serveur.
--   • Statistiques SNOWOLF enrichies.
--   Principe : aucune donnée dérivée du fichier fournisseur ne peut plus être modifiée
--   directement depuis l'application ; tout passe par des fonctions journalisées.
-- ═════════════════════════════════════════════════════════════════════════

-- ═══ Catalogue : plus aucune écriture directe ═══════════════════════════
drop policy products_admin_insert on public.products;
drop policy products_admin_update on public.products;
drop policy device_models_admin_insert on public.device_models;
drop policy device_models_admin_update on public.device_models;
drop policy compatibilities_admin_review on public.compatibilities;
drop policy catalog_issues_admin_update on public.catalog_issues;
revoke insert, update on public.products, public.device_models from authenticated;
revoke update on public.compatibilities, public.catalog_issues from authenticated;

-- ═══ Prix ═════════════════════════════════════════════════════════════════
alter table public.products
  add column prices_updated_at timestamptz,
  add column prices_updated_by uuid references auth.users (id) on delete set null;
comment on column public.products.prices_updated_at is 'Date de la dernière saisie de prix par SNOWOLF (null = jamais saisi).';

create function public.admin_set_product_prices(
  p_product_id uuid,
  p_unit_price_cents integer,
  p_recommended_retail_price_cents integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if (p_unit_price_cents is not null and p_unit_price_cents not between 0 and 100000)
     or (p_recommended_retail_price_cents is not null and p_recommended_retail_price_cents not between 0 and 100000) then
    raise exception 'GH_INVALID_PRICE';
  end if;
  select * into v_product from public.products where id = p_product_id for update;
  if not found then
    raise exception 'GH_NOT_FOUND';
  end if;
  update public.products
  set unit_price_cents = p_unit_price_cents,
      recommended_retail_price_cents = p_recommended_retail_price_cents,
      prices_updated_at = now(),
      prices_updated_by = (select auth.uid())
  where id = p_product_id;
  perform private.log_audit(null, 'product.prices_updated', 'product', p_product_id::text,
    jsonb_build_object(
      'code', v_product.code,
      'before', jsonb_build_object('unit', v_product.unit_price_cents, 'retail', v_product.recommended_retail_price_cents),
      'after', jsonb_build_object('unit', p_unit_price_cents, 'retail', p_recommended_retail_price_cents)
    ));
end;
$$;

-- ═══ Revue humaine des compatibilités ════════════════════════════════════
-- Décision : validated / rejected, ou retour à « flagged ». Jamais automatique : un motif écrit
-- par la personne qui décide est obligatoire et la décision est journalisée.
create function public.admin_review_compatibility(
  p_compatibility_id uuid,
  p_decision public.compatibility_status,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_compat public.compatibilities;
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if p_decision not in ('validated', 'rejected', 'flagged') then
    raise exception 'GH_INVALID_DECISION';
  end if;
  if char_length(trim(coalesce(p_note, ''))) < 5 or char_length(p_note) > 500 then
    raise exception 'GH_REVIEW_NOTE_REQUIRED';
  end if;
  select * into v_compat from public.compatibilities where id = p_compatibility_id for update;
  if not found then
    raise exception 'GH_NOT_FOUND';
  end if;
  update public.compatibilities
  set status = p_decision,
      flag_reasons = case
        when p_decision = 'flagged' and cardinality(flag_reasons) = 0 then array['manual_review']
        else flag_reasons
      end,
      review_note = trim(p_note),
      reviewed_by = (select auth.uid()),
      reviewed_at = now()
  where id = p_compatibility_id;
  perform private.log_audit(null, 'catalog.compatibility_reviewed', 'compatibility', p_compatibility_id::text,
    jsonb_build_object('from', v_compat.status, 'to', p_decision, 'note', trim(p_note)));
end;
$$;

-- Traitement d'une anomalie du catalogue (résolue, acceptée en l'état, ou rouverte).
create function public.admin_resolve_catalog_issue(p_issue_id uuid, p_status text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_issue public.catalog_issues;
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if p_status not in ('open', 'resolved', 'accepted') then
    raise exception 'GH_INVALID_DECISION';
  end if;
  if p_status <> 'open' and char_length(trim(coalesce(p_note, ''))) < 5 then
    raise exception 'GH_REVIEW_NOTE_REQUIRED';
  end if;
  select * into v_issue from public.catalog_issues where id = p_issue_id for update;
  if not found then
    raise exception 'GH_NOT_FOUND';
  end if;
  update public.catalog_issues
  set status = p_status,
      resolution_note = nullif(trim(p_note), ''),
      resolved_by = case when p_status = 'open' then null else (select auth.uid()) end,
      resolved_at = case when p_status = 'open' then null else now() end
  where id = p_issue_id;
  perform private.log_audit(null, 'catalog.issue_' || p_status, 'catalog_issue', p_issue_id::text,
    jsonb_build_object('from', v_issue.status, 'note', nullif(trim(p_note), '')));
end;
$$;

-- ═══ Stock initial tracé ═════════════════════════════════════════════════
-- SNOWOLF enregistre le contenu du présentoir à la livraison : une seule fois, avant toute
-- autre activité de stock sur ce présentoir. Chaque quantité devient un mouvement « initial ».
--   p_items : [{ "product_id": "…", "quantity": n }] avec 1 ≤ n ≤ 999, références du présentoir.
create function public.admin_record_initial_stock(p_display_id uuid, p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_entry jsonb;
  v_count integer := 0;
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  v_shop_id := private.display_shop(p_display_id);
  if v_shop_id is null then
    raise exception 'GH_DISPLAY_NOT_FOUND';
  end if;
  -- Verrouille les lignes du présentoir : aucune vente concurrente pendant l'enregistrement.
  perform 1 from public.stock_levels where display_id = p_display_id for update;
  if exists (select 1 from public.stock_movements where display_id = p_display_id and shop_id = v_shop_id) then
    raise exception 'GH_INITIAL_STOCK_NOT_ALLOWED';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'GH_INVALID_RECEPTION';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where jsonb_typeof(e) is distinct from 'object'
       or jsonb_typeof(e -> 'quantity') is distinct from 'number'
       or coalesce(e ->> 'quantity', '') !~ '^[0-9]{1,3}$'
       or (e ->> 'quantity')::integer < 1
       or not exists (
         select 1 from public.stock_levels sl
         where sl.display_id = p_display_id and sl.product_id::text = lower(coalesce(e ->> 'product_id', ''))
       )
  ) then
    raise exception 'GH_INVALID_RECEPTION';
  end if;
  if (select count(distinct lower(e ->> 'product_id')) from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    raise exception 'GH_INVALID_RECEPTION';
  end if;

  for v_entry in select e from jsonb_array_elements(p_items) e order by e ->> 'product_id' loop
    perform private.apply_stock_movement(
      p_display_id, (v_entry ->> 'product_id')::uuid, 'initial', (v_entry ->> 'quantity')::integer,
      'Stock initial à la livraison', null, null
    );
    v_count := v_count + 1;
  end loop;
  perform private.log_audit(v_shop_id, 'stock.initial_recorded', 'display', p_display_id::text,
    jsonb_build_object('references', v_count));
  return v_count;
end;
$$;

-- ═══ Suppression de compte (Apple 5.1.1(v)) ══════════════════════════════
create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email text,
  reason text check (char_length(reason) <= 500),
  status text not null default 'pending' check (status in ('pending', 'completed', 'cancelled')),
  requested_at timestamptz not null default now(),
  processed_at timestamptz,
  processed_by uuid references auth.users (id) on delete set null,
  note text check (char_length(note) <= 500)
);
create unique index account_deletion_requests_pending on public.account_deletion_requests (user_id) where status = 'pending';
comment on table public.account_deletion_requests is
  'Demandes de suppression de compte faites dans l''app. Les accès sont coupés immédiatement ; la suppression effective du compte est réalisée côté serveur par SNOWOLF.';

alter table public.account_deletion_requests enable row level security;
revoke all on public.account_deletion_requests from anon, authenticated;
grant select on public.account_deletion_requests to authenticated;
create policy account_deletion_requests_select on public.account_deletion_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_platform_staff()));

-- Demande faite par l'utilisateur lui-même : accès à toutes ses boutiques coupés immédiatement.
create function public.request_account_deletion(p_reason text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
  v_member record;
begin
  if v_uid is null then
    raise exception 'GH_NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  select id into v_id from public.account_deletion_requests where user_id = v_uid and status = 'pending';
  if v_id is not null then
    return v_id;
  end if;
  insert into public.account_deletion_requests (user_id, email, reason)
  values (v_uid, (select lower(email) from auth.users where id = v_uid), nullif(trim(p_reason), ''))
  returning id into v_id;

  for v_member in
    select id, shop_id from public.shop_members where user_id = v_uid and status = 'active' for update
  loop
    update public.shop_members
    set status = 'disabled', disabled_at = now(), disabled_by = v_uid
    where id = v_member.id;
    perform private.log_audit(v_member.shop_id, 'member.deletion_requested', 'member', v_uid::text, '{}'::jsonb);
  end loop;
  update public.shop_invitations set revoked_at = now()
  where email = (select lower(email) from auth.users where id = v_uid)
    and accepted_at is null and revoked_at is null and declined_at is null;
  return v_id;
end;
$$;

-- Clôture par SNOWOLF : anonymise le profil. La suppression du compte d'authentification se fait
-- ensuite avec la clé serveur (fonction Edge à venir), jamais depuis l'application.
create function public.admin_complete_account_deletion(p_request_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.account_deletion_requests;
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  select * into v_request from public.account_deletion_requests where id = p_request_id for update;
  if not found then
    raise exception 'GH_NOT_FOUND';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'GH_ORDER_INVALID_STATUS';
  end if;
  update public.profiles set full_name = null, phone = null, email = null where id = v_request.user_id;
  update public.account_deletion_requests
  set status = 'completed', processed_at = now(), processed_by = (select auth.uid()), note = nullif(trim(p_note), '')
  where id = p_request_id;
  perform private.log_audit(null, 'account.deletion_completed', 'account_deletion_request', p_request_id::text, '{}'::jsonb);
end;
$$;

-- ═══ Statistiques SNOWOLF ═══════════════════════════════════════════════
create or replace function public.admin_get_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_staff() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'shops_total', (select count(*) from public.shops),
    'shops_active', (select count(*) from public.shops where status = 'active'),
    'shops_pending', (select count(*) from public.shops where status = 'provisioned'),
    'displays_total', (select count(*) from public.displays where status <> 'retired'),
    'displays_available', (select count(*) from public.displays where status = 'in_stock'),
    'orders_to_process', (select count(*) from public.orders where status in ('submitted', 'confirmed')),
    'orders_submitted', (select count(*) from public.orders where status = 'submitted'),
    'orders_confirmed', (select count(*) from public.orders where status = 'confirmed'),
    'orders_shipped', (select count(*) from public.orders where status = 'shipped'),
    'sales_7d', (
      select coalesce(-sum(quantity_delta), 0) from public.stock_movements
      where movement_type = 'sale' and performed_at >= now() - interval '7 days'
    ),
    'stock_units', (select coalesce(sum(quantity), 0) from public.stock_levels),
    'stock_alerts', (select count(*) from public.stock_levels where quantity <= alert_threshold),
    'users_total', (select count(distinct user_id) from public.shop_members where status = 'active'),
    'deletion_requests_pending', (select count(*) from public.account_deletion_requests where status = 'pending'),
    'catalog_products', (select count(*) from public.products where status = 'active'),
    'catalog_models', (select count(*) from public.device_models),
    'catalog_flagged', (select count(*) from public.compatibilities where status = 'flagged'),
    'catalog_issues_open', (select count(*) from public.catalog_issues where status = 'open'),
    'products_unpriced', (select count(*) from public.products where status = 'active' and unit_price_cents is null)
  );
end;
$$;

-- ═══ Droits ═════════════════════════════════════════════════════════════
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_platform_staff() to authenticated;
grant execute on function private.is_platform_admin() to authenticated;
grant execute on function private.shops_with_permission(text) to authenticated;
grant execute on function private.has_catalog_access() to authenticated;
grant execute on function private.colleague_ids() to authenticated;
grant execute on function private.compact_search_key(text) to authenticated;

revoke all on function public.admin_set_product_prices(uuid, integer, integer) from public, anon;
revoke all on function public.admin_review_compatibility(uuid, public.compatibility_status, text) from public, anon;
revoke all on function public.admin_resolve_catalog_issue(uuid, text, text) from public, anon;
revoke all on function public.admin_record_initial_stock(uuid, jsonb) from public, anon;
revoke all on function public.request_account_deletion(text) from public, anon;
revoke all on function public.admin_complete_account_deletion(uuid, text) from public, anon;
revoke all on function public.admin_get_overview() from public, anon;
grant execute on function public.admin_set_product_prices(uuid, integer, integer) to authenticated;
grant execute on function public.admin_review_compatibility(uuid, public.compatibility_status, text) to authenticated;
grant execute on function public.admin_resolve_catalog_issue(uuid, text, text) to authenticated;
grant execute on function public.admin_record_initial_stock(uuid, jsonb) to authenticated;
grant execute on function public.request_account_deletion(text) to authenticated;
grant execute on function public.admin_complete_account_deletion(uuid, text) to authenticated;
grant execute on function public.admin_get_overview() to authenticated;
