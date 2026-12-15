/**
 * Parcours boutique dans le navigateur (iPhone 15 Pro), avec contrôle en base après chaque action :
 * accueil, recherche, vente depuis le plan, mouvement, seuils, réassort en un geste, commande,
 * statistiques et export CSV, préparation SNOWOLF, traitement SNOWOLF,
 * réception partielle, droits de l'employé, cohérence du registre.
 *
 *   node e2e/shop-flows.cjs <dossier captures> <fichier mot de passe démo>
 *
 * Base LOCALE uniquement (psql sur 127.0.0.1:54322) ; application servie par `npx expo start --web`.
 */
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const [, , OUT, PWFILE] = process.argv;
const PASSWORD = fs.readFileSync(PWFILE, 'utf8').trim();
const BASE = 'http://localhost:8081';
fs.mkdirSync(OUT, { recursive: true });
const sql = (q) => execFileSync('psql', ['-h', '127.0.0.1', '-p', '54322', '-U', 'postgres', '-d', 'postgres', '-Atc', q], { env: { ...process.env, PGPASSWORD: 'postgres' } }).toString().trim();
const results = [];
const log = (step, ok, info = '') => { results.push(ok); console.log(`${ok ? 'OK ' : 'ÉCHEC'} ${step}${info ? ' — ' + info : ''}`); };
const qty = (code) => Number(sql(`select sl.quantity from stock_levels sl join products p on p.id=sl.product_id join displays d on d.id=sl.display_id where d.code='GH-001' and p.code='${code}'`));

async function session(browser, email) {
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], locale: 'fr-FR' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 180000 });
  await page.getByTestId('welcome-sign-in').click({ timeout: 180000 });
  await page.getByTestId('sign-in-email').fill(email);
  await page.getByTestId('sign-in-password').fill(PASSWORD);
  await page.getByTestId('sign-in-submit').click();
  await page.waitForTimeout(3500);
  return { ctx, page };
}
const shot = async (page, name) => { await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/${name}.png` }); };
const toast = async (page, text) => page.getByTestId('toast').filter({ hasText: text }).waitFor({ timeout: 15000 });

(async () => {
  const browser = await chromium.launch();
  const ai16 = sql(`select id from products where code='AI-16'`);
  const before16 = qty('AI-16');
  fs.rmSync(`${OUT}/order-id.txt`, { force: true }); // jamais l'identifiant d'une exécution précédente

  // ─── Propriétaire ───
  const { ctx, page } = await session(browser, 'proprietaire@glasshub.test');
  try {
    await page.getByText('Activité récente').waitFor({ timeout: 30000 });
    await page.getByText('Ventes · 7 derniers jours').first().waitFor();
    await shot(page, '01-accueil');
    log('Accueil : résumé des ventes, à recommander, activité récente', true);

    await page.getByRole('tab', { name: /Recherche/ }).click();
    await page.getByText('Exemples').waitFor();
    await shot(page, '02-recherche-vide');
    await page.getByText('A12', { exact: true }).click();
    await page.getByText(/résultats?/).first().waitFor({ timeout: 20000 });
    await shot(page, '03-recherche-a12');
    log('Recherche via suggestion « A12 »', true, await page.getByText(/\d+ résultats?/).first().innerText());
    // Modèle signalé en base (vérifié par SNOWOLF), choisi dans la base locale : aucun nom écrit ici.
    const flaggedModel = sql(`select dm.display_name from compatibilities c join device_models dm on dm.id = c.device_model_id where c.status = 'flagged' and not (c.flag_reasons <@ array['model_in_multiple_refs']::text[]) order by dm.display_name limit 1`);
    await page.getByTestId('search-input').fill(flaggedModel);
    await page.locator('[data-testid^="hit-"]:visible').first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    const warnings = await page.getByText(/vérifier/i).count();
    await shot(page, '04-recherche-sans-avertissement');
    log('Compatibilité signalée en base : affichée normalement, sans « à vérifier »', warnings === 0, `mentions = ${warnings}`);

    await page.getByRole('tab', { name: /Présentoir/ }).click();
    await page.getByTestId('slot-16').click();
    await page.getByTestId('slot-panel').waitFor();
    await page.getByTestId('slot-sale-many').click();
    await page.getByRole('button', { name: 'Augmenter Quantité vendue' }).click();
    await shot(page, '05-vente-2-unites');
    await page.getByTestId('sale-confirm').click();
    await toast(page, 'Vente enregistrée');
    await shot(page, '06-vente-toast');
    const after16 = qty('AI-16');
    log('Vente de 2 unités depuis le plan + confirmation visuelle', after16 === before16 - 2, `stock AI-16 ${before16} → ${after16}`);

    await page.goto(`${BASE}/product/${ai16}`, { waitUntil: 'networkidle' });
    await page.getByTestId('product-movement').click();
    await page.getByTestId('segment-manual_out').click();
    await page.getByTestId('movement-confirm').click();
    await page.getByText('Merci d’indiquer un motif (au moins 3 caractères).').waitFor();
    log('Sortie sans motif refusée (message clair)', true);
    await page.getByTestId('segment-manual_in').click();
    await page.getByRole('button', { name: 'Augmenter Quantité' }).click();
    await shot(page, '07-mouvement-entree');
    await page.getByTestId('movement-confirm').click();
    await toast(page, 'Mouvement enregistré');
    log('Entrée de 2 unités tracée', qty('AI-16') === after16 + 2, `stock AI-16 = ${qty('AI-16')}`);

    await page.getByTestId('product-thresholds').click();
    await page.getByRole('button', { name: 'Augmenter Seuil d’alerte' }).click();
    await shot(page, '08-seuils');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await toast(page, 'Seuils enregistrés');
    const thr = sql(`select alert_threshold from stock_levels sl join products p on p.id=sl.product_id where p.code='AI-16'`);
    log('Seuil d’alerte modifié et journalisé', thr === '3' && sql(`select count(*) from audit_log where action='stock.settings_updated'`) !== '0', `seuil = ${thr}`);

    await page.getByRole('tab', { name: /Commandes/ }).click().catch(async () => { await page.goto(`${BASE}/orders`, { waitUntil: 'networkidle' }); });
    await page.goto(`${BASE}/orders`, { waitUntil: 'networkidle' });
    await page.getByText('Suggestions de réassort').waitFor({ timeout: 20000 });
    await page.getByTestId('cart-restock').waitFor();
    await page.getByText('Tout ajouter').click();
    await toast(page, 'Panier complété');
    log('Réassort en un geste : panier complété par le serveur', sql(`select count(*) from order_items oi join orders o on o.id = oi.order_id where o.status = 'draft'`) !== '0');
    await shot(page, '09-panier');
    await page.getByTestId('cart-review').click();
    await page.getByText('Envoyer la commande ?').waitFor();
    await shot(page, '10-recap-commande');
    await page.getByTestId('order-submit').click();
    await toast(page, 'Commande envoyée');
    const orderId = sql(`select id from orders where status='submitted' order by submitted_at desc limit 1`);
    log('Commande envoyée après récapitulatif', !!orderId, sql(`select reference || ' · ' || (select count(*) from order_items where order_id=o.id) || ' lignes' from orders o where id='${orderId}'`));
    await shot(page, '11-commande-envoyee');
    fs.writeFileSync(`${OUT}/order-id.txt`, orderId);

    await page.goto(`${BASE}/history`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Historique' }).waitFor();
    await page.getByTestId('segment-sales').click();
    await shot(page, '12-historique-ventes');
    log('Historique filtré (ventes)', true);

    await page.goto(`${BASE}/stats`, { waitUntil: 'networkidle' });
    await page.getByTestId('stats-tiles').waitFor({ timeout: 20000 });
    await page.getByTestId('segment-months').click();
    await shot(page, '12b-statistiques');
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.getByTestId('stats-export-sales').click()]);
    const csv = fs.readFileSync(await download.path(), 'utf8');
    log('Statistiques + export CSV des ventes du mois', csv.includes('Date;Heure;Présentoir') && /^glasshub-ventes-\d{4}-\d{2}\.csv$/.test(download.suggestedFilename()), `${download.suggestedFilename()} · ${csv.trim().split('\r\n').length} lignes`);
    if (page.errors.length) log('Erreurs JS propriétaire', false, page.errors.slice(0, 3).join(' | '));
  } catch (e) {
    log('Parcours propriétaire', false, String(e).split('\n')[0]);
    await shot(page, 'zz-proprietaire');
  }
  await ctx.close();

  // ─── SNOWOLF : confirmation et expédition ───
  const orderId = fs.existsSync(`${OUT}/order-id.txt`) ? fs.readFileSync(`${OUT}/order-id.txt`, 'utf8') : null;
  if (orderId) {
    const admin = await session(browser, 'snowolf.admin@glasshub.test');
    try {
      const reference = sql(`select reference from orders where id='${orderId}'`);
      await admin.page.goto(`${BASE}/admin/preparation`, { waitUntil: 'networkidle' });
      await admin.page.getByTestId(`carton-${reference}`).waitFor({ timeout: 20000 });
      await shot(admin.page, '12c-admin-preparation');
      await admin.page.goto(`${BASE}/admin/reassort`, { waitUntil: 'networkidle' });
      await admin.page.getByText('Réassort prioritaire').first().waitFor({ timeout: 20000 });
      await admin.page.goto(`${BASE}/admin/clients?inactif=14`, { waitUntil: 'networkidle' });
      await admin.page.getByTestId('clients-inactivity').waitFor({ timeout: 20000 });
      await shot(admin.page, '12d-admin-sans-vente');
      log('SNOWOLF : préparation (carton de la commande), réassort prioritaire, boutiques sans vente', true, reference);

      await admin.page.goto(`${BASE}/order/${orderId}`, { waitUntil: 'networkidle' });
      await admin.page.getByTestId('order-confirm').click();
      await admin.page.getByRole('button', { name: 'Confirmer', exact: true }).click();
      await toast(admin.page, 'Commande confirmée');
      await admin.page.getByTestId('order-ship').click();
      await admin.page.getByRole('button', { name: 'Marquer expédiée' }).click();
      await toast(admin.page, 'Commande expédiée');
      await shot(admin.page, '13-admin-commande-expediee');
      const receiveButtons = await admin.page.getByTestId('order-receive-all').count();
      log('SNOWOLF confirme puis expédie ; pas de bouton de réception côté SNOWOLF', sql(`select status from orders where id='${orderId}'`) === 'shipped' && receiveButtons === 0);
    } catch (e) {
      log('Parcours SNOWOLF', false, String(e).split('\n')[0]);
      await shot(admin.page, 'zz-admin');
    }
    await admin.ctx.close();

    // ─── Propriétaire : réception partielle ───
    const owner = await session(browser, 'proprietaire@glasshub.test');
    try {
      const items = sql(`select p.code || ':' || oi.quantity from order_items oi join products p on p.id=oi.product_id where oi.order_id='${orderId}' order by p.code`).split('\n');
      // Ligne hors rangée iPhone : son libellé à l'écran est le numéro de case (jamais le code AI).
      const line = items.find((item) => Number(item.split(':')[0].slice(3)) > 15) ?? items[0];
      const first = line.split(':')[0];
      const shownLabel = String(Number(first.slice(3)));
      const beforeFirst = qty(first);
      await owner.page.goto(`${BASE}/order/${orderId}`, { waitUntil: 'networkidle' });
      await owner.page.getByTestId('order-receive-partial').click();
      await owner.page.getByRole('button', { name: `Diminuer Reçu ${shownLabel}`, exact: true }).click();
      await shot(owner.page, '14-reception-partielle');
      await owner.page.getByRole('button', { name: 'Enregistrer la réception' }).click();
      await toast(owner.page, 'Réception enregistrée');
      await shot(owner.page, '15-commande-recue');
      const ordered = Number(line.split(':')[1]);
      const row = sql(`select status || ' ' || has_shortage from orders where id='${orderId}'`);
      log('Réception partielle : stock + (commandé − 1), manquant signalé', row === 'received true' && qty(first) === beforeFirst + ordered - 1, `${first} ${beforeFirst} → ${qty(first)} (commandé ${ordered}) · ${row}`);
    } catch (e) {
      log('Réception partielle', false, String(e).split('\n')[0]);
      await shot(owner.page, 'zz-reception');
    }
    await owner.ctx.close();
  }

  // ─── Employé ───
  const emp = await session(browser, 'employe@glasshub.test');
  try {
    await emp.page.goto(`${BASE}/product/${ai16}`, { waitUntil: 'networkidle' });
    await emp.page.getByTestId('product-sale').waitFor({ timeout: 20000 });
    const mv = await emp.page.getByTestId('product-movement').count();
    const th = await emp.page.getByTestId('product-thresholds').count();
    const ordersTab = await emp.page.getByRole('tab', { name: /Commandes/ }).count();
    await shot(emp.page, '16-employe-fiche');
    log('Employé : vente seule (ni mouvement, ni seuils, ni commandes)', mv === 0 && th === 0 && ordersTab === 0, `mouvement=${mv} seuils=${th} onglet commandes=${ordersTab}`);
  } catch (e) {
    log('Parcours employé', false, String(e).split('\n')[0]);
  }
  await emp.ctx.close();

  // Cohérence finale du registre
  const gaps = sql(`select count(*) from stock_levels sl where sl.quantity <> coalesce((select sum(quantity_delta) from stock_movements m where m.display_id=sl.display_id and m.product_id=sl.product_id),0)`);
  log('Registre : chaque solde = somme de ses mouvements', gaps === '0', `écarts = ${gaps}`);
  await browser.close();
  console.log(`\n${results.filter(Boolean).length}/${results.length} étapes réussies`);
  process.exitCode = results.every(Boolean) ? 0 : 1;
})();
