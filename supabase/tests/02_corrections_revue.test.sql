-- ═════════════════════════════════════════════════════════════════════════
-- Tests des corrections F1 à F5 issues de la revue technique du 30/11/2026.
-- Chaque bloc reproduit une faille : ces tests ÉCHOUENT sur le schéma d'avant
-- correction et RÉUSSISSENT après (F6 et les accès concurrents sont couverts
-- par supabase/tests/concurrency/run.sh, qui exige plusieurs sessions).
-- Données 100 % fictives, annulées en fin de test (rollback).
-- ═════════════════════════════════════════════════════════════════════════
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(58);

-- Outils de test : exécutent une requête et renvoient null / le message d'erreur au lieu
-- d'interrompre le fichier (permet de constater l'échec sur l'ancien schéma).
create schema gh_test;
grant usage on schema gh_test to authenticated, anon;
create function gh_test.try_int(p_sql text) returns integer language plpgsql as $$
declare v integer;
begin
  execute p_sql into v;
  return v;
exception when others then
  return null;
end;
$$;
create function gh_test.try_text(p_sql text) returns text language plpgsql as $$
declare v text;
begin
  execute p_sql into v;
  return v;
exception when others then
  return 'ERREUR: ' || sqlerrm;
end;
$$;
grant execute on all functions in schema gh_test to authenticated, anon;

-- ─── Jeu de données fictif ───────────────────────────────────────────────
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at) values
  ('f1000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f.owner.a@example.test', now()),
  ('f1000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f.manager.a@example.test', now()),
  ('f1000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f.employee.a@example.test', now()),
  ('f1000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f.owner.b@example.test', now()),
  ('f1000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f.user.c@example.test', now()),
  ('f1000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f.user.d@example.test', null),
  ('f1000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'f.staff@example.test', now());

insert into public.platform_admins (user_id, role) values ('f1000000-0000-0000-0000-0000000000e1', 'admin');

insert into public.shops (id, name, status) values
  ('f1a00000-0000-0000-0000-000000000001', 'F1 Boutique A', 'active'),
  ('f1b00000-0000-0000-0000-000000000002', 'F1 Boutique B', 'active');

insert into public.shop_members (shop_id, user_id, role, is_owner) values
  ('f1a00000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-0000000000a1', 'admin', true),
  ('f1a00000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-0000000000a2', 'manager', false),
  ('f1a00000-0000-0000-0000-000000000001', 'f1000000-0000-0000-0000-0000000000a3', 'employee', false),
  ('f1b00000-0000-0000-0000-000000000002', 'f1000000-0000-0000-0000-0000000000b1', 'admin', true);

insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position, unit_price_cents)
select v.id, pl.id, v.code, 'TEST-F-' || v.code, v.code, 'active', v.pos, v.price
from public.product_lines pl,
  (values
    ('f1900000-0000-0000-0000-000000000096'::uuid, 'AI-96', 996, 300),
    ('f1900000-0000-0000-0000-000000000097'::uuid, 'AI-97', 997, 500)
  ) as v(id, code, pos, price)
where pl.code = 'GLASSHUB-AI';

insert into public.display_layouts (id, code, name, slot_count, is_active)
values ('f1c00000-0000-0000-0000-000000000001', 'TEST-F', 'Plan de test F', 2, false);
insert into public.display_layout_slots (layout_id, slot_number, product_id, label) values
  ('f1c00000-0000-0000-0000-000000000001', 1, 'f1900000-0000-0000-0000-000000000096', 'Case 01'),
  ('f1c00000-0000-0000-0000-000000000001', 2, 'f1900000-0000-0000-0000-000000000097', 'Case 02');

insert into public.displays (id, code, qr_token, layout_id, shop_id, status) values
  ('f1d00000-0000-0000-0000-0000000000da', 'GH-981', 'tokenF1AAAAAAAAAAAAAAAAA', 'f1c00000-0000-0000-0000-000000000001', 'f1a00000-0000-0000-0000-000000000001', 'assigned'),
  ('f1d00000-0000-0000-0000-0000000000db', 'GH-982', 'tokenF1BBBBBBBBBBBBBBBBB', 'f1c00000-0000-0000-0000-000000000001', 'f1b00000-0000-0000-0000-000000000002', 'assigned');
select private.ensure_stock_rows('f1d00000-0000-0000-0000-0000000000da');
select private.ensure_stock_rows('f1d00000-0000-0000-0000-0000000000db');
update public.stock_levels set quantity = 10
where display_id in ('f1d00000-0000-0000-0000-0000000000da', 'f1d00000-0000-0000-0000-0000000000db');

-- Invitations (créées comme le ferait invite_shop_member)
insert into public.shop_invitations (id, shop_id, email, role, invited_by, expires_at) values
  ('f1e00000-0000-0000-0000-000000000001', 'f1a00000-0000-0000-0000-000000000001', 'f.owner.b@example.test', 'employee', 'f1000000-0000-0000-0000-0000000000a1', now() + interval '14 days'),
  ('f1e00000-0000-0000-0000-000000000002', 'f1a00000-0000-0000-0000-000000000001', 'f.user.c@example.test', 'employee', 'f1000000-0000-0000-0000-0000000000a1', now() + interval '14 days'),
  ('f1e00000-0000-0000-0000-000000000003', 'f1a00000-0000-0000-0000-000000000001', 'f.user.d@example.test', 'employee', 'f1000000-0000-0000-0000-0000000000a1', now() + interval '14 days'),
  ('f1e00000-0000-0000-0000-000000000004', 'f1b00000-0000-0000-0000-000000000002', 'f.user.c@example.test', 'employee', 'f1000000-0000-0000-0000-0000000000b1', now() - interval '1 day');

-- ═══ F1 · Rattachement à une boutique sans consentement ══════════════════
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);

-- Reproduit le chargement de session de l'ancienne application (acceptation groupée automatique).
do $$
begin
  perform public.accept_pending_invitations();
exception when undefined_function then
  null;
end;
$$;
select is(jsonb_array_length(public.get_my_context() -> 'memberships'), 1,
  'F1 · Aucun rattachement sans acceptation explicite (chargement de session)');
select hasnt_function('public', 'accept_pending_invitations',
  'F1 · L’acceptation automatique groupée n’existe plus');
select is(gh_test.try_int($q$select count(*)::int from public.get_my_invitations()$q$), 1,
  'F1 · L’invité voit son invitation en attente');
select is(gh_test.try_text($q$select shop_name from public.get_my_invitations() limit 1$q$), 'F1 Boutique A',
  'F1 · L’invitation indique la boutique qui invite');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select throws_ok($q$select public.accept_invitation('f1e00000-0000-0000-0000-000000000001')$q$,
  'P0001', 'GH_INVITATION_NOT_FOUND', 'F1 · Impossible d’accepter l’invitation d’un autre utilisateur');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
select lives_ok($q$select public.accept_invitation('f1e00000-0000-0000-0000-000000000001')$q$,
  'F1 · Acceptation explicite par l’invité');
select is(jsonb_array_length(public.get_my_context() -> 'memberships'), 2,
  'F1 · Rattachement effectif uniquement après acceptation');
select throws_ok($q$select public.accept_invitation('f1e00000-0000-0000-0000-000000000001')$q$,
  'P0001', 'GH_INVITATION_EXPIRED', 'F1 · Une invitation ne s’accepte qu’une fois');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
select lives_ok($q$select public.decline_invitation('f1e00000-0000-0000-0000-000000000002')$q$,
  'F1 · Refus explicite d’une invitation');
select is(jsonb_array_length(public.get_my_context() -> 'memberships'), 0,
  'F1 · Aucun rattachement après refus');
select throws_ok($q$select public.accept_invitation('f1e00000-0000-0000-0000-000000000002')$q$,
  'P0001', 'GH_INVITATION_EXPIRED', 'F1 · Une invitation refusée ne peut plus être acceptée');
select throws_ok($q$select public.accept_invitation('f1e00000-0000-0000-0000-000000000004')$q$,
  'P0001', 'GH_INVITATION_EXPIRED', 'F1 · Une invitation expirée est refusée');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
select throws_ok($q$select public.accept_invitation('f1e00000-0000-0000-0000-000000000003')$q$,
  '42501', 'GH_EMAIL_NOT_CONFIRMED', 'F1 · Acceptation impossible sans e-mail vérifié');
reset role;

-- ═══ F2 · Anti-doublon non limité à son périmètre ════════════════════════
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is(gh_test.try_int($q$select (public.record_sale('f1d00000-0000-0000-0000-0000000000da', 'f1900000-0000-0000-0000-000000000096', 1, 'f2000000-0000-4000-8000-000000000001') ->> 'quantity')::int$q$),
  9, 'F2 · Vente de la boutique A enregistrée');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
select throws_ok($q$select public.record_sale('f1d00000-0000-0000-0000-0000000000db', 'f1900000-0000-0000-0000-000000000096', 1, 'f2000000-0000-4000-8000-000000000001')$q$,
  'P0001', 'GH_REQUEST_ID_CONFLICT', 'F2 · Identifiant rejoué par une autre boutique : refus, aucune donnée de A renvoyée');
select is(gh_test.try_int($q$select quantity from public.stock_levels where display_id = 'f1d00000-0000-0000-0000-0000000000db' and product_id = 'f1900000-0000-0000-0000-000000000096'$q$),
  10, 'F2 · Stock de la boutique B inchangé');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select throws_ok($q$select public.record_sale('f1d00000-0000-0000-0000-0000000000da', 'f1900000-0000-0000-0000-000000000097', 1, 'f2000000-0000-4000-8000-000000000001')$q$,
  'P0001', 'GH_REQUEST_ID_CONFLICT', 'F2 · Même identifiant pour une autre référence : refus explicite');
select is(gh_test.try_text($q$select public.record_sale('f1d00000-0000-0000-0000-0000000000da', 'f1900000-0000-0000-0000-000000000096', 1, 'f2000000-0000-4000-8000-000000000001') ->> 'duplicate'$q$),
  'true', 'F2 · Le véritable doublon reste reconnu');
select is(gh_test.try_int($q$select quantity from public.stock_levels where display_id = 'f1d00000-0000-0000-0000-0000000000da' and product_id = 'f1900000-0000-0000-0000-000000000096'$q$),
  9, 'F2 · Aucun double comptage');
reset role;

-- ═══ F3 · Changement de présentoir laissant un stock incohérent ══════════
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select throws_ok($q$update public.displays set shop_id = 'f1b00000-0000-0000-0000-000000000002' where id = 'f1d00000-0000-0000-0000-0000000000da'$q$,
  '42501', null, 'F3 · Changement direct de boutique interdit, même pour un admin SNOWOLF');
select throws_ok($q$insert into public.displays (code, layout_id, shop_id, status) values ('GH-983', 'f1c00000-0000-0000-0000-000000000001', 'f1b00000-0000-0000-0000-000000000002', 'assigned')$q$,
  '42501', null, 'F3 · Création directe d’un présentoir interdite (fonction dédiée obligatoire)');
select lives_ok($q$update public.displays set name = 'Vitrine' where id = 'f1d00000-0000-0000-0000-0000000000da'$q$,
  'F3 · Le nom du présentoir reste modifiable par SNOWOLF');
reset role;

-- Même en contournant les droits (SQL direct), la cohérence est garantie par la base.
select throws_ok($q$update public.displays set shop_id = 'f1b00000-0000-0000-0000-000000000002' where id = 'f1d00000-0000-0000-0000-0000000000da'$q$,
  'P0001', 'GH_DISPLAY_HAS_STOCK', 'F3 · Changement de boutique refusé tant que le présentoir contient du stock');
select throws_ok($q$update public.stock_levels set shop_id = 'f1a00000-0000-0000-0000-000000000001' where display_id = 'f1d00000-0000-0000-0000-0000000000db'$q$,
  'P0001', 'GH_STOCK_SHOP_MISMATCH', 'F3 · Une ligne de stock ne peut pas pointer vers une autre boutique que son présentoir');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_release_display('f1d00000-0000-0000-0000-0000000000da')$q$,
  'P0001', 'GH_DISPLAY_HAS_STOCK', 'F3 · Libération refusée tant qu’il reste du stock');

-- La boutique A vide son présentoir (inventaire à zéro, motif obligatoire).
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select lives_ok($q$select public.record_stock_movement('f1d00000-0000-0000-0000-0000000000da', 'f1900000-0000-0000-0000-000000000096', 'adjustment', 0, 'Retour du présentoir', null)$q$,
  'F3 · Inventaire à zéro (référence 1)');
select lives_ok($q$select public.record_stock_movement('f1d00000-0000-0000-0000-0000000000da', 'f1900000-0000-0000-0000-000000000097', 'adjustment', 0, 'Retour du présentoir', null)$q$,
  'F3 · Inventaire à zéro (référence 2)');
select lives_ok($q$select public.set_cart_item('f1d00000-0000-0000-0000-0000000000da', 'f1900000-0000-0000-0000-000000000096', 2)$q$,
  'F3 · Panier de la boutique A');
select lives_ok($q$select public.submit_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000da' and status = 'draft'))$q$,
  'F3 · Commande envoyée par la boutique A');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select throws_ok($q$select public.admin_release_display('f1d00000-0000-0000-0000-0000000000da')$q$,
  'P0001', 'GH_DISPLAY_HAS_OPEN_ORDERS', 'F3 · Libération refusée avec une commande en cours');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000a2","role":"authenticated"}', true);
select lives_ok($q$select public.cancel_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000da' and status = 'submitted'))$q$,
  'F3 · Commande annulée par la boutique A');
select lives_ok($q$select public.set_cart_item('f1d00000-0000-0000-0000-0000000000da', 'f1900000-0000-0000-0000-000000000097', 1)$q$,
  'F3 · Nouveau panier (brouillon) de la boutique A');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select lives_ok($q$select public.admin_release_display('f1d00000-0000-0000-0000-0000000000da')$q$,
  'F3 · Libération possible : stock à zéro, aucune commande en cours');
select is(gh_test.try_text($q$select status::text from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000da' and created_at = (select max(created_at) from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000da')$q$),
  'cancelled', 'F3 · Le panier de l’ancienne boutique est annulé à la libération');
select lives_ok($q$select public.admin_assign_display('f1d00000-0000-0000-0000-0000000000da', 'f1b00000-0000-0000-0000-000000000002')$q$,
  'F3 · Réattribution du présentoir à la boutique B');
reset role;

select is((select count(*)::int from public.stock_levels sl join public.displays d on d.id = sl.display_id
           where d.id = 'f1d00000-0000-0000-0000-0000000000da' and sl.shop_id is distinct from d.shop_id),
  0, 'F3 · Aucune ligne de stock incohérente après le changement de boutique');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select is((select count(*)::int from public.stock_levels where display_id = 'f1d00000-0000-0000-0000-0000000000da'),
  0, 'F3 · L’ancienne boutique ne voit plus le stock de ce présentoir');
select ok((select count(*) from public.stock_movements where display_id = 'f1d00000-0000-0000-0000-0000000000da') > 0,
  'F3 · L’ancienne boutique conserve son historique de mouvements');
select throws_ok($q$select public.record_sale('f1d00000-0000-0000-0000-0000000000da', 'f1900000-0000-0000-0000-000000000096', 1, null)$q$,
  '42501', 'GH_FORBIDDEN', 'F3 · L’ancienne boutique ne peut plus vendre sur ce présentoir');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
select is((select count(*)::int || '/' || coalesce(sum(quantity), -1)::int from public.stock_levels where display_id = 'f1d00000-0000-0000-0000-0000000000da'),
  '2/0', 'F3 · La nouvelle boutique reçoit des lignes de stock à zéro');
reset role;

-- ═══ F4 · Réceptions partielles ou excédentaires ═════════════════════════
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
select lives_ok($q$select public.set_cart_item('f1d00000-0000-0000-0000-0000000000db', 'f1900000-0000-0000-0000-000000000096', 3)$q$,
  'F4 · Panier : 3 × AI-96');
select lives_ok($q$select public.submit_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'draft'))$q$,
  'F4 · Commande envoyée');
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000e1","role":"authenticated"}', true);
select lives_ok($q$select public.admin_update_order_status((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'submitted'), 'confirmed', null)$q$,
  'F4 · Commande confirmée par SNOWOLF');

select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
select throws_ok($q$select public.receive_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'confirmed'), '[{"product_id":"f1900000-0000-0000-0000-000000000096","quantity":5}]')$q$,
  'P0001', 'GH_RECEIVED_EXCEEDS_ORDERED', 'F4 · Réception supérieure à la quantité commandée refusée');
select is(gh_test.try_int($q$select quantity from public.stock_levels where display_id = 'f1d00000-0000-0000-0000-0000000000db' and product_id = 'f1900000-0000-0000-0000-000000000096'$q$),
  10, 'F4 · Stock inchangé après le refus');
select throws_ok($q$select public.receive_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'confirmed'), '[{"product_id":"f1900000-0000-0000-0000-0000000000ff","quantity":1}]')$q$,
  'P0001', 'GH_INVALID_RECEPTION', 'F4 · Référence absente de la commande refusée');
select throws_ok($q$select public.receive_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'confirmed'), '[{"product_id":"f1900000-0000-0000-0000-000000000096","quantity":1},{"product_id":"f1900000-0000-0000-0000-000000000096","quantity":1}]')$q$,
  'P0001', 'GH_INVALID_RECEPTION', 'F4 · Référence déclarée deux fois refusée');
select throws_ok($q$select public.receive_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'confirmed'), '[{"product_id":"f1900000-0000-0000-0000-000000000096","quantity":-1}]')$q$,
  'P0001', 'GH_INVALID_RECEPTION', 'F4 · Quantité négative refusée');
select throws_ok($q$select public.receive_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'confirmed'), '[]')$q$,
  'P0001', 'GH_INVALID_RECEPTION', 'F4 · Liste de réception incomplète refusée');
select throws_ok($q$select public.receive_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'confirmed'), '{"product_id":"f1900000-0000-0000-0000-000000000096","quantity":3}')$q$,
  'P0001', 'GH_INVALID_RECEPTION', 'F4 · Réception qui n’est pas une liste refusée');
select throws_ok($q$select public.receive_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'confirmed'), '[{"product_id":"f1900000-0000-0000-0000-000000000096"}]')$q$,
  'P0001', 'GH_INVALID_RECEPTION', 'F4 · Ligne de réception sans quantité refusée');
select lives_ok($q$select public.receive_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'confirmed'), '[{"product_id":"f1900000-0000-0000-0000-000000000096","quantity":2}]')$q$,
  'F4 · Réception partielle acceptée (2 sur 3)');
select is(gh_test.try_text($q$select (select quantity from public.stock_levels where display_id = 'f1d00000-0000-0000-0000-0000000000db' and product_id = 'f1900000-0000-0000-0000-000000000096') || '|' || o.has_shortage || '|' || oi.quantity_received from public.orders o join public.order_items oi on oi.order_id = o.id where o.display_id = 'f1d00000-0000-0000-0000-0000000000db' and o.status = 'received'$q$),
  '12|true|2', 'F4 · Stock +2 seulement, écart de livraison signalé, quantité reçue enregistrée');
select throws_ok($q$select public.receive_order((select id from public.orders where display_id = 'f1d00000-0000-0000-0000-0000000000db' and status = 'received'), null)$q$,
  'P0001', 'GH_ORDER_INVALID_STATUS', 'F4 · Pas de seconde réception pour une commande reçue');
reset role;

-- ═══ F5 · Droits d'exécution trop larges sur les fonctions internes ══════
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
   where p.pronamespace = 'private'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute')),
  array['colleague_ids', 'compact_search_key', 'has_catalog_access', 'is_platform_admin', 'is_platform_staff', 'my_sold_model_ids', 'shops_with_permission'],
  'F5 · Un utilisateur connecté ne peut exécuter que les fonctions internes requises par les règles RLS');
select is(
  (select count(*)::int from pg_proc p where p.pronamespace = 'private'::regnamespace and has_function_privilege('anon', p.oid, 'execute')),
  0, 'F5 · Aucune fonction interne exécutable par un visiteur');
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
   where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')),
  array['find_shop', 'resolve_activation', 'resolve_display_token', 'submit_model_lookup'],
  'F5 · Seuls la résolution de QR, la reconnaissance de boutique, l’activation et l’envoi du modèle du client (jeton à usage unique) sont ouverts aux visiteurs');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"f1000000-0000-0000-0000-0000000000a3","role":"authenticated"}', true);
select lives_ok($q$update public.profiles set full_name = 'Employé A' where id = 'f1000000-0000-0000-0000-0000000000a3'$q$,
  'F5 · Les déclencheurs internes fonctionnent toujours avec les droits réduits');
reset role;

select * from finish();
rollback;
