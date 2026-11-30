#!/usr/bin/env bash
# ═════════════════════════════════════════════════════════════════════════
# Tests de concurrence GlassHub — plusieurs sessions PostgreSQL simultanées.
#
#   npm run db:test:concurrency        (pile Supabase locale démarrée)
#
# Scénarios :
#   S1 (F6) inventaire saisi pendant une vente en cours
#   S2      ventes simultanées sur la dernière unité
#   S3      même action envoyée plusieurs fois en parallèle (anti-doublon)
#   S4      libération d'un présentoir pendant une entrée de stock
#
# BASE LOCALE OU CI UNIQUEMENT : crée des données fictives (préfixe c6…) et les
# supprime à la fin. Le nettoyage désactive temporairement les déclencheurs
# d'immutabilité (session_replication_role = replica) : c'est pourquoi le script
# refuse toute adresse autre que 127.0.0.1 / localhost.
# ═════════════════════════════════════════════════════════════════════════
set -uo pipefail

DB_URL="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
case "$DB_URL" in
  *@127.0.0.1:*|*@localhost:*) ;;
  *) echo "Refus : ce script ne s'exécute que sur une base locale." >&2; exit 2 ;;
esac

PSQL=(psql "$DB_URL" -X -q -At -v ON_ERROR_STOP=1)
WORK="$(mktemp -d)"
SHOP=c6a00000-0000-0000-0000-000000000001
DISP=c6d00000-0000-0000-0000-0000000000d1
PROD=c6900000-0000-0000-0000-000000000095
LAYOUT=c6c00000-0000-0000-0000-000000000001
MANAGER=c6000000-0000-0000-0000-0000000000a2
EMPLOYEE=c6000000-0000-0000-0000-0000000000a3
STAFF=c6000000-0000-0000-0000-0000000000e1
FAILED=0
PASSED=0

cleanup_sql() {
  cat <<SQL
set session_replication_role = replica;
delete from public.audit_log where shop_id = '$SHOP' or actor_id in ('$MANAGER', '$EMPLOYEE', '$STAFF');
delete from public.stock_movements where display_id = '$DISP';
delete from public.order_events where order_id in (select id from public.orders where display_id = '$DISP');
delete from public.order_items where order_id in (select id from public.orders where display_id = '$DISP');
delete from public.orders where display_id = '$DISP';
delete from public.stock_levels where display_id = '$DISP';
delete from public.displays where id = '$DISP';
delete from public.display_layout_slots where layout_id = '$LAYOUT';
delete from public.display_layouts where id = '$LAYOUT';
delete from public.products where id = '$PROD';
delete from public.shop_members where shop_id = '$SHOP';
delete from public.shops where id = '$SHOP';
delete from public.platform_admins where user_id = '$STAFF';
delete from public.profiles where id in ('$MANAGER', '$EMPLOYEE', '$STAFF');
delete from auth.users where id in ('$MANAGER', '$EMPLOYEE', '$STAFF');
set session_replication_role = origin;
SQL
}

cleanup() {
  cleanup_sql | "${PSQL[@]}" >/dev/null 2>&1
  rm -rf "$WORK"
}
trap cleanup EXIT

# Ouvre une transaction au nom d'un utilisateur (rôle authenticated + identité JWT).
session() {
  cat <<SQL
begin;
set local role authenticated;
do \$\$ begin perform set_config('request.jwt.claims', '{"sub":"$1","role":"authenticated"}', true); end \$\$;
SQL
}

stock() {
  "${PSQL[@]}" -c "select coalesce((select quantity::text from public.stock_levels where display_id = '$DISP' and product_id = '$PROD'), 'aucune ligne')"
}

set_stock() {
  "${PSQL[@]}" -c "update public.stock_levels set quantity = $1 where display_id = '$DISP' and product_id = '$PROD'" >/dev/null
}

check() {
  if [ "$2" = "$3" ]; then
    PASSED=$((PASSED + 1)); echo "ok     $1  (obtenu : $2)"
  else
    FAILED=$((FAILED + 1)); echo "ÉCHEC  $1  (attendu : $3, obtenu : $2)"
  fi
}

# ─── Préparation ──────────────────────────────────────────────────────────
cleanup_sql | "${PSQL[@]}" >/dev/null 2>&1
"${PSQL[@]}" >/dev/null <<SQL
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at) values
  ('$MANAGER',  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c.manager@example.test', now()),
  ('$EMPLOYEE', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c.employee@example.test', now()),
  ('$STAFF',    '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c.staff@example.test', now());
insert into public.platform_admins (user_id, role) values ('$STAFF', 'admin');
insert into public.shops (id, name, status) values ('$SHOP', 'Boutique Concurrence', 'active');
insert into public.shop_members (shop_id, user_id, role) values ('$SHOP', '$MANAGER', 'manager'), ('$SHOP', '$EMPLOYEE', 'employee');
insert into public.products (id, product_line_id, code, import_key, supplier_ref_label, status, position)
  select '$PROD', id, 'AI-95', 'TEST-CONC-AI-95', 'AI-95', 'active', 995 from public.product_lines where code = 'GLASSHUB-AI';
insert into public.display_layouts (id, code, name, slot_count, is_active) values ('$LAYOUT', 'TEST-CONC', 'Plan concurrence', 1, false);
insert into public.display_layout_slots (layout_id, slot_number, product_id, label) values ('$LAYOUT', 1, '$PROD', 'Case 01');
insert into public.displays (id, code, layout_id, shop_id, status) values ('$DISP', 'GH-990', '$LAYOUT', '$SHOP', 'assigned');
select private.ensure_stock_rows('$DISP');
SQL
echo "Préparation terminée ($(date -u +%H:%M:%S))"

# ─── S1 (F6) : inventaire pendant une vente non encore validée ───────────
set_stock 7
{ session "$EMPLOYEE"; echo "select public.record_sale('$DISP', '$PROD', 1, null);"; echo "select pg_sleep(2);"; echo "commit;"; } \
  | "${PSQL[@]}" >"$WORK/s1_sale.out" 2>&1 &
SALE=$!
sleep 0.7
{ session "$MANAGER"; echo "select public.record_stock_movement('$DISP', '$PROD', 'adjustment', 5, 'Inventaire du soir', null);"; echo "commit;"; } \
  | "${PSQL[@]}" >"$WORK/s1_adjust.out" 2>&1
wait $SALE
LAST_AFTER=$("${PSQL[@]}" -c "select coalesce((select quantity_after::text from public.stock_movements where display_id = '$DISP' and movement_type = 'adjustment' order by id desc limit 1), 'aucun')")
check "S1 (F6) inventaire saisi pendant une vente : le stock final égale la quantité comptée" "$(stock)/$LAST_AFTER" "5/5"

# ─── S2 : 8 ventes simultanées pour 1 seule unité ────────────────────────
# Chaque vente garde son verrou 1 s avant validation : les autres arrivent pendant ce temps.
set_stock 1
for i in 1 2 3 4 5 6 7 8; do
  { session "$EMPLOYEE"; echo "select pg_sleep(0.5);"; echo "select public.record_sale('$DISP', '$PROD', 1, null);"; echo "select pg_sleep(1);"; echo "commit;"; } \
    | "${PSQL[@]}" >"$WORK/s2_$i.out" 2>&1 &
done
wait
OK=$(grep -l '"quantity"' "$WORK"/s2_*.out | wc -l | tr -d ' ')
REFUSED=$(grep -l 'GH_STOCK_INSUFFICIENT' "$WORK"/s2_*.out | wc -l | tr -d ' ')
check "S2 8 ventes simultanées pour 1 unité : 1 acceptée, 7 refusées, stock 0" "$OK/$REFUSED/$(stock)" "1/7/0"

# ─── S3 : même action envoyée 5 fois en parallèle ────────────────────────
set_stock 5
RID=c6f00000-0000-4000-8000-000000000003
# La 1re requête garde son verrou 1,5 s ; les 4 renvois identiques arrivent pendant ce temps.
{ session "$EMPLOYEE"; echo "select public.record_sale('$DISP', '$PROD', 1, '$RID');"; echo "select pg_sleep(1.5);"; echo "commit;"; } \
  | "${PSQL[@]}" >"$WORK/s3_1.out" 2>&1 &
sleep 0.5
for i in 2 3 4 5; do
  { session "$EMPLOYEE"; echo "select public.record_sale('$DISP', '$PROD', 1, '$RID');"; echo "commit;"; } \
    | "${PSQL[@]}" >"$WORK/s3_$i.out" 2>&1 &
done
wait
ANSWERED=$(grep -l '"quantity"' "$WORK"/s3_*.out | wc -l | tr -d ' ')
MOVES=$("${PSQL[@]}" -c "select count(*) from public.stock_movements where client_request_id = '$RID'")
check "S3 même vente envoyée 5 fois en parallèle : 1 mouvement, stock 4, 5 réponses sans erreur" "$MOVES/$(stock)/$ANSWERED" "1/4/5"

# ─── S4 : libération d'un présentoir pendant une entrée de stock ─────────
set_stock 0
{ session "$MANAGER"; echo "select public.record_stock_movement('$DISP', '$PROD', 'manual_in', 3, null, null);"; echo "select pg_sleep(2);"; echo "commit;"; } \
  | "${PSQL[@]}" >"$WORK/s4_in.out" 2>&1 &
ENTRY=$!
sleep 0.7
{ session "$STAFF"; echo "select public.admin_release_display('$DISP');"; echo "commit;"; } \
  | "${PSQL[@]}" >"$WORK/s4_release.out" 2>&1
wait $ENTRY
STATUS=$("${PSQL[@]}" -c "select status from public.displays where id = '$DISP'")
REFUSAL=$(grep -c 'GH_DISPLAY_HAS_STOCK' "$WORK/s4_release.out" | tr -d ' ')
check "S4 libération pendant une entrée de stock : refusée, présentoir conservé, stock 3 conservé" "$STATUS/$(stock)/$REFUSAL" "assigned/3/1"

echo
echo "Résultat : $PASSED réussi(s), $FAILED échec(s)"
if [ "$FAILED" -gt 0 ]; then
  echo "--- Détail des sorties en échec ---"
  for f in "$WORK"/s1_*.out "$WORK"/s3_*.out "$WORK"/s4_*.out; do
    echo "## $(basename "$f") : $(grep -m1 -E 'ERROR|quantity' "$f")"
  done
  exit 1
fi
