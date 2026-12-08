/**
 * Parcours essentiel (base LOCALE) : je recherche un modèle → je touche le résultat → la case est
 * mise en évidence sur le présentoir avec son emplacement exact → « Vendu ».
 * Vérifie aussi : cartes de résultat de hauteur identique, prix de la boutique ajouté depuis la
 * Recherche (propriétaire seulement), zoom du plan centré sur la case.
 *
 *   node e2e/search-to-sale.cjs <dossier-captures> <fichier-mot-de-passe-demo>
 */
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');

const [outDir, pwFile] = process.argv.slice(2);
const APP = 'http://localhost:8081';
const password = fs.readFileSync(pwFile, 'utf8').trim();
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
const qty = (code) =>
  Number(sql(`select sl.quantity from stock_levels sl join products p on p.id = sl.product_id join displays d on d.id = sl.display_id where p.code = '${code}' and d.code = 'GH-001'`));

async function login(browser, email) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, locale: 'fr-FR' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  await page.goto(`${APP}/sign-in`);
  await vis(page, 'sign-in-email').fill(email);
  await vis(page, 'sign-in-password').fill(password);
  await vis(page, 'sign-in-submit').click();
  await vis(page, 'tab-index').waitFor({ timeout: 30000 });
  return { ctx, page };
}

async function typeSearch(page, query) {
  await vis(page, 'tab-search').click();
  const input = vis(page, 'search-input');
  await input.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(query, { delay: 15 });
  await page.waitForTimeout(600);
}

async function searchAndOpen(page, query, caseLabel) {
  await typeSearch(page, query);
  const card = vis(page, `hit-${caseLabel}`);
  await card.waitFor({ timeout: 20000 });
  await card.click();
  await vis(page, 'slot-panel').waitFor({ timeout: 15000 });
  const expected = caseLabel.startsWith('AI-') ? `Ai${Number(caseLabel.slice(3))}` : caseLabel;
  await page.waitForFunction(
    (label) => [...document.querySelectorAll('[data-testid="slot-panel-label"]')].some((el) => el.textContent === label),
    expected,
    { timeout: 15000 },
  );
}

(async () => {
  const browser = await chromium.launch();
  // Modèle compatible avec AI-16 lu dans la base locale (aucun nom fournisseur dans le dépôt).
  const model16 = sql(`select dm.display_name from compatibilities c join products p on p.id = c.product_id join device_models dm on dm.id = c.device_model_id where p.code = 'AI-16' and c.status = 'supplier' order by length(dm.display_name) desc, dm.display_name limit 1`);
  // La case doit contenir du stock pour pouvoir vendre (réassort tracé si besoin, base locale).
  if (qty('AI-16') < 2) {
    sql(`with c as (select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'proprietaire@glasshub.test'), 'role', 'authenticated')::text, true) as v)
      select public.record_stock_movement((select id from displays where code = 'GH-001'), (select id from products where code = 'AI-16'), 'manual_in', 5, 'Réassort de test', gen_random_uuid()) from c`);
  }
  const before16 = qty('AI-16');
  const { ctx, page } = await login(browser, 'proprietaire@glasshub.test');

  // ─── Cartes de taille identique ───
  try {
    await vis(page, 'tab-search').click();
    await vis(page, 'search-input').fill('iPhone 15');
    await page.locator('[data-testid^="hit-"]:visible').first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    const heights = await page.locator('[data-testid^="hit-"]:visible').evaluateAll((els) =>
      els.map((el) => Math.round(el.parentElement.getBoundingClientRect().height)),
    );
    await shot(page, 'recherche-cartes');
    log('« iPhone 15 » : cartes de même hauteur, noms lisibles', heights.length >= 3 && new Set(heights).size === 1 && (await page.getByText('iPhone 15 Pro', { exact: true }).count()) > 0, `hauteurs ${heights.join('/')}`);
  } catch (e) {
    log('Cartes de recherche', false, String(e).split('\n')[0]);
  }

  // ─── Recherche → case mise en évidence → Vendu ───
  try {
    await searchAndOpen(page, model16, 'AI-16');
    const label = await vis(page, 'slot-panel-label').textContent();
    const where = await vis(page, 'slot-location').textContent();
    const selected = await vis(page, 'slot-16').getAttribute('aria-selected');
    const others = await page.locator('[data-testid^="slot-"][aria-selected="true"]:visible, [data-testid^="cell-"][aria-selected="true"]:visible').count();
    await shot(page, 'presentoir-case-mise-en-evidence');
    log('Le résultat ouvre le présentoir : case Ai16 seule mise en évidence, emplacement exact', label === 'Ai16' && where.startsWith('Rangée 2 · 1re case') && selected === 'true' && others === 1, `${label} · ${where} · sélection=${selected} · cases en évidence=${others} · instances=${await page.locator('[data-testid="slot-16"]').count()}`);
    await vis(page, 'slot-sale').click(); // un seul geste, sans fenêtre de confirmation
    await page.getByTestId('toast').filter({ hasText: 'Vendu · Ai16' }).waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    const after16 = qty('AI-16');
    log('« Vendu » en un geste : vente enregistrée, message « Vendu · Ai16 »', after16 === before16 - 1, `AI-16 ${before16} → ${after16}`);
    await vis(page, 'toast-action').click();
    await page.getByTestId('toast').filter({ hasText: 'Vente annulée' }).waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    const undone = qty('AI-16');
    const traced = sql(`select count(*) from stock_movements m join products p on p.id = m.product_id where p.code = 'AI-16' and m.movement_type = 'manual_in' and m.reason = 'Vente annulée'`);
    log('« Annuler » : vitre remise en stock, annulation tracée', undone === before16 && Number(traced) >= 1, `AI-16 ${after16} → ${undone}`);
  } catch (e) {
    log('Recherche → présentoir → Vendu', false, String(e).split('\n')[0]);
    await shot(page, 'echec-parcours');
  }

  // ─── Rangée iPhone : étiquette, jamais de numéro AI ───
  try {
    await searchAndOpen(page, 'iPhone 12 Pro Max', 'IP12PM');
    const label = await vis(page, 'slot-panel-label').textContent();
    const where = await vis(page, 'slot-location').textContent();
    log('iPhone : case IP12PM (sans numéro AI), rangée du haut, 7e case', label === 'IP12PM' && where.startsWith('Rangée du haut (iPhone) · 7e case') && (await vis(page, 'slot-7').getAttribute('aria-selected')) === 'true', where);
  } catch (e) {
    log('Case iPhone', false, String(e).split('\n')[0]);
    await shot(page, 'echec-iphone');
  }

  // ─── Zoom : tout le présentoir visible, puis vue agrandie centrée sur la case ───
  try {
    await page.getByText('Tout', { exact: true }).first().click();
    await page.waitForTimeout(500);
    const all = await page.locator('[data-testid^="slot-"]:visible').evaluateAll((els) =>
      els.filter((el) => /^slot-\d+$/.test(el.dataset.testid)).filter((el) => { const r = el.getBoundingClientRect(); return r.right <= window.innerWidth && r.left >= 0; }).length,
    );
    await page.getByText('Détail', { exact: true }).first().click();
    await page.waitForTimeout(1200);
    const box = await vis(page, 'slot-7').boundingBox();
    await shot(page, 'presentoir-detail-centre');
    log('Vue « Tout » : les 75 cases à l’écran (dont 17AIR et 18DUO) ; « Détail » centré sur la case', all === 75 && box && box.x >= 0 && box.x + box.width <= 393, `${all} cases visibles · case à x=${Math.round(box?.x ?? -1)}`);
    await page.getByText('Tout', { exact: true }).first().click();
  } catch (e) {
    log('Zoom du plan', false, String(e).split('\n')[0]);
  }

  // ─── Prix depuis la Recherche (propriétaire) ───
  try {
    await typeSearch(page, model16);
    await vis(page, 'price-AI-16').click();
    await vis(page, 'price-input').fill('12,50');
    await vis(page, 'price-sheet').click();
    await page.getByTestId('toast').filter({ hasText: 'Prix enregistré' }).waitFor({ timeout: 15000 });
    await page.waitForTimeout(1000);
    const shown = (await vis(page, 'price-value-AI-16').textContent()).replace(/\s/g, ' ');
    const db = sql(`select sp.price_cents from shop_prices sp join products p on p.id = sp.product_id join shops s on s.id = sp.shop_id where p.code = 'AI-16' and s.name = 'Boutique Démo'`);
    await shot(page, 'recherche-prix');
    log('Prix ajouté depuis la Recherche, affiché sur la carte', db === '1250' && shown.includes('12,50'), shown);
  } catch (e) {
    log('Prix depuis la Recherche', false, String(e).split('\n')[0]);
    await shot(page, 'echec-prix');
  }
  // ─── Modèle vendu (Historique) + « Ajouter au panier » depuis la case ───
  try {
    await searchAndOpen(page, model16, 'AI-16');
    await vis(page, 'slot-sale').click();
    await page.getByTestId('toast').filter({ hasText: 'Vendu · Ai16' }).waitFor({ timeout: 15000 });
    const linked = sql(`select dm.display_name from sale_models s join device_models dm on dm.id = s.device_model_id join stock_movements m on m.id = s.movement_id join products p on p.id = m.product_id where p.code = 'AI-16' order by s.movement_id desc limit 1`);
    log('Vente depuis la Recherche : le modèle cherché est rattaché à la vente', linked.length > 0, linked);
    const cart = () => Number(sql(`select coalesce(sum(oi.quantity), 0) from order_items oi join orders o on o.id = oi.order_id join displays d on d.id = o.display_id join products p on p.id = oi.product_id where o.status = 'draft' and d.code = 'GH-001' and p.code = 'AI-16'`));
    const before = cart();
    const stock = qty('AI-16');
    await vis(page, 'slot-cart').click();
    await vis(page, 'cart-confirm').waitFor({ timeout: 10000 });
    await shot(page, 'case-ajouter-au-panier');
    await vis(page, 'cart-confirm').click();
    await page.getByTestId('toast').filter({ hasText: 'Ajouté au panier' }).waitFor({ timeout: 15000 });
    await page.waitForTimeout(800);
    const after = cart();
    const expected = before > 0 ? before : Math.max(1, 10 - stock);
    log('« Ajouter au panier » depuis la case : quantité proposée pour remplir la case à 10', after === expected, `stock ${stock} · panier ${before} → ${after}`);
    await vis(page, 'tab-history').click();
    await page.getByText(linked, { exact: false }).first().waitFor({ timeout: 15000 });
    await shot(page, 'historique-modele-vendu');
    log('Historique : le modèle vendu apparaît en premier', true, linked);
  } catch (e) {
    log('Modèle vendu et panier', false, String(e).split('\n')[0]);
    await shot(page, 'echec-modele-panier');
  }
  if (page.errors.length) log('Propriétaire · erreurs JavaScript', false, page.errors.slice(0, 2).join(' | '));
  await ctx.close();

  // ─── Employé : voit le prix, ne peut pas le modifier ───
  try {
    const emp = await login(browser, 'employe@glasshub.test');
    await vis(emp.page, 'tab-search').click();
    await vis(emp.page, 'search-input').fill(model16);
    await vis(emp.page, 'hit-AI-16').waitFor({ timeout: 20000 });
    await emp.page.waitForTimeout(800);
    const edit = await emp.page.locator('[data-testid="price-AI-16"]').count();
    const seen = (await vis(emp.page, 'price-value-AI-16').textContent()) ?? '';
    log('Employé : prix visible, non modifiable', edit === 0 && seen.includes('12,50'), seen);
    await emp.ctx.close();
  } catch (e) {
    log('Employé et prix', false, String(e).split('\n')[0]);
  }

  await browser.close();
  const ok = results.filter(Boolean).length;
  console.log(`\n${ok}/${results.length} étapes réussies`);
  process.exit(ok === results.length ? 0 : 1);
})().catch((e) => {
  console.error('ÉCHEC', e);
  process.exit(1);
});
