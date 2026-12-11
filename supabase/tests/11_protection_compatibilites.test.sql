-- ═════════════════════════════════════════════════════════════════════════
-- Protection de la base de compatibilités (pgTAP) — `npm run db:test`
-- Comptes, boutiques, références et modèles 100 % fictifs, annulés en fin de test (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(52);

-- ─── Jeu de données fictif ───────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values
  ('a1000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'prot.owner.a@example.test', now(), '{"full_name":"Gérant A"}'),
  ('a1000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'prot.manager.a@example.test', now(), '{}'),
  ('a1000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'prot.employee.a@example.test', now(), '{}'),
  ('b1000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'prot.owner.b@example.test', now(), '{}'),
  ('c1000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'prot.staff@example.test', now(), '{}');

insert into public.platform_admins (user_id, role) values ('c1000000-0000-0000-0000-00000000000c', 'admin');

insert into public.shops (id, name, status) values
  ('5a100000-0000-0000-0000-000000000001', 'Boutique Protection A', 'active'),
  ('5b100000-0000-0000-0000-000000000002', 'Boutique Protection B', 'active');

insert into public.shop_members (shop_id, user_id, role, is_owner) values
  ('5a100000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a', 'admin', true),
  ('5a100000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-0000000000a2', 'manager', false),
  ('5a100000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-0000000000a3', 'employee', false),
  ('5b100000-0000-0000-0000-000000000002', 'b1000000-0000-0000-0000-00000000000b', 'admin', true);

insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position, unit_price_cents, supplier_main_model)
select v.id, pl.id, v.code, 'PROT-' || v.code, 'REF-' || v.code, 'active', v.pos, 300, 'ZXTEST MAIN'
from public.product_lines pl,
  (values
    ('9b000000-0000-0000-0000-000000000001'::uuid, 'AI-97', 997),
    ('9b000000-0000-0000-0000-000000000002'::uuid, 'AI-96', 996)
  ) as v(id, code, pos)
where pl.code = 'GLASSHUB-AI';

insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('1b000000-0000-0000-0000-000000000001', 'TEST-PROT', 'Plan protection', 2, false);
insert into public.display_layout_slots (layout_id, slot_number, product_id, label, note) values
  ('1b000000-0000-0000-0000-000000000001', 1, '9b000000-0000-0000-0000-000000000001', 'Case 01', 'Note interne'),
  ('1b000000-0000-0000-0000-000000000001', 2, '9b000000-0000-0000-0000-000000000002', 'Case 02', null);

insert into public.displays (id, code, qr_token, layout_id, shop_id, status) values
  ('da100000-0000-0000-0000-000000000001', 'GH-951', 'tokenPROTAAAAAAAAAAAAAAA', '1b000000-0000-0000-0000-000000000001', '5a100000-0000-0000-0000-000000000001', 'assigned'),
  ('db100000-0000-0000-0000-000000000002', 'GH-952', 'tokenPROTBBBBBBBBBBBBBBB', '1b000000-0000-0000-0000-000000000001', '5b100000-0000-0000-0000-000000000002', 'assigned');
select private.ensure_stock_rows('da100000-0000-0000-0000-000000000001');
select private.ensure_stock_rows('db100000-0000-0000-0000-000000000002');

-- 60 modèles fictifs compatibles avec la référence 1, dont 3 aussi avec la référence 2.
insert into public.device_models (id, brand_id, supplier_name, model_key, display_name, search_text)
select
  ('dd100000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid,
  null,
  'ORIGINE ZXTEST ' || lpad(n::text, 2, '0'),
  'ZXTEST' || lpad(n::text, 2, '0'),
  'ZXTEST ' || lpad(n::text, 2, '0'),
  'ZXTEST' || lpad(n::text, 2, '0')
from generate_series(1, 60) n;
insert into public.compatibilities (product_id, device_model_id, status, flag_reasons)
select '9b000000-0000-0000-0000-000000000001', dm.id, 'flagged', '{model_in_multiple_refs}'
from public.device_models dm where dm.model_key like 'ZXTEST%';
insert into public.compatibilities (product_id, device_model_id, status)
select '9b000000-0000-0000-0000-000000000002', dm.id, 'supplier'
from public.device_models dm where dm.model_key in ('ZXTEST01', 'ZXTEST02', 'ZXTEST03');

-- ─── 1. Lecture directe : employé ────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);

select is((select count(*) from public.compatibilities), 0::bigint,
  'Employé : aucune compatibilité lisible directement (table fermée)');
select is((select count(*) from public.device_models), 0::bigint,
  'Employé : aucun modèle lisible directement (hors modèles vendus par sa boutique)');
select is((select count(*) from public.product_lines), 0::bigint,
  'Employé : gammes fournisseur invisibles');
select throws_ok($$ select code from public.products limit 1 $$, '42501', null,
  'Employé : code AI illisible (privilège de colonne)');
select throws_ok($$ select supplier_ref_label from public.products limit 1 $$, '42501', null,
  'Employé : libellé de référence fournisseur illisible');
select throws_ok($$ select import_key from public.products limit 1 $$, '42501', null,
  'Employé : clé d''import illisible');
select throws_ok($$ select supplier_name from public.device_models limit 1 $$, '42501', null,
  'Employé : nom fournisseur des modèles illisible');
select throws_ok($$ select note from public.display_layout_slots limit 1 $$, '42501', null,
  'Employé : notes internes du plan illisibles');
select ok((select count(*) from public.products where id = '9b000000-0000-0000-0000-000000000001' and supplier_main_model is not null) = 1,
  'Employé : la fiche d''une case reste lisible (prix, modèle principal) pour le stock et le plan');

-- ─── 2. Recherche protégée ───────────────────────────────────────────────
select is(
  (public.catalog_search('ZXTEST 05', 'da100000-0000-0000-0000-000000000001') ->> 'outcome'),
  'ok', 'Recherche normale : acceptée');
select ok(
  (select bool_and((e ->> 'slot_number')::int = 1 and e ? 'stock_quantity')
   from jsonb_array_elements(public.catalog_search('ZXTEST 05', 'da100000-0000-0000-0000-000000000001') -> 'results') e),
  'Recherche normale : la case exacte et le stock de la boutique sont renvoyés');
select ok(
  (public.catalog_search('ZXTEST 06', 'da100000-0000-0000-0000-000000000001')::text
     !~ '(product_code|supplier_name|flag_reasons|compatibility_status|AI-9|ORIGINE|REF-)'),
  'Recherche : aucun code AI, nom fournisseur, motif d''anomalie ni libellé de référence');
select is(
  (public.catalog_search('', 'da100000-0000-0000-0000-000000000001') ->> 'outcome'),
  'too_short', 'Recherche vide refusée (pas de liste complète)');
select is(
  jsonb_array_length(public.catalog_search('Z', 'da100000-0000-0000-0000-000000000001') -> 'results'),
  0, 'Recherche d''un caractère : aucun résultat');
select is(
  jsonb_array_length(public.catalog_search('ZXTEST', 'da100000-0000-0000-0000-000000000001') -> 'results'),
  25, 'Recherche large : 25 résultats au plus');
select is(
  (public.catalog_search('ZXTEST', 'da100000-0000-0000-0000-000000000001') ->> 'truncated'),
  'true', 'Recherche large : signale qu''il faut préciser');
select ok(
  jsonb_array_length(public.catalog_search('ZXT', 'da100000-0000-0000-0000-000000000001') -> 'results') <= 10,
  'Recherche courte (3 caractères) : 10 résultats au plus');
select ok(
  (select bool_and(product_code is null and supplier_name = model_name and flag_reasons = '{}')
   from public.search_catalog('ZXTEST 07', null, 'da100000-0000-0000-0000-000000000001', 200)),
  'Ancienne recherche (apps installées) : codes et noms fournisseur masqués');
select is(
  (select count(*) from public.search_catalog('ZXTEST', null, 'da100000-0000-0000-0000-000000000001', 200)),
  25::bigint, 'Ancienne recherche : même plafond de 25 lignes (au lieu de 200)');
select is(
  (select count(*) from public.search_catalog('', null, null, 200)),
  0::bigint, 'Ancienne recherche vide : plus de parcours complet');

-- ─── 3. Fiche d'une case ─────────────────────────────────────────────────
select is(
  (public.catalog_product('9b000000-0000-0000-0000-000000000001', 'da100000-0000-0000-0000-000000000001') ->> 'compatibility_mode'),
  'none', 'Fiche : aucune compatibilité transmise sans autorisation SNOWOLF');
select is(
  jsonb_array_length(public.catalog_product('9b000000-0000-0000-0000-000000000001', 'da100000-0000-0000-0000-000000000001') -> 'compatibilities'),
  0, 'Fiche : la liste complète des modèles n''est pas envoyée');
select is(
  (public.catalog_product('9b000000-0000-0000-0000-000000000001', 'da100000-0000-0000-0000-000000000001') -> 'compatible_total'),
  'null'::jsonb, 'Fiche : pas même le nombre de modèles compatibles');
select is(
  jsonb_array_length(public.catalog_product('9b000000-0000-0000-0000-000000000001', 'da100000-0000-0000-0000-000000000001', 'dd100000-0000-0000-0000-000000000009') -> 'compatibilities'),
  0, 'Fiche ouverte depuis une recherche : aucune compatibilité affichée en bas');
select ok(
  (public.catalog_product('9b000000-0000-0000-0000-000000000001', 'da100000-0000-0000-0000-000000000001')::text
     !~ '("code"|supplier_ref_label|import_key|ORIGINE|REF-|AI-9)'),
  'Fiche : aucune référence interne');

-- ─── 4. Isolation entre boutiques ────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"b1000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select throws_like(
  $$ select public.catalog_search('ZXTEST 05', 'da100000-0000-0000-0000-000000000001') $$,
  '%GH_FORBIDDEN%', 'Autre boutique : recherche avec le présentoir d''une autre boutique refusée');
select throws_like(
  $$ select public.catalog_product('9b000000-0000-0000-0000-000000000001', 'da100000-0000-0000-0000-000000000001') $$,
  '%GH_FORBIDDEN%', 'Autre boutique : fiche avec le stock d''une autre boutique refusée');
select is((select count(*) from public.compatibilities), 0::bigint,
  'Propriétaire : aucune compatibilité lisible directement non plus');

-- ─── 5. Anonyme ──────────────────────────────────────────────────────────
reset role;
set local role anon;
select throws_ok($$ select public.catalog_search('ZXTEST 05') $$, '42501', null,
  'Anonyme : recherche protégée inaccessible');
select throws_ok($$ select public.catalog_product('9b000000-0000-0000-0000-000000000001') $$, '42501', null,
  'Anonyme : fiche protégée inaccessible');

-- ─── 6. Journal ──────────────────────────────────────────────────────────
reset role;
select ok(
  (select count(*) from private.catalog_access_log
   where user_id = 'a1000000-0000-0000-0000-0000000000a3' and shop_id = '5a100000-0000-0000-0000-000000000001') >= 10,
  'Chaque recherche est journalisée (boutique, utilisateur, date)');
select ok(
  (select count(distinct device_model_id) from private.catalog_reveals
   where user_id = 'a1000000-0000-0000-0000-0000000000a3') >= 20,
  'Les modèles montrés sont comptés (repérage d''une reconstitution progressive)');

-- ─── 7. Limite de fréquence ──────────────────────────────────────────────
update private.catalog_settings set user_per_minute = 3;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select public.catalog_search('ZXTEST 11', 'da100000-0000-0000-0000-000000000001');
select public.catalog_search('ZXTEST 12', 'da100000-0000-0000-0000-000000000001');
select public.catalog_search('ZXTEST 13', 'da100000-0000-0000-0000-000000000001');
select is(
  (public.catalog_search('ZXTEST 14', 'da100000-0000-0000-0000-000000000001') ->> 'outcome'),
  'rate_limited', 'Au-delà de la limite par minute : recherche refusée');
select is(
  jsonb_array_length(public.catalog_search('ZXTEST 14', 'da100000-0000-0000-0000-000000000001') -> 'results'),
  0, 'Recherche refusée : aucun résultat transmis');
select is(
  jsonb_array_length(public.catalog_product('9b000000-0000-0000-0000-000000000001', 'da100000-0000-0000-0000-000000000001', 'dd100000-0000-0000-0000-000000000014') -> 'compatibilities'),
  0, 'Fiche limitée : toujours aucune compatibilité transmise');
select ok(
  (public.catalog_product('9b000000-0000-0000-0000-000000000001', 'da100000-0000-0000-0000-000000000001') ->> 'unit_price_cents') is not null,
  'Fiche : prix et case restent disponibles malgré la limite (vente non bloquée)');

-- ─── 8. Balayage : alerte, blocage temporaire, levée par SNOWOLF ─────────
reset role;
update private.catalog_settings set user_per_minute = 1000, sweep_alert = 3, sweep_block = 5;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select public.catalog_search('ZXTEST 21', 'da100000-0000-0000-0000-000000000001');
select public.catalog_search('ZXTEST 22', 'da100000-0000-0000-0000-000000000001');
select public.catalog_search('ZXTEST 23', 'da100000-0000-0000-0000-000000000001');
select public.catalog_search('ZXTEST 24', 'da100000-0000-0000-0000-000000000001');
select public.catalog_search('ZXTEST 25', 'da100000-0000-0000-0000-000000000001');
select is(
  (public.catalog_search('ZXTEST 26', 'da100000-0000-0000-0000-000000000001') ->> 'outcome'),
  'blocked', 'Balayage repéré : compte bloqué temporairement');
reset role;
select ok(
  exists (select 1 from private.catalog_alerts
          where user_id = 'a1000000-0000-0000-0000-00000000000a' and reason = 'sweep'
            and severity = 'critical' and blocked_until > now() and status = 'open'),
  'Balayage : alerte administrateur créée avec blocage');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is(
  (public.catalog_search('ZXTEST 31', 'da100000-0000-0000-0000-000000000001') ->> 'outcome'),
  'ok', 'Le blocage vise le compte en cause, pas ses collègues');
select throws_like($$ select public.admin_catalog_protection() $$, '%GH_FORBIDDEN%',
  'Boutique : tableau de protection SNOWOLF inaccessible');
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select ok(
  jsonb_array_length(public.admin_catalog_protection() -> 'alerts') >= 1,
  'SNOWOLF : l''alerte est visible dans l''administration');
select lives_ok(
  $$ select public.admin_resolve_catalog_alert(
       (select (a ->> 'id')::uuid from jsonb_array_elements(public.admin_catalog_protection() -> 'alerts') a
        where a ->> 'reason' = 'sweep' and a ->> 'user_id' = 'a1000000-0000-0000-0000-00000000000a' limit 1), 'Contrôlé') $$,
  'SNOWOLF : clôture de l''alerte');
reset role;
update private.catalog_settings set sweep_alert = 1000, sweep_block = 1000;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select is(
  (public.catalog_search('ZXTEST 27', 'da100000-0000-0000-0000-000000000001') ->> 'outcome'),
  'ok', 'Alerte close : le compte peut de nouveau chercher');

-- ─── 9. Volume de modèles montrés ────────────────────────────────────────
reset role;
update private.catalog_settings set user_day_alert = 10, user_day_block = 20;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"b1000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);
select public.catalog_search('ZXTEST', 'db100000-0000-0000-0000-000000000002');
select is(
  (public.catalog_search('ZXTEST 40', 'db100000-0000-0000-0000-000000000002') ->> 'outcome'),
  'blocked', 'Trop de modèles différents montrés en 24 h : blocage temporaire');

-- ─── 10. Droits par boutique (administration SNOWOLF) ────────────────────
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
select throws_like(
  $$ select public.admin_set_catalog_access('5a100000-0000-0000-0000-000000000001', true, true, 50) $$,
  '%GH_FORBIDDEN%', 'Propriétaire : ne peut pas s''accorder la liste complète');
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select lives_ok(
  $$ select public.admin_set_catalog_access('5a100000-0000-0000-0000-000000000001', true, true, 1) $$,
  'SNOWOLF : liste complète accordée à une boutique');
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is(
  jsonb_array_length(public.catalog_product('9b000000-0000-0000-0000-000000000001', 'da100000-0000-0000-0000-000000000001') -> 'compatibilities'),
  60, 'Liste complète autorisée par SNOWOLF : la fiche l''affiche');
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select public.admin_set_catalog_access('5a100000-0000-0000-0000-000000000001', false, false, 1);
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is(
  (public.catalog_search('ZXTEST 33', 'da100000-0000-0000-0000-000000000001') ->> 'outcome'),
  'disabled', 'Recherche suspendue par SNOWOLF pour la boutique');

-- ─── 11. Accès SNOWOLF conservés ─────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"c1000000-0000-0000-0000-00000000000c","role":"authenticated"}', true);
select ok((select count(*) from public.compatibilities where product_id = '9b000000-0000-0000-0000-000000000001') = 60,
  'SNOWOLF : lecture directe des compatibilités conservée');
select is(
  (select code from public.admin_catalog_products() where id = '9b000000-0000-0000-0000-000000000001'),
  'AI-97', 'SNOWOLF : codes AI disponibles dans l''administration');

-- ─── 12. Stock et ventes inchangés ───────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select public.record_stock_movement('da100000-0000-0000-0000-000000000001', '9b000000-0000-0000-0000-000000000001', 'manual_in', 4, 'Réassort de test', gen_random_uuid());
select set_config('request.jwt.claims', '{"sub":"a1000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is(
  (public.record_sale('da100000-0000-0000-0000-000000000001', '9b000000-0000-0000-0000-000000000001', 1, gen_random_uuid(), 'dd100000-0000-0000-0000-000000000005') ->> 'quantity')::int,
  3, 'Vente « Vendu » : stock décrémenté comme avant');
select is(
  (select display_name from public.device_models),
  'ZXTEST 05', 'Historique des ventes : seul le nom du modèle vendu est lisible');

select * from finish();
rollback;
