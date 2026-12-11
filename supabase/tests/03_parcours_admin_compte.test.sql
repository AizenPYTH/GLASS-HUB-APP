-- ═════════════════════════════════════════════════════════════════════════
-- Tests des parcours d'administration et de compte (migration 8).
-- Données 100 % fictives, annulées en fin de test (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(35);

-- ─── Jeu de données fictif ───────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at) values
  ('93000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'g.admin@example.test', now()),
  ('93000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'g.support@example.test', now()),
  ('93000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'g.owner.a@example.test', now()),
  ('93000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'g.manager.a@example.test', now()),
  ('93000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'g.employee.a@example.test', now()),
  ('93000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'g.owner.b@example.test', now());
update public.profiles set full_name = 'Employé G' where id = '93000000-0000-0000-0000-0000000000a3';

insert into public.platform_admins (user_id, role) values
  ('93000000-0000-0000-0000-0000000000e1', 'admin'),
  ('93000000-0000-0000-0000-0000000000e2', 'support');

insert into public.shops (id, name, status) values
  ('93a00000-0000-0000-0000-000000000001', 'G Boutique A', 'active'),
  ('93b00000-0000-0000-0000-000000000002', 'G Boutique B', 'active');
insert into public.shop_members (shop_id, user_id, role, is_owner) values
  ('93a00000-0000-0000-0000-000000000001', '93000000-0000-0000-0000-0000000000a1', 'admin', true),
  ('93a00000-0000-0000-0000-000000000001', '93000000-0000-0000-0000-0000000000a2', 'manager', false),
  ('93a00000-0000-0000-0000-000000000001', '93000000-0000-0000-0000-0000000000a3', 'employee', false),
  ('93b00000-0000-0000-0000-000000000002', '93000000-0000-0000-0000-0000000000b1', 'admin', true);

insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position)
select v.id, pl.id, v.code, 'TEST-G-' || v.code, v.code, 'active', v.pos
from public.product_lines pl,
  (values ('93900000-0000-0000-0000-000000000093'::uuid, 'AI-93', 993),
          ('93900000-0000-0000-0000-000000000094'::uuid, 'AI-94', 994)) as v(id, code, pos)
where pl.code = 'GLASSHUB-AI';
insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('93c00000-0000-0000-0000-000000000001', 'TEST-G', 'Plan de test G', 2, false);
insert into public.display_layout_slots (layout_id, slot_number, product_id, label) values
  ('93c00000-0000-0000-0000-000000000001', 1, '93900000-0000-0000-0000-000000000093', 'Case 01'),
  ('93c00000-0000-0000-0000-000000000001', 2, '93900000-0000-0000-0000-000000000094', 'Case 02');
insert into public.displays (id, code, layout_id, shop_id, status) values
  ('93d00000-0000-0000-0000-0000000000da', 'GH-971', '93c00000-0000-0000-0000-000000000001', '93a00000-0000-0000-0000-000000000001', 'assigned'),
  ('93d00000-0000-0000-0000-0000000000db', 'GH-972', '93c00000-0000-0000-0000-000000000001', '93b00000-0000-0000-0000-000000000002', 'assigned');
select private.ensure_stock_rows('93d00000-0000-0000-0000-0000000000da');
select private.ensure_stock_rows('93d00000-0000-0000-0000-0000000000db');

insert into public.device_models (id, supplier_name, model_key, display_name, search_text) values
  ('93e00000-0000-0000-0000-000000000001', 'G PHONE 1', 'GPHONE1', 'G PHONE 1', 'GPHONE1'),
  ('93e00000-0000-0000-0000-000000000002', 'G PHONE 2', 'GPHONE2', 'G PHONE 2', 'GPHONE2');
insert into public.compatibilities (id, product_id, device_model_id, status, flag_reasons) values
  ('93f00000-0000-0000-0000-000000000001', '93900000-0000-0000-0000-000000000093', '93e00000-0000-0000-0000-000000000001', 'flagged', '{model_in_multiple_refs}'),
  ('93f00000-0000-0000-0000-000000000002', '93900000-0000-0000-0000-000000000094', '93e00000-0000-0000-0000-000000000002', 'supplier', '{}');
insert into public.catalog_imports (id, file_name, file_sha256, sheet_name, row_count)
values ('93f10000-0000-0000-0000-000000000001', 'test.xlsx', repeat('9', 64), 'Feuille', 0);
insert into public.catalog_issues (id, import_id, issue_type, severity, title)
values ('93f20000-0000-0000-0000-000000000001', '93f10000-0000-0000-0000-000000000001', 'test', 'warning', 'Anomalie de test');
insert into public.shop_invitations (shop_id, email, role, invited_by)
values ('93b00000-0000-0000-0000-000000000002', 'g.employee.a@example.test', 'employee', '93000000-0000-0000-0000-0000000000b1');

set local role authenticated;

-- ═══ Prix ═════════════════════════════════════════════════════════════════
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select throws_ok($q$select public.admin_set_product_prices('93900000-0000-0000-0000-000000000093', 300, 1490)$q$,
  '42501', 'GH_FORBIDDEN', 'Prix : un responsable de boutique ne peut pas saisir de prix');
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000e2","role":"authenticated"}', true);
select throws_ok($q$select public.admin_set_product_prices('93900000-0000-0000-0000-000000000093', 300, 1490)$q$,
  '42501', 'GH_FORBIDDEN', 'Prix : le support SNOWOLF (lecture seule) ne peut pas saisir de prix');
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_set_product_prices('93900000-0000-0000-0000-000000000093', -1, 1490)$q$,
  'P0001', 'GH_INVALID_PRICE', 'Prix : valeur négative refusée');
select lives_ok($q$select public.admin_set_product_prices('93900000-0000-0000-0000-000000000093', 300, 1490)$q$,
  'Prix : saisie par un administrateur SNOWOLF');
-- L'auteur (prices_updated_by) n'est plus lisible par l'API (privilèges par colonne, protection
-- du catalogue) : il est vérifié dans le journal d'audit.
select is((select unit_price_cents || '/' || recommended_retail_price_cents || '/' || exists (
             select 1 from public.audit_log
             where action = 'product.prices_updated' and entity_id = '93900000-0000-0000-0000-000000000093'
               and actor_id = '93000000-0000-0000-0000-0000000000e1')
           from public.products where id = '93900000-0000-0000-0000-000000000093'),
  '300/1490/true', 'Prix : valeurs enregistrées avec l’auteur de la saisie');
select is((select count(*)::int from public.audit_log where action = 'product.prices_updated' and entity_id = '93900000-0000-0000-0000-000000000093'),
  1, 'Prix : saisie journalisée');
select throws_ok($q$update public.products set unit_price_cents = 1 where id = '93900000-0000-0000-0000-000000000093'$q$,
  '42501', null, 'Catalogue : aucune modification directe d’une référence, même par un admin');
select throws_ok($q$update public.device_models set display_name = 'X' where id = '93e00000-0000-0000-0000-000000000001'$q$,
  '42501', null, 'Catalogue : aucune modification directe d’un nom de modèle fournisseur');

-- ═══ Revue humaine des compatibilités ════════════════════════════════════
select throws_ok($q$select public.admin_review_compatibility('93f00000-0000-0000-0000-000000000001', 'validated', '')$q$,
  'P0001', 'GH_REVIEW_NOTE_REQUIRED', 'Revue : une décision sans motif est refusée');
select throws_ok($q$update public.compatibilities set status = 'validated' where id = '93f00000-0000-0000-0000-000000000001'$q$,
  '42501', null, 'Revue : aucune validation directe sans passer par la fonction tracée');
select lives_ok($q$select public.admin_review_compatibility('93f00000-0000-0000-0000-000000000001', 'validated', 'Confirmé par le fournisseur le 01/12')$q$,
  'Revue : validation humaine motivée');
select is((select status::text || '/' || (reviewed_by = '93000000-0000-0000-0000-0000000000e1') || '/' || review_note
           from public.compatibilities where id = '93f00000-0000-0000-0000-000000000001'),
  'validated/true/Confirmé par le fournisseur le 01/12', 'Revue : décision, auteur et motif enregistrés');
select lives_ok($q$select public.admin_review_compatibility('93f00000-0000-0000-0000-000000000002', 'flagged', 'Doute signalé par une boutique')$q$,
  'Revue : une compatibilité peut être remise « à vérifier »');
select is((select flag_reasons from public.compatibilities where id = '93f00000-0000-0000-0000-000000000002'),
  array['manual_review'], 'Revue : motif « revue manuelle » ajouté');
select is((select count(*)::int from public.audit_log where action = 'catalog.compatibility_reviewed'
            and entity_id in ('93f00000-0000-0000-0000-000000000001', '93f00000-0000-0000-0000-000000000002')),
  2, 'Revue : chaque décision est journalisée');
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_review_compatibility('93f00000-0000-0000-0000-000000000002', 'rejected', 'Je ne suis pas SNOWOLF')$q$,
  '42501', 'GH_FORBIDDEN', 'Revue : réservée à SNOWOLF (refusée à un administrateur de boutique)');

-- ═══ Anomalies du catalogue ══════════════════════════════════════════════
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select lives_ok($q$select public.admin_resolve_catalog_issue('93f20000-0000-0000-0000-000000000001', 'resolved', 'Réponse du fournisseur reçue')$q$,
  'Anomalie : traitée avec un motif');
select throws_ok($q$update public.catalog_issues set status = 'open' where id = '93f20000-0000-0000-0000-000000000001'$q$,
  '42501', null, 'Anomalie : aucune modification directe');

-- ═══ Stock initial tracé ═════════════════════════════════════════════════
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select throws_ok($q$select public.admin_record_initial_stock('93d00000-0000-0000-0000-0000000000da', '[{"product_id":"93900000-0000-0000-0000-000000000093","quantity":5}]')$q$,
  '42501', 'GH_FORBIDDEN', 'Stock initial : réservé à SNOWOLF');
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_record_initial_stock('93d00000-0000-0000-0000-0000000000da', '[{"product_id":"93900000-0000-0000-0000-000000000093","quantity":0}]')$q$,
  'P0001', 'GH_INVALID_RECEPTION', 'Stock initial : quantité nulle refusée');
select throws_ok($q$select public.admin_record_initial_stock('93d00000-0000-0000-0000-0000000000da', '[{"product_id":"93900000-0000-0000-0000-0000000000ff","quantity":2}]')$q$,
  'P0001', 'GH_INVALID_RECEPTION', 'Stock initial : référence absente du présentoir refusée');
select is(public.admin_record_initial_stock('93d00000-0000-0000-0000-0000000000da',
  '[{"product_id":"93900000-0000-0000-0000-000000000093","quantity":5},{"product_id":"93900000-0000-0000-0000-000000000094","quantity":3}]'),
  2, 'Stock initial : enregistré pour 2 références');
select is((select string_agg(sl.quantity || '=' || coalesce(m.total, 0), ',' order by sl.product_id)
           from public.stock_levels sl
           left join (select product_id, sum(quantity_delta) as total from public.stock_movements
                      where display_id = '93d00000-0000-0000-0000-0000000000da' and movement_type = 'initial' group by product_id) m
             on m.product_id = sl.product_id
           where sl.display_id = '93d00000-0000-0000-0000-0000000000da'),
  '5=5,3=3', 'Stock initial : le solde est exactement la somme du registre');
select throws_ok($q$select public.admin_record_initial_stock('93d00000-0000-0000-0000-0000000000da', '[{"product_id":"93900000-0000-0000-0000-000000000093","quantity":1}]')$q$,
  'P0001', 'GH_INITIAL_STOCK_NOT_ALLOWED', 'Stock initial : impossible une seconde fois');
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
select is((select count(*)::int from public.stock_movements where display_id = '93d00000-0000-0000-0000-0000000000da'),
  0, 'Stock initial : invisible pour une autre boutique');

-- ═══ Suppression de compte ═══════════════════════════════════════════════
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select isnt(public.request_account_deletion('Je quitte la boutique'), null, 'Suppression : demande enregistrée');
select is(jsonb_array_length(public.get_my_context() -> 'memberships'), 0, 'Suppression : accès aux boutiques coupés immédiatement');
select is((select count(*)::int from public.account_deletion_requests where status = 'pending'),
  1, 'Suppression : une seule demande en cours (visible par son auteur)');
select is(public.request_account_deletion(null), (select id from public.account_deletion_requests where status = 'pending' and user_id = '93000000-0000-0000-0000-0000000000a3'),
  'Suppression : une nouvelle demande renvoie la demande existante');
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select is((select count(*)::int from public.account_deletion_requests), 0, 'Suppression : invisible pour un autre utilisateur');
select throws_ok($q$select public.admin_complete_account_deletion('00000000-0000-0000-0000-000000000000', null)$q$,
  '42501', 'GH_FORBIDDEN', 'Suppression : clôture réservée à SNOWOLF');
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select lives_ok($q$select public.admin_complete_account_deletion((select id from public.account_deletion_requests where status = 'pending' and user_id = '93000000-0000-0000-0000-0000000000a3'), 'Traitée')$q$,
  'Suppression : clôturée par SNOWOLF');
reset role;
select is((select coalesce(full_name, '∅') || '/' || coalesce(email, '∅') from public.profiles where id = '93000000-0000-0000-0000-0000000000a3')
          || '/' || (select (revoked_at is not null)::text from public.shop_invitations where email = 'g.employee.a@example.test'),
  '∅/∅/true', 'Suppression : profil anonymisé et invitations en attente révoquées');

-- ═══ Statistiques ═══════════════════════════════════════════════════════
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000e2","role":"authenticated"}', true);
select ok(public.admin_get_overview() ?& array['sales_7d', 'stock_alerts', 'deletion_requests_pending', 'products_unpriced', 'users_total'],
  'Statistiques : indicateurs enrichis accessibles au support SNOWOLF');
select set_config('request.jwt.claims', '{"sub":"93000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_get_overview()$q$, '42501', 'GH_FORBIDDEN',
  'Statistiques : inaccessibles à un administrateur de boutique');
reset role;

select * from finish();
rollback;
