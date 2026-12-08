-- ═════════════════════════════════════════════════════════════════════════
-- Prix de vente modifiés en une fois (même prix partout, prix manquants, ajustement).
-- Données 100 % fictives, annulées (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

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
  ('99100000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p.admin@example.test', now());
insert into public.platform_admins (user_id, role) values ('99100000-0000-0000-0000-0000000000e1', 'admin');

-- Deux vitres fictives en plus du catalogue éventuellement chargé, dont une annulée.
insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position)
select v.id::uuid, pl.id, v.code, v.import_key, v.code, v.status::public.product_status, v.position
from public.product_lines pl,
  (values ('99100000-0000-0000-0000-000000000091', 'AI-91', 'TEST-PRIX-AI-91', 'active', 9991),
          ('99100000-0000-0000-0000-000000000092', 'AI-92', 'TEST-PRIX-AI-92', 'cancelled', 9992))
    as v(id, code, import_key, status, position)
where pl.code = 'GLASSHUB-AI';
select set_config('test.vitres', (select count(*)::text from public.products where status <> 'cancelled'), true);

set local role authenticated;
select pg_temp.as_user('99100000-0000-0000-0000-0000000000e1');
select set_config('test.a', public.admin_create_shop_account('P Boutique A', 'Paul Test')::text, true);
select set_config('test.b', public.admin_create_shop_account('P Boutique B', 'Prisca Test')::text, true);
reset role;
select set_config('test.shop_a', (pg_temp.v('a'))::jsonb ->> 'shop_id', true);
select set_config('test.shop_b', (pg_temp.v('b'))::jsonb ->> 'shop_id', true);
select pg_temp.keep_user('a'), pg_temp.keep_user('b');
-- Première connexion faite : le droit price.manage ne dépend pas d'un code provisoire.
update public.account_logins set temp_expires_at = now() + interval '1 day'
where user_id in (pg_temp.v('uid_a')::uuid, pg_temp.v('uid_b')::uuid);

set local role authenticated;
select pg_temp.as_user(pg_temp.v('uid_a'));
select lives_ok(format($q$select public.set_shop_price(%L, '99100000-0000-0000-0000-000000000091', 1500)$q$, pg_temp.v('shop_a')),
  'un prix fixé à la main avant l''opération');

-- ─── Seulement les vitres sans prix ──────────────────────────────────────
select is(public.set_shop_prices_bulk(pg_temp.v('shop_a')::uuid, 'missing', 800),
  pg_temp.v('vitres')::int - 1, 'les vitres sans prix reçoivent 8 € (vitre annulée exclue)');
select is((select price_cents from public.shop_prices where product_id = '99100000-0000-0000-0000-000000000091'),
  1500, 'un prix déjà fixé n''est pas remplacé');
select is((select count(*)::int from public.shop_prices where product_id = '99100000-0000-0000-0000-000000000092'),
  0, 'aucune vitre annulée n''a de prix');

-- ─── Même prix pour toutes les vitres ────────────────────────────────────
select is(public.set_shop_prices_bulk(pg_temp.v('shop_a')::uuid, 'all', 1000),
  pg_temp.v('vitres')::int, 'toutes les vitres passent à 10 €');
select is((select count(*)::int from public.shop_prices where shop_id = pg_temp.v('shop_a')::uuid and price_cents = 1000),
  pg_temp.v('vitres')::int, 'chaque vitre est à 10 €');

-- ─── Ajustement ──────────────────────────────────────────────────────────
select is(public.set_shop_prices_bulk(pg_temp.v('shop_a')::uuid, 'adjust', -1050),
  pg_temp.v('vitres')::int, 'baisse de 10,50 € : appliquée à tous les prix');
select is((select max(price_cents)::int from public.shop_prices where shop_id = pg_temp.v('shop_a')::uuid),
  0, 'un prix ne descend jamais sous 0 €');
select throws_ok(format($q$select public.set_shop_prices_bulk(%L, 'all', 100001)$q$, pg_temp.v('shop_a')),
  'P0001', 'GH_INVALID_PRICE', 'montant hors limites refusé');

-- ─── Droits et isolation ─────────────────────────────────────────────────
select pg_temp.as_user(pg_temp.v('uid_b'));
select throws_ok(format($q$select public.set_shop_prices_bulk(%L, 'all', 100)$q$, pg_temp.v('shop_a')),
  '42501', 'GH_FORBIDDEN', 'une autre boutique ne change pas ces prix');
select is((select count(*)::int from public.shop_prices), 0, 'une autre boutique ne voit pas ces prix');
reset role;
select is((select count(*)::int from public.audit_log where action = 'shop.prices_bulk_updated' and shop_id = pg_temp.v('shop_a')::uuid),
  3, 'chaque opération est inscrite au journal d''activité');

select * from finish();
rollback;
