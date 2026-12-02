-- ═════════════════════════════════════════════════════════════════════════
-- Tests de la migration 10 : comptes à identifiant, première connexion, équipe,
-- nouveau code, prix de la boutique, diffusion temps réel du stock.
-- Données 100 % fictives, annulées en fin de test (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(38);

-- ─── Jeu de données fictif ───────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at) values
  ('95000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'i.admin@example.test', now()),
  ('95000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'i.other@example.test', now());
insert into public.platform_admins (user_id, role) values ('95000000-0000-0000-0000-0000000000e1', 'admin');
insert into public.shops (id, name, status) values ('95b00000-0000-0000-0000-000000000002', 'I Autre boutique', 'active');
insert into public.shop_members (shop_id, user_id, role, is_owner) values
  ('95b00000-0000-0000-0000-000000000002', '95000000-0000-0000-0000-0000000000b1', 'admin', true);

create function pg_temp.as_user(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.v(p_key text) returns text language sql as $$
  select current_setting('test.' || p_key, true);
$$;

-- ─── SNOWOLF crée la boutique et le compte du propriétaire ───────────────
set local role authenticated;
select pg_temp.as_user('95000000-0000-0000-0000-0000000000b1');
select throws_ok($q$select public.admin_create_shop_account('X', 'Y Z')$q$, '42501', 'GH_FORBIDDEN',
  'un propriétaire ne peut pas créer de boutique');

select pg_temp.as_user('95000000-0000-0000-0000-0000000000e1');
select set_config('test.owner', public.admin_create_shop_account('I Atelier Test', 'Julie Martin', 'Lyon')::text, true);
select ok((pg_temp.v('owner'))::jsonb ->> 'login_id' ~ '^julie-[0-9]{4}$', 'identifiant lisible généré (prénom + 4 chiffres)');
select ok((pg_temp.v('owner'))::jsonb ->> 'code' ~ '^[A-HJKMNP-Z2-9]{8}$', 'code provisoire de 8 caractères sans ambiguïté');
reset role;

select set_config('test.owner_id', (select user_id::text from public.account_logins where login_id = (pg_temp.v('owner'))::jsonb ->> 'login_id'), true);
select set_config('test.shop', (pg_temp.v('owner'))::jsonb ->> 'shop_id', true);
select is((select email::text from auth.users where id = pg_temp.v('owner_id')::uuid),
  ((pg_temp.v('owner'))::jsonb ->> 'login_id') || '@id.glasshub.invalid', 'adresse technique dérivée de l''identifiant');
select is((select encrypted_password = extensions.crypt((pg_temp.v('owner'))::jsonb ->> 'code', encrypted_password)
  from auth.users where id = pg_temp.v('owner_id')::uuid), true, 'le code provisoire ouvre le compte');
select is((select email from public.profiles where id = pg_temp.v('owner_id')::uuid), null, 'aucune adresse de contact avant la première connexion');
select is((select role::text || '/' || is_owner::text from public.shop_members where user_id = pg_temp.v('owner_id')::uuid),
  'admin/true', 'propriétaire rattaché à la nouvelle boutique');
select is((select count(*)::int from auth.identities where user_id = pg_temp.v('owner_id')::uuid), 1, 'identité de connexion créée');

-- ─── Contexte et confidentialité du code ─────────────────────────────────
set local role authenticated;
select pg_temp.as_user(pg_temp.v('owner_id'));
select is((public.get_my_context() -> 'account' ->> 'must_change_password'), 'true', 'première connexion signalée');
select ok((public.get_my_context() -> 'memberships' -> 0 -> 'permissions') ? 'team.invite', 'tout membre peut inviter');
select ok((public.get_my_context() -> 'memberships' -> 0 -> 'permissions') ? 'price.manage', 'le propriétaire fixe les prix');
select throws_ok($q$select temp_password_hash from public.account_logins$q$, '42501', null,
  'l''empreinte du code n''est jamais lisible');

-- ─── Première connexion ──────────────────────────────────────────────────
select throws_ok($q$select public.complete_first_login('julie@atelier.test')$q$, 'P0001', 'GH_PASSWORD_NOT_CHANGED',
  'refusée tant que le mot de passe est encore le code provisoire');
reset role;
update auth.users set encrypted_password = extensions.crypt('NouveauMotDePasse2026', extensions.gen_salt('bf'))
where id = pg_temp.v('owner_id')::uuid;
set local role authenticated;
select pg_temp.as_user(pg_temp.v('owner_id'));
select throws_ok($q$select public.complete_first_login('pas-une-adresse')$q$, 'P0001', 'GH_INVALID_EMAIL', 'adresse e-mail vérifiée');
select lives_ok($q$select public.complete_first_login('Julie@Atelier.test')$q$, 'première connexion terminée');
select is((public.get_my_context() -> 'account' ->> 'must_change_password'), 'false', 'accès normal ensuite');
select is((public.get_my_context() -> 'profile' ->> 'email'), 'julie@atelier.test', 'adresse e-mail enregistrée');
select throws_ok($q$select public.complete_first_login('julie@atelier.test')$q$, 'P0001', 'GH_NOT_REQUIRED', 'une seule fois');

-- ─── Inviter un collègue ─────────────────────────────────────────────────
select set_config('test.colleague', public.invite_colleague(pg_temp.v('shop')::uuid, 'Léo')::text, true);
select ok((pg_temp.v('colleague'))::jsonb ->> 'login_id' ~ '^leo-[0-9]{4}$', 'identifiant du collègue (accents retirés)');
reset role;
select set_config('test.colleague_id', (select user_id::text from public.account_logins where login_id = (pg_temp.v('colleague'))::jsonb ->> 'login_id'), true);
select is((select role::text || '/' || is_owner::text || '/' || status::text from public.shop_members where user_id = pg_temp.v('colleague_id')::uuid),
  'manager/false/active', 'le collègue rejoint la MÊME boutique, avec les droits de travail');
select is((select count(*)::int from public.shops where name = 'I Atelier Test'), 1, 'aucune nouvelle boutique créée');

set local role authenticated;
select pg_temp.as_user('95000000-0000-0000-0000-0000000000b1');
select throws_ok(format($q$select public.invite_colleague(%L, 'Intrus')$q$, pg_temp.v('shop')), '42501', 'GH_FORBIDDEN',
  'impossible d''inviter dans une autre boutique');
select is((select count(*)::int from public.account_logins where login_id = (pg_temp.v('colleague'))::jsonb ->> 'login_id'), 0,
  'une autre boutique ne voit pas les identifiants de l''équipe');

-- Le collègue (non propriétaire) peut inviter à son tour et renouveler une invitation en attente.
select pg_temp.as_user(pg_temp.v('colleague_id'));
select set_config('test.third', public.invite_colleague(pg_temp.v('shop')::uuid, 'Sam')::text, true);
select ok(pg_temp.v('third') is not null, 'un réparateur invite un collègue');
select set_config('test.third_member', (select id::text from public.shop_members m join public.account_logins l on l.user_id = m.user_id
  where l.login_id = (pg_temp.v('third'))::jsonb ->> 'login_id'), true);
select ok((public.renew_member_code(pg_temp.v('third_member')::uuid) ->> 'code') <> (pg_temp.v('third'))::jsonb ->> 'code',
  'nouveau code pour une invitation pas encore utilisée');
select set_config('test.owner_member', (select id::text from public.shop_members where user_id = pg_temp.v('owner_id')::uuid), true);
select throws_ok(format($q$select public.renew_member_code(%L)$q$, pg_temp.v('owner_member')), '42501', 'GH_FORBIDDEN',
  'un collègue ne peut pas réinitialiser le compte du propriétaire');
select throws_ok(format($q$select public.set_member_status(%L, 'disabled')$q$, pg_temp.v('owner_member')), null::char(5), null::text,
  'seul le propriétaire désactive un accès');

-- Le propriétaire redonne un code à un collègue déjà activé (mot de passe oublié) : sessions fermées.
reset role;
update public.account_logins set must_change_password = false, temp_password_hash = null where user_id = pg_temp.v('colleague_id')::uuid;
insert into auth.sessions (id, user_id, created_at, updated_at) values ('95e00000-0000-0000-0000-000000000001', pg_temp.v('colleague_id')::uuid, now(), now());
set local role authenticated;
select pg_temp.as_user(pg_temp.v('owner_id'));
select lives_ok(format($q$select public.renew_member_code((select id from public.shop_members where user_id = %L))$q$, pg_temp.v('colleague_id')),
  'le propriétaire donne un nouveau code à un collègue');
reset role;
select is((select must_change_password from public.account_logins where user_id = pg_temp.v('colleague_id')::uuid), true,
  'nouveau mot de passe à choisir à la prochaine connexion');
select is((select count(*)::int from auth.sessions where user_id = pg_temp.v('colleague_id')::uuid), 0, 'sessions du compte fermées');

-- SNOWOLF redonne un code au propriétaire.
set local role authenticated;
select pg_temp.as_user('95000000-0000-0000-0000-0000000000e1');
select lives_ok(format($q$select public.renew_member_code(%L)$q$, pg_temp.v('owner_member')), 'SNOWOLF renouvelle le code du propriétaire');

-- Code expiré : la première connexion est refusée.
reset role;
update public.account_logins set temp_expires_at = now() - interval '1 minute' where user_id = pg_temp.v('owner_id')::uuid;
update auth.users set encrypted_password = extensions.crypt('EncoreUnMotDePasse2026', extensions.gen_salt('bf')) where id = pg_temp.v('owner_id')::uuid;
set local role authenticated;
select pg_temp.as_user(pg_temp.v('owner_id'));
select is((public.get_my_context() -> 'account' ->> 'code_expired'), 'true', 'code expiré signalé');
select throws_ok($q$select public.complete_first_login('julie@atelier.test')$q$, 'P0001', 'GH_CODE_EXPIRED', 'code expiré refusé');

-- ─── Prix de vente de la boutique ────────────────────────────────────────
reset role;
insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position)
select '95900000-0000-0000-0000-000000000096', pl.id, 'AI-96', 'TEST-I-AI-96', 'AI-96', 'active', 996
from public.product_lines pl where pl.code = 'GLASSHUB-AI';
select set_config('test.product', '95900000-0000-0000-0000-000000000096', true);
update public.account_logins set temp_expires_at = now() + interval '1 day' where user_id = pg_temp.v('owner_id')::uuid;
set local role authenticated;
select pg_temp.as_user(pg_temp.v('owner_id'));
select lives_ok(format($q$select public.set_shop_price(%L, %L, 1990)$q$, pg_temp.v('shop'), pg_temp.v('product')), 'le propriétaire fixe son prix');
select pg_temp.as_user(pg_temp.v('colleague_id'));
select is((select price_cents from public.shop_prices where product_id = pg_temp.v('product')::uuid), 1990, 'le collègue voit le prix');
select throws_ok(format($q$select public.set_shop_price(%L, %L, 990)$q$, pg_temp.v('shop'), pg_temp.v('product')), '42501', 'GH_FORBIDDEN',
  'un collègue ne modifie pas le prix');
select pg_temp.as_user('95000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.shop_prices), 0, 'une autre boutique ne voit pas ces prix');

-- ─── Temps réel ──────────────────────────────────────────────────────────
reset role;
select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'stock_levels'),
  'les quantités sont diffusées en temps réel (RLS appliquée)');

select * from finish();
rollback;
