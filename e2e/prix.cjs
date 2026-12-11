/**
 * Prix de vente : Compte → « Prix de vente ».
 *   - propriétaire (iPhone) : 8 € sur toutes les vitres en un geste, + 1 € sur tous les prix,
 *     10 € seulement sur les vitres sans prix, prix d'une vitre dans la liste, filtre ;
 *   - salarié : prix visibles, aucune modification possible ;
 *   - site (1440 px) : même écran, rangé dans « Compte ».
 * Contrôle en base après chaque action ; les prix de la boutique de démonstration sont remis
 * tels qu'avant le test à la fin.
 *
 *   node e2e/prix.cjs <dossier captures> <fichier mot de passe démo>
 *
 * Base LOCALE uniquement (psql sur 127.0.0.1:54322) ; application servie par `npx expo start --web --clear`.
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { chromium } = require('playwright');

const [, , OUT, PWFILE] = process.argv;
if (!OUT || !PWFILE) {
  console.error('Usage : node e2e/prix.cjs <dossier captures> <fichier mot de passe démo>');
  process.exit(1);
}
const PASSWORD = fs.readFileSync(PWFILE, 'utf8').trim();
const APP = 'http://localhost:8081';
fs.mkdirSync(OUT, { recursive: true });
const sql = (q) =>
  execFileSync('psql', ['-h', '127.0.0.1', '-p', '54322', '-U', 'postgres', '-d', 'postgres', '-Atc', q], {
    env: { ...process.env, PGPASSWORD: 'postgres' },
  })
    .toString()
    .trim();
const results = [];
const log = (step, ok, info = '') => {
  results.push(ok);
  console.log(`${ok ? 'OK ' : 'ÉCHEC'} ${step}${info ? ' — ' + info : ''}`);
};
const vis = (page, id) => page.locator(`[data-testid="${id}"]:visible`).first();
const toast = (page, text) =>
  page.getByTestId('toast').filter({ hasText: text }).first().waitFor({ timeout: 15000 });

const SHOP = `(select id from shops where name = 'Boutique Démo')`;
const vitres = Number(sql(`select count(*) from products where status <> 'cancelled'`));
const pricesAt = (cents) =>
  Number(sql(`select count(*) from shop_prices where shop_id = ${SHOP} and price_cents = ${cents}`));
const saved = sql(
  `select coalesce(json_agg(json_build_object('p', product_id, 'c', price_cents)), '[]') from shop_prices where shop_id = ${SHOP}`,
);

async function login(browser, email, viewport) {
  const ctx = await browser.newContext({ viewport, locale: 'fr-FR' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  await page.goto(`${APP}/sign-in`);
  await vis(page, 'sign-in-email').fill(email);
  await vis(page, 'sign-in-password').fill(PASSWORD);
  await vis(page, 'sign-in-submit').click();
  await vis(page, 'tab-index').waitFor({ timeout: 30000 });
  return { ctx, page };
}

async function openPrices(page) {
  await vis(page, 'tab-account').click();
  await vis(page, 'account-prices').click();
  await page.waitForURL(/\/prices/, { timeout: 15000 });
  await vis(page, 'price-row').waitFor({ timeout: 20000 });
}

async function step(label, fn) {
  try {
    const info = await fn();
    log(label, true, info ?? '');
  } catch (e) {
    log(label, false, String(e).split('\n')[0]);
  }
}

(async () => {
  const browser = await chromium.launch();
  const phone = { width: 393, height: 852 };
  try {
    const owner = await login(browser, 'proprietaire@glasshub.test', phone);
    const page = owner.page;

    await step('Compte → « Prix de vente » : liste de toutes les vitres', async () => {
      await openPrices(page);
      const rows = await page.locator('[data-testid="price-row"]:visible').count();
      if (rows !== vitres) throw new Error(`${rows} lignes pour ${vitres} vitres`);
      return `${rows} vitres`;
    });

    await step('8 € en un geste sur toutes les vitres (confirmation, puis base)', async () => {
      await page.getByRole('button', { name: '8,00 €', exact: true }).first().click();
      const label = await vis(page, 'price-bulk-apply').textContent();
      if (!label.includes('8,00') || !label.includes(String(vitres))) throw new Error(label);
      await vis(page, 'price-bulk-apply').click();
      await vis(page, 'price-bulk-confirm').click();
      await toast(page, 'Prix mis à jour');
      await page.screenshot({ path: `${OUT}/prix-iphone.png` });
      const n = pricesAt(800);
      if (n !== vitres) throw new Error(`${n} prix à 8 € / ${vitres}`);
      return `${n} vitres à 8,00 €`;
    });

    await step('« + 1 € » sur tous les prix', async () => {
      await vis(page, 'price-adjust-100').click();
      await vis(page, 'price-bulk-confirm').click();
      await toast(page, 'Prix mis à jour');
      const n = pricesAt(900);
      if (n !== vitres) throw new Error(`${n} prix à 9 € / ${vitres}`);
      return `${n} vitres à 9,00 €`;
    });

    await step('« Sans prix » : seules les vitres sans prix passent à 10 €', async () => {
      sql(`delete from shop_prices where shop_id = ${SHOP} and product_id = (select id from products where code = 'AI-16')`);
      await page.reload();
      await vis(page, 'price-row').waitFor({ timeout: 20000 });
      await page.getByRole('button', { name: '10,00 €', exact: true }).first().click();
      await page.getByRole('tab', { name: /Sans prix/ }).or(page.getByRole('button', { name: /Sans prix/ })).first().click();
      const label = await vis(page, 'price-bulk-apply').textContent();
      if (!/sur 1 vitre/.test(label)) throw new Error(label);
      await vis(page, 'price-bulk-apply').click();
      await vis(page, 'price-bulk-confirm').click();
      await toast(page, 'Prix mis à jour');
      const ai16 = sql(`select price_cents from shop_prices sp join products p on p.id = sp.product_id where sp.shop_id = ${SHOP} and p.code = 'AI-16'`);
      if (ai16 !== '1000' || pricesAt(900) !== vitres - 1) throw new Error(`AI-16=${ai16}, à 9 € : ${pricesAt(900)}`);
      return 'AI-16 à 10,00 €, les autres inchangées à 9,00 €';
    });

    await step('Filtre « Case 16 » puis prix d’une seule vitre (12,90 €)', async () => {
      await vis(page, 'price-filter').fill('Case 16');
      await page.waitForTimeout(400);
      const rows = page.locator('[data-testid="price-row"]:visible');
      if ((await rows.count()) !== 1) throw new Error(`${await rows.count()} lignes`);
      await rows.first().click();
      await vis(page, 'price-input').fill('12,90');
      await vis(page, 'price-sheet').click();
      await toast(page, 'Prix enregistré');
      await page.waitForTimeout(800);
      const shown = (await rows.first().textContent()).replace(/\s/g, ' ');
      const db = sql(`select price_cents from shop_prices sp join products p on p.id = sp.product_id where sp.shop_id = ${SHOP} and p.code = 'AI-16'`);
      if (db !== '1290' || !shown.includes('12,90')) throw new Error(`base ${db}, écran « ${shown} »`);
      return shown;
    });
    if (page.errors.length) log('Aucune erreur dans l’application (propriétaire)', false, page.errors[0]);
    await owner.ctx.close();

    const employee = await login(browser, 'employe@glasshub.test', phone);
    await step('Salarié : prix visibles, aucune modification', async () => {
      await openPrices(employee.page);
      const bulk = await employee.page.locator('[data-testid="price-bulk-apply"]:visible').count();
      await employee.page.locator('[data-testid="price-row"]:visible').first().click();
      await employee.page.waitForTimeout(600);
      const sheet = await employee.page.locator('[data-testid="price-sheet"]:visible').count();
      if (bulk !== 0 || sheet !== 0) throw new Error(`bouton global ${bulk}, saisie ${sheet}`);
      return 'lecture seule';
    });
    await employee.ctx.close();

    const desk = await login(browser, 'proprietaire@glasshub.test', { width: 1440, height: 900 });
    await step('Site (1440 px) : Compte → Prix de vente, sans défilement horizontal', async () => {
      await openPrices(desk.page);
      const overflow = await desk.page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      await desk.page.screenshot({ path: `${OUT}/prix-site.png` });
      if (overflow) throw new Error('défilement horizontal');
      return 'OK';
    });
    if (desk.page.errors.length) log('Aucune erreur dans l’application (site)', false, desk.page.errors[0]);
    await desk.ctx.close();
  } finally {
    // Prix de la boutique de démonstration remis tels qu'avant le test.
    sql(`delete from shop_prices where shop_id = ${SHOP}`);
    sql(
      `insert into shop_prices (shop_id, product_id, price_cents)
       select ${SHOP}, (e->>'p')::uuid, (e->>'c')::int from json_array_elements('${saved.replace(/'/g, "''")}'::json) e`,
    );
    await browser.close();
  }
  const passed = results.filter(Boolean).length;
  console.log(`\n${passed}/${results.length} étapes réussies`);
  process.exit(passed === results.length ? 0 : 1);
})();
