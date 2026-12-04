-- ═════════════════════════════════════════════════════════════════════════
-- Ouverture d'une boutique : à la première connexion du responsable, chaque case des présentoirs
-- en service est complétée à 10 vitres (mouvements tracés), seulement si la boutique n'a encore
-- aucune activité. Un salarié ne déclenche rien. Données 100 % fictives, annulées (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(15);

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
create function pg_temp.user_of(p_account text) returns text language sql as $$
  select pg_temp.v('uid_' || p_account);
$$;
create function pg_temp.qty(p_display text, p_product int) returns int language sql as $$
  select quantity from public.stock_levels
  where display_id = p_display::uuid and product_id = pg_temp.v('p' || p_product)::uuid;
$$;

insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at) values
  ('98000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'o.admin@example.test', now());
insert into public.platform_admins (user_id, role) values ('98000000-0000-0000-0000-0000000000e1', 'admin');

set local role authenticated;
select pg_temp.as_user('98000000-0000-0000-0000-0000000000e1');
select set_config('test.a', public.admin_create_shop_account('O Atelier neuf', 'Nora Test')::text, true);
select set_config('test.b', public.admin_create_shop_account('O Atelier qui a vendu', 'Bilal Test')::text, true);
select set_config('test.d', public.admin_create_shop_account('O Atelier avec salarié', 'Dina Test')::text, true);
reset role;
select set_config('test.shop_a', (pg_temp.v('a'))::jsonb ->> 'shop_id', true);
select set_config('test.shop_b', (pg_temp.v('b'))::jsonb ->> 'shop_id', true);
select set_config('test.shop_d', (pg_temp.v('d'))::jsonb ->> 'shop_id', true);
select pg_temp.keep_user('a'), pg_temp.keep_user('b'), pg_temp.keep_user('d');
insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position)
select v.id::uuid, pl.id, v.code, v.k, v.code, 'active', v.pos
from public.product_lines pl,
  (values ('98900000-0000-0000-0000-000000000001', 'AI-91', 'TEST-O-1', 9801),
          ('98900000-0000-0000-0000-000000000002', 'AI-92', 'TEST-O-2', 9802),
          ('98900000-0000-0000-0000-000000000003', 'AI-93', 'TEST-O-3', 9803)) as v(id, code, k, pos)
where pl.code = 'GLASSHUB-AI';
select set_config('test.p1', '98900000-0000-0000-0000-000000000001', true);
select set_config('test.p2', '98900000-0000-0000-0000-000000000002', true);
select set_config('test.p3', '98900000-0000-0000-0000-000000000003', true);

insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('98c00000-0000-0000-0000-000000000001', 'TEST-O', 'Plan de test O', 3, false);
insert into public.displays (id, code, qr_token, layout_id, shop_id, status) values
  ('98d00000-0000-0000-0000-0000000000a1', 'GH-981', 'tokenO1AAAAAAAAAAAAAAAAA', '98c00000-0000-0000-0000-000000000001', pg_temp.v('shop_a')::uuid, 'assigned'),
  ('98d00000-0000-0000-0000-0000000000a2', 'GH-982', 'tokenO2AAAAAAAAAAAAAAAAA', '98c00000-0000-0000-0000-000000000001', pg_temp.v('shop_a')::uuid, 'active'),
  ('98d00000-0000-0000-0000-0000000000a3', 'GH-983', 'tokenO3AAAAAAAAAAAAAAAAA', '98c00000-0000-0000-0000-000000000001', pg_temp.v('shop_a')::uuid, 'retired'),
  ('98d00000-0000-0000-0000-0000000000b1', 'GH-984', 'tokenO4AAAAAAAAAAAAAAAAA', '98c00000-0000-0000-0000-000000000001', pg_temp.v('shop_b')::uuid, 'assigned'),
  ('98d00000-0000-0000-0000-0000000000d1', 'GH-985', 'tokenO5AAAAAAAAAAAAAAAAA', '98c00000-0000-0000-0000-000000000001', pg_temp.v('shop_d')::uuid, 'assigned');
insert into public.stock_levels (display_id, product_id, shop_id, quantity) values
  ('98d00000-0000-0000-0000-0000000000a1', pg_temp.v('p1')::uuid, pg_temp.v('shop_a')::uuid, 0),
  ('98d00000-0000-0000-0000-0000000000a1', pg_temp.v('p2')::uuid, pg_temp.v('shop_a')::uuid, 0),
  ('98d00000-0000-0000-0000-0000000000a1', pg_temp.v('p3')::uuid, pg_temp.v('shop_a')::uuid, 12),
  ('98d00000-0000-0000-0000-0000000000a2', pg_temp.v('p1')::uuid, pg_temp.v('shop_a')::uuid, 0),
  ('98d00000-0000-0000-0000-0000000000a3', pg_temp.v('p1')::uuid, pg_temp.v('shop_a')::uuid, 0),
  ('98d00000-0000-0000-0000-0000000000b1', pg_temp.v('p1')::uuid, pg_temp.v('shop_b')::uuid, 0),
  ('98d00000-0000-0000-0000-0000000000d1', pg_temp.v('p1')::uuid, pg_temp.v('shop_d')::uuid, 0);
-- A1 : stock initial partiel saisi par SNOWOLF (3 vitres). B1 : déjà une vente.
select private.apply_stock_movement('98d00000-0000-0000-0000-0000000000a1', pg_temp.v('p2')::uuid, 'initial', 3, 'test', null, null);
select private.apply_stock_movement('98d00000-0000-0000-0000-0000000000b1', pg_temp.v('p1')::uuid, 'initial', 5, 'test', null, null);
select private.apply_stock_movement('98d00000-0000-0000-0000-0000000000b1', pg_temp.v('p1')::uuid, 'sale', -1, 'test', null, null);

-- ─── Salarié de D : sa première connexion ne remplit rien ────────────────
set local role authenticated;
select pg_temp.as_user(pg_temp.user_of('d'));
select set_config('test.e', public.invite_colleague(pg_temp.v('shop_d')::uuid, 'Eli Test')::text, true);
reset role;
select pg_temp.keep_user('e');
update auth.users set encrypted_password = extensions.crypt('SalarieTest2026', extensions.gen_salt('bf'))
where id = pg_temp.user_of('e')::uuid;
set local role authenticated;
select pg_temp.as_user(pg_temp.user_of('e'));
select lives_ok($q$select public.complete_first_login('eli@atelier.test')$q$, 'première connexion du salarié');
reset role;
select is(pg_temp.qty('98d00000-0000-0000-0000-0000000000d1', 1), 0, 'un salarié ne remplit pas le présentoir');

-- ─── Responsable de A : boutique sans activité → tout est complété à 10 ──
update auth.users set encrypted_password = extensions.crypt('ResponsableA2026', extensions.gen_salt('bf'))
where id = pg_temp.user_of('a')::uuid;
set local role authenticated;
select pg_temp.as_user(pg_temp.user_of('a'));
select lives_ok($q$select public.complete_first_login('nora@atelier.test')$q$, 'première connexion du responsable');
reset role;
select is(pg_temp.qty('98d00000-0000-0000-0000-0000000000a1', 1), 10, 'case vide complétée à 10');
select is(pg_temp.qty('98d00000-0000-0000-0000-0000000000a1', 2), 10, 'case partielle (3) complétée à 10');
select is(pg_temp.qty('98d00000-0000-0000-0000-0000000000a1', 3), 12, 'une case au-delà de 10 n''est pas réduite');
select is(pg_temp.qty('98d00000-0000-0000-0000-0000000000a2', 1), 10, 'second présentoir en service complété');
select is(pg_temp.qty('98d00000-0000-0000-0000-0000000000a3', 1), 0, 'présentoir retiré jamais touché');
select is((select string_agg(movement_type::text || ':' || quantity_delta, ',' order by quantity_delta)
  from public.stock_movements where display_id = '98d00000-0000-0000-0000-0000000000a1' and reason like 'Présentoir rempli%'),
  'adjustment:7,adjustment:10', 'compléments tracés en ajustement quand un stock initial existait');
select is((select movement_type::text from public.stock_movements
  where display_id = '98d00000-0000-0000-0000-0000000000a2'), 'initial', 'présentoir encore vide : mouvement « initial »');
select is((select count(*)::int from public.stock_movements
  where shop_id = pg_temp.v('shop_a')::uuid and reason like 'Présentoir rempli%' and performed_by = pg_temp.user_of('a')::uuid),
  3, 'mouvements au nom du responsable');
select is((select (details ->> 'cases')::int from public.audit_log
  where shop_id = pg_temp.v('shop_a')::uuid and action = 'stock.opening_filled'), 3, 'opération journalisée');

-- ─── Responsable de B : la boutique a déjà vendu → rien ne change ────────
update auth.users set encrypted_password = extensions.crypt('ResponsableB2026', extensions.gen_salt('bf'))
where id = pg_temp.user_of('b')::uuid;
set local role authenticated;
select pg_temp.as_user(pg_temp.user_of('b'));
select public.complete_first_login('bilal@atelier.test');
reset role;
select is(pg_temp.qty('98d00000-0000-0000-0000-0000000000b1', 1), 4, 'boutique déjà active : stock inchangé');

-- ─── Responsable de D : complété malgré le salarié déjà connecté ─────────
update auth.users set encrypted_password = extensions.crypt('ResponsableD2026', extensions.gen_salt('bf'))
where id = pg_temp.user_of('d')::uuid;
set local role authenticated;
select pg_temp.as_user(pg_temp.user_of('d'));
select public.complete_first_login('dina@atelier.test');
reset role;
select is(pg_temp.qty('98d00000-0000-0000-0000-0000000000d1', 1), 10, 'présentoir de D complété à la connexion du responsable');
select is((select count(*)::int from public.stock_levels where quantity < 0), 0, 'jamais de stock négatif');

select * from finish();
rollback;
