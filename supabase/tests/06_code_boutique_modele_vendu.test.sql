-- ═════════════════════════════════════════════════════════════════════════
-- Tests de la migration 11 : code boutique (reconnaissance, activation sans identifiant,
-- garde-fou), fiches avec code boutique, modèle vendu rattaché à la vente.
-- Données 100 % fictives, annulées en fin de test (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(28);

create function pg_temp.as_user(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.v(p_key text) returns text language sql as $$
  select current_setting('test.' || p_key, true);
$$;

-- ─── Jeu de données fictif ───────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at) values
  ('96000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k.admin@example.test', now()),
  ('96000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'k.other@example.test', now());
insert into public.platform_admins (user_id, role) values ('96000000-0000-0000-0000-0000000000e1', 'admin');
insert into public.shops (id, name, status) values
  ('96b00000-0000-0000-0000-000000000002', 'K Autre boutique', 'active'),
  ('96b00000-0000-0000-0000-000000000003', 'K Boutique suspendue', 'suspended');
insert into public.shop_members (shop_id, user_id, role, is_owner) values
  ('96b00000-0000-0000-0000-000000000002', '96000000-0000-0000-0000-0000000000b1', 'admin', true);

-- ─── Code boutique ───────────────────────────────────────────────────────
select ok((select shop_code from public.shops where id = '96b00000-0000-0000-0000-000000000002') ~ '^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$',
  'toute boutique reçoit un code (format K7P4-M2QX, sans caractère ambigu)');
select is((select count(*)::int from public.shops where shop_code is null), 0, 'aucune boutique sans code');
select throws_ok($q$update public.shops set shop_code = 'AAAA-BBBB' where id = '96b00000-0000-0000-0000-000000000002'$q$,
  'P0001', 'GH_SHOP_CODE_IMMUTABLE', 'le code boutique ne change jamais');

set local role authenticated;
select pg_temp.as_user('96000000-0000-0000-0000-0000000000e1');
select set_config('test.owner', public.admin_create_shop_account('K Atelier', 'Karim Test', 'Lyon')::text, true);
reset role;
select set_config('test.shop', (pg_temp.v('owner'))::jsonb ->> 'shop_id', true);
select set_config('test.code', (pg_temp.v('owner'))::jsonb ->> 'shop_code', true);
select set_config('test.suspended', (select shop_code from public.shops where id = '96b00000-0000-0000-0000-000000000003'), true);
select set_config('test.other', (select shop_code from public.shops where id = '96b00000-0000-0000-0000-000000000002'), true);
select is(pg_temp.v('code'), (select shop_code from public.shops where id = pg_temp.v('shop')::uuid),
  'la fiche de livraison indique le code boutique');

-- ─── Reconnaissance par un visiteur (avant connexion) ────────────────────
set local role anon;
select is(public.find_shop(lower(replace(pg_temp.v('code'), '-', ' '))) ->> 'name', 'K Atelier',
  'boutique reconnue, saisie en minuscules et sans tiret');
select is(public.find_shop(pg_temp.v('code')) ->> 'city', 'Lyon', 'la ville aide à confirmer la boutique');
select is(public.find_shop('ZZZZ-ZZZZ'), null, 'code inconnu : rien n''est révélé');
select is(public.find_shop('abc'), null, 'format invalide : rien');
select is((select array_agg(k order by k) from jsonb_object_keys(public.find_shop(pg_temp.v('code'))) k),
  array['address', 'city', 'display_count', 'name', 'postal_code', 'shop_code'],
  'seules les informations de vitrine sont renvoyées (ni identifiant interne, ni équipe, ni stock)');
reset role;
set local role anon;
select is(public.find_shop(pg_temp.v('suspended')), null,
  'boutique suspendue : non reconnue');
select throws_ok($q$select shop_code from public.shops$q$, '42501', null,
  'un visiteur ne peut pas lister les boutiques');

-- ─── Activation sans identifiant : code boutique + code d'activation ────
select is(public.resolve_activation(pg_temp.v('code'), lower((pg_temp.v('owner'))::jsonb ->> 'code')),
  (pg_temp.v('owner'))::jsonb ->> 'login_id', 'le code d''activation désigne le compte en attente de la boutique');
select throws_ok(format($q$select public.resolve_activation('ZZZZ-ZZZZ', %L)$q$, (pg_temp.v('owner'))::jsonb ->> 'code'),
  'P0001', 'GH_SHOP_NOT_FOUND', 'boutique inconnue');
select is(public.resolve_activation(pg_temp.v('code'), 'AAAA2222'), null, 'mauvais code d''activation refusé');
reset role;
-- Le bon code d'une boutique ne fonctionne pas avec le code d'une autre boutique.
set local role anon;
select is(public.resolve_activation(pg_temp.v('other'), (pg_temp.v('owner'))::jsonb ->> 'code'), null,
  'code d''activation d''une autre boutique refusé');
reset role;

-- Garde-fou : 10 essais manqués par quart d'heure, puis refus même avec le bon code.
select is((select count(*)::int from private.activation_attempts where shop_id = pg_temp.v('shop')::uuid), 1,
  'l''essai manqué est compté');
insert into private.activation_attempts (shop_id) select pg_temp.v('shop')::uuid from generate_series(1, 9);
set local role anon;
select throws_ok(format($q$select public.resolve_activation(%L, %L)$q$, pg_temp.v('code'), (pg_temp.v('owner'))::jsonb ->> 'code'),
  'P0001', 'GH_TOO_MANY_ATTEMPTS', 'trop d''essais : activation suspendue 15 minutes');
reset role;
delete from private.activation_attempts;

-- Compte activé : le code ne désigne plus rien.
update public.account_logins set must_change_password = false, temp_password_hash = null, temp_expires_at = null
where login_id = (pg_temp.v('owner'))::jsonb ->> 'login_id';
set local role anon;
select is(public.resolve_activation(pg_temp.v('code'), (pg_temp.v('owner'))::jsonb ->> 'code'), null,
  'compte déjà activé : le code d''activation ne sert plus');
reset role;

-- ─── Invitation : la fiche du collègue indique le code boutique ─────────
set local role authenticated;
select pg_temp.as_user((select user_id::text from public.account_logins where login_id = (pg_temp.v('owner'))::jsonb ->> 'login_id'));
select set_config('test.colleague', public.invite_colleague(pg_temp.v('shop')::uuid, 'Lina Test')::text, true);
select is((pg_temp.v('colleague'))::jsonb ->> 'shop_code', pg_temp.v('code'), 'l''invitation donne le même code boutique');
reset role;
set local role anon;
select is(public.resolve_activation(pg_temp.v('code'), (pg_temp.v('colleague'))::jsonb ->> 'code'),
  (pg_temp.v('colleague'))::jsonb ->> 'login_id', 'le collègue s''active avec le code boutique et son code');
reset role;

-- ─── Modèle vendu ────────────────────────────────────────────────────────
insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position)
select '96900000-0000-0000-0000-000000000001', pl.id, 'AI-95', 'TEST-K-1', 'AI-95', 'active', 9601
from public.product_lines pl where pl.code = 'GLASSHUB-AI';
insert into public.device_models (id, supplier_name, model_key, display_name, search_text) values
  ('96a00000-0000-0000-0000-000000000001', 'K Phone 1', 'k-phone-1', 'K Phone 1', 'k phone 1'),
  ('96a00000-0000-0000-0000-000000000002', 'K Phone 2', 'k-phone-2', 'K Phone 2', 'k phone 2');
insert into public.compatibilities (product_id, device_model_id) values
  ('96900000-0000-0000-0000-000000000001', '96a00000-0000-0000-0000-000000000001');
insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('96c00000-0000-0000-0000-000000000001', 'TEST-K', 'Plan de test K', 1, false);
insert into public.display_layout_slots (layout_id, slot_number, product_id, label)
values ('96c00000-0000-0000-0000-000000000001', 1, '96900000-0000-0000-0000-000000000001', 'Case 01');
insert into public.displays (id, code, qr_token, layout_id, shop_id, status) values
  ('96d00000-0000-0000-0000-0000000000da', 'GH-961', 'tokenK1AAAAAAAAAAAAAAAAA', '96c00000-0000-0000-0000-000000000001', pg_temp.v('shop')::uuid, 'assigned');
select private.ensure_stock_rows('96d00000-0000-0000-0000-0000000000da');
update public.stock_levels set quantity = 10 where display_id = '96d00000-0000-0000-0000-0000000000da';

set local role authenticated;
select pg_temp.as_user((select user_id::text from public.account_logins where login_id = (pg_temp.v('owner'))::jsonb ->> 'login_id'));
select is((public.record_sale('96d00000-0000-0000-0000-0000000000da', '96900000-0000-0000-0000-000000000001', 1,
  '96e00000-0000-4000-8000-000000000001', '96a00000-0000-0000-0000-000000000001') ->> 'quantity')::int, 9,
  'vente avec le modèle cherché');
select is((select device_model_id::text from public.sale_models s join public.stock_movements m on m.id = s.movement_id
  where m.client_request_id = '96e00000-0000-4000-8000-000000000001'), '96a00000-0000-0000-0000-000000000001',
  'le modèle vendu est rattaché à la vente');
select is(public.record_sale('96d00000-0000-0000-0000-0000000000da', '96900000-0000-0000-0000-000000000001', 1,
  '96e00000-0000-4000-8000-000000000001', '96a00000-0000-0000-0000-000000000001') ->> 'duplicate', 'true',
  'vente envoyée deux fois : comptée une fois');
select is((public.record_sale('96d00000-0000-0000-0000-0000000000da', '96900000-0000-0000-0000-000000000001', 1,
  '96e00000-0000-4000-8000-000000000002', '96a00000-0000-0000-0000-000000000002') ->> 'quantity')::int, 8,
  'modèle non compatible : la vente passe, sans modèle');
select is((select count(*)::int from public.sale_models), 1, 'un seul modèle enregistré (doublon et incompatible ignorés)');
select is((public.record_sale('96d00000-0000-0000-0000-0000000000da', '96900000-0000-0000-0000-000000000001', 1, null) ->> 'quantity')::int, 7,
  'vente sans modèle (depuis le présentoir) inchangée');
reset role;

select throws_ok($q$delete from public.sale_models$q$, 'P0001', 'GH_IMMUTABLE_RECORD', 'modèle vendu non modifiable');

set local role authenticated;
select pg_temp.as_user('96000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.sale_models), 0, 'une autre boutique ne voit pas ces ventes');
reset role;

select * from finish();
rollback;
