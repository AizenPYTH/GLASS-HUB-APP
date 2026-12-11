/**
 * Sondes de sécurité à travers l'API locale réelle (Auth + PostgREST), avec la clé PUBLIQUE uniquement.
 * Toutes les opérations interdites tentées DOIVENT échouer ; un succès serait une faille.
 *
 *   OTHER_OWNER_PASSWORD=<affiché par e2e/create-test-owner.cjs> \\
 *   node e2e/security-probes.cjs <clé publique locale> <fichier mot de passe démo> <e-mail autre propriétaire> <jeton QR GH-001>
 *
 * Base LOCALE uniquement (refus de toute autre adresse). Prérequis : données de démonstration et
 * script e2e/create-test-owner.cjs (seconde boutique et son propriétaire, première connexion faite).
 */
const fs = require('node:fs');
const { createClient } = require('@supabase/supabase-js');

/** Mot de passe jetable généré à l'exécution (compte fictif local) : jamais de valeur en dur. */
const throwawayPassword = () => `Gh${require('node:crypto').randomBytes(9).toString('hex')}9Z`;

async function main() {

const [, , publishableKey, demoPasswordFile, otherOwnerEmail, qrTokenGH001] = process.argv;
const API = 'http://127.0.0.1:54321';
if (!publishableKey || !demoPasswordFile || !otherOwnerEmail || !qrTokenGH001) {
  console.error('Usage : node e2e/security-probes.cjs <clé publique> <fichier mot de passe> <e-mail autre propriétaire> <jeton QR GH-001>');
  process.exit(1);
}
const demoPassword = fs.readFileSync(demoPasswordFile, 'utf8').trim();
const results = [];
const record = (id, label, pass, detail) => {
  results.push({ id, label, pass, detail });
  console.log(`${pass ? 'OK ' : 'ÉCHEC'} ${id} ${label} → ${detail}`);
};
const client = () => createClient(API, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
async function login(email, password) {
  const c = client();
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`login ${email}: ${error.message}`);
  return c;
}
const msg = (r) => (r.error ? `${r.error.code ?? ''} ${r.error.message}`.trim() : `data=${JSON.stringify(r.data)?.slice(0, 80)}`);
const denied = (r) => !!r.error;

// ─── Anonyme ───
const anon = client();
let r = await anon.from('shops').select('id');
record('A1', 'Anonyme lit les boutiques', denied(r) || (r.data ?? []).length === 0, msg(r));
r = await anon.from('products').select('id').limit(1);
record('A2', 'Anonyme lit le catalogue', denied(r) || (r.data ?? []).length === 0, msg(r));
r = await anon.from('catalog_import_rows').select('row_number').limit(1);
record('A3', 'Anonyme lit les lignes brutes fournisseur', denied(r) || (r.data ?? []).length === 0, msg(r));
r = await anon.rpc('search_catalog', { p_query: 'A12' });
record('A4', 'Anonyme interroge la recherche', denied(r), msg(r));
r = await anon.rpc('catalog_search', { p_query: 'A12' });
record('A4b', 'Anonyme interroge la recherche protégée', denied(r), msg(r));
r = await anon.rpc('resolve_display_token', { p_token: qrTokenGH001 });
record('A5', 'Anonyme scanne le QR GH-001 : aucune donnée divulguée', !r.error && JSON.stringify(r.data) === '{"status":"login_required"}', msg(r));
r = await anon.auth.signUp({ email: `intrus.${Date.now()}@example.test`, password: throwawayPassword() });
record('A6', 'Création libre de compte (inscription)', !!r.error, r.error ? r.error.message : 'COMPTE CRÉÉ');

// ─── Employé de la Boutique Démo ───
const emp = await login('employe@glasshub.test', demoPassword);
r = await emp.from('shops').select('name');
record('E1', 'Employé : boutiques visibles', !r.error && r.data.length === 1 && r.data[0].name === 'Boutique Démo', msg(r));
r = await emp.from('shop_members').select('shop_id');
record('E2', 'Employé : membres visibles limités à sa boutique', !r.error && new Set(r.data.map((x) => x.shop_id)).size === 1, `${r.data?.length} membres, ${new Set(r.data?.map((x) => x.shop_id)).size} boutique`);
r = await emp.from('orders').select('id');
record('E3', 'Employé : commandes invisibles', !r.error && r.data.length === 0, msg(r));
r = await emp.from('catalog_import_rows').select('row_number').limit(5);
record('E4', 'Employé : lignes brutes fournisseur invisibles', !r.error && r.data.length === 0, msg(r));
r = await emp.from('catalog_issues').select('id').limit(5);
record('E5', 'Employé : anomalies catalogue invisibles', !r.error && r.data.length === 0, msg(r));
r = await emp.from('stock_levels').update({ quantity: 999 }).eq('quantity', 0).select();
record('E6', 'Employé : modification directe du stock', denied(r), msg(r));
const gh1 = (await emp.from('displays').select('id').eq('code', 'GH-001').single()).data;
// Référence de la case 11 (le code fournisseur n'est plus lisible par une boutique).
const prod0 = { id: (await emp.from('display_layout_slots').select('product_id').eq('slot_number', 11).limit(1).single()).data.product_id };
r = await emp.from('stock_movements').insert({ shop_id: '0d000000-0000-4000-8000-000000000001', display_id: gh1.id, product_id: prod0.id, movement_type: 'manual_in', quantity_delta: 50, quantity_after: 50 }).select();
record('E7', 'Employé : insertion directe dans le registre', denied(r), msg(r));
r = await emp.from('stock_movements').delete().gt('id', 0).select();
record('E8', 'Employé : suppression dans le registre', denied(r), msg(r));
r = await emp.rpc('record_stock_movement', { p_display_id: gh1.id, p_product_id: prod0.id, p_movement_type: 'manual_in', p_quantity: 5 });
record('E9', 'Employé : entrée de stock via fonction', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));
r = await emp.rpc('set_stock_settings', { p_display_id: gh1.id, p_product_id: prod0.id, p_alert_threshold: 0 });
record('E10', 'Employé : modification du seuil', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));
r = await emp.rpc('set_cart_item', { p_display_id: gh1.id, p_product_id: prod0.id, p_quantity: 3 });
record('E11', 'Employé : commande', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));
r = await emp.rpc('admin_create_shop', { p_name: 'Pirate', p_owner_email: 'x@example.test' });
record('E12', 'Employé : création de boutique (admin SNOWOLF)', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));
r = await emp.rpc('admin_get_overview');
record('E13', 'Employé : tableau de bord SNOWOLF', denied(r), msg(r));
r = await emp.rpc('apply_stock_movement', { p_display_id: gh1.id, p_product_id: prod0.id, p_type: 'manual_in', p_delta: 50, p_reason: 'x', p_order_id: null, p_client_request_id: null });
record('E14', 'Employé : appel direct d’une fonction interne (private)', denied(r), msg(r));
r = await emp.schema('private').rpc('apply_stock_movement', { p_display_id: gh1.id });
record('E15', 'Employé : accès au schéma private', denied(r), msg(r));
const stock0 = (await emp.from('stock_levels').select('quantity').eq('display_id', gh1.id).eq('product_id', prod0.id).single()).data;
r = await emp.rpc('record_sale', { p_display_id: gh1.id, p_product_id: prod0.id, p_quantity: stock0.quantity + 1 });
record('E16', 'Employé : vente au-delà du stock disponible', denied(r) && /GH_STOCK_INSUFFICIENT/.test(r.error.message), msg(r));
r = await emp.rpc('record_sale', { p_display_id: gh1.id, p_product_id: prod0.id, p_quantity: -5 });
record('E17', 'Employé : vente de quantité négative (fausse entrée)', denied(r) && /GH_INVALID_QUANTITY/.test(r.error.message), msg(r));
r = await emp.from('compatibilities').update({ status: 'validated' }).eq('status', 'flagged').select();
record('E18', 'Employé : validation d’une compatibilité', denied(r) || (r.data ?? []).length === 0, msg(r));
r = await emp.from('products').update({ unit_price_cents: 1 }).eq('id', prod0.id).select();
record('E19', 'Employé : modification d’un prix', denied(r) || (r.data ?? []).length === 0, msg(r));
r = await emp.from('platform_admins').insert({ user_id: (await emp.auth.getUser()).data.user.id }).select();
record('E20', 'Employé : s’ajouter comme administrateur SNOWOLF', denied(r), msg(r));
r = await emp.from('profiles').update({ email: 'pirate@example.test' }).neq('id', '00000000-0000-0000-0000-000000000000').select();
record('E21', 'Employé : modifier l’e-mail d’un profil', denied(r) || (r.data ?? []).length === 0, msg(r));
r = await emp.from('shop_members').update({ role: 'admin' }).neq('role', 'admin').select();
record('E22', 'Employé : s’attribuer le rôle Administrateur', denied(r) || (r.data ?? []).length === 0, msg(r));

// ─── Responsable ───
const mgr = await login('responsable@glasshub.test', demoPassword);
r = await mgr.rpc('invite_shop_member', { p_shop_id: '0d000000-0000-4000-8000-000000000001', p_email: 'nouveau@example.test', p_role: 'admin' });
record('M1', 'Responsable : inviter un membre', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));
const members = (await mgr.from('shop_members').select('id, role')).data;
const empMember = members.find((m) => m.role === 'employee');
r = await mgr.rpc('set_member_role', { p_member_id: empMember.id, p_role: 'admin' });
record('M2', 'Responsable : changer un rôle', denied(r), msg(r));
r = await mgr.rpc('admin_update_order_status', { p_order_id: '00000000-0000-0000-0000-000000000000', p_status: 'confirmed' });
record('M3', 'Responsable : confirmer une commande à la place de SNOWOLF', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));

// ─── Propriétaire d'une AUTRE boutique ───
const other = await login(otherOwnerEmail, process.env.OTHER_OWNER_PASSWORD ?? '');
r = await other.from('stock_levels').select('quantity').eq('display_id', gh1.id);
record('O1', 'Autre boutique : lecture du stock GH-001', !r.error && r.data.length === 0, msg(r));
r = await other.from('displays').select('code');
record('O2', 'Autre boutique : présentoirs visibles', !r.error && r.data.length === 0, msg(r));
r = await other.rpc('record_sale', { p_display_id: gh1.id, p_product_id: prod0.id });
record('O3', 'Autre boutique : vente sur GH-001', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));
r = await other.rpc('resolve_display_token', { p_token: qrTokenGH001 });
record('O4', 'Autre boutique : scan du QR GH-001', !r.error && r.data.status === 'forbidden', msg(r));
r = await other.from('profiles').select('email');
record('O5', 'Autre boutique : profils visibles (soi uniquement)', !r.error && r.data.length === 1, `${r.data?.length} profil(s)`);
r = await other.rpc('search_catalog', { p_query: 'A12', p_display_id: gh1.id, p_limit: 5 });
record('O6', 'Autre boutique : recherche avec le présentoir GH-001 refusée', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));

// ─── Parcours d'administration et de compte (migration 8) ───
const owner = await login('proprietaire@glasshub.test', demoPassword);
// Les compatibilités ne sont plus lisibles par une boutique : identifiant fictif.
const compat = { id: '00000000-0000-0000-0000-000000000000' };
r = await owner.rpc('admin_set_product_prices', { p_product_id: prod0.id, p_unit_price_cents: 1, p_recommended_retail_price_cents: 2 });
record('N1', 'Propriétaire de boutique : saisie de prix SNOWOLF', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));
r = await owner.rpc('admin_review_compatibility', { p_compatibility_id: compat.id, p_decision: 'validated', p_note: 'Je valide moi-même' });
record('N2', 'Propriétaire de boutique : validation d’une compatibilité', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));
r = await owner.rpc('admin_record_initial_stock', { p_display_id: gh1.id, p_items: [{ product_id: prod0.id, quantity: 50 }] });
record('N3', 'Propriétaire de boutique : stock initial (réservé SNOWOLF)', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));
r = await owner.rpc('admin_complete_account_deletion', { p_request_id: '00000000-0000-0000-0000-000000000000' });
record('N4', 'Propriétaire de boutique : clôture d’une suppression de compte', denied(r) && /GH_FORBIDDEN/.test(r.error.message), msg(r));
r = await emp.from('account_deletion_requests').insert({ user_id: (await emp.auth.getUser()).data.user.id }).select();
record('N5', 'Employé : écriture directe d’une demande de suppression', denied(r), msg(r));
r = await owner.from('account_deletion_requests').select('id');
record('N6', 'Propriétaire : demandes de suppression des autres invisibles', !r.error && r.data.length === 0, msg(r));
r = await owner.from('audit_log').select('shop_id');
record('N7', 'Propriétaire : journal limité à sa boutique', !r.error && r.data.every((x) => x.shop_id === '0d000000-0000-4000-8000-000000000001'), `${r.data?.length} entrées`);
r = await emp.from('audit_log').select('id').limit(5);
record('N8', 'Employé : journal d’activité invisible', !r.error && r.data.length === 0, msg(r));

const failed = results.filter((x) => !x.pass);
console.log(`\n${results.length - failed.length}/${results.length} sondes conformes`);
  process.exitCode = failed.length === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
