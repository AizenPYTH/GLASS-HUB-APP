-- ═════════════════════════════════════════════════════════════════════════
-- Suivi des clients pour l'administration SNOWOLF (pgTAP) — `npm run db:test`
-- Comptes, boutiques et références 100 % fictifs, annulés en fin de test (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

-- ─── Jeu de données fictif ───────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('a2000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'suivi.owner.a@example.test', now(), '{"full_name":"Gérant Suivi"}'),
  ('b2000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'suivi.owner.b@example.test', now(), '{}'),
  ('c2000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'suivi.staff@example.test', now(), '{}');
insert into public.platform_admins (user_id, role) values ('c2000000-0000-0000-0000-00000000000c', 'admin');

insert into public.shops (id, name, status) values
  ('5a200000-0000-0000-0000-000000000001', 'Boutique Suivi A', 'active'),
  ('5b200000-0000-0000-0000-000000000002', 'Boutique Suivi B', 'active');
insert into public.shop_members (shop_id, user_id, role, is_owner) values
  ('5a200000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-00000000000a', 'admin', true),
  ('5b200000-0000-0000-0000-000000000002', 'b2000000-0000-0000-0000-00000000000b', 'admin', true);

insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position, unit_price_cents, supplier_main_model)
select '9c000000-0000-0000-0000-000000000001', pl.id, 'AI-95', 'SUIVI-AI-95', 'REF-AI-95', 'active', 995, 300, 'ZXSUIVI MAIN'
from public.product_lines pl where pl.code = 'GLASSHUB-AI';
insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('1c000000-0000-0000-0000-000000000001', 'TEST-SUIVI', 'Plan suivi', 1, false);
insert into public.display_layout_slots (layout_id, slot_number, product_id, label)
values ('1c000000-0000-0000-0000-000000000001', 1, '9c000000-0000-0000-0000-000000000001', 'Case 01');
insert into public.displays (id, code, qr_token, layout_id, shop_id, status) values
  ('dc200000-0000-0000-0000-000000000001', 'GH-961', 'tokenSUIVIAAAAAAAAAAAAAA', '1c000000-0000-0000-0000-000000000001', '5a200000-0000-0000-0000-000000000001', 'assigned'),
  ('dd200000-0000-0000-0000-000000000002', 'GH-962', 'tokenSUIVIBBBBBBBBBBBBBB', '1c000000-0000-0000-0000-000000000001', '5b200000-0000-0000-0000-000000000002', 'assigned');
select private.ensure_stock_rows('dc200000-0000-0000-0000-000000000001');
select private.ensure_stock_rows('dd200000-0000-0000-0000-000000000002');

-- Boutique A : réassort de 10, ventes de 2 + 1, puis une vente annulée → 2 vendues.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a2000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select public.record_stock_movement('dc200000-0000-0000-0000-000000000001', '9c000000-0000-0000-0000-000000000001', 'manual_in', 10, 'Réassort de test', gen_random_uuid());
select public.record_sale('dc200000-0000-0000-0000-000000000001', '9c000000-0000-0000-0000-000000000001', 2, gen_random_uuid());
select public.record_sale('dc200000-0000-0000-0000-000000000001', '9c000000-0000-0000-0000-000000000001', 1, gen_random_uuid());
select public.record_stock_movement('dc200000-0000-0000-0000-000000000001', '9c000000-0000-0000-0000-000000000001', 'manual_in', 1, 'Vente annulée', gen_random_uuid());

-- ─── 1. Réservé à SNOWOLF ────────────────────────────────────────────────
select throws_like(
  $$ select public.admin_clients_activity() $$,
  '%GH_FORBIDDEN%', 'Propriétaire de boutique : suivi des clients refusé');

select set_config('request.jwt.claims', '{"sub":"c2000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select lives_ok($$ select public.admin_clients_activity() $$, 'SNOWOLF : suivi des clients disponible');

-- ─── 2. Ventes par client ────────────────────────────────────────────────
create temp table suivi as
select c
from jsonb_array_elements(public.admin_clients_activity() -> 'clients') c;

select is((select (c ->> 'sold_total')::int from suivi where c ->> 'name' = 'Boutique Suivi A'), 2,
  'Ventes nettes : 3 vendues moins 1 annulée');
select is((select (c ->> 'sold_7d')::int from suivi where c ->> 'name' = 'Boutique Suivi A'), 2,
  'Ventes sur 7 jours');
select is((select (c ->> 'sold_today')::int from suivi where c ->> 'name' = 'Boutique Suivi A'), 2,
  'Ventes du jour');
select ok((select c ->> 'last_sale_at' from suivi where c ->> 'name' = 'Boutique Suivi A') is not null,
  'Date de la dernière vente');
select is((select (c ->> 'stock_units')::int from suivi where c ->> 'name' = 'Boutique Suivi A'), 8,
  'Stock restant de la boutique');
select is((select c -> 'displays' -> 0 ->> 'code' from suivi where c ->> 'name' = 'Boutique Suivi A'), 'GH-961',
  'Présentoir vendu à la boutique (à qui)');
select is((select (c ->> 'sold_total')::int from suivi where c ->> 'name' = 'Boutique Suivi B'), 0,
  'Boutique sans vente : 0');

-- ─── 3. Présentoirs vendus ───────────────────────────────────────────────
select ok(
  (select (r ->> 'displays_sold')::int >= 2
      and (r ->> 'displays_sold')::int + (r ->> 'displays_available')::int <= (r ->> 'displays_total')::int
   from (select public.admin_clients_activity() as r) t),
  'Présentoirs vendus et disponibles cohérents avec le total');

-- ─── 4. Anonyme et temps réel ────────────────────────────────────────────
reset role;
set local role anon;
select throws_ok($$ select public.admin_clients_activity() $$, '42501', null,
  'Anonyme : suivi des clients inaccessible');
reset role;
select ok(
  exists (select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'),
  'Commandes diffusées en direct (temps réel)');

select * from finish();
rollback;
