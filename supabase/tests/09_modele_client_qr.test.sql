-- ═════════════════════════════════════════════════════════════════════════
-- Modèle du client par QR : jeton à usage unique créé par un membre de la boutique, résultat
-- envoyé sans compte par la page web du client, lisible seulement par la boutique.
-- Données 100 % fictives, annulées (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(18);

create function pg_temp.as_user(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.v(p_key text) returns text language sql as $$
  select current_setting('test.' || p_key, true);
$$;
create function pg_temp.keep_user(p_account text) returns text language sql as $$
  select set_config('test.uid_' || p_account, (select user_id::text from public.account_logins
    where login_id = (pg_temp.v(p_account))::jsonb ->> 'login_id'), true);
$$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at) values
  ('99000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'q.admin@example.test', now());
insert into public.platform_admins (user_id, role) values ('99000000-0000-0000-0000-0000000000e1', 'admin');

set local role authenticated;
select pg_temp.as_user('99000000-0000-0000-0000-0000000000e1');
select set_config('test.a', public.admin_create_shop_account('Q Boutique A', 'Quentin Test')::text, true);
select set_config('test.b', public.admin_create_shop_account('Q Boutique B', 'Rania Test')::text, true);
reset role;
select set_config('test.shop_a', (pg_temp.v('a'))::jsonb ->> 'shop_id', true);
select pg_temp.keep_user('a'), pg_temp.keep_user('b');

-- ─── Création du QR ──────────────────────────────────────────────────────
set local role authenticated;
select pg_temp.as_user(pg_temp.v('uid_a'));
select set_config('test.lookup', (select row_to_json(l)::text from public.create_model_lookup(pg_temp.v('shop_a')::uuid) l), true);
select ok(char_length((pg_temp.v('lookup'))::jsonb ->> 'token') >= 24
  and ((pg_temp.v('lookup'))::jsonb ->> 'expires_at')::timestamptz > now() + interval '14 minutes',
  'un membre crée un QR : jeton long et aléatoire, valable 15 minutes');

select pg_temp.as_user(pg_temp.v('uid_b'));
select throws_ok(format('select * from public.create_model_lookup(%L::uuid)', pg_temp.v('shop_a')),
  '42501', null, 'une autre boutique ne peut pas créer de QR pour la boutique A');
select is((select count(*)::int from public.model_lookups), 0, 'une autre boutique ne voit pas les QR de A');
reset role;
select set_config('test.token', (pg_temp.v('lookup'))::jsonb ->> 'token', true);
select set_config('test.lookup_id', (pg_temp.v('lookup'))::jsonb ->> 'id', true);

-- ─── Page web du client (sans compte) ────────────────────────────────────
set local role anon;
select throws_ok(format('select * from public.create_model_lookup(%L::uuid)', pg_temp.v('shop_a')),
  '42501', null, 'sans compte, impossible de créer un QR');
select throws_ok('select * from public.model_lookups', '42501', null, 'sans compte, aucune lecture de la table');
select throws_ok($$select public.submit_model_lookup('jeton-invente-0000000000', 'android', 'Samsung', 'SM-A546B', 'Galaxy A54 5G')$$,
  'P0001', 'GH_LOOKUP_EXPIRED', 'un jeton inventé est refusé');
select is(public.submit_model_lookup(pg_temp.v('token'), 'ios', 'Apple', null, null,
            array['iPhone 16', 'iPhone 15' || chr(7), '  iPhone   15 Pro  ', '', null, 'iPhone 14 Pro']),
  '{"ok": true, "confirmed": false}'::jsonb, 'la page envoie la détection : la réponse ne dit rien de la boutique');
reset role;
select is((select candidates from public.model_lookups where id = pg_temp.v('lookup_id')::uuid),
  array['iPhone 16', 'iPhone 15', 'iPhone 15 Pro', 'iPhone 14 Pro'],
  'les propositions sont nettoyées (caractères de contrôle, espaces, vides)');
select ok((select detected_at is not null and confirmed_at is null and platform = 'ios'
           from public.model_lookups where id = pg_temp.v('lookup_id')::uuid),
  'détecté mais pas encore confirmé');

set local role anon;
select throws_ok(format($$select public.submit_model_lookup(%L, 'ios', 'Apple', null, null, null, null, true)$$, pg_temp.v('token')),
  'P0001', 'GH_INVALID_INPUT', 'une confirmation sans nom de modèle est refusée');
select is(public.submit_model_lookup(pg_temp.v('token'), 'ios', 'Apple', null, repeat('x', 200), null, 'iPhone 15 Pro', true)
  ->> 'confirmed', 'true', 'le client confirme son modèle');
select throws_ok(format($$select public.submit_model_lookup(%L, 'android', 'Samsung', 'SM-A546B', 'Galaxy A54 5G')$$, pg_temp.v('token')),
  'P0001', 'GH_LOOKUP_DONE', 'une fois confirmé, le résultat ne peut plus être changé');
reset role;
select is((select char_length(model_name) from public.model_lookups where id = pg_temp.v('lookup_id')::uuid), 80,
  'les textes trop longs sont tronqués');

-- ─── Lecture par la boutique ─────────────────────────────────────────────
set local role authenticated;
select pg_temp.as_user(pg_temp.v('uid_a'));
select is((select search_query from public.model_lookups where id = pg_temp.v('lookup_id')::uuid), 'iPhone 15 Pro',
  'le vendeur lit le modèle envoyé par le client');
select throws_ok(format($$update public.model_lookups set model_name = 'x' where id = %L::uuid$$, pg_temp.v('lookup_id')),
  '42501', null, 'même la boutique ne modifie pas la table directement');

-- ─── Expiration et limite d'envois ───────────────────────────────────────
select set_config('test.lookup2', (select row_to_json(l)::text from public.create_model_lookup(pg_temp.v('shop_a')::uuid) l), true);
select set_config('test.lookup3', (select row_to_json(l)::text from public.create_model_lookup(pg_temp.v('shop_a')::uuid) l), true);
reset role;
update public.model_lookups set expires_at = now() - interval '1 second'
where id = ((pg_temp.v('lookup2'))::jsonb ->> 'id')::uuid;

set local role anon;
select throws_ok(format($$select public.submit_model_lookup(%L, 'android', 'Samsung', 'SM-A546B', 'Galaxy A54 5G')$$,
    (pg_temp.v('lookup2'))::jsonb ->> 'token'),
  'P0001', 'GH_LOOKUP_EXPIRED', 'un QR expiré est refusé (même message qu''un jeton inventé)');
select public.submit_model_lookup((pg_temp.v('lookup3'))::jsonb ->> 'token', 'android', 'Samsung', 'SM-A546B', 'Galaxy A54 5G')
from generate_series(1, 10);
select throws_ok(format($$select public.submit_model_lookup(%L, 'android', 'Samsung', 'SM-A546B', 'Galaxy A54 5G')$$,
    (pg_temp.v('lookup3'))::jsonb ->> 'token'),
  'P0001', 'GH_TOO_MANY_ATTEMPTS', 'au-delà de 10 envois, le QR est bloqué');
reset role;
select is((select platform || ' ' || model_code || ' ' || search_query from public.model_lookups
           where id = ((pg_temp.v('lookup3'))::jsonb ->> 'id')::uuid),
  'android SM-A546B Galaxy A54 5G', 'sans recherche précisée, le nom du modèle sert de recherche');

select * from finish();
rollback;
