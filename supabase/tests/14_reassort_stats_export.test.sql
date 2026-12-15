-- ═════════════════════════════════════════════════════════════════════════
-- Réassort en un geste, statistiques, export comptable et pilotage SNOWOLF (pgTAP)
-- `npm run db:test` — comptes, boutiques et références 100 % fictifs, annulés en fin de test.
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(24);

-- ─── Jeu de données fictif ───────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('a4000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stats.owner@example.test', now(), '{}'),
  ('e4000000-0000-0000-0000-00000000000e', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stats.employee@example.test', now(), '{}'),
  ('b4000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stats.other@example.test', now(), '{}'),
  ('c4000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'stats.staff@example.test', now(), '{}');
insert into public.platform_admins (user_id, role) values ('c4000000-0000-0000-0000-00000000000c', 'admin');

insert into public.shops (id, name, status) values
  ('5a400000-0000-0000-0000-000000000001', 'Boutique Stats Y', 'active'),
  ('5b400000-0000-0000-0000-000000000002', 'Boutique Voisine Y', 'active');
insert into public.shop_members (shop_id, user_id, role, is_owner) values
  ('5a400000-0000-0000-0000-000000000001', 'a4000000-0000-0000-0000-00000000000a', 'admin', true),
  ('5a400000-0000-0000-0000-000000000001', 'e4000000-0000-0000-0000-00000000000e', 'employee', false),
  ('5b400000-0000-0000-0000-000000000002', 'b4000000-0000-0000-0000-00000000000b', 'admin', true);

insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position, unit_price_cents, supplier_main_model)
select v.id::uuid, pl.id, v.code, v.import_key, v.label, 'active', v.pos, v.cost, v.model
from public.product_lines pl,
  (values
    ('9e000000-0000-0000-0000-000000000001', 'AI-95', 'FICT-AI-95', 'REF-AI-95', 995, 300, 'ZXSTATS UN'),
    ('9e000000-0000-0000-0000-000000000002', 'AI-96', 'FICT-AI-96', 'REF-AI-96', 996, 300, 'ZXSTATS DEUX')
  ) as v(id, code, import_key, label, pos, cost, model)
where pl.code = 'GLASSHUB-AI';
insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('1e000000-0000-0000-0000-000000000001', 'TEST-STATS', 'Plan stats', 2, false);
insert into public.display_layout_slots (layout_id, slot_number, product_id, label) values
  ('1e000000-0000-0000-0000-000000000001', 1, '9e000000-0000-0000-0000-000000000001', 'Case 01'),
  ('1e000000-0000-0000-0000-000000000001', 2, '9e000000-0000-0000-0000-000000000002', 'Case 02');
insert into public.displays (id, code, qr_token, layout_id, shop_id, status) values
  ('dc400000-0000-0000-0000-000000000001', 'GH-981', 'tokenSTATSAAAAAAAAAAAAAA', '1e000000-0000-0000-0000-000000000001', '5a400000-0000-0000-0000-000000000001', 'assigned');
select private.ensure_stock_rows('dc400000-0000-0000-0000-000000000001');

-- Stock : case 1 remplie (10) puis 9 vendues (reste 1 ≤ seuil 2) ; case 2 vide.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a4000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select public.set_shop_price('5a400000-0000-0000-0000-000000000001', '9e000000-0000-0000-0000-000000000001', 1000);
select public.record_stock_movement('dc400000-0000-0000-0000-000000000001', '9e000000-0000-0000-0000-000000000001', 'manual_in', 10, 'Réassort de test', gen_random_uuid());
select public.record_sale('dc400000-0000-0000-0000-000000000001', '9e000000-0000-0000-0000-000000000001', 9, gen_random_uuid());

-- ─── Réassort en un geste ────────────────────────────────────────────────
create temp table sugg as select public.restock_suggestions('dc400000-0000-0000-0000-000000000001') s;
select is((select jsonb_array_length(s) from sugg), 2, 'Réassort : deux cases à recommander');
select is((select s -> 0 ->> 'reason' from sugg), 'empty', 'Réassort : la case vide passe en premier');
select is((select (s -> 0 ->> 'suggested')::int from sugg), 10, 'Réassort : une case vide est remplie à 10');
select is((select (e ->> 'suggested')::int from sugg, jsonb_array_elements(s) e where (e ->> 'slot_number')::int = 1), 9,
  'Réassort : une case sous le seuil est complétée jusqu''à 10');

select is((public.fill_restock_cart('dc400000-0000-0000-0000-000000000001') ->> 'units')::int, 19,
  'Réassort : le panier est rempli en un geste (19 vitres)');
select is((public.fill_restock_cart('dc400000-0000-0000-0000-000000000001') ->> 'units')::int, 0,
  'Réassort : un second geste n''ajoute rien');
select is((select jsonb_array_length(public.restock_suggestions('dc400000-0000-0000-0000-000000000001'))), 2,
  'Réassort : le panier ne masque pas les suggestions (non encore commandé)');

select set_config('request.jwt.claims', '{"sub":"b4000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_ok($$ select public.restock_suggestions('dc400000-0000-0000-0000-000000000001') $$, '42501', null,
  'Réassort : une autre boutique ne voit rien');
select throws_ok($$ select public.fill_restock_cart('dc400000-0000-0000-0000-000000000001') $$, '42501', null,
  'Réassort : une autre boutique ne remplit pas le panier');

-- ─── Statistiques ────────────────────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"a4000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
create temp table st as select public.shop_sales_stats('5a400000-0000-0000-0000-000000000001') s;
select is((select jsonb_array_length(s -> 'weeks') from st), 12, 'Stats : 12 semaines');
select is((select jsonb_array_length(s -> 'months') from st), 12, 'Stats : 12 mois');
select is((select (s -> 'weeks' -> 11 ->> 'units')::int from st), 9, 'Stats : 9 vitres cette semaine');
select is((select (s -> 'weeks' -> 11 ->> 'revenue_cents')::int from st), 9000, 'Stats : chiffre d''affaires 9 × 10 €');
select is((select (s -> 'top_references' -> 0 ->> 'units')::int from st), 9, 'Stats : case la plus vendue');

select set_config('request.jwt.claims', '{"sub":"e4000000-0000-0000-0000-00000000000e","role":"authenticated"}', true);
select throws_ok($$ select public.shop_sales_stats('5a400000-0000-0000-0000-000000000001') $$, '42501', null,
  'Stats : réservées au propriétaire (pas aux employés)');
select throws_ok($$ select public.create_export_ticket('5a400000-0000-0000-0000-000000000001', 'sales', date_trunc('month', now())::date) $$,
  '42501', null, 'Export : interdit aux employés');

-- ─── Export comptable ────────────────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"a4000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
create temp table ticket as
  select public.create_export_ticket('5a400000-0000-0000-0000-000000000001', 'sales', date_trunc('month', now())::date) t;
grant select on ticket to service_role;
select is((select length(t ->> 'token') from ticket), 48, 'Export : ticket de 48 caractères');
select throws_ok($$ select public.create_export_ticket('5a400000-0000-0000-0000-000000000001', 'sales', '2025-12-01') $$,
  'GH_INVALID_EXPORT', 'Export : mois hors période refusé');
select throws_ok(format('select public.redeem_export_ticket(%L)', (select t ->> 'token' from ticket)), '42501', null,
  'Export : un utilisateur ne peut pas lire un ticket directement');

reset role;
set local role service_role;
select ok((select public.redeem_export_ticket((select t ->> 'token' from ticket)) ->> 'csv')
  like 'Date;Heure;Présentoir;Case;Modèle vendu;Opération;Quantité;Prix de vente unitaire;Montant%',
  'Export : le serveur obtient le CSV des ventes');
select is(public.redeem_export_ticket((select t ->> 'token' from ticket)), null, 'Export : ticket à usage unique');

-- ─── Pilotage SNOWOLF ────────────────────────────────────────────────────
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a4000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select public.submit_order(
  (select o.id from public.orders o where o.display_id = 'dc400000-0000-0000-0000-000000000001' and o.status = 'draft'),
  null);
select throws_ok($$ select public.admin_picking_list() $$, '42501', null, 'Préparation : réservée à SNOWOLF');

select set_config('request.jwt.claims', '{"sub":"c4000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select is((select (o ->> 'units')::int from jsonb_array_elements(public.admin_picking_list() -> 'orders') o
           where o ->> 'display_code' = 'GH-981'), 19, 'Préparation : le carton contient les 19 vitres');
select ok((select (p ->> 'open_order')::boolean from jsonb_array_elements(public.admin_restock_priorities()) p
           where p ->> 'code' = 'GH-981'), 'Réassort prioritaire : la commande en cours est signalée');

select * from finish();
rollback;
