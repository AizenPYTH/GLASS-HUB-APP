-- ═════════════════════════════════════════════════════════════════════════
-- Tests de la migration 12 : reconnaissance de la boutique (adresse, nombre de présentoirs),
-- création d'une boutique avec adresse, isolement entre boutiques après connexion.
-- Données 100 % fictives, annulées en fin de test (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

create function pg_temp.as_user(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.v(p_key text) returns text language sql as $$
  select current_setting('test.' || p_key, true);
$$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at) values
  ('97000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'm.admin@example.test', now());
insert into public.platform_admins (user_id, role) values ('97000000-0000-0000-0000-0000000000e1', 'admin');

-- ─── Création par SNOWOLF : adresse, code postal, ville ──────────────────
set local role authenticated;
select pg_temp.as_user('97000000-0000-0000-0000-0000000000e1');
select set_config('test.a', public.admin_create_shop_account('M Atelier Test', 'Nadia Test', 'Marseille',
  '18 rue de l''Essai', '13003')::text, true);
select set_config('test.b', public.admin_create_shop_account('M Autre boutique', 'Yanis Test')::text, true);
select throws_ok($q$select public.admin_create_shop_account('M Trop long', 'Nadia Test', 'Marseille', repeat('x', 161))$q$,
  'P0001', 'GH_INVALID_INPUT', 'adresse trop longue refusée');
reset role;
select set_config('test.shop_a', (pg_temp.v('a'))::jsonb ->> 'shop_id', true);
select set_config('test.shop_b', (pg_temp.v('b'))::jsonb ->> 'shop_id', true);
select set_config('test.code_a', (pg_temp.v('a'))::jsonb ->> 'shop_code', true);
select set_config('test.code_b', (pg_temp.v('b'))::jsonb ->> 'shop_code', true);
select is((select address_line1 || ' · ' || postal_code || ' · ' || city from public.shops where id = pg_temp.v('shop_a')::uuid),
  '18 rue de l''Essai · 13003 · Marseille', 'adresse enregistrée à la création');
select is((select address_line1 from public.shops where id = pg_temp.v('shop_b')::uuid), null, 'adresse facultative');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'admin_create_shop_account'), 1, 'une seule version de la fonction (aucune ambiguïté)');

set local role anon;
select throws_ok($q$select public.admin_create_shop_account('X Test', 'Y Test')$q$, '42501', null,
  'un visiteur ne peut pas créer de boutique');
reset role;
set local role authenticated;
select pg_temp.as_user((select user_id::text from public.account_logins where login_id = (pg_temp.v('b'))::jsonb ->> 'login_id'));
select throws_ok($q$select public.admin_create_shop_account('X Test', 'Y Test')$q$, '42501', 'GH_FORBIDDEN',
  'un propriétaire ne peut pas créer de boutique');
reset role;

-- ─── Deux présentoirs attribués à la boutique A ──────────────────────────
insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('97c00000-0000-0000-0000-000000000001', 'TEST-M', 'Plan de test M', 1, false);
insert into public.displays (id, code, qr_token, layout_id, shop_id, status) values
  ('97d00000-0000-0000-0000-0000000000a1', 'GH-971', 'tokenM1AAAAAAAAAAAAAAAAA', '97c00000-0000-0000-0000-000000000001', pg_temp.v('shop_a')::uuid, 'assigned'),
  ('97d00000-0000-0000-0000-0000000000a2', 'GH-972', 'tokenM2AAAAAAAAAAAAAAAAA', '97c00000-0000-0000-0000-000000000001', pg_temp.v('shop_a')::uuid, 'active'),
  ('97d00000-0000-0000-0000-0000000000a3', 'GH-973', 'tokenM3AAAAAAAAAAAAAAAAA', '97c00000-0000-0000-0000-000000000001', pg_temp.v('shop_a')::uuid, 'retired'),
  ('97d00000-0000-0000-0000-0000000000b1', 'GH-974', 'tokenM4AAAAAAAAAAAAAAAAA', '97c00000-0000-0000-0000-000000000001', pg_temp.v('shop_b')::uuid, 'assigned');

-- ─── Reconnaissance avant connexion ──────────────────────────────────────
set local role anon;
select is(public.find_shop(pg_temp.v('code_a')) ->> 'name', 'M Atelier Test', 'nom de la boutique');
select is(public.find_shop(pg_temp.v('code_a')) ->> 'address', '18 rue de l''Essai', 'adresse');
select is(public.find_shop(pg_temp.v('code_a')) ->> 'postal_code', '13003', 'code postal');
select is((public.find_shop(pg_temp.v('code_a')) ->> 'display_count')::int, 2,
  'nombre de présentoirs en service (un présentoir retiré n''est pas compté)');
select is((public.find_shop(pg_temp.v('code_b')) ->> 'display_count')::int, 1, 'chaque boutique compte les siens');
reset role;

-- ─── Après connexion : changer de code boutique ne donne accès à rien ────
set local role authenticated;
select pg_temp.as_user((select user_id::text from public.account_logins where login_id = (pg_temp.v('a'))::jsonb ->> 'login_id'));
select is(public.find_shop(pg_temp.v('code_b')) ? 'shop_id', false,
  'le code d''une autre boutique ne renvoie aucun identifiant interne');
select is((select count(*)::int from public.shops where id = pg_temp.v('shop_b')::uuid), 0,
  'la boutique B reste invisible pour le propriétaire de A');
select is((select count(*)::int from public.displays where shop_id = pg_temp.v('shop_b')::uuid), 0,
  'les présentoirs de B restent invisibles');
select throws_ok($q$select public.record_sale('97d00000-0000-0000-0000-0000000000b1', (select id from public.products limit 1), 1)$q$,
  '42501', 'GH_FORBIDDEN', 'vente sur un présentoir de B refusée');
select is(public.resolve_activation(pg_temp.v('code_b'), (pg_temp.v('a'))::jsonb ->> 'code'), null,
  'le code d''activation de A ne vaut rien pour B');
reset role;

select * from finish();
rollback;
