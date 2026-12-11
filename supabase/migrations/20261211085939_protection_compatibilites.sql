-- Protection de la base de compatibilités (donnée commerciale SNOWOLF).
--
-- Avant : tout compte boutique (propriétaire comme employé) pouvait lire en entier, par l'API
-- PostgREST/GraphQL avec la clé publique et son jeton, les tables `compatibilities`,
-- `device_models` et `products` (codes AI et libellés fournisseur compris), et la fonction
-- `search_catalog` acceptait des recherches vides par marque, jusqu'à 200 lignes, sans limite
-- de fréquence ni journal.
--
-- Après :
--   * les compatibilités ne sont plus lisibles directement que par l'équipe SNOWOLF ;
--   * les boutiques n'obtiennent une compatibilité qu'au travers de `catalog_search` (un modèle
--     recherché → sa case) et de `catalog_product` (fiche d'une case : prix et case, sans aucun
--     modèle compatible ; la liste complète seulement si SNOWOLF l'a autorisée) ;
--   * ces fonctions vérifient la boutique, limitent le nombre de résultats et la fréquence,
--     journalisent chaque recherche, repèrent les balayages et les volumes anormaux, bloquent
--     temporairement et créent une alerte visible par l'administration SNOWOLF ;
--   * les références internes (code AI, libellé fournisseur, clé d'import, notes, nom fournisseur
--     des modèles) ne sont plus lisibles par les comptes boutique : privilèges par colonne ;
--   * les droits d'accès au catalogue se règlent boutique par boutique (`admin_set_catalog_access`).
--
-- Aucune donnée existante n'est modifiée ni supprimée : seuls des privilèges, des politiques,
-- des fonctions et de nouvelles tables (vides) sont créés.

-- ─── 1. Tables privées : réglages, droits par boutique, journal, alertes ─────────────────────
-- Schéma `private` : jamais exposé par l'API. Lecture uniquement via les fonctions admin.

create table private.catalog_settings (
  id boolean primary key default true check (id),
  max_results integer not null default 25 check (max_results between 5 and 100),
  short_query_results integer not null default 10 check (short_query_results between 3 and 100),
  min_query_length integer not null default 2 check (min_query_length between 1 and 10),
  user_per_minute integer not null default 30,
  user_per_hour integer not null default 300,
  shop_per_day integer not null default 2000,
  sweep_window_minutes integer not null default 10,
  sweep_alert integer not null default 25,
  sweep_block integer not null default 40,
  sweep_block_minutes integer not null default 60,
  refusal_window_minutes integer not null default 10,
  refusal_alert integer not null default 30,
  refusal_block_minutes integer not null default 30,
  user_day_alert integer not null default 200,
  user_day_block integer not null default 400,
  shop_day_alert integer not null default 300,
  shop_day_block integer not null default 600,
  user_week_alert integer not null default 450,
  user_week_block integer not null default 750,
  shop_week_alert integer not null default 600,
  shop_week_block integer not null default 900,
  shop_month_alert integer not null default 800,
  shop_month_block integer not null default 1100,
  volume_block_hours integer not null default 24,
  updated_at timestamptz not null default now()
);
insert into private.catalog_settings (id) values (true);

comment on table private.catalog_settings is
  'Limites de la recherche de compatibilités (une seule ligne). Les seuils « models » comptent les modèles distincts montrés.';

create table private.catalog_access_policies (
  shop_id uuid primary key references public.shops (id) on delete cascade,
  search_enabled boolean not null default true,
  full_compatibility_list boolean not null default false,
  limit_factor numeric(5, 2) not null default 1 check (limit_factor between 0.1 and 50),
  exempt_until timestamptz,
  note text check (char_length(note) <= 500),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

comment on table private.catalog_access_policies is
  'Droits de chaque boutique sur le catalogue de compatibilités, réglés par SNOWOLF. Sans ligne : recherche autorisée, liste complète non, limites par défaut.';

create table private.catalog_access_log (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  shop_id uuid references public.shops (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('search', 'product')),
  query_key text check (char_length(query_key) <= 60),
  target_id uuid,
  result_count integer not null default 0,
  outcome text not null check (outcome in ('ok', 'rate_limited', 'blocked', 'disabled', 'too_short'))
);
create index catalog_access_log_user_idx on private.catalog_access_log (user_id, created_at desc);
create index catalog_access_log_shop_idx on private.catalog_access_log (shop_id, created_at desc);

comment on table private.catalog_access_log is
  'Journal des recherches de compatibilités : boutique, utilisateur, date, recherche normalisée, nombre de résultats. Ni adresse IP ni appareil.';

create table private.catalog_reveals (
  user_id uuid not null references auth.users (id) on delete cascade,
  device_model_id uuid not null references public.device_models (id) on delete cascade,
  revealed_on date not null,
  shop_id uuid references public.shops (id) on delete set null,
  primary key (user_id, device_model_id, revealed_on)
);
create index catalog_reveals_shop_idx on private.catalog_reveals (shop_id, revealed_on);

comment on table private.catalog_reveals is
  'Modèles dont la compatibilité a été montrée à un utilisateur, par jour : sert à repérer une reconstitution progressive de la base.';

create table private.catalog_alerts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  shop_id uuid references public.shops (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  reason text not null check (reason in (
    'sweep', 'repeated_refusals', 'user_day_volume', 'shop_day_volume',
    'user_week_volume', 'shop_week_volume', 'shop_month_volume'
  )),
  severity text not null check (severity in ('warning', 'critical')),
  details jsonb not null default '{}'::jsonb,
  blocked_until timestamptz,
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null,
  resolution_note text check (char_length(resolution_note) <= 500)
);
create index catalog_alerts_open_idx on private.catalog_alerts (status, created_at desc);
create index catalog_alerts_scope_idx on private.catalog_alerts (shop_id, user_id, reason, created_at desc);

comment on table private.catalog_alerts is
  'Alertes d''extraction : comportement inhabituel repéré, blocage temporaire éventuel (blocked_until). Une alerte résolue lève le blocage.';

revoke all on table private.catalog_settings, private.catalog_access_policies,
  private.catalog_access_log, private.catalog_reveals, private.catalog_alerts
  from public, anon, authenticated;

-- ─── 2. Lecture directe des tables du catalogue ──────────────────────────────────────────────

-- Compatibilités : équipe SNOWOLF seulement (les boutiques passent par les fonctions protégées).
drop policy compatibilities_read on public.compatibilities;
create policy compatibilities_read on public.compatibilities
  for select to authenticated
  using ((select private.is_platform_staff()));

-- Gammes (codes et nom fournisseur) : équipe SNOWOLF seulement, inutiles à l'app boutique.
drop policy product_lines_read on public.product_lines;
create policy product_lines_read on public.product_lines
  for select to authenticated
  using ((select private.is_platform_staff()));

-- Modèles : une boutique ne lit directement que les modèles qu'elle a elle-même vendus
-- (historique des ventes : « iPhone 15 vendu »), et seulement leur nom affiché.
create function private.my_sold_model_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct sm.device_model_id
  from public.sale_models sm
  where sm.device_model_id is not null
    and sm.shop_id in (select private.shops_with_permission('stock.read'));
$$;
revoke all on function private.my_sold_model_ids() from public, anon;
grant execute on function private.my_sold_model_ids() to authenticated;

drop policy device_models_read on public.device_models;
create policy device_models_read on public.device_models
  for select to authenticated
  using (
    (select private.is_platform_staff())
    or id in (select private.my_sold_model_ids())
  );

-- Privilèges par colonne : les références internes ne sortent plus vers les comptes boutique
-- (ni vers l'équipe SNOWOLF par l'API directe : elle passe par les fonctions admin ci-dessous).
revoke select on public.device_models from authenticated;
grant select (id, brand_id, display_name, region_variant) on public.device_models to authenticated;

revoke select on public.products from authenticated;
grant select (
  id, product_line_id, status, position, supplier_main_model, unit_price_cents,
  recommended_retail_price_cents, currency, prices_updated_at, created_at, updated_at
) on public.products to authenticated;

revoke select on public.display_layout_slots from authenticated;
grant select (layout_id, slot_number, product_id, label, needs_review) on public.display_layout_slots to authenticated;

-- ─── 3. Contrôle d'accès, limites, journal et détection ──────────────────────────────────────

-- Boutique au nom de laquelle l'appelant cherche (vérifiée côté serveur).
-- Équipe SNOWOLF : peut ne pas avoir de boutique (retour null).
create function private.catalog_caller_shop(p_display_id uuid, p_shop_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_shop uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'GH_NOT_AUTHENTICATED' using errcode = '42501';
  end if;
  if p_display_id is not null then
    v_shop := private.display_shop(p_display_id);
    if v_shop is null then
      if private.is_platform_staff() then
        return null;
      end if;
      raise exception 'GH_DISPLAY_NOT_FOUND';
    end if;
    if p_shop_id is not null and p_shop_id <> v_shop then
      raise exception 'GH_FORBIDDEN' using errcode = '42501';
    end if;
  else
    v_shop := coalesce(
      p_shop_id,
      (select s from private.shops_with_permission('catalog.read') s limit 1)
    );
  end if;
  if private.is_platform_staff() then
    return v_shop;
  end if;
  if v_shop is null or v_shop not in (select private.shops_with_permission('catalog.read')) then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  return v_shop;
end;
$$;

-- Facteur de limites de la boutique (réglé par SNOWOLF), 1 par défaut.
create function private.catalog_factor(p_shop uuid)
returns numeric
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select p.limit_factor from private.catalog_access_policies p where p.shop_id = p_shop),
    1
  );
$$;

-- Crée ou met à jour une alerte (une seule alerte ouverte par motif et par périmètre sur 24 h)
-- et pose un blocage temporaire si demandé, sauf exemption accordée par SNOWOLF.
create function private.catalog_raise(
  p_shop uuid,
  p_user uuid,
  p_reason text,
  p_details jsonb,
  p_block interval
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_until timestamptz;
  v_severity text;
  v_alert uuid;
begin
  if p_block is not null and not exists (
    select 1 from private.catalog_access_policies p
    where p.shop_id = p_shop and p.exempt_until > now()
  ) then
    v_until := now() + p_block;
  end if;
  v_severity := case when v_until is null then 'warning' else 'critical' end;

  select a.id into v_alert
  from private.catalog_alerts a
  where a.status = 'open'
    and a.reason = p_reason
    and a.shop_id is not distinct from p_shop
    and a.user_id is not distinct from p_user
    and a.created_at > now() - interval '24 hours'
  order by a.created_at desc
  limit 1
  for update;

  if v_alert is null then
    insert into private.catalog_alerts (shop_id, user_id, reason, severity, details, blocked_until)
    values (p_shop, p_user, p_reason, v_severity, coalesce(p_details, '{}'::jsonb), v_until);
  else
    update private.catalog_alerts a
    set updated_at = now(),
        details = coalesce(p_details, '{}'::jsonb),
        severity = case when a.severity = 'critical' or v_severity = 'critical' then 'critical' else 'warning' end,
        blocked_until = case
          when v_until is null then a.blocked_until
          else greatest(coalesce(a.blocked_until, v_until), v_until)
        end
    where a.id = v_alert;
  end if;
end;
$$;

-- Vérifie, avant de montrer une compatibilité, que la boutique y a droit et que l'utilisateur
-- n'est ni bloqué ni au-delà des limites de fréquence. Renvoie {outcome, retry_after}.
create function private.catalog_guard(p_user uuid, p_shop uuid)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  s private.catalog_settings%rowtype;
  v_factor numeric := private.catalog_factor(p_shop);
  v_until timestamptz;
  v_count integer;
begin
  select * into s from private.catalog_settings where id;

  if exists (
    select 1 from private.catalog_access_policies p
    where p.shop_id = p_shop and not p.search_enabled
  ) then
    return jsonb_build_object('outcome', 'disabled');
  end if;

  select max(a.blocked_until) into v_until
  from private.catalog_alerts a
  where a.status = 'open'
    and a.blocked_until > now()
    and (a.user_id = p_user or (a.user_id is null and a.shop_id = p_shop));
  if v_until is not null then
    return jsonb_build_object(
      'outcome', 'blocked',
      'retry_after', ceil(extract(epoch from v_until - now()))::integer
    );
  end if;

  select count(*) into v_count
  from private.catalog_access_log l
  where l.user_id = p_user and l.outcome = 'ok' and l.created_at > now() - interval '1 minute';
  if v_count >= ceil(s.user_per_minute * v_factor) then
    return jsonb_build_object('outcome', 'rate_limited', 'retry_after', 60);
  end if;

  select count(*) into v_count
  from private.catalog_access_log l
  where l.user_id = p_user and l.outcome = 'ok' and l.created_at > now() - interval '1 hour';
  if v_count >= ceil(s.user_per_hour * v_factor) then
    return jsonb_build_object('outcome', 'rate_limited', 'retry_after', 900);
  end if;

  if p_shop is not null then
    select count(*) into v_count
    from private.catalog_access_log l
    where l.shop_id = p_shop and l.outcome = 'ok' and l.created_at > now() - interval '1 day';
    if v_count >= ceil(s.shop_per_day * v_factor) then
      return jsonb_build_object('outcome', 'rate_limited', 'retry_after', 3600);
    end if;
  end if;

  return jsonb_build_object('outcome', 'ok');
end;
$$;

-- Journalise une demande refusée et repère l'insistance (script qui ignore les refus).
create function private.catalog_refused(
  p_user uuid,
  p_shop uuid,
  p_kind text,
  p_query_key text,
  p_target uuid,
  p_outcome text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  s private.catalog_settings%rowtype;
  v_count integer;
begin
  insert into private.catalog_access_log (shop_id, user_id, kind, query_key, target_id, result_count, outcome)
  values (p_shop, p_user, p_kind, p_query_key, p_target, 0, p_outcome);

  if p_outcome <> 'rate_limited' then
    return;
  end if;
  select * into s from private.catalog_settings where id;
  select count(*) into v_count
  from private.catalog_access_log l
  where l.user_id = p_user and l.outcome = 'rate_limited'
    and l.created_at > now() - make_interval(mins => s.refusal_window_minutes);
  if v_count >= s.refusal_alert then
    perform private.catalog_raise(
      p_shop, p_user, 'repeated_refusals',
      jsonb_build_object('refusals', v_count, 'window_minutes', s.refusal_window_minutes),
      make_interval(mins => s.refusal_block_minutes)
    );
  end if;
end;
$$;

-- Après une recherche servie : repère les balayages (beaucoup de recherches différentes en peu de
-- temps) et les volumes anormaux de modèles montrés (reconstitution progressive).
create function private.catalog_detect(p_user uuid, p_shop uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  s private.catalog_settings%rowtype;
  v_factor numeric := private.catalog_factor(p_shop);
  v_today date := (now() at time zone 'Europe/Paris')::date;
  v_count integer;
begin
  select * into s from private.catalog_settings where id;

  -- Balayage : recherches « terminales » distinctes (une recherche qui n'est pas le début d'une
  -- autre : la frappe « ip », « iph », « iphone 15 » compte pour une seule).
  with keys as (
    select distinct l.query_key as k
    from private.catalog_access_log l
    where l.user_id = p_user and l.kind = 'search' and l.outcome = 'ok'
      and l.query_key is not null
      and l.created_at > now() - make_interval(mins => s.sweep_window_minutes)
  )
  select count(*) into v_count
  from keys a
  where not exists (
    select 1 from keys b
    where b.k <> a.k and left(b.k, char_length(a.k)) = a.k
  );
  if v_count >= ceil(s.sweep_block * v_factor) then
    perform private.catalog_raise(p_shop, p_user, 'sweep',
      jsonb_build_object('distinct_searches', v_count, 'window_minutes', s.sweep_window_minutes),
      make_interval(mins => s.sweep_block_minutes));
  elsif v_count >= ceil(s.sweep_alert * v_factor) then
    perform private.catalog_raise(p_shop, p_user, 'sweep',
      jsonb_build_object('distinct_searches', v_count, 'window_minutes', s.sweep_window_minutes),
      null);
  end if;

  -- Volumes de modèles distincts montrés.
  select count(distinct r.device_model_id) into v_count
  from private.catalog_reveals r
  where r.user_id = p_user and r.revealed_on = v_today;
  if v_count >= ceil(s.user_day_block * v_factor) then
    perform private.catalog_raise(p_shop, p_user, 'user_day_volume',
      jsonb_build_object('models', v_count), make_interval(hours => s.volume_block_hours));
  elsif v_count >= ceil(s.user_day_alert * v_factor) then
    perform private.catalog_raise(p_shop, p_user, 'user_day_volume',
      jsonb_build_object('models', v_count), null);
  end if;

  select count(distinct r.device_model_id) into v_count
  from private.catalog_reveals r
  where r.user_id = p_user and r.revealed_on > v_today - 7;
  if v_count >= ceil(s.user_week_block * v_factor) then
    perform private.catalog_raise(p_shop, p_user, 'user_week_volume',
      jsonb_build_object('models', v_count), make_interval(hours => s.volume_block_hours));
  elsif v_count >= ceil(s.user_week_alert * v_factor) then
    perform private.catalog_raise(p_shop, p_user, 'user_week_volume',
      jsonb_build_object('models', v_count), null);
  end if;

  if p_shop is null then
    return;
  end if;

  select count(distinct r.device_model_id) into v_count
  from private.catalog_reveals r
  where r.shop_id = p_shop and r.revealed_on = v_today;
  if v_count >= ceil(s.shop_day_block * v_factor) then
    perform private.catalog_raise(p_shop, null, 'shop_day_volume',
      jsonb_build_object('models', v_count), make_interval(hours => s.volume_block_hours));
  elsif v_count >= ceil(s.shop_day_alert * v_factor) then
    perform private.catalog_raise(p_shop, null, 'shop_day_volume',
      jsonb_build_object('models', v_count), null);
  end if;

  select count(distinct r.device_model_id) into v_count
  from private.catalog_reveals r
  where r.shop_id = p_shop and r.revealed_on > v_today - 7;
  if v_count >= ceil(s.shop_week_block * v_factor) then
    perform private.catalog_raise(p_shop, null, 'shop_week_volume',
      jsonb_build_object('models', v_count), make_interval(hours => s.volume_block_hours));
  elsif v_count >= ceil(s.shop_week_alert * v_factor) then
    perform private.catalog_raise(p_shop, null, 'shop_week_volume',
      jsonb_build_object('models', v_count), null);
  end if;

  select count(distinct r.device_model_id) into v_count
  from private.catalog_reveals r
  where r.shop_id = p_shop and r.revealed_on > v_today - 30;
  if v_count >= ceil(s.shop_month_block * v_factor) then
    perform private.catalog_raise(p_shop, null, 'shop_month_volume',
      jsonb_build_object('models', v_count), make_interval(hours => s.volume_block_hours));
  elsif v_count >= ceil(s.shop_month_alert * v_factor) then
    perform private.catalog_raise(p_shop, null, 'shop_month_volume',
      jsonb_build_object('models', v_count), null);
  end if;
end;
$$;

-- Lignes de résultat (modèle × case), sans aucune référence interne. Appelée uniquement par les
-- fonctions ci-dessous, après contrôle.
create function private.catalog_search_rows(
  p_term text,
  p_brand_id uuid,
  p_display_id uuid,
  p_limit integer
)
returns table (
  device_model_id uuid,
  model_name text,
  region_variant text,
  brand_id uuid,
  brand_name text,
  product_id uuid,
  product_status public.product_status,
  slot_number integer,
  compatibility_status public.compatibility_status,
  stock_quantity integer,
  alert_threshold integer,
  rank integer
)
language sql
stable
set search_path = ''
as $$
  with layout as (
    select coalesce(
      (select d.layout_id from public.displays d where d.id = p_display_id),
      (select l.id from public.display_layouts l where l.is_active order by l.created_at limit 1)
    ) as id
  ),
  matches as (
    select
      dm.id as device_model_id,
      dm.display_name as model_name,
      dm.region_variant,
      b.id as brand_id,
      b.name as brand_name,
      p.id as product_id,
      p.status as product_status,
      s.slot_number,
      c.status as compatibility_status,
      sl.quantity as stock_quantity,
      sl.alert_threshold,
      case
        when (' ' || dm.search_text || ' ') like ('% ' || p_term || ' %') then 3
        when (' ' || dm.search_text) like ('% ' || p_term || '%') then 2
        else 1
      end as rank,
      coalesce(b.sort_order, 1000) as brand_order,
      char_length(dm.model_key) as key_length,
      p.position
    from public.compatibilities c
    join public.device_models dm on dm.id = c.device_model_id
    join public.products p on p.id = c.product_id
    left join public.brands b on b.id = dm.brand_id
    cross join layout
    left join public.display_layout_slots s on s.layout_id = layout.id and s.product_id = p.id
    left join public.stock_levels sl on sl.display_id = p_display_id and sl.product_id = p.id
    where c.status <> 'rejected'
      and (p_brand_id is null or dm.brand_id = p_brand_id)
      and strpos(dm.search_text, p_term) > 0
  )
  select device_model_id, model_name, region_variant, brand_id, brand_name, product_id,
         product_status, slot_number, compatibility_status, stock_quantity, alert_threshold, rank
  from matches
  order by rank desc, key_length, brand_order, model_name, slot_number nulls last, position
  limit p_limit;
$$;

revoke all on function private.catalog_caller_shop(uuid, uuid) from public, anon, authenticated;
revoke all on function private.catalog_factor(uuid) from public, anon, authenticated;
revoke all on function private.catalog_raise(uuid, uuid, text, jsonb, interval) from public, anon, authenticated;
revoke all on function private.catalog_guard(uuid, uuid) from public, anon, authenticated;
revoke all on function private.catalog_refused(uuid, uuid, text, text, uuid, text) from public, anon, authenticated;
revoke all on function private.catalog_detect(uuid, uuid) from public, anon, authenticated;
revoke all on function private.catalog_search_rows(text, uuid, uuid, integer) from public, anon, authenticated;

-- Cœur commun aux deux points d'entrée de la recherche : contrôle, limites, journal, détection.
-- Renvoie {outcome, retry_after?, rows: [...], truncated}.
create function private.catalog_search_run(
  p_query text,
  p_brand_id uuid,
  p_display_id uuid,
  p_shop_id uuid,
  p_limit integer
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_shop uuid := private.catalog_caller_shop(p_display_id, p_shop_id);
  v_staff boolean := private.is_platform_staff();
  v_term text := left(private.compact_search_key(p_query), 60);
  s private.catalog_settings%rowtype;
  v_guard jsonb;
  v_limit integer;
  v_rows jsonb;
  v_count integer;
begin
  select * into s from private.catalog_settings where id;

  if char_length(v_term) < s.min_query_length then
    if not v_staff then
      perform private.catalog_refused(v_user, v_shop, 'search', nullif(v_term, ''), null, 'too_short');
    end if;
    return jsonb_build_object('outcome', 'too_short', 'rows', '[]'::jsonb, 'truncated', false);
  end if;

  if not v_staff then
    -- Une seule recherche à la fois par utilisateur : les compteurs restent exacts.
    perform pg_advisory_xact_lock(hashtextextended('gh-catalog:' || v_user::text, 0));
    v_guard := private.catalog_guard(v_user, v_shop);
    if v_guard ->> 'outcome' <> 'ok' then
      perform private.catalog_refused(v_user, v_shop, 'search', v_term, null, v_guard ->> 'outcome');
      return v_guard || jsonb_build_object('rows', '[]'::jsonb, 'truncated', false);
    end if;
  end if;

  v_limit := case
    when char_length(v_term) < 4 then s.short_query_results
    else s.max_results
  end;
  if p_limit is not null then
    v_limit := least(v_limit, greatest(p_limit, 1));
  end if;

  select coalesce(jsonb_agg(to_jsonb(r) - 'ordinality' order by r.ordinality), '[]'::jsonb), count(*)
  into v_rows, v_count
  from private.catalog_search_rows(v_term, p_brand_id, p_display_id, v_limit + 1) with ordinality r;

  if v_count > v_limit then
    v_rows := v_rows - v_limit;
  end if;

  insert into private.catalog_access_log (shop_id, user_id, kind, query_key, result_count, outcome)
  values (v_shop, v_user, 'search', v_term, least(v_count, v_limit), 'ok');

  if not v_staff then
    insert into private.catalog_reveals (user_id, device_model_id, revealed_on, shop_id)
    select distinct v_user, (e ->> 'device_model_id')::uuid, (now() at time zone 'Europe/Paris')::date, v_shop
    from jsonb_array_elements(v_rows) e
    on conflict do nothing;
    perform private.catalog_detect(v_user, v_shop);
  end if;

  return jsonb_build_object('outcome', 'ok', 'rows', v_rows, 'truncated', v_count > v_limit);
end;
$$;
revoke all on function private.catalog_search_run(text, uuid, uuid, uuid, integer) from public, anon, authenticated;

-- ─── 4. Points d'entrée pour l'app ───────────────────────────────────────────────────────────

-- Recherche protégée : modèle → case du présentoir, stock de la boutique. Jamais de code AI,
-- de nom fournisseur ni de motif d'anomalie. Au plus 25 lignes (10 pour une recherche courte).
create function public.catalog_search(
  p_query text,
  p_display_id uuid default null,
  p_brand_id uuid default null,
  p_shop_id uuid default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  v_result := private.catalog_search_run(p_query, p_brand_id, p_display_id, p_shop_id, null);
  return jsonb_build_object(
    'outcome', v_result -> 'outcome',
    'retry_after', v_result -> 'retry_after',
    'truncated', v_result -> 'truncated',
    'results', coalesce((
      select jsonb_agg(e - 'compatibility_status' - 'rank')
      from jsonb_array_elements(v_result -> 'rows') e
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.catalog_search(text, uuid, uuid, uuid) from public, anon;
grant execute on function public.catalog_search(text, uuid, uuid, uuid) to authenticated;

-- Ancienne recherche, conservée pour les versions de l'app déjà installées : mêmes colonnes,
-- mêmes contrôles que `catalog_search`, références internes masquées (code AI nul, nom
-- fournisseur remplacé par le nom affiché, aucun motif d'anomalie). Une recherche refusée
-- renvoie une liste vide.
create or replace function public.search_catalog(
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
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_result jsonb := private.catalog_search_run(p_query, p_brand_id, p_display_id, null, p_limit);
begin
  return query
  select
    (e ->> 'device_model_id')::uuid,
    e ->> 'model_name',
    e ->> 'model_name',
    e ->> 'region_variant',
    (e ->> 'brand_id')::uuid,
    e ->> 'brand_name',
    (e ->> 'product_id')::uuid,
    null::text,
    (e ->> 'product_status')::public.product_status,
    (e ->> 'slot_number')::integer,
    (e ->> 'compatibility_status')::public.compatibility_status,
    '{}'::text[],
    (e ->> 'stock_quantity')::integer,
    (e ->> 'alert_threshold')::integer,
    (e ->> 'rank')::integer
  from jsonb_array_elements(v_result -> 'rows') e;
end;
$$;
revoke all on function public.search_catalog(text, uuid, uuid, integer) from public, anon;
grant execute on function public.search_catalog(text, uuid, uuid, integer) to authenticated;

-- Fiche d'une case : prix, case, modèle principal. Les modèles compatibles avec la vitre (liste et
-- nombre) ne sont renvoyés qu'à l'équipe SNOWOLF ou à une boutique que SNOWOLF a autorisée ; pour
-- les autres, aucune compatibilité ne quitte le serveur (mode « none ») : la vérification d'un
-- modèle passe uniquement par la recherche. p_device_model_id est conservé pour compatibilité et
-- ignoré. Les informations de la case (prix, stock, vente) ne sont jamais bloquées : seule la
-- liste des compatibilités est soumise aux limites.
create function public.catalog_product(
  p_product_id uuid,
  p_display_id uuid default null,
  p_device_model_id uuid default null,
  p_shop_id uuid default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_shop uuid := private.catalog_caller_shop(p_display_id, p_shop_id);
  v_staff boolean := private.is_platform_staff();
  v_full boolean;
  v_mode text := 'none';
  v_outcome text := 'ok';
  v_retry integer;
  v_guard jsonb;
  v_product jsonb;
  v_models jsonb := '[]'::jsonb;
  v_total integer := null;
  v_layout uuid;
begin
  v_layout := coalesce(
    (select d.layout_id from public.displays d where d.id = p_display_id),
    (select l.id from public.display_layouts l where l.is_active order by l.created_at limit 1)
  );

  select jsonb_build_object(
    'id', p.id,
    'status', p.status,
    'supplier_main_model', p.supplier_main_model,
    'unit_price_cents', p.unit_price_cents,
    'recommended_retail_price_cents', p.recommended_retail_price_cents,
    'currency', p.currency,
    'prices_updated_at', p.prices_updated_at,
    'display_layout_slots', coalesce((
      select jsonb_agg(jsonb_build_object('slot_number', s.slot_number, 'label', s.label) order by s.slot_number)
      from public.display_layout_slots s
      where s.product_id = p.id and (v_layout is null or s.layout_id = v_layout)
    ), '[]'::jsonb)
  )
  into v_product
  from public.products p
  where p.id = p_product_id;

  if v_product is null then
    raise exception 'GH_PRODUCT_NOT_FOUND';
  end if;

  v_full := v_staff or coalesce((
    select p.full_compatibility_list from private.catalog_access_policies p
    where p.shop_id = v_shop and p.search_enabled
  ), false);

  if v_full then
    if not v_staff then
      perform pg_advisory_xact_lock(hashtextextended('gh-catalog:' || v_user::text, 0));
      v_guard := private.catalog_guard(v_user, v_shop);
      v_outcome := v_guard ->> 'outcome';
      v_retry := (v_guard ->> 'retry_after')::integer;
    end if;

    if v_outcome = 'ok' then
      v_mode := 'full';
      select coalesce(jsonb_agg(jsonb_build_object(
          'id', c.id,
          'status', c.status,
          'device_models', jsonb_build_object(
            'id', dm.id,
            'display_name', dm.display_name,
            'region_variant', dm.region_variant,
            'brands', case when b.id is null then null else jsonb_build_object('name', b.name) end
          )
        ) order by b.name, dm.display_name), '[]'::jsonb)
      into v_models
      from public.compatibilities c
      join public.device_models dm on dm.id = c.device_model_id
      left join public.brands b on b.id = dm.brand_id
      where c.product_id = p_product_id
        and c.status <> 'rejected';
      v_total := jsonb_array_length(v_models);

      insert into private.catalog_access_log (shop_id, user_id, kind, target_id, result_count, outcome)
      values (v_shop, v_user, 'product', p_product_id, jsonb_array_length(v_models), 'ok');

      if not v_staff then
        insert into private.catalog_reveals (user_id, device_model_id, revealed_on, shop_id)
        select distinct v_user, (e -> 'device_models' ->> 'id')::uuid,
               (now() at time zone 'Europe/Paris')::date, v_shop
        from jsonb_array_elements(v_models) e
        on conflict do nothing;
        perform private.catalog_detect(v_user, v_shop);
      end if;
    else
      perform private.catalog_refused(v_user, v_shop, 'product', null, p_product_id, v_outcome);
    end if;
  end if;

  return v_product || jsonb_build_object(
    'compatibilities', v_models,
    'compatible_total', v_total,
    'compatibility_mode', v_mode,
    'outcome', v_outcome,
    'retry_after', v_retry
  );
end;
$$;
revoke all on function public.catalog_product(uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.catalog_product(uuid, uuid, uuid, uuid) to authenticated;

-- ─── 5. Administration SNOWOLF ───────────────────────────────────────────────────────────────

-- Références du catalogue avec leurs codes internes (écran Prix).
create function public.admin_catalog_products()
returns table (
  id uuid,
  code text,
  status public.product_status,
  "position" integer,
  unit_price_cents integer,
  recommended_retail_price_cents integer,
  prices_updated_at timestamptz,
  supplier_ref_label text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_staff() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  return query
  select p.id, p.code, p.status, p.position, p.unit_price_cents,
         p.recommended_retail_price_cents, p.prices_updated_at, p.supplier_ref_label
  from public.products p
  order by p.position;
end;
$$;
revoke all on function public.admin_catalog_products() from public, anon;
grant execute on function public.admin_catalog_products() to authenticated;

-- Compatibilités à vérifier, avec code et nom fournisseur (écran Catalogue).
create function public.admin_flagged_compatibilities(p_limit integer default 300)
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
  return coalesce((
    select jsonb_agg(row_data order by sort_key)
    from (
      select
        coalesce(p.code, '') || dm.display_name as sort_key,
        jsonb_build_object(
          'id', c.id,
          'status', c.status,
          'flag_reasons', c.flag_reasons,
          'review_note', c.review_note,
          'products', jsonb_build_object('code', p.code),
          'device_models', jsonb_build_object(
            'display_name', dm.display_name,
            'supplier_name', dm.supplier_name,
            'brands', case when b.id is null then null else jsonb_build_object('name', b.name) end
          )
        ) as row_data
      from public.compatibilities c
      join public.products p on p.id = c.product_id
      join public.device_models dm on dm.id = c.device_model_id
      left join public.brands b on b.id = dm.brand_id
      where c.status = 'flagged'
      order by c.id
      limit least(greatest(coalesce(p_limit, 300), 1), 1000)
    ) t
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_flagged_compatibilities(integer) from public, anon;
grant execute on function public.admin_flagged_compatibilities(integer) to authenticated;

-- Tableau de protection : alertes, droits et activité par boutique.
create function public.admin_catalog_protection()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Europe/Paris')::date;
begin
  if not private.is_platform_staff() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'settings', (select to_jsonb(s) - 'id' from private.catalog_settings s where s.id),
    'alerts', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.open desc, t.created_at desc)
      from (
        select a.id, a.created_at, a.updated_at, a.shop_id, sh.name as shop_name,
               a.user_id, pr.full_name as user_name, a.reason, a.severity, a.details,
               a.blocked_until, a.blocked_until > now() as blocked,
               a.status, a.status = 'open' as open, a.resolved_at, a.resolution_note
        from private.catalog_alerts a
        left join public.shops sh on sh.id = a.shop_id
        left join public.profiles pr on pr.id = a.user_id
        order by (a.status = 'open') desc, a.created_at desc
        limit 100
      ) t
    ), '[]'::jsonb),
    'shops', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.name)
      from (
        select sh.id as shop_id, sh.name,
               coalesce(p.search_enabled, true) as search_enabled,
               coalesce(p.full_compatibility_list, false) as full_compatibility_list,
               coalesce(p.limit_factor, 1) as limit_factor,
               p.exempt_until, p.note,
               (select count(*) from private.catalog_access_log l
                 where l.shop_id = sh.id and l.outcome = 'ok'
                   and l.created_at > now() - interval '7 days') as searches_7d,
               (select count(distinct r.device_model_id) from private.catalog_reveals r
                 where r.shop_id = sh.id and r.revealed_on > v_today - 7) as models_7d,
               (select count(distinct r.device_model_id) from private.catalog_reveals r
                 where r.shop_id = sh.id and r.revealed_on > v_today - 30) as models_30d,
               (select count(*) from private.catalog_alerts a
                 where a.shop_id = sh.id and a.status = 'open') as alerts_open
        from public.shops sh
        left join private.catalog_access_policies p on p.shop_id = sh.id
      ) t
    ), '[]'::jsonb),
    'models_total', (select count(*) from public.device_models)
  );
end;
$$;
revoke all on function public.admin_catalog_protection() from public, anon;
grant execute on function public.admin_catalog_protection() to authenticated;

-- Droits d'une boutique sur le catalogue (administrateur SNOWOLF uniquement).
create function public.admin_set_catalog_access(
  p_shop_id uuid,
  p_search_enabled boolean,
  p_full_compatibility_list boolean,
  p_limit_factor numeric default 1,
  p_exempt_hours integer default null,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if not exists (select 1 from public.shops s where s.id = p_shop_id) then
    raise exception 'GH_SHOP_NOT_FOUND';
  end if;
  if p_limit_factor is null or p_limit_factor not between 0.1 and 50 then
    raise exception 'GH_INVALID_LIMIT';
  end if;
  if p_exempt_hours is not null and p_exempt_hours not between 0 and 720 then
    raise exception 'GH_INVALID_LIMIT';
  end if;

  insert into private.catalog_access_policies as cap (
    shop_id, search_enabled, full_compatibility_list, limit_factor, exempt_until, note, updated_at, updated_by
  )
  values (
    p_shop_id, coalesce(p_search_enabled, true), coalesce(p_full_compatibility_list, false),
    p_limit_factor,
    case when coalesce(p_exempt_hours, 0) > 0 then now() + make_interval(hours => p_exempt_hours) end,
    nullif(btrim(left(p_note, 500)), ''), now(), (select auth.uid())
  )
  on conflict (shop_id) do update
  set search_enabled = excluded.search_enabled,
      full_compatibility_list = excluded.full_compatibility_list,
      limit_factor = excluded.limit_factor,
      exempt_until = case
        when p_exempt_hours is null then cap.exempt_until
        else excluded.exempt_until
      end,
      note = excluded.note,
      updated_at = now(),
      updated_by = excluded.updated_by;

  -- Journal d'audit sans boutique : la boutique ne voit pas ses propres réglages de surveillance.
  perform private.log_audit(
    null, 'catalog_access.update', 'shop', p_shop_id::text,
    jsonb_build_object(
      'search_enabled', coalesce(p_search_enabled, true),
      'full_compatibility_list', coalesce(p_full_compatibility_list, false),
      'limit_factor', p_limit_factor,
      'exempt_hours', p_exempt_hours
    )
  );
end;
$$;
revoke all on function public.admin_set_catalog_access(uuid, boolean, boolean, numeric, integer, text) from public, anon;
grant execute on function public.admin_set_catalog_access(uuid, boolean, boolean, numeric, integer, text) to authenticated;

-- Clôture d'une alerte (lève le blocage associé).
create function public.admin_resolve_catalog_alert(p_alert_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_staff() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  update private.catalog_alerts a
  set status = 'resolved',
      resolved_at = now(),
      resolved_by = (select auth.uid()),
      resolution_note = nullif(btrim(left(p_note, 500)), ''),
      updated_at = now()
  where a.id = p_alert_id and a.status = 'open';
  if not found then
    raise exception 'GH_ALERT_NOT_FOUND';
  end if;
  perform private.log_audit(null, 'catalog_alert.resolve', 'catalog_alert', p_alert_id::text, '{}'::jsonb);
end;
$$;
revoke all on function public.admin_resolve_catalog_alert(uuid, text) from public, anon;
grant execute on function public.admin_resolve_catalog_alert(uuid, text) to authenticated;

-- Identifie l'origine d'une capture : le filigrane affiché par l'app est « bbbb·uuuu »
-- (4 premiers caractères de l'identifiant boutique, puis de l'identifiant utilisateur).
create function public.admin_identify_trace(p_trace text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_hex text := lower(regexp_replace(coalesce(p_trace, ''), '[^0-9a-fA-F]', '', 'g'));
  v_shop text;
  v_user text;
begin
  if not private.is_platform_staff() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if char_length(v_hex) < 4 then
    raise exception 'GH_INVALID_TRACE';
  end if;
  v_shop := left(v_hex, 4);
  v_user := nullif(substr(v_hex, 5, 4), '');
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'shop_id', sh.id,
      'shop_name', sh.name,
      'members', coalesce((
        select jsonb_agg(jsonb_build_object(
          'user_id', m.user_id, 'name', pr.full_name, 'role', m.role, 'status', m.status
        ) order by pr.full_name)
        from public.shop_members m
        left join public.profiles pr on pr.id = m.user_id
        where m.shop_id = sh.id
          and (v_user is null or left(replace(m.user_id::text, '-', ''), 4) = v_user)
      ), '[]'::jsonb)
    ) order by sh.name)
    from public.shops sh
    where left(replace(sh.id::text, '-', ''), 4) = v_shop
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.admin_identify_trace(text) from public, anon;
grant execute on function public.admin_identify_trace(text) to authenticated;

-- Vue d'ensemble : nombre d'alertes d'extraction ouvertes.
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
    'products_unpriced', (select count(*) from public.products where status = 'active' and unit_price_cents is null),
    'catalog_alerts_open', (select count(*) from private.catalog_alerts where status = 'open'),
    'catalog_blocks_active', (
      select count(*) from private.catalog_alerts where status = 'open' and blocked_until > now()
    )
  );
end;
$$;
