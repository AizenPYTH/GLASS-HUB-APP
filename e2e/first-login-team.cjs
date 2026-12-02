/**
 * Parcours complet de la nouvelle connexion et de l'équipe (base LOCALE uniquement) :
 *   1. SNOWOLF prépare une boutique : identifiant + code du propriétaire (fiche de livraison).
 *   2. Premier écran sans formulaire → scan du QR commun (lien glasshub://connexion) → identifiant
 *      et code → première connexion (mot de passe, confirmation, e-mail) → boutique → présentoir 17 × 5.
 *   3. Le propriétaire invite un collègue (Compte → Équipe) ; le collègue se connecte sans rien
 *      scanner, avec son propre identifiant, et voit le même présentoir.
 *   4. Une vente sur un téléphone apparaît sur l'autre sans recharger (temps réel).
 *   5. Deux ventes simultanées de la dernière vitre : une seule acceptée, jamais de stock négatif.
 *   6. Prix de vente : fixé par le propriétaire, visible (non modifiable) par le collègue.
 *
 *   node e2e/first-login-team.cjs <dossier-captures> <fichier-mot-de-passe-demo>
 */
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { createClient } = require('@supabase/supabase-js');

const [outDir, pwFile] = process.argv.slice(2);
const APP = 'http://localhost:8081';
const API = 'http://127.0.0.1:54321';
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

async function firstLogin(page, login, code, password, email) {
  await vis(page, 'sign-in-email').fill(login);
  // Code recopié en minuscules avec un espace : l'application le remet en forme.
  await vis(page, 'sign-in-password').fill(`${code.slice(0, 4).toLowerCase()} ${code.slice(4).toLowerCase()}`);
  await vis(page, 'sign-in-submit').click();
  await vis(page, 'first-password').waitFor({ timeout: 20000 });
  await shot(page, `premiere-connexion-${login}`);
  await vis(page, 'first-password').fill(password);
  await vis(page, 'first-confirmation').fill(password);
  await vis(page, 'first-email').fill(email);
  await vis(page, 'first-submit').click();
  await vis(page, 'tab-index').waitFor({ timeout: 20000 });
}

(async () => {
  sql('select 1'); // base locale joignable
  const shopName = `Atelier E2E ${Date.now().toString().slice(-5)}`;
  const browser = await chromium.launch();
  const device = { viewport: { width: 393, height: 852 }, locale: 'fr-FR', deviceScaleFactor: 1 };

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
    await vis(staff, 'admin-shop-name').fill(shopName);
    await vis(staff, 'admin-owner-name').fill('Julie Martin');
    await vis(staff, 'admin-create-shop').click();
    await staff.locator('[data-testid="credentials-login"]').first().waitFor({ state: 'attached', timeout: 15000 });
    owner = {
      login: await staff.locator('[data-testid="credentials-login"]').first().textContent(),
      code: await staff.locator('[data-testid="credentials-code"]').first().textContent(),
    };
    await shot(staff, 'snowolf-identifiants-proprietaire');
    log('SNOWOLF crée la boutique et les identifiants du propriétaire', /^julie-\d{4}$/.test(owner.login) && /^[A-Z2-9]{8}$/.test(owner.code), owner.login);
  } catch (e) {
    log('SNOWOLF crée la boutique et les identifiants du propriétaire', false, String(e).split('\n')[0]);
    await shot(staff, 'echec-snowolf');
    process.exit(1);
  }

  // Présentoir relié à la boutique + stock initial (fonctions SNOWOLF tracées).
  const admin = createClient(API, process.env.PUBLISHABLE_KEY, { auth: { persistSession: false } });
  await admin.auth.signInWithPassword({ email: 'snowolf.admin@glasshub.test', password: demoPassword });
  const shopId = sql(`select id from public.shops where name = '${shopName}'`);
  const created = await admin.rpc('admin_create_display', {});
  const displayId = created.data.id;
  await admin.rpc('admin_assign_display', { p_display_id: displayId, p_shop_id: shopId });
  const product = (n) => sql(`select id from public.products where code = 'AI-${String(n).padStart(2, '0')}'`);
  const init = await admin.rpc('admin_record_initial_stock', {
    p_display_id: displayId,
    p_items: [
      { product_id: product(16), quantity: 3 },
      { product_id: product(17), quantity: 1 },
      { product_id: product(7), quantity: 2 },
    ],
  });
  log('Présentoir attribué et stock initial saisi par SNOWOLF', !init.error, init.error?.message ?? created.data.code);

  // ─── 2. Propriétaire : premier écran, QR commun, première connexion ─────
  const aCtx = await browser.newContext(device);
  const a = await aCtx.newPage();
  const ownerPassword = 'AtelierJulie2026';
  try {
    await a.goto(`${APP}/`);
    await vis(a, 'welcome-scan').waitFor({ timeout: 20000 });
    const welcomeFields = await a.locator('input:visible').count();
    await shot(a, 'accueil-sans-formulaire');
    log('Premier écran : aucun formulaire, « Scanner le QR code »', welcomeFields === 0);
    await vis(a, 'welcome-scan').click();
    await vis(a, 'scan-sign-in').waitFor({ timeout: 10000 });
    await shot(a, 'scan-web');
    // Le QR commun contient glasshub://connexion : l'appareil photo ouvre ce lien.
    await a.goto(`${APP}/connexion`);
    await vis(a, 'sign-in-email').waitFor({ timeout: 15000 });
    log('Le lien du QR commun ouvre la connexion', true);
    await firstLogin(a, owner.login, owner.code, ownerPassword, 'julie@atelier.test');
    await shot(a, 'proprietaire-accueil');
    log('Première connexion : mot de passe + confirmation + e-mail → boutique', true);
  } catch (e) {
    log('Parcours du propriétaire', false, String(e).split('\n')[0]);
    await shot(a, 'echec-proprietaire');
  }

  try {
    await vis(a, 'tab-stock').click();
    await vis(a, 'slot-16').waitFor({ timeout: 20000 });
    const qty = await vis(a, 'qty-16').textContent();
    const top = await vis(a, 'slot-7').getAttribute('aria-label');
    const air = await a.locator('[data-testid="cell-17AIR"]').count();
    const tabs = await a.locator('[data-testid^="tab-"]:visible').count();
    await shot(a, 'proprietaire-presentoir');
    log('Présentoir 17 × 5 : case Ai16 = 3, rangée iPhone sans AI', qty === '3' && top.includes('IP12PM') && !top.includes('AI-07') && air > 0, `case IP12PM : « ${top} »`);
    log('Six onglets : Accueil, Présentoir, Commandes, Recherche, Historique, Compte', tabs === 6, `${tabs} onglets`);
  } catch (e) {
    log('Présentoir du propriétaire', false, String(e).split('\n')[0]);
    await shot(a, 'echec-presentoir');
  }

  // ─── 3. Invitation d'un collègue ─────────────────────────────────────────
  let colleague = null;
  try {
    await vis(a, 'tab-account').click();
    await vis(a, 'account-team').click();
    await vis(a, 'team-invite').click();
    await vis(a, 'invite-name').fill('Léo');
    await vis(a, 'invite-sheet').click();
    await a.locator('[data-testid="credentials-login"]').first().waitFor({ state: 'attached', timeout: 15000 });
    colleague = {
      login: await a.locator('[data-testid="credentials-login"]').first().textContent(),
      code: await a.locator('[data-testid="credentials-code"]').first().textContent(),
    };
    await shot(a, 'invitation-collegue');
    log('Compte → Équipe → « Inviter un collègue » : identifiant + code à partager', /^leo-\d{4}$/.test(colleague.login), colleague.login);
    await vis(a, 'credentials-done').click();
  } catch (e) {
    log('Invitation du collègue', false, String(e).split('\n')[0]);
    await shot(a, 'echec-invitation');
  }

  const bCtx = await browser.newContext(device);
  const b = await bCtx.newPage();
  try {
    await b.goto(`${APP}/`);
    await vis(b, 'welcome-sign-in').click();
    await firstLogin(b, colleague.login, colleague.code, 'CollegueLeo2026', 'leo@atelier.test');
    await vis(b, 'tab-stock').click();
    await vis(b, 'slot-16').waitFor({ timeout: 20000 });
    log('Le collègue rejoint la boutique sans scanner, avec son propre compte', (await vis(b, 'qty-16').textContent()) === '3');
    const sameShop = sql(`select count(distinct m.shop_id) || '/' || count(*) from public.shop_members m join public.account_logins l on l.user_id = m.user_id where l.login_id in ('${owner.login}', '${colleague.login}')`);
    const shops = sql(`select count(*) from public.shops where name = '${shopName}'`);
    log('Même boutique, deux comptes distincts, aucune boutique en plus', sameShop === '1/2' && shops === '1', sameShop);
  } catch (e) {
    log('Connexion du collègue', false, String(e).split('\n')[0]);
    await shot(b, 'echec-collegue');
  }

  // ─── 4. Temps réel : vente sur B, visible sur A sans recharger ──────────
  try {
    await a.goto(`${APP}/stock`); // A revient sur le présentoir (l'écran Équipe était ouvert)
    await vis(a, 'slot-16').waitFor({ timeout: 20000 });
    await a.waitForTimeout(1500); // abonnement temps réel établi
    await vis(b, 'slot-16').click();
    await vis(b, 'slot-sale').click();
    await vis(b, 'sale-confirm').click();
    const start = Date.now();
    await a.waitForFunction(
      () => document.querySelector('[data-testid="qty-16"]')?.textContent === '2',
      null,
      { timeout: 15000 },
    );
    const delay = Date.now() - start;
    await shot(a, 'temps-reel-telephone-A');
    log('« Vendu » sur un téléphone : quantité à jour sur l’autre sans recharger', true, `${(delay / 1000).toFixed(1)} s`);
  } catch (e) {
    log('Synchronisation en temps réel', false, String(e).split('\n')[0]);
    await shot(a, 'echec-temps-reel');
  }

  // ─── 5. Dernière vitre vendue en même temps sur les deux téléphones ──────
  try {
    await vis(b, 'slot-16').click(); // ferme le panneau précédent
    await b.waitForTimeout(300);
    for (const page of [a, b]) {
      await vis(page, 'slot-17').click();
      await vis(page, 'slot-sale').click();
      await vis(page, 'sale-confirm').waitFor();
    }
    await Promise.all([vis(a, 'sale-confirm').click(), vis(b, 'sale-confirm').click()]);
    await a.waitForTimeout(2500);
    const qty = sql(`select quantity from public.stock_levels where display_id = '${displayId}' and product_id = '${product(17)}'`);
    const sales = sql(`select count(*) from public.stock_movements where display_id = '${displayId}' and product_id = '${product(17)}' and movement_type = 'sale'`);
    const refused =
      (await a.getByText('Stock insuffisant').count()) + (await b.getByText('Stock insuffisant').count());
    await shot(a, 'double-vente-A');
    await shot(b, 'double-vente-B');
    log('Deux ventes simultanées de la dernière vitre : une seule acceptée, stock 0', qty === '0' && sales === '1' && refused >= 1, `stock ${qty}, ventes ${sales}, refus affichés ${refused}`);
  } catch (e) {
    log('Double vente', false, String(e).split('\n')[0]);
  }

  // ─── 6. Prix de vente de la boutique ─────────────────────────────────────
  try {
    for (const page of [a, b]) {
      await page.goto(`${APP}/product/${product(16)}`);
      await page.waitForTimeout(2000);
    }
    await vis(a, 'product-price').click();
    await vis(a, 'price-input').fill('19,90');
    await vis(a, 'price-sheet').click();
    await a.waitForTimeout(1500);
    await b.reload();
    await b.waitForTimeout(2500);
    const bSees = (await b.getByText('19,90').count()) > 0;
    const bCanEdit = await b.locator('[data-testid="product-price"]').count();
    await shot(b, 'prix-collegue');
    log('Prix fixé par le propriétaire, visible par le collègue (sans pouvoir le modifier)', bSees && bCanEdit === 0);
  } catch (e) {
    log('Prix de vente', false, String(e).split('\n')[0]);
  }

  // ─── Historique et contrôle final en base ────────────────────────────────
  try {
    await b.goto(`${APP}/`);
    await vis(b, 'tab-history').click();
    await b.waitForTimeout(2000);
    await shot(b, 'historique');
    const activated = sql(`select count(*) from public.account_logins where login_id in ('${owner.login}', '${colleague.login}') and not must_change_password and temp_password_hash is null`);
    const emails = sql(`select string_agg(p.email, ',' order by p.email) from public.profiles p join public.account_logins l on l.user_id = p.id where l.login_id in ('${owner.login}', '${colleague.login}')`);
    const negative = sql('select count(*) from public.stock_levels where quantity < 0');
    log('Comptes activés, e-mails enregistrés, aucun stock négatif', activated === '2' && emails === 'julie@atelier.test,leo@atelier.test' && negative === '0', emails);
  } catch (e) {
    log('Contrôle final', false, String(e).split('\n')[0]);
  }

  await browser.close();
  const ok = results.filter(Boolean).length;
  console.log(`\n${ok}/${results.length} étapes réussies`);
  process.exit(ok === results.length ? 0 : 1);
})().catch((e) => {
  console.error('ÉCHEC', e);
  process.exit(1);
});
