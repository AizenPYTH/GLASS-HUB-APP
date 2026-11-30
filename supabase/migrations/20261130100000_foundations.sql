-- ═════════════════════════════════════════════════════════════════════════
-- GlassHub — Migration 1 : fondations
--   Schéma privé, types, administrateurs SNOWOLF, profils, boutiques,
--   membres, invitations et moteur de permissions (vérifié côté serveur).
-- ═════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Schéma privé : fonctions internes, jamais exposées par l'API REST.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ─── Types ───────────────────────────────────────────────────────────────
create type public.shop_role as enum ('admin', 'manager', 'employee');
comment on type public.shop_role is
  'Rôle dans une boutique : admin = Administrateur, manager = Responsable, employee = Employé.';

create type public.member_status as enum ('active', 'disabled');
create type public.shop_status as enum ('provisioned', 'active', 'suspended');
comment on type public.shop_status is
  'provisioned = préparée par SNOWOLF (propriétaire pas encore activé), active, suspended = accès coupé.';

create type public.platform_role as enum ('admin', 'support');
comment on type public.platform_role is
  'Équipe SNOWOLF : admin = lecture/écriture sur toute la plateforme, support = lecture seule.';

-- ─── Utilitaires ─────────────────────────────────────────────────────────
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Jeton aléatoire non devinable (144 bits, 24 caractères, compatible URL).
create function private.generate_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_');
$$;

-- Clé de recherche compacte : NFKC, majuscules, sans espaces ni ponctuation.
-- Doit rester identique à `compactSearchKey` (src/features/catalog/search-key.ts).
create function private.compact_search_key(p_value text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select translate(
    regexp_replace(upper(normalize(coalesce(p_value, ''), NFKC)), '[[:space:]]+', '', 'g'),
    '-_/\().,;:''’"【】[]',
    ''
  );
$$;

-- ─── Équipe SNOWOLF ──────────────────────────────────────────────────────
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.platform_role not null default 'admin',
  is_active boolean not null default true,
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now()
);
comment on table public.platform_admins is
  'Membres de l''équipe SNOWOLF. Le premier administrateur est ajouté manuellement en SQL (voir docs/supabase.md).';

create function private.is_platform_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid()) and pa.is_active
  );
$$;

create function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins pa
    where pa.user_id = (select auth.uid()) and pa.is_active and pa.role = 'admin'
  );
$$;

-- ─── Profils ─────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text check (char_length(full_name) <= 120),
  phone text check (char_length(phone) <= 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create function private.handle_auth_user_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    lower(new.email),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
  )
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_auth_user_change();
create trigger on_auth_user_email_updated after update of email on auth.users
  for each row execute function private.handle_auth_user_change();

-- ─── Boutiques ───────────────────────────────────────────────────────────
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  legal_name text check (char_length(legal_name) <= 160),
  siret text check (siret ~ '^[0-9]{14}$'),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 30),
  address_line1 text check (char_length(address_line1) <= 160),
  address_line2 text check (char_length(address_line2) <= 160),
  postal_code text check (char_length(postal_code) <= 12),
  city text check (char_length(city) <= 80),
  country_code text not null default 'FR' check (country_code ~ '^[A-Z]{2}$'),
  status public.shop_status not null default 'provisioned',
  activated_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger shops_updated_at before update on public.shops
  for each row execute function private.set_updated_at();

create table public.shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.shop_role not null,
  is_owner boolean not null default false,
  status public.member_status not null default 'active',
  invited_by uuid references auth.users (id) on delete set null,
  joined_at timestamptz not null default now(),
  disabled_at timestamptz,
  disabled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (shop_id, user_id),
  constraint owner_is_admin check (not is_owner or role = 'admin')
);
create unique index shop_members_one_owner on public.shop_members (shop_id) where is_owner;
create index shop_members_user_idx on public.shop_members (user_id);
create trigger shop_members_updated_at before update on public.shop_members
  for each row execute function private.set_updated_at();

create table public.shop_invitations (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  email text not null check (email = lower(trim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  role public.shop_role not null,
  is_owner boolean not null default false,
  invited_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default (now() + interval '14 days'),
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  constraint invitation_owner_is_admin check (not is_owner or role = 'admin')
);
create unique index shop_invitations_pending_unique on public.shop_invitations (shop_id, email)
  where accepted_at is null and revoked_at is null;

-- ─── Moteur de permissions ───────────────────────────────────────────────
-- Source unique de vérité des droits par rôle (miroir côté app : src/features/auth/permissions.ts).
create function private.role_has_permission(p_role public.shop_role, p_permission text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_permission
    when 'catalog.read'     then true
    when 'stock.read'       then true
    when 'sale.declare'     then true
    when 'stock.adjust'     then p_role in ('admin', 'manager')
    when 'stock.thresholds' then p_role in ('admin', 'manager')
    when 'order.manage'     then p_role in ('admin', 'manager')
    when 'team.manage'      then p_role = 'admin'
    when 'shop.manage'      then p_role = 'admin'
    when 'activity.read'    then p_role = 'admin'
    else false
  end;
$$;

-- Boutiques où l'utilisateur courant détient la permission (membre actif, boutique non suspendue).
create function private.shops_with_permission(p_permission text)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.shop_id
  from public.shop_members m
  join public.shops s on s.id = m.shop_id
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    and s.status <> 'suspended'
    and private.role_has_permission(m.role, p_permission);
$$;

-- Vérification pour les écritures : membre autorisé OU administrateur SNOWOLF.
create function private.has_shop_permission(p_shop_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin()
      or p_shop_id in (select private.shops_with_permission(p_permission));
$$;

-- Accès au catalogue : membre actif d'au moins une boutique, ou équipe SNOWOLF.
create function private.has_catalog_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_staff()
      or exists (select 1 from private.shops_with_permission('catalog.read'));
$$;

-- Utilisateurs partageant une boutique avec l'utilisateur courant (pour afficher l'équipe).
create function private.colleague_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct m2.user_id
  from public.shop_members m2
  where m2.shop_id in (select private.shops_with_permission('stock.read'));
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;

-- ─── Sécurité des tables (RLS) ───────────────────────────────────────────
alter table public.platform_admins enable row level security;
alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.shop_invitations enable row level security;

revoke all on public.platform_admins, public.profiles, public.shops,
  public.shop_members, public.shop_invitations from anon, authenticated;

grant select on public.platform_admins to authenticated;
create policy platform_admins_select on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_platform_staff()));

grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or id in (select private.colleague_ids())
    or (select private.is_platform_staff())
  );
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

grant select, insert, update on public.shops to authenticated;
create policy shops_select on public.shops for select to authenticated
  using (
    id in (select private.shops_with_permission('stock.read'))
    or (select private.is_platform_staff())
  );
create policy shops_insert_admin on public.shops for insert to authenticated
  with check ((select private.is_platform_admin()));
create policy shops_update_admin on public.shops for update to authenticated
  using ((select private.is_platform_admin()))
  with check ((select private.is_platform_admin()));

grant select on public.shop_members to authenticated;
create policy shop_members_select on public.shop_members for select to authenticated
  using (
    shop_id in (select private.shops_with_permission('stock.read'))
    or (select private.is_platform_staff())
  );

grant select on public.shop_invitations to authenticated;
create policy shop_invitations_select on public.shop_invitations for select to authenticated
  using (
    shop_id in (select private.shops_with_permission('team.manage'))
    or (select private.is_platform_staff())
  );
