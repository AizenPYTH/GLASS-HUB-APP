/**
 * Présentoir de démonstration GH-001 : parcours complet dans le navigateur (iPhone 15 Pro), avec
 * preuve qu'aucune donnée réelle n'est modifiée.
 *
 *   node e2e/demo-scan.cjs <dossier captures> <fichier mot de passe démo>
 *
 * Contrôles : QR de démonstration visible (Compte → Présentoir de démonstration), ouverture par le
 * même lien qu'un scan (glasshub://d/<jeton> → route d/[token]), stock simulé affiché, vente avec
 * retour clair, rupture bloquée, recherche et fiche avec modèles compatibles, commandes masquées,
 * sortie de démo ; QR inconnu refusé avec « Scanner à nouveau » ; QR de démo sans connexion.
 * Réseau : aucune fonction d'écriture appelée, aucune requête d'écriture sur les tables.
 * Base : empreinte du stock, des mouvements, des commandes et du journal identique avant / après.
 *
 * Base LOCALE uniquement (psql sur 127.0.0.1:54322) ; application servie par `npx expo start --web`.
 */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const [, , OUT, PWFILE] = process.argv;
const PASSWORD = fs.readFileSync(PWFILE, 'utf8').trim();
const BASE = 'http://localhost:8081';
const DEMO_TOKEN = 'GH001-DEMO-glasshub-presentoir';
const PATTERN = [6, 4, 0, 7, 2, 5, 8, 3, 1, 6, 5, 4, 7, 0, 3, 6, 2, 8, 5, 4];
fs.mkdirSync(OUT, { recursive: true });
const sql = (q) =>
  execFileSync(
    'psql',
    ['-h', '127.0.0.1', '-p', '54322', '-U', 'postgres', '-d', 'postgres', '-Atc', q],
    {
      env: { ...process.env, PGPASSWORD: 'postgres' },
    },
  )
    .toString()
    .trim();
const results = [];
const log = (step, ok, info = '') => {
  results.push(ok);
  console.log(`${ok ? 'OK ' : 'ÉCHEC'} ${step}${info ? ' — ' + info : ''}`);
};
const shot = async (page, name) => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${name}.png` });
};
/** Élément visible (les onglets déjà ouverts restent montés, masqués, dans la page). */
const visible = (page, testId) => page.locator(`[data-testid="${testId}"]:visible`).first();
const toast = async (page, text) =>
  page.getByTestId('toast').filter({ hasText: text }).waitFor({ timeout: 15000 });

/** Empreinte des données réelles susceptibles d'être modifiées par une vente ou un mouvement. */
const fingerprint = () =>
  sql(`select concat_ws(' | ',
    (select md5(coalesce(string_agg(display_id || ':' || product_id || ':' || quantity || ':' || alert_threshold || ':' || coalesce(target_quantity::text, '-'), ',' order by display_id, product_id), '')) from stock_levels),
    (select count(*) || '/' || coalesce(max(id), 0) from stock_movements),
    (select count(*) || '/' || coalesce(max(id), 0) from audit_log),
    (select count(*) from orders), (select count(*) from order_items))`);

/** Fonctions serveur autorisées pendant la démonstration : lectures uniquement. */
const READ_ONLY_RPC = new Set([
  'get_my_context',
  'get_my_invitations',
  'search_catalog',
  'get_my_deletion_request',
]);

(async () => {
  const browser = await chromium.launch();
  const before = fingerprint();
  const slotProducts = sql(
    `select string_agg(s.slot_number::text, ',' order by s.slot_number) from display_layout_slots s join display_layouts l on l.id = s.layout_id where l.code = 'GH76-V1' and s.product_id is not null`,
  )
    .split(',')
    .map(Number);
  const expectedUnits = slotProducts.reduce(
    (sum, slot) => sum + PATTERN[(slot - 1) % PATTERN.length],
    0,
  );

  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], locale: 'fr-FR' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  const requests = [];
  page.on('request', (r) => {
    if (r.url().includes(':54321/rest/')) requests.push({ method: r.method(), url: r.url() });
  });

  try {
    await page.goto(BASE, { waitUntil: 'networkidle', timeout: 180000 });
    await page.getByTestId('welcome-sign-in').click({ timeout: 180000 });
    await page.getByTestId('sign-in-email').fill('proprietaire@glasshub.test');
    await page.getByTestId('sign-in-password').fill(PASSWORD);
    await page.getByTestId('sign-in-submit').click();
    await page.getByText('Trouver une protection').waitFor({ timeout: 30000 });

    // 1. QR de démonstration facile à trouver : Compte → Présentoir de démonstration.
    await page.getByRole('tab', { name: /Compte/ }).click();
    await page.getByTestId('account-demo').click();
    const qr = page.getByLabel('QR code du présentoir de démonstration GH-001');
    await qr.waitFor({ timeout: 15000 });
    await qr.screenshot({ path: `${OUT}/qr-in-app.png` });
    await shot(page, 'demo-01-qr');
    log('QR de démonstration affiché (Compte → Présentoir de démonstration)', true);

    // 2. Ouverture par le même lien qu'un scan : glasshub://d/<jeton> → route d/[token].
    requests.length = 0;
    await page.getByTestId('demo-open').click();
    await visible(page, 'demo-banner').waitFor({ timeout: 20000 });
    await page
      .locator('[aria-label^="Unités en stock : "]:visible')
      .first()
      .waitFor({ timeout: 20000 });
    await page.waitForTimeout(900);
    await shot(page, 'demo-02-accueil');
    const pill = await visible(page, 'display-switcher').innerText();
    log(
      'Reconnu comme présentoir de démonstration GH-001',
      /GH-001/.test(pill) && /D[ÉE]MO/i.test(pill),
      pill.replace(/\s+/g, ' '),
    );
    const units = await page
      .locator('[aria-label^="Unités en stock : "]:visible')
      .first()
      .getAttribute('aria-label');
    log(
      'Stock de démonstration affiché (pas le stock réel)',
      units === `Unités en stock : ${expectedUnits}`,
      `${units} (attendu ${expectedUnits})`,
    );
    const ordersTab = await page.getByRole('tab', { name: /Commandes/ }).count();
    log('Commandes (réelles) masquées pendant la démonstration', ordersTab === 0);

    // 3. Plan du présentoir, vente avec retour clair.
    await page.getByRole('tab', { name: /Stock/ }).click();
    await page.getByTestId('slot-1').waitFor({ timeout: 20000 });
    await shot(page, 'demo-03-plan');
    const slot1Before = await page.getByTestId('slot-1').getAttribute('aria-label');
    await page.getByTestId('slot-1').click();
    await page.getByTestId('slot-panel').waitFor();
    await page.getByTestId('slot-sale').click();
    await page.getByTestId('sale-confirm').click();
    await toast(page, 'Vente enregistrée (démonstration)');
    await shot(page, 'demo-04-vente');
    const slot1After = await page.getByTestId('slot-1').getAttribute('aria-label');
    log(
      'Vente de démonstration : confirmation visible et stock mis à jour',
      slot1Before !== slot1After && /quantité 5$/.test(slot1After),
      `${slot1Before} → ${slot1After}`,
    );

    // 4. Rupture : vente impossible (même règle qu'en réel).
    await page.getByTestId('slot-3').click();
    await page
      .locator('text=Rupture : vente impossible >> visible=true')
      .first()
      .waitFor({ timeout: 10000 });
    const disabled = await visible(page, 'slot-sale').getAttribute('aria-disabled');
    log('Case en rupture : vente bloquée', disabled === 'true');

    // 5. Fiche référence : modèles compatibles réels, stock de démonstration.
    await page.getByTestId('slot-1').click();
    await page.getByTestId('slot-panel').waitFor();
    await page.locator('[aria-label^="Ouvrir la fiche"]:visible').first().click();
    await page
      .locator('text=/^Modèles compatibles · \\d+$/i >> visible=true')
      .first()
      .waitFor({ timeout: 20000 });
    await shot(page, 'demo-05-fiche');
    log(
      'Fiche référence : modèles compatibles et stock de démonstration',
      await visible(page, 'demo-banner').isVisible(),
    );
    await visible(page, 'nav-back').click();

    // 6. Recherche : catalogue réel, stock de démonstration superposé.
    await page.getByRole('tab', { name: /Recherche/ }).click();
    await page.getByText('A12', { exact: true }).click();
    await page
      .getByText(/\d+ résultats?/)
      .first()
      .waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    await shot(page, 'demo-06-recherche');
    const stockText = await page.evaluate(
      () =>
        [...document.querySelectorAll('div')].filter(
          (d) =>
            d.children.length === 0 &&
            /^(\d+ en stock|Rupture)$/.test(d.textContent.trim()) &&
            d.getBoundingClientRect().width > 0,
        ).length,
    );
    log(
      'Recherche : résultats avec stock de démonstration',
      stockText > 0,
      `${stockText} indication(s) de stock`,
    );

    // 7. Réseau : aucune écriture pendant la démonstration.
    const rpcCalls = requests
      .filter((r) => r.url.includes('/rest/v1/rpc/'))
      .map((r) => r.url.split('/rpc/')[1].split('?')[0]);
    const forbiddenRpc = rpcCalls.filter((name) => !READ_ONLY_RPC.has(name));
    const tableWrites = requests.filter(
      (r) => !r.url.includes('/rpc/') && r.method !== 'GET' && r.method !== 'HEAD',
    );
    log(
      'Réseau : aucune fonction d’écriture appelée',
      forbiddenRpc.length === 0,
      `fonctions appelées : ${[...new Set(rpcCalls)].join(', ') || 'aucune'}`,
    );
    log(
      'Réseau : aucune écriture directe sur les tables',
      tableWrites.length === 0,
      tableWrites.map((r) => `${r.method} ${r.url}`).join(' ; '),
    );

    // 8. Sortie de la démonstration.
    await page.getByRole('tab', { name: /Accueil/ }).click();
    await visible(page, 'demo-quit').click();
    await page.waitForTimeout(1500);
    const pillAfter = await page
      .locator('[aria-label^="Présentoir actif"]:visible')
      .first()
      .innerText();
    log(
      'Quitter la démonstration : retour au présentoir réel',
      (await page.locator('[data-testid="demo-banner"]:visible').count()) === 0 &&
        !/D[ÉE]MO/i.test(pillAfter),
      pillAfter.replace(/\s+/g, ' '),
    );

    // 9. QR inconnu : message compréhensible et nouvel essai proposé.
    await page.goto(`${BASE}/d/AAAAAAAAAAAAAAAAAAAAAAAA`, { waitUntil: 'networkidle' });
    await page
      .getByText(/ne correspond à aucun présentoir GlassHub connu/)
      .waitFor({ timeout: 15000 });
    await shot(page, 'demo-07-qr-inconnu');
    log(
      'QR inconnu : message clair et « Scanner à nouveau »',
      await visible(page, 'link-rescan').isVisible(),
    );
    if (errors.length) log('Erreurs JS', false, errors.slice(0, 3).join(' | '));
  } catch (e) {
    log('Parcours démonstration', false, String(e).split('\n')[0]);
    await shot(page, 'zz-demo');
  }
  await ctx.close();

  // 10. QR de démonstration sans être connecté : connexion demandée, rien n'est ouvert.
  const anon = await browser.newContext({ ...devices['iPhone 15 Pro'], locale: 'fr-FR' });
  const p2 = await anon.newPage();
  try {
    await p2.goto(`${BASE}/d/${DEMO_TOKEN}`, { waitUntil: 'networkidle', timeout: 60000 });
    await p2.getByText(/Présentoir de démonstration GH-001 reconnu/).waitFor({ timeout: 15000 });
    log(
      'QR de démonstration sans connexion : connexion demandée',
      (await p2.getByTestId('sign-in-email').count()) === 1,
    );
  } catch (e) {
    log('QR de démonstration sans connexion', false, String(e).split('\n')[0]);
  }
  await anon.close();
  await browser.close();

  const after = fingerprint();
  log(
    'Base réelle inchangée (stock, mouvements, journal, commandes)',
    before === after,
    before === after ? 'empreintes identiques' : `${before} ≠ ${after}`,
  );

  const ok = results.filter(Boolean).length;
  console.log(`\n${ok}/${results.length} contrôles réussis`);
  process.exit(ok === results.length ? 0 : 1);
})();
