-- ═════════════════════════════════════════════════════════════════════════
-- Boutique de démonstration exclue des chiffres de l'administration (pgTAP) — `npm run db:test`
-- Comptes, boutiques et références 100 % fictifs, annulés en fin de test (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(9);

-- ─── Jeu de données fictif ───────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('a3000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo.owner.a@example.test', now(), '{}'),
  ('b3000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo.owner.b@example.test', now(), '{}'),
  ('c3000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo.staff@example.test', now(), '{}');
insert into public.platform_admins (user_id, role) values ('c3000000-0000-0000-0000-00000000000c', 'admin');

insert into public.shops (id, name, status, is_demo) values
  ('5a300000-0000-0000-0000-000000000001', 'Boutique Réelle Z', 'active', false),
  ('5b300000-0000-0000-0000-000000000002', 'Boutique Démo Z', 'active', true);
insert into public.shop_members (shop_id, user_id, role, is_owner) values
  ('5a300000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-00000000000a', 'admin', true),
  ('5b300000-0000-0000-0000-000000000002', 'b3000000-0000-0000-0000-00000000000b', 'admin', true);

insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position, unit_price_cents, supplier_main_model)
select '9d000000-0000-0000-0000-000000000001', pl.id, 'AI-94', 'FICT-AI-94', 'REF-AI-94', 'active', 994, 300, 'ZXDEMO MAIN'
from public.product_lines pl where pl.code = 'GLASSHUB-AI';
insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('1d000000-0000-0000-0000-000000000001', 'TEST-DEMO', 'Plan démo', 1, false);
insert into public.display_layout_slots (layout_id, slot_number, product_id, label)
values ('1d000000-0000-0000-0000-000000000001', 1, '9d000000-0000-0000-0000-000000000001', 'Case 01');
insert into public.displays (id, code, qr_token, layout_id, shop_id, status) values
  ('dc300000-0000-0000-0000-000000000001', 'GH-971', 'tokenDEMOAAAAAAAAAAAAAAA', '1d000000-0000-0000-0000-000000000001', '5a300000-0000-0000-0000-000000000001', 'assigned'),
  ('dd300000-0000-0000-0000-000000000002', 'GH-972', 'tokenDEMOBBBBBBBBBBBBBBB', '1d000000-0000-0000-0000-000000000001', '5b300000-0000-0000-0000-000000000002', 'assigned');
select private.ensure_stock_rows('dc300000-0000-0000-0000-000000000001');
select private.ensure_stock_rows('dd300000-0000-0000-0000-000000000002');

-- Chiffres avant toute activité (les autres boutiques de la base comptent aussi).
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"c3000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
create temp table avant as select public.admin_get_overview() o, public.admin_clients_activity() a;

-- Une vente dans chaque boutique (réassort puis vente).
select set_config('request.jwt.claims', '{"sub":"a3000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select public.record_stock_movement('dc300000-0000-0000-0000-000000000001', '9d000000-0000-0000-0000-000000000001', 'manual_in', 5, 'Réassort de test', gen_random_uuid());
select public.record_sale('dc300000-0000-0000-0000-000000000001', '9d000000-0000-0000-0000-000000000001', 1, gen_random_uuid());
select set_config('request.jwt.claims', '{"sub":"b3000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select public.record_stock_movement('dd300000-0000-0000-0000-000000000002', '9d000000-0000-0000-0000-000000000001', 'manual_in', 5, 'Réassort de test', gen_random_uuid());
select public.record_sale('dd300000-0000-0000-0000-000000000002', '9d000000-0000-0000-0000-000000000001', 2, gen_random_uuid());
select lives_ok($$ select 1 $$, 'La boutique démo vend normalement');

select set_config('request.jwt.claims', '{"sub":"c3000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
create temp table apres as select public.admin_get_overview() o, public.admin_clients_activity() a;

-- ─── Clients et ventes : la démo n'apparaît pas ──────────────────────────
select ok(exists (select 1 from apres, jsonb_array_elements(a -> 'clients') c where c ->> 'name' = 'Boutique Réelle Z'),
  'Clients : la vraie boutique est listée');
select ok(not exists (select 1 from apres, jsonb_array_elements(a -> 'clients') c where c ->> 'name' = 'Boutique Démo Z'),
  'Clients : la boutique démo n''est pas listée');
select is((select (a ->> 'displays_sold')::int from apres) - (select (a ->> 'displays_sold')::int from avant), 0,
  'Clients : le présentoir démo ne compte pas comme vendu');

-- ─── Tableau de bord : seule la vraie vente compte ───────────────────────
select is((select (o ->> 'sales_7d')::int from apres) - (select (o ->> 'sales_7d')::int from avant), 1,
  'Tableau de bord : ventes 7 jours sans la démo');
select is((select (o ->> 'stock_units')::int from apres) - (select (o ->> 'stock_units')::int from avant), 4,
  'Tableau de bord : stock sans la démo');
select ok((select (o ->> 'shops_total')::int from apres) = (select count(*)::int from public.shops where not is_demo),
  'Tableau de bord : boutiques sans la démo');
select ok((select (o ->> 'displays_total')::int from apres)
  = (select count(*)::int from public.displays d where d.status <> 'retired'
       and not exists (select 1 from public.shops s where s.id = d.shop_id and s.is_demo)),
  'Tableau de bord : présentoirs sans la démo');

-- ─── Le repère n'est pas modifiable par une boutique ─────────────────────
select set_config('request.jwt.claims', '{"sub":"a3000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
update public.shops set is_demo = true where id = '5a300000-0000-0000-0000-000000000001';
reset role;
select is((select is_demo from public.shops where id = '5a300000-0000-0000-0000-000000000001'), false,
  'Une boutique ne peut pas se déclarer « démo » (seule l''équipe SNOWOLF modifie les boutiques)');

select * from finish();
rollback;
