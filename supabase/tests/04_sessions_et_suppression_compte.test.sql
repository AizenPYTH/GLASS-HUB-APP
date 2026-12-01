-- ═════════════════════════════════════════════════════════════════════════
-- Tests de la migration 9 : révocation effective des sessions, historique immuable compatible
-- avec l'anonymisation, suppression effective du compte d'authentification.
-- Données 100 % fictives, annulées en fin de test (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(32);

-- ─── Jeu de données fictif ───────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at) values
  ('94000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h.admin@example.test', now()),
  ('94000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h.admin2@example.test', now()),
  ('94000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h.owner@example.test', now()),
  ('94000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'h.employee@example.test', now());
update public.profiles set full_name = 'Employé H', phone = '0600000000' where id = '94000000-0000-0000-0000-0000000000a3';
insert into public.platform_admins (user_id, role) values
  ('94000000-0000-0000-0000-0000000000e1', 'admin'),
  ('94000000-0000-0000-0000-0000000000e2', 'admin');
insert into public.shops (id, name, status) values
  ('94a00000-0000-0000-0000-000000000001', 'H Boutique A', 'active'),
  ('94b00000-0000-0000-0000-000000000002', 'H Boutique B', 'active');
insert into public.shop_members (shop_id, user_id, role, is_owner) values
  ('94a00000-0000-0000-0000-000000000001', '94000000-0000-0000-0000-0000000000a1', 'admin', true),
  ('94a00000-0000-0000-0000-000000000001', '94000000-0000-0000-0000-0000000000a3', 'employee', false);
insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position)
select '94900000-0000-0000-0000-000000000095', pl.id, 'AI-95', 'TEST-H-AI-95', 'AI-95', 'active', 995
from public.product_lines pl where pl.code = 'GLASSHUB-AI';
insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('94c00000-0000-0000-0000-000000000001', 'TEST-H', 'Plan de test H', 1, false);
insert into public.display_layout_slots (layout_id, slot_number, product_id, label)
values ('94c00000-0000-0000-0000-000000000001', 1, '94900000-0000-0000-0000-000000000095', 'Case 01');
insert into public.displays (id, code, layout_id, shop_id, status)
values ('94d00000-0000-0000-0000-0000000000da', 'GH-981', '94c00000-0000-0000-0000-000000000001', '94a00000-0000-0000-0000-000000000001', 'assigned');
insert into public.stock_movements (shop_id, display_id, product_id, movement_type, quantity_delta, quantity_after, reason, performed_by) values
  ('94a00000-0000-0000-0000-000000000001', '94d00000-0000-0000-0000-0000000000da', '94900000-0000-0000-0000-000000000095', 'manual_in', 5, 5, 'Test', '94000000-0000-0000-0000-0000000000a1'),
  ('94a00000-0000-0000-0000-000000000001', '94d00000-0000-0000-0000-0000000000da', '94900000-0000-0000-0000-000000000095', 'sale', -2, 3, null, '94000000-0000-0000-0000-0000000000a3');
insert into public.audit_log (shop_id, actor_id, action, entity_type, entity_id, details) values
  ('94a00000-0000-0000-0000-000000000001', '94000000-0000-0000-0000-0000000000a1', 'member.invited', 'invitation', 'x', '{"email": "h.employee@example.test", "role": "employee"}'),
  ('94a00000-0000-0000-0000-000000000001', '94000000-0000-0000-0000-0000000000a3', 'stock.settings_updated', 'stock_level', 'y', '{"alert_threshold": 2}');
insert into public.shop_invitations (shop_id, email, role, invited_by, accepted_at) values
  ('94a00000-0000-0000-0000-000000000001', 'h.employee@example.test', 'employee', '94000000-0000-0000-0000-0000000000a1', now());
insert into public.shop_invitations (shop_id, email, role, invited_by) values
  ('94b00000-0000-0000-0000-000000000002', 'h.employee@example.test', 'employee', '94000000-0000-0000-0000-0000000000a1');
insert into auth.sessions (id, user_id, created_at, updated_at, not_after) values
  ('94e00000-0000-0000-0000-000000000001', '94000000-0000-0000-0000-0000000000a1', now(), now(), null),
  ('94e00000-0000-0000-0000-000000000002', '94000000-0000-0000-0000-0000000000a1', now(), now(), now() - interval '1 minute'),
  ('94e00000-0000-0000-0000-000000000003', '94000000-0000-0000-0000-0000000000a3', now(), now(), null);

-- ═══ 1. Révocation effective des sessions ═══════════════════════════════
select ok(
  exists (select 1 from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
          where r.rolname = 'authenticator' and 'pgrst.db_pre_request=guard.check_request' = any (s.setconfig)),
  'Sessions : la vérification est appliquée avant chaque requête de l’API');
select ok(has_function_privilege('authenticated', 'guard.check_request()', 'execute')
          and has_function_privilege('anon', 'guard.check_request()', 'execute'),
  'Sessions : vérification exécutable pour les visiteurs et les utilisateurs');
select is((select count(*)::int from information_schema.routines where routine_schema = 'guard'), 1,
  'Sessions : une seule fonction dans le schéma de garde (non exposé par l’API)');

set local role authenticated;
select set_config('request.jwt.claims', '', true);
select lives_ok($q$select guard.check_request()$q$, 'Sessions : requête sans session (visiteur) acceptée');
select set_config('request.jwt.claims', '{"sub":"94000000-0000-0000-0000-0000000000a1","role":"authenticated","session_id":"94e00000-0000-0000-0000-000000000001"}', true);
select lives_ok($q$select guard.check_request()$q$, 'Sessions : session ouverte acceptée');
select set_config('request.jwt.claims', '{"sub":"94000000-0000-0000-0000-0000000000a1","role":"authenticated","session_id":"94e00000-0000-0000-0000-0000000000ff"}', true);
select throws_ok($q$select guard.check_request()$q$, 'PT401', 'GH_SESSION_REVOKED',
  'Sessions : jeton d’une session fermée refusé immédiatement');
select set_config('request.jwt.claims', '{"sub":"94000000-0000-0000-0000-0000000000a1","role":"authenticated","session_id":"94e00000-0000-0000-0000-000000000002"}', true);
select throws_ok($q$select guard.check_request()$q$, 'PT401', 'GH_SESSION_REVOKED',
  'Sessions : session expirée côté serveur refusée');
reset role;

-- ═══ 2. Historique immuable : seule l'anonymisation passe ═══════════════
select throws_ok($q$update public.stock_movements set quantity_delta = 50 where reason = 'Test'$q$,
  'P0001', 'GH_IMMUTABLE_RECORD', 'Registre : modification d’une quantité refusée');
select throws_ok($q$update public.stock_movements set performed_by = null, quantity_delta = 50 where reason = 'Test'$q$,
  'P0001', 'GH_IMMUTABLE_RECORD', 'Registre : anonymisation déguisée (quantité changée) refusée');
select throws_ok($q$update public.stock_movements set performed_by = '94000000-0000-0000-0000-0000000000e1' where reason = 'Test'$q$,
  'P0001', 'GH_IMMUTABLE_RECORD', 'Registre : changement d’auteur refusé');
select throws_ok($q$delete from public.stock_movements where reason = 'Test'$q$,
  'P0001', 'GH_IMMUTABLE_RECORD', 'Registre : suppression refusée');
select throws_ok($q$update public.audit_log set action = 'x' where entity_id = 'x'$q$,
  'P0001', 'GH_IMMUTABLE_RECORD', 'Journal : modification d’une action refusée');
select throws_ok($q$update public.audit_log set details = details - 'role' where entity_id = 'x'$q$,
  'P0001', 'GH_IMMUTABLE_RECORD', 'Journal : seules les adresses e-mail peuvent être retirées');
select throws_ok($q$delete from public.audit_log where entity_id = 'x'$q$,
  'P0001', 'GH_IMMUTABLE_RECORD', 'Journal : suppression refusée');

-- ═══ 3. Suppression effective du compte d'authentification ══════════════
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"94000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select isnt(public.request_account_deletion('Je quitte la boutique'), null, 'Suppression : demande faite par l’employé');
reset role;
-- Identifiant de la demande du test, mémorisé (la base locale peut contenir d'autres demandes).
select set_config('h.request', (select id::text from public.account_deletion_requests where user_id = '94000000-0000-0000-0000-0000000000a3'), false);
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"94000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_delete_auth_account(current_setting('h.request')::uuid, 'SUPPRIMER')$q$,
  '42501', 'GH_FORBIDDEN', 'Suppression : réservée aux administrateurs SNOWOLF');
select set_config('request.jwt.claims', '{"sub":"94000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_delete_auth_account(current_setting('h.request')::uuid, 'oui')$q$,
  'P0001', 'GH_CONFIRMATION_REQUIRED', 'Suppression : confirmation explicite exigée');
select throws_ok($q$select public.admin_delete_auth_account(current_setting('h.request')::uuid, 'SUPPRIMER')$q$,
  'P0001', 'GH_DELETION_INVALID_STATUS', 'Suppression : impossible avant l’anonymisation du profil');
select lives_ok($q$select public.admin_complete_account_deletion(current_setting('h.request')::uuid, 'Anonymisé')$q$,
  'Suppression : profil anonymisé (étape 1)');
reset role;
update public.shop_members set status = 'active', disabled_at = null where user_id = '94000000-0000-0000-0000-0000000000a3';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"94000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_delete_auth_account(current_setting('h.request')::uuid, 'SUPPRIMER')$q$,
  'P0001', 'GH_ACCOUNT_STILL_ACTIVE', 'Suppression : refusée si un accès à une boutique est encore actif');
reset role;
update public.shop_members set status = 'disabled', disabled_at = now() where user_id = '94000000-0000-0000-0000-0000000000a3';
insert into public.account_deletion_requests (user_id, email, status, processed_at)
values ('94000000-0000-0000-0000-0000000000e2', 'h.admin2@example.test', 'completed', now());
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"94000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_delete_auth_account((select id from public.account_deletion_requests where user_id = '94000000-0000-0000-0000-0000000000e2'), 'SUPPRIMER')$q$,
  'P0001', 'GH_ACCOUNT_PROTECTED', 'Suppression : un compte SNOWOLF ne peut pas être supprimé ainsi');
select lives_ok($q$select public.admin_delete_auth_account(current_setting('h.request')::uuid, 'SUPPRIMER')$q$,
  'Suppression : compte d’authentification supprimé (étape 2)');
reset role;

select is((select count(*)::int from auth.users where id = '94000000-0000-0000-0000-0000000000a3'), 0,
  'Suppression : le compte d’authentification n’existe plus');
select is((select count(*)::int from auth.sessions where user_id = '94000000-0000-0000-0000-0000000000a3'), 0,
  'Suppression : toutes ses sessions sont fermées (jetons refusés immédiatement)');
select is((select count(*)::int from public.profiles where id = '94000000-0000-0000-0000-0000000000a3')
          + (select count(*)::int from public.shop_members where user_id = '94000000-0000-0000-0000-0000000000a3'), 0,
  'Suppression : profil et adhésions supprimés');
select is((select string_agg(quantity_delta || '/' || quantity_after || '/' || coalesce(performed_by::text, 'anonyme'), ',' order by quantity_delta)
           from public.stock_movements where display_id = '94d00000-0000-0000-0000-0000000000da'),
  '-2/3/anonyme,5/5/94000000-0000-0000-0000-0000000000a1',
  'Suppression : registre intact, seul l’auteur de la vente devient anonyme');
select is((select details::text from public.audit_log where entity_id = 'x'), '{"role": "employee"}',
  'Suppression : adresse e-mail retirée du journal, le reste conservé');
select is((select actor_id from public.audit_log where entity_id = 'y'), null,
  'Suppression : auteur anonymisé dans le journal');
select is((select count(*)::int from public.shop_invitations where email = 'h.employee@example.test'), 0,
  'Suppression : plus aucune invitation ne porte son adresse');
select is((select (user_id is null) || '/' || (email is null) || '/' || (reason is null) || '/' || (auth_deleted_at is not null)
                  || '/' || (auth_deleted_by = '94000000-0000-0000-0000-0000000000e1')
           from public.account_deletion_requests where id = current_setting('h.request')::uuid),
  'true/true/true/true/true', 'Suppression : demande conservée comme preuve, sans donnée personnelle');
select is((select count(*)::int from public.audit_log where action = 'account.auth_deleted' and entity_id = current_setting('h.request')),
  1,
  'Suppression : action tracée dans le journal');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"94000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_delete_auth_account(current_setting('h.request')::uuid, 'SUPPRIMER')$q$,
  'P0001', 'GH_DELETION_INVALID_STATUS', 'Suppression : impossible une seconde fois');
reset role;

select * from finish();
rollback;
