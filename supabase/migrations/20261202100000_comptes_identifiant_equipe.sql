-- ═════════════════════════════════════════════════════════════════════════
-- GlassHub — Migration 10 : connexion par identifiant, équipe, prix boutique, temps réel
--   • Comptes à IDENTIFIANT + CODE PROVISOIRE (aucun e-mail nécessaire) : créés par SNOWOLF
--     pour le propriétaire (remis avec la livraison) ou par un réparateur pour un collègue.
--   • Première connexion obligatoire : nouveau mot de passe (vérifié côté serveur : le code
--     provisoire ne fonctionne plus) et adresse e-mail de contact.
--   • Nouveau code provisoire en cas d'oubli (propriétaire pour son équipe, SNOWOLF pour tous).
--   • Prix de vente propre à chaque boutique (fixé par le propriétaire).
--   • Stock diffusé en temps réel aux téléphones de la boutique (RLS appliquée).
--   Aucune donnée existante n'est modifiée ni supprimée.
-- ═════════════════════════════════════════════════════════════════════════

-- ═══ Identifiants de connexion ═══════════════════════════════════════════
-- L'adresse technique de connexion est dérivée de l'identifiant (domaine réservé « .invalid » :
-- aucun e-mail n'y est jamais envoyé). L'adresse e-mail réelle est saisie à la première connexion.
create function private.login_email(p_login_id text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(p_login_id) || '@id.glasshub.invalid';
$$;

create table public.account_logins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  login_id text not null unique check (login_id ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  must_change_password boolean not null default true,
  -- Empreinte du code provisoire : permet de vérifier qu'il a bien été remplacé. Jamais lisible.
  temp_password_hash text,
  temp_expires_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.account_logins is
  'Comptes à identifiant : code provisoire à usage unique, changement de mot de passe obligatoire à la première connexion.';
create trigger account_logins_updated_at before update on public.account_logins
  for each row execute function private.set_updated_at();

alter table public.account_logins enable row level security;
revoke all on public.account_logins from anon, authenticated;
-- L'empreinte du code n'est jamais exposée : seules ces colonnes sont lisibles.
grant select (user_id, login_id, must_change_password, temp_expires_at, created_at)
  on public.account_logins to authenticated;
create policy account_logins_select on public.account_logins for select to authenticated
  using (
    user_id = (select auth.uid())
    or user_id in (select private.colleague_ids())
    or (select private.is_platform_staff())
  );

-- Profil : l'adresse technique n'est pas une adresse de contact (elle reste vide jusqu'à la
-- première connexion, où le réparateur saisit son adresse e-mail).
create or replace function private.handle_auth_user_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    case when lower(new.email) like '%@id.glasshub.invalid' then null else lower(new.email) end,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
  )
  on conflict (id) do update
    set email = case when lower(excluded.email) like '%@id.glasshub.invalid'
                     then public.profiles.email else excluded.email end;
  return new;
end;
$$;

-- Code provisoire : 8 caractères sans ambiguïté (pas de 0/O ni de 1/I/L), 40 bits d'aléa.
create function private.generate_temp_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea := extensions.gen_random_bytes(8);
  v_code text := '';
begin
  for i in 0..7 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 31) + 1, 1);
  end loop;
  return v_code;
end;
$$;

-- Identifiant lisible : prénom ou nom de boutique simplifié + 4 chiffres (ex. « julien-4821 »).
create function private.generate_login_id(p_base text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_base text;
  v_candidate text;
begin
  v_base := lower(translate(coalesce(p_base, ''),
    'àâäáãåçéèêëíìîïñóòôöõúùûüýÿÀÂÄÁÃÅÇÉÈÊËÍÌÎÏÑÓÒÔÖÕÚÙÛÜÝ',
    'aaaaaaceeeeiiiinooooouuuuyyAAAAAACEEEEIIIINOOOOOUUUUY'));
  v_base := trim(both '-' from regexp_replace(v_base, '[^a-z0-9]+', '-', 'g'));
  v_base := left(split_part(v_base, '-', 1), 16);
  if char_length(v_base) < 2 then
    v_base := 'gh';
  end if;
  for attempt in 1..50 loop
    v_candidate := v_base || '-' || lpad(((get_byte(extensions.gen_random_bytes(2), 0) * 256
      + get_byte(extensions.gen_random_bytes(2), 1)) % 10000)::text, 4, '0');
    if not exists (select 1 from public.account_logins where login_id = v_candidate) then
      return v_candidate;
    end if;
  end loop;
  raise exception 'GH_LOGIN_ID_UNAVAILABLE';
end;
$$;

-- Crée le compte de connexion (identifiant + code provisoire valable 7 jours).
-- Le code n'est renvoyé qu'une fois ; seule son empreinte est conservée.
create function private.create_login_account(p_full_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := gen_random_uuid();
  v_login text := private.generate_login_id(p_full_name);
  v_code text := private.generate_temp_code();
  v_email text;
  v_hash text;
  v_expires timestamptz := now() + interval '7 days';
begin
  v_email := private.login_email(v_login);
  v_hash := extensions.crypt(v_code, extensions.gen_salt('bf'));
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', v_user, 'authenticated', 'authenticated', v_email, v_hash, now(),
    '{"provider": "email", "providers": ["email"]}'::jsonb,
    jsonb_build_object('full_name', nullif(trim(p_full_name), '')), now(), now(),
    '', '', '', '', '', '', '', ''
  );
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_user::text, v_user,
    jsonb_build_object('sub', v_user::text, 'email', v_email, 'email_verified', true),
    'email', null, now(), now());
  insert into public.account_logins (user_id, login_id, must_change_password, temp_password_hash, temp_expires_at, created_by)
  values (v_user, v_login, true, v_hash, v_expires, (select auth.uid()));
  return jsonb_build_object('user_id', v_user, 'login_id', v_login, 'code', v_code, 'expires_at', v_expires);
end;
$$;

-- ═══ Permissions : tout membre peut inviter un collègue ; le propriétaire fixe les prix ═══
create or replace function private.role_has_permission(p_role public.shop_role, p_permission text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_permission
    when 'catalog.read'     then true
    when 'stock.read'       then true
    when 'sale.declare'     then true
    when 'team.invite'      then true
    when 'stock.adjust'     then p_role in ('admin', 'manager')
    when 'stock.thresholds' then p_role in ('admin', 'manager')
    when 'order.manage'     then p_role in ('admin', 'manager')
    when 'team.manage'      then p_role = 'admin'
    when 'shop.manage'      then p_role = 'admin'
    when 'price.manage'     then p_role = 'admin'
    when 'activity.read'    then p_role = 'admin'
    else false
  end;
$$;

-- ═══ Création d'une boutique et du compte de son propriétaire (SNOWOLF) ═══
create function public.admin_create_shop_account(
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
  returning id into v_shop_id;
  v_account := private.create_login_account(p_owner_name);
  insert into public.shop_members (shop_id, user_id, role, is_owner, invited_by, joined_at)
  values (v_shop_id, (v_account ->> 'user_id')::uuid, 'admin', true, (select auth.uid()), now());
  perform private.log_audit(v_shop_id, 'shop.created', 'shop', v_shop_id::text,
    jsonb_build_object('login_id', v_account ->> 'login_id'));
  return jsonb_build_object('shop_id', v_shop_id, 'login_id', v_account ->> 'login_id',
    'code', v_account ->> 'code', 'expires_at', v_account ->> 'expires_at');
end;
$$;

-- ═══ Inviter un collègue : il rejoint la boutique existante avec son propre compte ═══
create function public.invite_colleague(p_shop_id uuid, p_full_name text)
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
  -- Garde-fou : pas plus de 10 invitations en attente par boutique.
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
  return jsonb_build_object('member_id', v_member_id, 'login_id', v_account ->> 'login_id',
    'code', v_account ->> 'code', 'expires_at', v_account ->> 'expires_at');
end;
$$;

-- ═══ Nouveau code provisoire (oubli du mot de passe, code expiré ou perdu) ═══
-- Invitation pas encore utilisée : tout membre autorisé à inviter peut la renouveler.
-- Compte déjà activé : le propriétaire de la boutique, ou SNOWOLF (compte du propriétaire).
-- Toutes les sessions du compte sont fermées.
create function public.renew_member_code(p_member_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.shop_members;
  v_login public.account_logins;
  v_code text := private.generate_temp_code();
  v_hash text;
  v_expires timestamptz := now() + interval '7 days';
begin
  select * into v_member from public.shop_members where id = p_member_id;
  if not found then
    raise exception 'GH_NOT_FOUND';
  end if;
  select * into v_login from public.account_logins where user_id = v_member.user_id for update;
  if not found then
    raise exception 'GH_NO_LOGIN_ACCOUNT';
  end if;
  if exists (select 1 from public.platform_admins where user_id = v_member.user_id) then
    raise exception 'GH_ACCOUNT_PROTECTED';
  end if;
  if not (
    private.is_platform_admin()
    or (v_login.must_change_password and private.has_shop_permission(v_member.shop_id, 'team.invite'))
    or (not v_member.is_owner and private.has_shop_permission(v_member.shop_id, 'team.manage'))
  ) then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  v_hash := extensions.crypt(v_code, extensions.gen_salt('bf'));
  update auth.users set encrypted_password = v_hash, updated_at = now() where id = v_member.user_id;
  delete from auth.sessions where user_id = v_member.user_id;
  update public.account_logins
  set must_change_password = true, temp_password_hash = v_hash, temp_expires_at = v_expires
  where user_id = v_member.user_id;
  perform private.log_audit(v_member.shop_id, 'member.code_renewed', 'member', p_member_id::text,
    jsonb_build_object('login_id', v_login.login_id));
  return jsonb_build_object('login_id', v_login.login_id, 'code', v_code, 'expires_at', v_expires);
end;
$$;

-- ═══ Première connexion : mot de passe remplacé + adresse e-mail ═══════════
-- Le mot de passe est changé par le service d'authentification (règles de robustesse appliquées) ;
-- cette fonction vérifie qu'il ne s'agit plus du code provisoire, puis enregistre l'adresse e-mail.
create function public.complete_first_login(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_login public.account_logins;
  v_email text := lower(trim(p_email));
  v_current_hash text;
begin
  select * into v_login from public.account_logins where user_id = (select auth.uid()) for update;
  if not found or not v_login.must_change_password then
    raise exception 'GH_NOT_REQUIRED';
  end if;
  if v_login.temp_expires_at < now() then
    raise exception 'GH_CODE_EXPIRED';
  end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or char_length(v_email) > 254
     or v_email like '%@id.glasshub.invalid' then
    raise exception 'GH_INVALID_EMAIL';
  end if;
  select encrypted_password into v_current_hash from auth.users where id = (select auth.uid());
  if v_current_hash is not distinct from v_login.temp_password_hash then
    raise exception 'GH_PASSWORD_NOT_CHANGED';
  end if;
  update public.profiles set email = v_email where id = (select auth.uid());
  update public.account_logins
  set must_change_password = false, temp_password_hash = null, temp_expires_at = null
  where user_id = (select auth.uid());
  perform private.log_audit(null, 'account.activated', 'account', (select auth.uid())::text, '{}'::jsonb);
end;
$$;

-- ═══ Prix de vente propre à chaque boutique ════════════════════════════════
create table public.shop_prices (
  shop_id uuid not null references public.shops (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  price_cents integer not null check (price_cents between 0 and 100000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  primary key (shop_id, product_id)
);
comment on table public.shop_prices is 'Prix de vente TTC fixé par la boutique (centimes). Absent = non fixé.';
alter table public.shop_prices enable row level security;
revoke all on public.shop_prices from anon, authenticated;
grant select on public.shop_prices to authenticated;
create policy shop_prices_select on public.shop_prices for select to authenticated
  using (
    shop_id in (select private.shops_with_permission('catalog.read'))
    or (select private.is_platform_staff())
  );

create function public.set_shop_price(p_shop_id uuid, p_product_id uuid, p_price_cents integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_shop_permission(p_shop_id, 'price.manage') then
    raise exception 'GH_FORBIDDEN' using errcode = '42501';
  end if;
  if p_price_cents is not null and p_price_cents not between 0 and 100000 then
    raise exception 'GH_INVALID_PRICE';
  end if;
  if not exists (select 1 from public.products where id = p_product_id) then
    raise exception 'GH_NOT_FOUND';
  end if;
  if p_price_cents is null then
    delete from public.shop_prices where shop_id = p_shop_id and product_id = p_product_id;
  else
    insert into public.shop_prices (shop_id, product_id, price_cents, updated_by)
    values (p_shop_id, p_product_id, p_price_cents, (select auth.uid()))
    on conflict (shop_id, product_id) do update
      set price_cents = excluded.price_cents, updated_at = now(), updated_by = excluded.updated_by;
  end if;
  perform private.log_audit(p_shop_id, 'shop.price_updated', 'product', p_product_id::text,
    jsonb_build_object('price_cents', p_price_cents));
end;
$$;

-- ═══ Contexte : identifiant et état de la première connexion ═══════════════
create or replace function public.get_my_context()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', (select auth.uid()),
    'profile', (
      select jsonb_build_object('email', p.email, 'full_name', p.full_name, 'phone', p.phone)
      from public.profiles p where p.id = (select auth.uid())
    ),
    'account', (
      select jsonb_build_object(
        'login_id', l.login_id,
        'must_change_password', l.must_change_password,
        'code_expired', l.must_change_password and l.temp_expires_at < now())
      from public.account_logins l where l.user_id = (select auth.uid())
    ),
    'platform_role', (
      select pa.role from public.platform_admins pa
      where pa.user_id = (select auth.uid()) and pa.is_active
    ),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
        'shop_id', s.id,
        'shop_name', s.name,
        'shop_status', s.status,
        'role', m.role,
        'is_owner', m.is_owner,
        'permissions', (
          select coalesce(jsonb_agg(perm), '[]'::jsonb)
          from unnest(array['catalog.read', 'stock.read', 'sale.declare', 'stock.adjust',
            'stock.thresholds', 'order.manage', 'team.invite', 'team.manage', 'shop.manage',
            'price.manage', 'activity.read']) as perm
          where private.role_has_permission(m.role, perm)
        ),
        'displays', coalesce((
          select jsonb_agg(jsonb_build_object('id', d.id, 'code', d.code, 'name', d.name, 'status', d.status)
            order by d.code)
          from public.displays d
          where d.shop_id = s.id and d.status in ('assigned', 'active')
        ), '[]'::jsonb)
      ) order by s.name)
      from public.shop_members m
      join public.shops s on s.id = m.shop_id
      where m.user_id = (select auth.uid()) and m.status = 'active' and s.status <> 'suspended'
    ), '[]'::jsonb)
  );
$$;

-- ═══ Temps réel : quantités diffusées aux membres de la boutique (RLS appliquée) ═══
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stock_levels') then
    alter publication supabase_realtime add table public.stock_levels;
  end if;
end;
$$;

-- ═══ Droits ═══════════════════════════════════════════════════════════════
revoke all on function public.admin_create_shop_account(text, text, text) from public, anon;
revoke all on function public.invite_colleague(uuid, text) from public, anon;
revoke all on function public.renew_member_code(uuid) from public, anon;
revoke all on function public.complete_first_login(text) from public, anon;
revoke all on function public.set_shop_price(uuid, uuid, integer) from public, anon;
grant execute on function public.admin_create_shop_account(text, text, text) to authenticated;
grant execute on function public.invite_colleague(uuid, text) to authenticated;
grant execute on function public.renew_member_code(uuid) to authenticated;
grant execute on function public.complete_first_login(text) to authenticated;
grant execute on function public.set_shop_price(uuid, uuid, integer) to authenticated;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_platform_staff() to authenticated;
grant execute on function private.is_platform_admin() to authenticated;
grant execute on function private.shops_with_permission(text) to authenticated;
grant execute on function private.has_catalog_access() to authenticated;
grant execute on function private.colleague_ids() to authenticated;
grant execute on function private.compact_search_key(text) to authenticated;
