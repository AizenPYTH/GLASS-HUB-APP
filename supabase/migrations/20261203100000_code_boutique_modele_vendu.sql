-- ═══════════════════════════════════════════════════════════════════════════
-- 1. Code boutique : QR commun → « Code boutique » → activation ou connexion.
-- 2. Modèle vendu : le modèle cherché puis vendu est rattaché à la vente.
-- Aucune donnée existante n'est modifiée : nouvelles colonnes / tables, codes générés pour les
-- boutiques existantes (nouvelle colonne), fonctions ajoutées ou remplacées.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══ 1. Code boutique ═══════════════════════════════════════════════════════
-- Format « K7P4-M2QX » : 8 caractères sans ambiguïté (ni O/0, ni I/1/L). Il n'est pas secret
-- (imprimé sur la fiche de livraison, partagé aux collègues) : il ne donne accès à rien seul.
create function private.generate_shop_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_code text;
begin
  loop
    v_code := private.generate_temp_code();
    v_code := substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4);
    exit when not exists (select 1 from public.shops where shop_code = v_code);
  end loop;
  return v_code;
end;
$$;

alter table public.shops add column shop_code text unique
  check (shop_code ~ '^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$');

-- Boutiques existantes : un code chacune (nouvelle colonne, rien d'autre n'est modifié).
do $$
declare
  v_shop record;
begin
  for v_shop in select id from public.shops where shop_code is null loop
    update public.shops set shop_code = private.generate_shop_code() where id = v_shop.id;
  end loop;
end;
$$;

alter table public.shops alter column shop_code set not null;
-- Valeur provisoire, toujours remplacée à l'insertion par le déclencheur ci-dessous.
alter table public.shops alter column shop_code set default 'AAAA-AAAA';

create function private.set_shop_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.shop_code := private.generate_shop_code();
  elsif new.shop_code is distinct from old.shop_code then
    raise exception 'GH_SHOP_CODE_IMMUTABLE';
  end if;
  return new;
end;
$$;

create trigger shops_set_code before insert or update of shop_code on public.shops
  for each row execute function private.set_shop_code();

/** Saisie libre (« k7p4 m2qx », « K7P4M2QX ») → « K7P4-M2QX », ou null si le format est faux. */
create function private.normalize_shop_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when v ~ '^[A-Z0-9]{8}$' then substr(v, 1, 4) || '-' || substr(v, 5, 4)
    else null
  end
  from (select upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g')) as v) s;
$$;

-- Reconnaissance de la boutique (avant connexion) : nom et ville seulement, rien d'autre.
create function public.find_shop(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('name', s.name, 'city', s.city, 'shop_code', s.shop_code)
  from public.shops s
  where s.shop_code = private.normalize_shop_code(p_code)
    and s.status <> 'suspended';
$$;

-- Activation : code boutique + code d'activation (sans identifiant). Renvoie l'identifiant du
-- compte en attente (null si le code est faux), pour se connecter avec ce code puis choisir son
-- mot de passe.
-- Garde-fou : 10 essais manqués par boutique et par quart d'heure.
create table private.activation_attempts (
  shop_id uuid not null references public.shops (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index activation_attempts_idx on private.activation_attempts (shop_id, attempted_at desc);

create function public.resolve_activation(p_shop_code text, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'));
  v_login text;
begin
  select id into v_shop_id from public.shops
  where shop_code = private.normalize_shop_code(p_shop_code) and status <> 'suspended';
  if v_shop_id is null then
    raise exception 'GH_SHOP_NOT_FOUND';
  end if;
  if (select count(*) from private.activation_attempts
      where shop_id = v_shop_id and attempted_at > now() - interval '15 minutes') >= 10 then
    raise exception 'GH_TOO_MANY_ATTEMPTS';
  end if;
  if v_code ~ '^[A-Z0-9]{8}$' then
    select l.login_id into v_login
    from public.account_logins l
    join public.shop_members m on m.user_id = l.user_id
    where m.shop_id = v_shop_id and m.status = 'active'
      and l.must_change_password and l.temp_password_hash is not null
      and l.temp_password_hash = extensions.crypt(v_code, l.temp_password_hash)
    limit 1;
  end if;
  -- Code faux : l'essai est compté et rien n'est renvoyé (une exception annulerait le comptage).
  if v_login is null then
    insert into private.activation_attempts (shop_id) values (v_shop_id);
  end if;
  return v_login;
end;
$$;

-- Les fiches (création de boutique, invitation, nouveau code) indiquent le code boutique.
create or replace function public.admin_create_shop_account(
  p_shop_name text,
  p_owner_name text,
  p_city text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_shop_code text;
  v_account jsonb;
begin
  if not private.is_platform_admin() then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_shop_name, ''))) not between 2 and 120
     or char_length(trim(coalesce(p_owner_name, ''))) not between 2 and 80 then
    raise exception 'GH_INVALID_INPUT';
  end if;
  insert into public.shops (name, city, status, created_by)
  values (trim(p_shop_name), nullif(trim(p_city), ''), 'active', (select auth.uid()))
  returning id, shop_code into v_shop_id, v_shop_code;
  v_account := private.create_login_account(p_owner_name);
  insert into public.shop_members (shop_id, user_id, role, is_owner, invited_by, joined_at)
  values (v_shop_id, (v_account ->> 'user_id')::uuid, 'admin', true, (select auth.uid()), now());
  perform private.log_audit(v_shop_id, 'shop.created', 'shop', v_shop_id::text,
    jsonb_build_object('login_id', v_account ->> 'login_id'));
  return jsonb_build_object('shop_id', v_shop_id, 'shop_code', v_shop_code,
    'login_id', v_account ->> 'login_id',
    'code', v_account ->> 'code', 'expires_at', v_account ->> 'expires_at');
end;
$$;

create or replace function public.invite_colleague(p_shop_id uuid, p_full_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account jsonb;
  v_member_id uuid;
  v_pending integer;
begin
  if not private.has_shop_permission(p_shop_id, 'team.invite') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_full_name, ''))) not between 2 and 80 then
    raise exception 'GH_INVALID_INPUT';
  end if;
  select count(*) into v_pending
  from public.shop_members m join public.account_logins l on l.user_id = m.user_id
  where m.shop_id = p_shop_id and m.status = 'active' and l.must_change_password;
  if v_pending >= 10 then
    raise exception 'GH_TOO_MANY_PENDING_INVITES';
  end if;
  v_account := private.create_login_account(p_full_name);
  insert into public.shop_members (shop_id, user_id, role, is_owner, invited_by, joined_at)
  values (p_shop_id, (v_account ->> 'user_id')::uuid, 'manager', false, (select auth.uid()), now())
  returning id into v_member_id;
  perform private.log_audit(p_shop_id, 'member.invited', 'member', v_member_id::text,
    jsonb_build_object('login_id', v_account ->> 'login_id'));
  return jsonb_build_object('member_id', v_member_id,
    'shop_code', (select shop_code from public.shops where id = p_shop_id),
    'login_id', v_account ->> 'login_id',
    'code', v_account ->> 'code', 'expires_at', v_account ->> 'expires_at');
end;
$$;

-- ═══ 2. Modèle vendu ════════════════════════════════════════════════════════
-- Le registre des mouvements reste immuable et inchangé : le modèle est rattaché à part.
create table public.sale_models (
  movement_id bigint primary key references public.stock_movements (id) on delete restrict,
  shop_id uuid not null references public.shops (id) on delete restrict,
  device_model_id uuid not null references public.device_models (id) on delete restrict
);
create index sale_models_shop_idx on public.sale_models (shop_id);
create trigger sale_models_immutable before update or delete on public.sale_models
  for each row execute function private.forbid_change();

alter table public.sale_models enable row level security;
revoke all on public.sale_models from anon, authenticated;
grant select on public.sale_models to authenticated;
create policy sale_models_select on public.sale_models for select to authenticated
  using (
    shop_id in (select private.shops_with_permission('stock.read'))
    or (select private.is_platform_staff())
  );

-- Même vente qu'avant ; modèle facultatif, retenu seulement s'il est compatible avec la référence.
drop function public.record_sale(uuid, uuid, integer, uuid);
create function public.record_sale(
  p_display_id uuid,
  p_product_id uuid,
  p_quantity integer default 1,
  p_client_request_id uuid default null,
  p_device_model_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
  v_result jsonb;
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
  v_result := private.apply_stock_movement(
    p_display_id, p_product_id, 'sale', -p_quantity, null, null, p_client_request_id
  );
  if p_device_model_id is not null
     and not coalesce((v_result ->> 'duplicate')::boolean, false)
     and exists (
       select 1 from public.compatibilities c
       where c.product_id = p_product_id and c.device_model_id = p_device_model_id
     ) then
    insert into public.sale_models (movement_id, shop_id, device_model_id)
    values ((v_result ->> 'movement_id')::bigint, v_shop_id, p_device_model_id)
    on conflict (movement_id) do nothing;
  end if;
  return v_result;
end;
$$;

-- ═══ Droits ═════════════════════════════════════════════════════════════════
revoke all on function public.find_shop(text) from public;
revoke all on function public.resolve_activation(text, text) from public;
revoke all on function public.record_sale(uuid, uuid, integer, uuid, uuid) from public, anon;
grant execute on function public.find_shop(text) to anon, authenticated;
grant execute on function public.resolve_activation(text, text) to anon, authenticated;
grant execute on function public.record_sale(uuid, uuid, integer, uuid, uuid) to authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_platform_staff() to authenticated;
grant execute on function private.is_platform_admin() to authenticated;
grant execute on function private.shops_with_permission(text) to authenticated;
grant execute on function private.has_catalog_access() to authenticated;
grant execute on function private.colleague_ids() to authenticated;
grant execute on function private.compact_search_key(text) to authenticated;
