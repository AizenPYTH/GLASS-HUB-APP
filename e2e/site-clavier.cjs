/**
 * Site web (1440 px) : parcours au CLAVIER SEUL (Tab, Entrée, Espace, flèches, Échap), comme
 * l'exige l'ADR 0022 : connexion → recherche « A12 » → case localisée → navigation sur le plan →
 * vente → panier → envoi de la commande → historique → QR « Modèle du client » (focus piégé,
 * Échap, retour du focus) → thème sombre → déconnexion. Vérifie aussi le focus visible.
 *
 *   node e2e/site-clavier.cjs <dossier captures> <fichier mot de passe démo>
 *
 * Base LOCALE uniquement ; site servi par `npx expo start --web` (BASE=… pour une autre adresse,
 * par exemple le build de production servi localement).
 */
const fs = require('node:fs');
const { chromium } = require('playwright');
const [, , OUT, PWFILE] = process.argv;
const PASSWORD = fs.readFileSync(PWFILE, 'utf8').trim();
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE || 'http://localhost:8081';
const ok = [];
const log = (step, pass, info = '') => { ok.push(pass); console.log(`${pass ? 'OK ' : 'ÉCHEC'} ${step}${info ? ' — ' + info : ''}`); };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  const active = () => page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return {};
    const cs = getComputedStyle(el);
    return { id: el.getAttribute('data-testid'), name: (el.getAttribute('aria-label') || el.innerText || '').trim().slice(0, 60), outline: cs.outlineWidth + ' ' + cs.outlineStyle, inDialog: !!el.closest('[aria-modal="true"]') };
  });
  async function tabTo(match, max = 120) {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press('Tab', { delay: 30 });
      await page.waitForTimeout(60);
      const a = await active();
      if (match(a)) return a;
    }
    throw new Error('introuvable au clavier : ' + match.toString());
  }
  const byId = (id) => (a) => a.id === id;
  const byName = (re) => (a) => re.test(a.name);
  const toast = (text) => page.getByTestId('toast').filter({ hasText: text }).waitFor({ timeout: 15000 });
  try {
    await page.goto(BASE, { waitUntil: 'networkidle', timeout: 180000 });
    await tabTo(byId('welcome-sign-in')); await page.keyboard.press('Enter');
    const field = await tabTo(byId('sign-in-email'));
    await page.keyboard.type('proprietaire@glasshub.test');
    await page.keyboard.press('Enter'); // identifiant → mot de passe (comportement existant)
    await page.keyboard.type(PASSWORD);
    await page.keyboard.press('Enter'); // Entrée soumet
    await page.getByTestId('tab-index').waitFor({ timeout: 30000 });
    log('Connexion au clavier (Entrée soumet)', true);

    const tabSearch = await tabTo(byId('tab-search'));
    log('Focus visible (liseré 2 px)', tabSearch.outline.startsWith('2px solid'), tabSearch.outline);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600);
    await tabTo(byId('search-input'));
    await page.keyboard.type('A12');
    await page.locator('[data-testid^="hit-"]').first().waitFor({ timeout: 20000 });
    await tabTo((a) => /^hit-/.test(a.id || ''));
    await page.keyboard.press('Enter');
    await page.getByTestId('slot-panel').waitFor({ timeout: 20000 });
    const located = (await page.getByTestId('slot-panel-label').innerText()).trim();
    log('Recherche « A12 » → case localisée', true, located);

    const cell = await tabTo((a) => /^slot-\d+$/.test(a.id || ''));
    await page.keyboard.press('ArrowRight');
    const right = await active();
    await page.keyboard.press('ArrowDown');
    const down = await active();
    log('Flèches entre les cases', right.id !== cell.id && down.id !== right.id && /^slot-\d+$/.test(down.id || ''), `${cell.id} → ${right.id} → ${down.id}`);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
    const selectedNow = await page.locator(`[data-testid="${down.id}"]`).getAttribute('aria-selected');
    log('Entrée choisit la case', selectedNow === 'true');
    await page.keyboard.press('Escape');
    await page.getByTestId('slot-panel-empty').waitFor({ timeout: 5000 });
    log('Échap désélectionne', true);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowLeft');
    const back = await active();
    await page.keyboard.press(' ');
    await page.getByTestId('slot-panel').waitFor({ timeout: 5000 });
    log('Espace choisit la case', back.id === cell.id, back.id);

    await tabTo(byId('slot-sale')); await page.keyboard.press('Enter');
    await toast('Vendu');
    log('Vente au clavier', true);
    await page.waitForTimeout(1200);
    await tabTo(byId('slot-cart')); await page.keyboard.press('Enter');
    await tabTo(byId('cart-confirm')); await page.keyboard.press('Enter');
    await toast('Ajouté au panier');
    log('Ajout au panier au clavier', true);

    await page.keyboard.press('Escape');
    await tabTo(byId('tab-orders')); await page.keyboard.press('Enter');
    await tabTo(byId('cart-review')); await page.keyboard.press('Enter');
    await tabTo(byId('order-submit')); await page.keyboard.press('Enter');
    await toast('Commande envoyée');
    log('Envoi de la commande au clavier', true);

    await tabTo(byId('tab-history')); await page.keyboard.press('Enter');
    await page.waitForURL(/\/history/, { timeout: 15000 });
    log('Historique', true);

    await tabTo(byId('tab-search')); await page.keyboard.press('Enter');
    await tabTo(byId('search-model-finder')); await page.keyboard.press('Enter');
    await page.getByTestId('model-dialog').waitFor();
    await page.getByTestId('model-waiting').waitFor({ timeout: 15000 });
    // Écran de portable : le QR et les étapes tiennent dans la fenêtre, sans faire défiler.
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.waitForTimeout(500);
    const qrBox = await page.evaluate(() => {
      const qr = document.querySelector('[aria-modal="true"] [aria-label^="QR code à scanner"]');
      const r = qr && qr.getBoundingClientRect();
      return r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), height: innerHeight } : null;
    });
    await page.screenshot({ path: `${OUT}/site-qr-1280x720.png` });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(300);
    log('QR : entièrement visible sans défiler (1280 × 720)', !!qrBox && qrBox.top >= 0 && qrBox.bottom <= qrBox.height, JSON.stringify(qrBox));
    const inside = await tabTo((a) => a.inDialog, 5);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const after = await active();
    log('QR : dialogue, focus piégé, Échap, focus rendu', inside.inDialog && after.id === 'search-model-finder', after.id);

    await tabTo(byId('tab-account')); await page.keyboard.press('Enter');
    await tabTo(byName(/Sombre/)); await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    const theme = await page.evaluate(() => [document.documentElement.dataset.theme, document.querySelector('meta[name="theme-color"]').content]);
    log('Compte : thème Sombre', theme[0] === 'dark', theme.join(' · '));
    await page.screenshot({ path: `${OUT}/clavier-compte-sombre.png` });
    await tabTo(byName(/Clair/)); await page.keyboard.press('Enter');
    await tabTo(byName(/^Se déconnecter$/)); await page.keyboard.press('Enter');
    await tabTo((a) => a.inDialog && /Se déconnecter/.test(a.name)); await page.keyboard.press('Enter');
    await page.getByTestId('welcome-sign-in').waitFor({ timeout: 15000 });
    log('Déconnexion au clavier', true);
  } catch (e) {
    log('Parcours', false, String(e).split('\n')[0]);
    await page.screenshot({ path: `${OUT}/clavier-echec.png` });
  }
  if (errors.length) log('Erreurs de page', false, errors.join(' | '));
  console.log(ok.every(Boolean) ? 'PARCOURS CLAVIER : OK' : 'PARCOURS CLAVIER : ÉCHEC');
  await browser.close();
})();
