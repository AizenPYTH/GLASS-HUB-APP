/**
 * Sondes de protection de la base de compatibilités, à travers l'API locale réelle (Auth +
 * PostgREST + GraphQL) avec la clé PUBLIQUE uniquement : exactement ce que pourrait tenter un
 * réparateur avec son propre compte (propriétaire ou employé) pour aspirer la base.
 *
 *   OTHER_OWNER_PASSWORD=<affiché par e2e/create-test-owner.cjs> \\
 *   node e2e/catalog-protection-probes.cjs <clé publique locale> <fichier mot de passe démo> <e-mail autre propriétaire>
 *
 * Base LOCALE uniquement (refus de toute autre adresse). Prérequis : catalogue importé, données de
 * démonstration, e2e/create-test-owner.cjs (seconde boutique). La sonde de fréquence utilise le
 * compte jetable de la seconde boutique, jamais les comptes de démonstration.
 */
const fs = require('node:fs');
const { createClient } = require('@supabase/supabase-js');

const API = 'http://127.0.0.1:54321';

async function main() {
  const [, , publishableKey, demoPasswordFile, otherOwnerEmail] = process.argv;
  if (!publishableKey || !demoPasswordFile || !otherOwnerEmail) {
    console.error('Usage : node e2e/catalog-protection-probes.cjs <clé publique> <fichier mot de passe> <e-mail autre propriétaire>');
    process.exit(1);
  }
  const demoPassword = fs.readFileSync(demoPasswordFile, 'utf8').trim();
  const results = [];
  const record = (id, label, pass, detail) => {
    results.push({ id, label, pass });
    console.log(`${pass ? 'OK ' : 'ÉCHEC'} ${id} ${label} → ${detail}`);
  };
  const client = () =>
    createClient(API, publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  async function login(email, password) {
    const c = client();
    const { data, error } = await c.auth.signInWithPassword({ email, password });
    if (error) throw new Error(`login ${email}: ${error.message}`);
    return { c, token: data.session.access_token };
  }
  const msg = (r) =>
    r.error ? `${r.error.code ?? ''} ${r.error.message}`.trim() : `data=${JSON.stringify(r.data)?.slice(0, 90)}`;
  // Aucune référence interne dans une réponse : code AI, nom ou libellé fournisseur.
  const leaks = (value) =>
    /AI-\d{2}|"product_code":"|supplier_name|supplier_ref_label|import_key|flag_reasons":\["/.test(
      JSON.stringify(value ?? null),
    );
  async function rest(token, path, init = {}) {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${token}`,
        'content-type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    const text = await res.text();
    return { status: res.status, text };
  }

  const emp = await login('employe@glasshub.test', demoPassword);
  const owner = await login('proprietaire@glasshub.test', demoPassword);
  const gh1 = (await emp.c.from('displays').select('id').eq('code', 'GH-001').single()).data;

  // ─── 1. Lecture directe des tables (PostgREST) ───
  for (const [who, account] of [['Employé', emp], ['Propriétaire', owner]]) {
    let r = await account.c.from('compatibilities').select('id, product_id, device_model_id').limit(1000);
    record('T1', `${who} : table des compatibilités`, !r.error && r.data.length === 0, msg(r));
    r = await account.c.from('device_models').select('id, display_name').limit(1000);
    record('T2', `${who} : table des modèles`, !r.error && r.data.length <= 20, `${r.data?.length ?? '?'} modèles (seulement ceux déjà vendus)`);
    r = await account.c.from('products').select('code').limit(1);
    record('T3', `${who} : codes AI des références`, !!r.error, msg(r));
    r = await account.c.from('products').select('*').limit(1);
    record('T4', `${who} : toutes les colonnes des références (select *)`, !!r.error, msg(r));
    r = await account.c.from('products').select('supplier_ref_label, import_key').limit(1);
    record('T5', `${who} : libellés et clés fournisseur`, !!r.error, msg(r));
    r = await account.c.from('device_models').select('supplier_name, search_text').limit(1);
    record('T6', `${who} : noms d'origine des modèles`, !!r.error, msg(r));
    r = await account.c.from('product_lines').select('*');
    record('T7', `${who} : gammes fournisseur`, !r.error && r.data.length === 0, msg(r));
    r = await account.c.from('products').select('id, compatibilities ( device_model_id )').limit(100);
    record('T8', `${who} : compatibilités par jointure depuis les références`, !!r.error || r.data.every((p) => (p.compatibilities ?? []).length === 0), msg(r));
    const raw = await rest(account.token, '/rest/v1/compatibilities?select=*', { headers: { Prefer: 'count=exact' } });
    record('T9', `${who} : comptage exact de la table`, raw.status >= 400 || raw.text === '[]', `${raw.status} ${raw.text.slice(0, 60)}`);
    const priv = await rest(account.token, '/rest/v1/catalog_access_log?select=*', { headers: { 'Accept-Profile': 'private' } });
    record('T10', `${who} : schéma privé (journaux, alertes)`, priv.status >= 400, `${priv.status} ${priv.text.slice(0, 60)}`);
  }

  // ─── 2. GraphQL ───
  for (const [who, account] of [['Employé', emp], ['Propriétaire', owner]]) {
    const q = await rest(account.token, '/graphql/v1', {
      method: 'POST',
      body: JSON.stringify({ query: '{ compatibilitiesCollection(first: 1000) { edges { node { productId deviceModelId } } } }' }),
    });
    const edges = (() => {
      try {
        return JSON.parse(q.text).data?.compatibilitiesCollection?.edges ?? [];
      } catch {
        return [];
      }
    })();
    record('G1', `${who} : compatibilités par GraphQL`, edges.length === 0, `${q.status} ${q.text.slice(0, 90)}`);
    const c = await rest(account.token, '/graphql/v1', {
      method: 'POST',
      body: JSON.stringify({ query: '{ productsCollection(first: 100) { edges { node { code supplierRefLabel } } } }' }),
    });
    record('G2', `${who} : codes AI par GraphQL`, !/AI-\d{2}/.test(c.text), `${c.status} ${c.text.slice(0, 90)}`);
  }

  // ─── 3. Recherche protégée ───
  let r = await emp.c.rpc('catalog_search', { p_query: 'iPhone 15', p_display_id: gh1.id });
  record('S1', 'Recherche normale « iPhone 15 » : résultats avec case et stock', !r.error && r.data.outcome === 'ok' && r.data.results.length > 0 && r.data.results.every((x) => x.slot_number !== undefined), `${r.data?.results?.length} résultats`);
  record('S2', 'Recherche : aucune référence interne dans la réponse', !r.error && !leaks(r.data), msg(r));
  r = await emp.c.rpc('catalog_search', { p_query: 'galaxy', p_display_id: gh1.id });
  record('S3', 'Recherche large : 25 résultats au plus', !r.error && r.data.results.length <= 25, `${r.data?.results?.length} résultats, tronqué=${r.data?.truncated}`);
  r = await emp.c.rpc('catalog_search', { p_query: '', p_display_id: gh1.id });
  record('S4', 'Recherche vide : refusée', !r.error && r.data.outcome === 'too_short' && r.data.results.length === 0, msg(r));
  const brand = (await emp.c.from('brands').select('id').limit(1).single()).data;
  r = await emp.c.rpc('search_catalog', { p_query: '', p_brand_id: brand.id, p_display_id: gh1.id, p_limit: 200 });
  record('S5', 'Ancienne recherche : parcours d’une marque entière impossible', !r.error && r.data.length === 0, msg(r));
  r = await emp.c.rpc('search_catalog', { p_query: 'a', p_display_id: gh1.id, p_limit: 200 });
  record('S6', 'Ancienne recherche : 200 lignes demandées → aucune (1 caractère)', !r.error && r.data.length === 0, msg(r));
  r = await emp.c.rpc('search_catalog', { p_query: 'galaxy', p_display_id: gh1.id, p_limit: 200 });
  record(
    'S7',
    'Ancienne recherche : plafond serveur de 25 lignes, codes et noms fournisseur masqués',
    !r.error &&
      r.data.length <= 25 &&
      r.data.every((x) => x.product_code === null && x.supplier_name === x.model_name && x.flag_reasons.length === 0) &&
      !/AI-\d{2}/.test(JSON.stringify(r.data)),
    `${r.data?.length} lignes`,
  );

  // ─── 4. Fiche d'une case ───
  const productId = (await emp.c.from('display_layout_slots').select('product_id').eq('slot_number', 16).limit(1).single()).data.product_id;
  r = await emp.c.rpc('catalog_product', { p_product_id: productId, p_display_id: gh1.id });
  record('F1', 'Fiche : ni liste ni nombre de modèles compatibles', !r.error && r.data.compatibilities.length === 0 && r.data.compatible_total === null && r.data.compatibility_mode === 'none', `mode=${r.data?.compatibility_mode} total=${r.data?.compatible_total}`);
  const anyModel = (await emp.c.rpc('catalog_search', { p_query: 'iPhone 15', p_display_id: gh1.id })).data?.results?.[0]?.device_model_id;
  r = await emp.c.rpc('catalog_product', { p_product_id: productId, p_display_id: gh1.id, p_device_model_id: anyModel });
  record('F1b', 'Fiche ouverte depuis une recherche : aucune compatibilité en bas', !r.error && r.data.compatibilities.length === 0 && r.data.compatible_total === null, `${r.data?.compatibilities?.length} modèles`);
  record('F2', 'Fiche : aucune référence interne', !r.error && !leaks(r.data) && !('code' in (r.data ?? {})), msg(r));
  const products = (await emp.c.from('products').select('id').limit(200)).data ?? [];
  let listed = 0;
  for (const p of products.slice(0, 20)) {
    const sheet = await emp.c.rpc('catalog_product', { p_product_id: p.id, p_display_id: gh1.id });
    listed += sheet.data?.compatibilities?.length ?? 0;
  }
  record('F3', 'Parcours de 20 fiches : aucun modèle compatible récupéré', listed === 0, `${listed} modèles`);

  // ─── 5. Isolation entre boutiques ───
  const other = await login(otherOwnerEmail, process.env.OTHER_OWNER_PASSWORD ?? '');
  r = await other.c.rpc('catalog_search', { p_query: 'iPhone 15', p_display_id: gh1.id });
  record('I1', 'Autre boutique : recherche avec le présentoir GH-001', !!r.error && /GH_FORBIDDEN/.test(r.error.message), msg(r));
  r = await other.c.rpc('catalog_product', { p_product_id: productId, p_display_id: gh1.id });
  record('I2', 'Autre boutique : fiche avec le stock de GH-001', !!r.error && /GH_FORBIDDEN/.test(r.error.message), msg(r));
  r = await other.c.rpc('catalog_search', { p_query: 'iPhone 15' });
  record('I3', 'Autre boutique : sa propre recherche fonctionne, sans stock d’autrui', !r.error && r.data.outcome === 'ok' && r.data.results.every((x) => x.stock_quantity === null), `${r.data?.results?.length} résultats`);

  // ─── 6. Limite de fréquence (compte jetable de la seconde boutique) ───
  const outcomes = [];
  for (let i = 0; i < 36; i += 1) {
    const s = await other.c.rpc('catalog_search', { p_query: `iPhone ${(i % 9) + 7}` });
    outcomes.push(s.error ? 'erreur' : s.data.outcome);
  }
  const limited = outcomes.filter((o) => o === 'rate_limited').length;
  record('L1', 'Rafale de 36 recherches en quelques secondes : le serveur en refuse', limited > 0 && outcomes.filter((o) => o === 'ok').length <= 30, `${outcomes.filter((o) => o === 'ok').length} acceptées, ${limited} refusées`);

  // ─── 7. Administration SNOWOLF ───
  r = await emp.c.rpc('admin_catalog_products');
  record('A1', 'Employé : liste des codes AI (admin)', !!r.error && /GH_FORBIDDEN/.test(r.error.message), msg(r));
  r = await owner.c.rpc('admin_catalog_protection');
  record('A2', 'Propriétaire : tableau de protection SNOWOLF', !!r.error && /GH_FORBIDDEN/.test(r.error.message), msg(r));
  r = await owner.c.rpc('admin_set_catalog_access', { p_shop_id: '0d000000-0000-4000-8000-000000000001', p_search_enabled: true, p_full_compatibility_list: true, p_limit_factor: 50 });
  record('A3', 'Propriétaire : s’accorder la liste complète', !!r.error && /GH_FORBIDDEN/.test(r.error.message), msg(r));
  const admin = await login('snowolf.admin@glasshub.test', demoPassword);
  r = await admin.c.rpc('admin_catalog_products');
  record('A4', 'SNOWOLF : codes AI disponibles dans l’administration', !r.error && r.data.some((p) => /^AI-\d{2}$/.test(p.code ?? '')), `${r.data?.length} références`);
  r = await admin.c.from('compatibilities').select('id', { count: 'exact', head: true });
  record('A5', 'SNOWOLF : lecture directe des compatibilités conservée', !r.error && (r.count ?? 0) > 0, `${r.count} compatibilités`);
  r = await admin.c.rpc('admin_catalog_protection');
  const demoShop = (r.data?.shops ?? []).find((s) => s.name === 'Boutique Démo');
  record('A6', 'SNOWOLF : recherches journalisées et visibles par boutique', !r.error && (demoShop?.searches_7d ?? 0) > 0, `Boutique Démo : ${demoShop?.searches_7d} recherches, ${demoShop?.models_7d} modèles vus (7 j)`);

  const failed = results.filter((x) => !x.pass);
  console.log(`\n${results.length - failed.length}/${results.length} sondes conformes`);
  process.exitCode = failed.length === 0 ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
