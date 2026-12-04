/**
 * Parcours d'un testeur (base LOCALE uniquement), de bout en bout :
 *   1. SNOWOLF prépare une boutique fictive (nom, adresse) : code boutique + code d'activation.
 *      Deux présentoirs attribués, stock initial.
 *   2. Premier lancement : « Commencer » (aucun scan) ouvre « Code boutique », sans désigner
 *      aucune boutique ; l'ancien lien glasshub://connexion mène au même écran.
 *   3. Code boutique → boutique reconnue (nom, adresse, nombre de présentoirs) → code d'activation
 *      → première connexion (identifiant affiché) → page « Invitez votre équipe ».
 *   4. Invitation d'un salarié depuis cette page → « Continuer » → application. Page proposée une
 *      seule fois ; l'invitation reste dans Compte → Équipe.
 *   5. Isolement : après connexion, changer de code boutique (écran, appareil, API) ne donne
 *      accès à aucune autre boutique.
 *   6. Le salarié invité s'active avec le même code boutique et voit le même stock (sans la page
 *      d'invitation, réservée au responsable).
 *
 *   node e2e/parcours-testeur.cjs <dossier-captures> <fichier-mot-de-passe-demo>
 */
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { createClient } = require('@supabase/supabase-js');
const { randomBytes } = require('node:crypto');

const [outDir, pwFile] = process.argv.slice(2);
const APP = 'http://localhost:8081';
const API = 'http://127.0.0.1:54321';
const SHOP = 'Atelier Mobile Saint-Charles';
const ADDRESS = '18 rue Honnorat, 13003 Marseille';
const demoPassword = fs.readFileSync(pwFile, 'utf8').trim();
const results = [];
const log = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'OK    ' : 'ÉCHEC '} ${name}${detail ? ` — ${detail}` : ''}`);
};
const sql = (query) =>
  execFileSync('docker', ['exec', 'supabase_db_glasshub', 'psql', '-U', 'postgres', '-Atc', query], {
    encoding: 'utf8',
  }).trim();
const vis = (page, id) => page.locator(`[data-testid="${id}"]:visible`).first();
const shot = (page, name) => page.screenshot({ path: `${outDir}/${name}.png` });
const text = async (page, id) => ((await vis(page, id).textContent()) ?? '').trim();
// Mots de passe jetables générés à chaque exécution (base locale uniquement).
const throwaway = () => `Tp${randomBytes(6).toString('hex')}9X`;
const spaced = (code) => `${code.slice(0, 4).toLowerCase()} ${code.slice(4).toLowerCase()}`;

async function activate(page, shopCode, code, password, email) {
  await vis(page, 'shop-code-input').fill(shopCode.replace('-', ' ').toLowerCase());
  await vis(page, 'shop-code-submit').click();
  await vis(page, 'shop-found').waitFor({ timeout: 15000 });
  await vis(page, 'activation-code').fill(spaced(code));
  await vis(page, 'activation-submit').click();
  await vis(page, 'first-password').waitFor({ timeout: 20000 });
  const shownLogin = await text(page, 'first-login-id');
  await vis(page, 'first-password').fill(password);
  await vis(page, 'first-confirmation').fill(password);
  await vis(page, 'first-email').fill(email);
  await vis(page, 'first-submit').click();
  return shownLogin;
}

(async () => {
  sql('select 1');
  const browser = await chromium.launch();
  const device = { viewport: { width: 393, height: 852 }, locale: 'fr-FR', deviceScaleFactor: 1 };
  const other = {
    code: sql(`select s.shop_code from public.shops s join public.displays d on d.shop_id = s.id where d.code = 'GH-001'`),
    displayId: sql(`select id from public.displays where code = 'GH-001'`),
    shopId: sql(`select shop_id from public.displays where code = 'GH-001'`),
  };

  // ─── 1. SNOWOLF prépare la boutique (interface d'administration) ─────────
  const staffCtx = await browser.newContext(device);
  const staff = await staffCtx.newPage();
  let owner = null;
  try {
    await staff.goto(`${APP}/sign-in`);
    await vis(staff, 'sign-in-email').fill('snowolf.admin@glasshub.test');
    await vis(staff, 'sign-in-password').fill(demoPassword);
    await vis(staff, 'sign-in-submit').click();
    await staff.waitForTimeout(2500);
    await staff.goto(`${APP}/admin/shops`);
    await staff.getByText('Préparer une boutique').first().click();
    await vis(staff, 'admin-shop-name').fill(SHOP);
    await vis(staff, 'admin-owner-name').fill('Sami Testeur');
    await vis(staff, 'admin-shop-address').fill('18 rue Honnorat');
    await vis(staff, 'admin-shop-postal').fill('13003');
    await vis(staff, 'admin-shop-city').fill('Marseille');
    await shot(staff, 'testeur-01-snowolf-formulaire');
    await vis(staff, 'admin-create-shop').click();
    await staff.locator('[data-testid="credentials-login"]').first().waitFor({ state: 'attached', timeout: 15000 });
    const raw = (id) => staff.locator(`[data-testid="${id}"]`).first().textContent();
    owner = { login: await raw('credentials-login'), code: await raw('credentials-code'), shopCode: await raw('credentials-shop-code') };
    await shot(staff, 'testeur-02-snowolf-fiche');
    const stored = sql(`select address_line1 || '|' || postal_code || '|' || city from public.shops where shop_code = '${owner.shopCode}'`);
    log(
      'SNOWOLF crée la boutique : adresse enregistrée, code boutique et code d’activation générés',
      stored === '18 rue Honnorat|13003|Marseille' && /^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/.test(owner.shopCode) && /^[A-Z2-9]{8}$/.test(owner.code),
      `${owner.shopCode} · ${owner.login}`,
    );
  } catch (e) {
    log('SNOWOLF crée la boutique', false, String(e).split('\n')[0]);
    await shot(staff, 'testeur-echec-snowolf');
    process.exit(1);
  }
  await staffCtx.close();

  // Deux présentoirs attribués + stock initial (fonctions SNOWOLF tracées).
  const admin = createClient(API, process.env.PUBLISHABLE_KEY, { auth: { persistSession: false } });
  await admin.auth.signInWithPassword({ email: 'snowolf.admin@glasshub.test', password: demoPassword });
  const shopId = sql(`select id from public.shops where shop_code = '${owner.shopCode}'`);
  const product = (n) => sql(`select id from public.products where code = 'AI-${String(n).padStart(2, '0')}'`);
  const displays = [];
  for (const name of ['Comptoir', 'Vitrine']) {
    const created = await admin.rpc('admin_create_display', {});
    await admin.rpc('admin_assign_display', { p_display_id: created.data.id, p_shop_id: shopId, p_name: name });
    displays.push(created.data.id);
  }
  const init = await admin.rpc('admin_record_initial_stock', {
    p_display_id: displays[0],
    p_items: [
      { product_id: product(16), quantity: 6 },
      { product_id: product(17), quantity: 1 },
      { product_id: product(7), quantity: 8 },
    ],
  });
  log('Deux présentoirs attribués, stock initial saisi', !init.error, init.error?.message ?? '');

  // ─── 2. Premier lancement : « Commencer » ─────────────────────────────────
  const aCtx = await browser.newContext(device);
  const a = await aCtx.newPage();
  a.errors = [];
  a.on('pageerror', (e) => a.errors.push(String(e)));
  const ownerPassword = throwaway();
  try {
    await a.goto(`${APP}/`);
    await vis(a, 'welcome-shop-code').waitFor({ timeout: 30000 });
    await shot(a, 'testeur-03-premier-lancement');
    const inputs = await a.locator('input:visible').count();
    const scanMentions = await a.getByText(/scann|QR/i).count();
    log('Premier lancement : « Commencer », aucun formulaire ni scan', inputs === 0 && scanMentions === 0, `mentions du scan : ${scanMentions}`);
    await a.goto(`${APP}/connexion`); // ancien lien des premières étiquettes : même écran
    await vis(a, 'shop-code-input').waitFor({ timeout: 15000 });
    await a.goto(`${APP}/`);
    await vis(a, 'welcome-shop-code').click();
    await vis(a, 'shop-code-input').waitFor({ timeout: 15000 });
    const prefilled = await vis(a, 'shop-code-input').inputValue();
    await shot(a, 'testeur-04-code-boutique');
    log('« Commencer » ouvre « Code boutique » sans désigner de boutique', prefilled === '', `champ : « ${prefilled} »`);

    // ─── 3. Boutique reconnue, activation, première connexion ─────────────
    await vis(a, 'shop-code-input').fill(owner.shopCode.replace('-', ' ').toLowerCase());
    await vis(a, 'shop-code-submit').click();
    await vis(a, 'shop-found').waitFor({ timeout: 15000 });
    const found = await text(a, 'shop-found');
    const address = await text(a, 'shop-found-address');
    const count = await text(a, 'shop-found-displays');
    await shot(a, 'testeur-05-boutique-reconnue');
    log(
      'Boutique reconnue : nom, adresse et nombre de présentoirs',
      found.includes(SHOP) && address === ADDRESS && count.startsWith('2 présentoirs'),
      `${address} · ${count}`,
    );
    await vis(a, 'activation-code').fill(spaced(owner.code));
    await vis(a, 'activation-submit').click();
    await vis(a, 'first-password').waitFor({ timeout: 20000 });
    const shownLogin = await text(a, 'first-login-id');
    await shot(a, 'testeur-06-premiere-connexion');
    log('Code d’activation accepté ; l’identifiant à garder est affiché', shownLogin.includes(owner.login), shownLogin);
    await vis(a, 'first-password').fill(ownerPassword);
    await vis(a, 'first-confirmation').fill(ownerPassword);
    await vis(a, 'first-email').fill('sami@atelier-test.example');
    await vis(a, 'first-submit').click();

    // ─── 4. Page « Invitez votre équipe » ──────────────────────────────────
    await vis(a, 'onboarding-title').waitFor({ timeout: 20000 });
    const page = (await a.locator('body').innerText()) ?? '';
    await shot(a, 'testeur-07-invitez-votre-equipe');
    log(
      'Après la première connexion : « Invitez votre équipe », étapes expliquées, « Je le ferai plus tard »',
      page.includes(owner.shopCode) && page.includes('Saisissez le prénom') && (await vis(a, 'onboarding-later').count()) === 1,
    );
  } catch (e) {
    log('Parcours du responsable jusqu’à « Invitez votre équipe »', false, String(e).split('\n')[0]);
    await shot(a, 'testeur-echec-responsable');
  }

  let employee = null;
  try {
    await vis(a, 'onboarding-name').fill('Inès');
    await vis(a, 'onboarding-invite').click();
    await a.locator('[data-testid="credentials-login"]').first().waitFor({ state: 'attached', timeout: 15000 });
    const raw = (id) => a.locator(`[data-testid="${id}"]`).first().textContent();
    employee = { login: await raw('credentials-login'), code: await raw('credentials-code'), shopCode: await raw('credentials-shop-code') };
    await shot(a, 'testeur-08-invitation-salarie');
    log(
      'Invitation depuis la page : même code boutique, code d’activation personnel',
      employee.shopCode === owner.shopCode && employee.code !== owner.code && /^ines-\d{4}$/.test(employee.login),
      `${employee.shopCode} · ${employee.login}`,
    );
    await vis(a, 'credentials-done').click();
    await vis(a, 'onboarding-invited').waitFor({ timeout: 5000 });
    await vis(a, 'onboarding-continue').click();
    await vis(a, 'tab-index').waitFor({ timeout: 20000 });
    await shot(a, 'testeur-09-application');
    log('« Continuer vers l’application » : accès à l’application', true);
    await a.reload();
    await vis(a, 'tab-index').waitFor({ timeout: 30000 });
    await a.waitForTimeout(2500);
    log('La page d’invitation n’est proposée qu’une fois', (await a.locator('[data-testid="onboarding-title"]:visible').count()) === 0);
    await vis(a, 'tab-account').click();
    await vis(a, 'account-team').click();
    await vis(a, 'team-invite').waitFor({ timeout: 15000 });
    await shot(a, 'testeur-10-compte-equipe');
    log('Compte → Équipe : l’invitation des salariés reste disponible', true);
  } catch (e) {
    log('Invitation depuis la page et accès à l’application', false, String(e).split('\n')[0]);
    await shot(a, 'testeur-echec-invitation');
  }

  // ─── 5. Isolement entre boutiques après connexion ────────────────────────
  try {
    await a.goto(`${APP}/boutique`);
    await a.waitForTimeout(2500);
    const codeScreen = await a.locator('[data-testid="shop-code-input"]:visible').count();
    log('Connecté : l’écran « Code boutique » n’est plus accessible', codeScreen === 0);
    await a.evaluate(
      ([code]) => localStorage.setItem('glasshub.remembered-login', JSON.stringify({ shopCode: code, shopName: 'Autre' })),
      [other.code],
    );
    await a.goto(`${APP}/account`);
    await vis(a, 'account-shop').waitFor({ timeout: 30000 });
    const shown = await text(a, 'account-shop');
    log('Code d’une autre boutique enregistré sur l’appareil : toujours sa propre boutique', shown.includes(SHOP) && !shown.includes(other.code), shown);
  } catch (e) {
    log('Isolement dans l’application', false, String(e).split('\n')[0]);
    await shot(a, 'testeur-echec-isolement');
  }
  try {
    const me = createClient(API, process.env.PUBLISHABLE_KEY, { auth: { persistSession: false } });
    const signed = await me.auth.signInWithPassword({ email: `${owner.login}@id.glasshub.invalid`, password: ownerPassword });
    const shops = await me.from('shops').select('id');
    const otherDisplays = await me.from('displays').select('id').eq('shop_id', other.shopId);
    const otherStock = await me.from('stock_levels').select('product_id').eq('display_id', other.displayId);
    const sale = await me.rpc('record_sale', { p_display_id: other.displayId, p_product_id: product(16), p_quantity: 1 });
    const peek = await me.rpc('find_shop', { p_code: other.code });
    const keys = Object.keys(peek.data ?? {}).sort().join(',');
    log(
      'API : le code d’une autre boutique ne donne ni ses données, ni son stock, ni la vente',
      !signed.error && shops.data?.length === 1 && shops.data[0].id === shopId && otherDisplays.data?.length === 0 &&
        otherStock.data?.length === 0 && sale.error?.message === 'GH_FORBIDDEN' && !keys.includes('id'),
      `boutiques visibles ${shops.data?.length} · présentoirs ${otherDisplays.data?.length} · stock ${otherStock.data?.length} · vente « ${sale.error?.message} » · ${keys}`,
    );
  } catch (e) {
    log('Isolement via l’API', false, String(e).split('\n')[0]);
  }
  if (a.errors?.length) log('Responsable · erreurs JavaScript', false, a.errors.slice(0, 2).join(' | '));

  // ─── 6. Le salarié invité rejoint la boutique ────────────────────────────
  const bCtx = await browser.newContext(device);
  const b = await bCtx.newPage();
  try {
    await b.goto(`${APP}/`);
    await vis(b, 'welcome-shop-code').click();
    await activate(b, employee.shopCode, employee.code, throwaway(), 'ines@atelier-test.example');
    await vis(b, 'tab-index').waitFor({ timeout: 20000 });
    await b.waitForTimeout(2500);
    const onboarding = await b.locator('[data-testid="onboarding-title"]:visible').count();
    await vis(b, 'tab-stock').click();
    await vis(b, 'slot-16').waitFor({ timeout: 20000 });
    const qty = await text(b, 'qty-16');
    await shot(b, 'testeur-11-salarie-presentoir');
    log('Le salarié rejoint la même boutique et voit le même stock (sans la page du responsable)', onboarding === 0 && qty === '6', `case Ai16 = ${qty}`);
  } catch (e) {
    log('Activation du salarié', false, String(e).split('\n')[0]);
    await shot(b, 'testeur-echec-salarie');
  }

  await browser.close();
  const ok = results.filter(Boolean).length;
  console.log(`\n${ok}/${results.length} étapes réussies`);
  process.exit(ok === results.length ? 0 : 1);
})();
