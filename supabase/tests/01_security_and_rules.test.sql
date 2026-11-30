-- ═════════════════════════════════════════════════════════════════════════
-- Tests de sécurité et de règles métier (pgTAP) — `npm run db:test`
-- Données 100 % fictives, annulées en fin de test (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(40);

-- ─── Jeu de données fictif ───────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('a0000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner.a@example.test', now(), '{"full_name":"Owner A"}'),
  ('a0000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'manager.a@example.test', now(), '{}'),
  ('a0000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'employee.a@example.test', now(), '{}'),
  ('b0000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner.b@example.test', now(), '{}'),
  ('c0000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'staff@example.test', now(), '{}'),
  ('d0000000-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'new.owner@example.test', now(), '{}');

insert into public.platform_admins (user_id, role) values ('c0000000-0000-0000-0000-00000000000c', 'admin');

insert into public.shops (id, name, status) values
  ('5a000000-0000-0000-0000-000000000001', 'Boutique Test A', 'active'),
  ('5b000000-0000-0000-0000-000000000002', 'Boutique Test B', 'active');

insert into public.shop_members (shop_id, user_id, role, is_owner) values
  ('5a000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-00000000000a', 'admin', true),
  ('5a000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000000a2', 'manager', false),
  ('5a000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-0000000000a3', 'employee', false),
  ('5b000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-00000000000b', 'admin', true);

-- Références et plan de test dédiés : indépendants du catalogue éventuellement importé.
insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position, unit_price_cents)
select v.id, pl.id, v.code, 'TEST-' || v.code, v.code, 'active', v.pos, v.price
from public.product_lines pl,
  (values
    ('9a000000-0000-0000-0000-000000000001'::uuid, 'AI-98', 998, 250),
    ('9a000000-0000-0000-0000-000000000002'::uuid, 'AI-99', 999, null::integer)
  ) as v(id, code, pos, price)
where pl.code = 'GLASSHUB-AI';

insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('1a000000-0000-0000-0000-000000000001', 'TEST-LAYOUT', 'Plan de test', 2, false);
insert into public.display_layout_slots (layout_id, slot_number, product_id, label) values
  ('1a000000-0000-0000-0000-000000000001', 1, '9a000000-0000-0000-0000-000000000001', 'Case 01'),
  ('1a000000-0000-0000-0000-000000000001', 2, '9a000000-0000-0000-0000-000000000002', 'Case 02');

insert into public.displays (id, code, qr_token, layout_id, shop_id, status)
select v.id, v.code, v.token, l.id, v.shop, 'assigned'
from public.display_layouts l,
  (values
    ('da000000-0000-0000-0000-000000000001'::uuid, 'GH-901', 'tokenAAAAAAAAAAAAAAAAAAA', '5a000000-0000-0000-0000-000000000001'::uuid),
    ('db000000-0000-0000-0000-000000000002'::uuid, 'GH-902', 'tokenBBBBBBBBBBBBBBBBBBB', '5b000000-0000-0000-0000-000000000002'::uuid)
  ) as v(id, code, token, shop)
where l.code = 'TEST-LAYOUT';

select private.ensure_stock_rows('da000000-0000-0000-0000-000000000001');
select private.ensure_stock_rows('db000000-0000-0000-0000-000000000002');

insert into public.device_models (id, brand_id, supplier_name, model_key, display_name, search_text)
values ('dd000000-0000-0000-0000-000000000001', null, 'GHTEST PHONE 12', 'GHTESTPHONE12', 'GHTEST PHONE 12', 'GHTESTPHONE12 GHPHONE12');
insert into public.compatibilities (product_id, device_model_id, status, flag_reasons)
values ('9a000000-0000-0000-0000-000000000001', 'dd000000-0000-0000-0000-000000000001', 'flagged', '{model_in_multiple_refs}');

-- ─── 1. Visiteur non connecté ────────────────────────────────────────────
set local role anon;
select throws_ok($$ select * from public.shops $$, '42501', null, 'Anonyme : aucune lecture des boutiques');
select throws_ok($$ select * from public.products $$, '42501', null, 'Anonyme : aucune lecture du catalogue');
select is(
  (public.resolve_display_token('tokenAAAAAAAAAAAAAAAAAAA') ->> 'status'),
  'login_required',
  'Anonyme : le QR demande une connexion sans rien divulguer'
);
reset role;

-- ─── 2. Isolation entre boutiques ────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);

select is((select count(*) from public.shops)::integer, 1, 'Employé A : ne voit que sa boutique');
select is((select count(*) from public.stock_levels where display_id = 'db000000-0000-0000-0000-000000000002')::integer, 0,
  'Employé A : ne voit pas le stock de la boutique B');
select is((select count(*) from public.stock_levels where display_id = 'da000000-0000-0000-0000-000000000001')::integer, 2,
  'Employé A : voit le stock de son présentoir');
select is((select count(*) from public.displays)::integer, 1, 'Employé A : ne voit que son présentoir');
select is((public.resolve_display_token('tokenBBBBBBBBBBBBBBBBBBB') ->> 'status'), 'forbidden',
  'Employé A : le QR d''une autre boutique est refusé');
select is((public.resolve_display_token('tokenAAAAAAAAAAAAAAAAAAA') ->> 'status'), 'ok',
  'Employé A : le QR de son présentoir est reconnu');
select ok((select count(*) from public.products) >= 2, 'Membre actif : lit le catalogue');
select throws_ok(
  $$ select public.record_sale('db000000-0000-0000-0000-000000000002', '9a000000-0000-0000-0000-000000000001', 1, null) $$,
  '42501', 'GH_FORBIDDEN', 'Employé A : ne peut pas vendre sur le présentoir B');

-- ─── 3. Règles de stock ──────────────────────────────────────────────────
select throws_ok(
  $$ select public.record_sale('da000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 1, null) $$,
  'P0001', 'GH_STOCK_INSUFFICIENT', 'Vente bloquée quand le stock est à zéro');
select throws_ok(
  $$ select public.record_stock_movement('da000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 'manual_in', 5, null, null) $$,
  '42501', 'GH_FORBIDDEN', 'Employé : ne peut pas faire d''entrée de stock');
select throws_ok(
  $$ update public.stock_levels set quantity = 99 $$,
  '42501', null, 'Aucune écriture directe dans le stock');
select throws_ok(
  $$ insert into public.stock_movements (shop_id, display_id, product_id, movement_type, quantity_delta, quantity_after)
     values ('5a000000-0000-0000-0000-000000000001', 'da000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 'manual_in', 1, 1) $$,
  '42501', null, 'Aucune écriture directe dans le registre');
select throws_ok(
  $$ select public.set_cart_item('da000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 1) $$,
  '42501', 'GH_FORBIDDEN', 'Employé : ne peut pas commander');
select is((select count(*) from public.orders)::integer, 0, 'Employé : ne voit pas les commandes');

-- Responsable A : entrée de stock puis vente par l'employé.
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select is(
  (public.record_stock_movement('da000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 'manual_in', 5, null, null) ->> 'quantity')::integer,
  5, 'Responsable : entrée de stock de 5');
select throws_ok(
  $$ select public.record_stock_movement('da000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 'adjustment', 3, '', null) $$,
  'P0001', 'GH_REASON_REQUIRED', 'Ajustement : motif obligatoire');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is(
  (public.record_sale('da000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 1, 'eeeeeeee-0000-0000-0000-000000000001') ->> 'quantity')::integer,
  4, 'Employé : vente déclarée, stock 5 → 4');
select is(
  public.record_sale('da000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 1, 'eeeeeeee-0000-0000-0000-000000000001'),
  jsonb_build_object('movement_id', (select max(id) from public.stock_movements), 'quantity', 4, 'duplicate', true),
  'Anti-doublon : la même action renvoyée deux fois n''est comptée qu''une fois');
select is((select quantity from public.stock_levels where display_id = 'da000000-0000-0000-0000-000000000001'
  and product_id = '9a000000-0000-0000-0000-000000000001'), 4, 'Stock toujours à 4 après le doublon');
select is(
  (select stock_quantity from public.search_catalog('ghphone 12', null, 'da000000-0000-0000-0000-000000000001', 10) limit 1),
  4, 'Recherche : modèle → référence → stock du présentoir');
select is(
  (select compatibility_status::text from public.search_catalog('GHTESTPHONE', null, 'da000000-0000-0000-0000-000000000001', 10) limit 1),
  'flagged', 'Recherche : la compatibilité douteuse reste signalée');
reset role;

select throws_ok(
  $$ update public.stock_movements set quantity_delta = 10 $$,
  'P0001', 'GH_IMMUTABLE_RECORD', 'Registre immuable, même pour l''administrateur de la base');
select throws_ok(
  $$ update public.compatibilities set status = 'validated' where device_model_id = 'dd000000-0000-0000-0000-000000000001' $$,
  'P0001', 'GH_REVIEW_REQUIRES_REVIEWER', 'Une compatibilité ne peut pas être validée sans relecteur identifié');

-- ─── 4. Commandes : le stock n'augmente qu'à la réception ───────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select isnt(public.set_cart_item('da000000-0000-0000-0000-000000000001', '9a000000-0000-0000-0000-000000000001', 3), null,
  'Responsable : ajout au panier');
select matches(
  public.submit_order((select id from public.orders where status = 'draft')),
  '^CMD-[0-9]{4}-[0-9]{6}$', 'Responsable : commande envoyée avec une référence');
select is((select quantity from public.stock_levels where display_id = 'da000000-0000-0000-0000-000000000001'
  and product_id = '9a000000-0000-0000-0000-000000000001'), 4, 'Commande envoyée : stock inchangé');
select is((select total_cents from public.orders where status = 'submitted'), 750, 'Prix figés : 3 × 2,50 €');
select throws_ok(
  $$ select public.receive_order((select id from public.orders where status = 'submitted'), null) $$,
  'P0001', 'GH_ORDER_INVALID_STATUS', 'Réception impossible avant confirmation SNOWOLF');
select throws_ok(
  $$ select public.admin_update_order_status((select id from public.orders where status = 'submitted'), 'confirmed', null) $$,
  '42501', 'GH_FORBIDDEN', 'Responsable : ne peut pas confirmer à la place de SNOWOLF');

select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select lives_ok(
  $$ select public.admin_update_order_status((select id from public.orders where status = 'submitted'), 'confirmed', null) $$,
  'SNOWOLF : confirme la commande');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select lives_ok(
  $$ select public.receive_order((select id from public.orders where status = 'confirmed'), null) $$,
  'Responsable : confirme la réception');
select is((select quantity from public.stock_levels where display_id = 'da000000-0000-0000-0000-000000000001'
  and product_id = '9a000000-0000-0000-0000-000000000001'), 7, 'Réception confirmée : stock 4 → 7');

-- ─── 5. Équipe et administration ─────────────────────────────────────────
select throws_ok(
  $$ select public.admin_create_shop('Boutique pirate', 'x@example.test') $$,
  '42501', 'GH_FORBIDDEN', 'Responsable : aucune fonction d''administration SNOWOLF');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select lives_ok(
  $$ select public.set_member_status((select id from public.shop_members where user_id = 'a0000000-0000-0000-0000-0000000000a3'), 'disabled') $$,
  'Administrateur boutique : désactive un employé');

select set_config('request.jwt.claims', '{"sub":"a0000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is((select count(*) from public.shops)::integer, 0, 'Employé désactivé : accès coupé immédiatement');

-- Préparation d'une boutique par SNOWOLF puis activation par le propriétaire.
select set_config('request.jwt.claims', '{"sub":"c0000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select public.admin_create_shop('Boutique Test C', 'new.owner@example.test', 'Lyon');
select set_config('request.jwt.claims', '{"sub":"d0000000-0000-0000-0000-00000000000d","role":"authenticated"}', true);
-- Acceptation explicite de l'invitation (correction F1 : plus d'acceptation automatique).
select isnt(public.accept_invitation((select id from public.get_my_invitations() limit 1)), null,
  'Propriétaire : invitation acceptée explicitement');
select is(
  (public.get_my_context() -> 'memberships' -> 0 ->> 'shop_status'),
  'active', 'Propriétaire : boutique activée, rôle administrateur');

reset role;
select * from finish();
rollback;
