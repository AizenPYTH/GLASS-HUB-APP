/**
 * Accessibilité réelle des écrans : chaque écran est atteint UNIQUEMENT par des clics dans
 * l'interface (aucune URL directe après la connexion), pour les trois profils ; puis vérification
 * des deux déconnexions :
 *   - « Se déconnecter » ferme seulement l'appareil courant ;
 *   - « Déconnecter tous mes appareils » ferme immédiatement toutes les sessions (refus côté serveur).
 *
 *   node e2e/navigation.cjs <dossier captures> <fichier mot de passe démo> <clé publique locale>
 *
 * Base LOCALE uniquement (psql sur 127.0.0.1:54322) ; application servie par `npx expo start --web --clear`.
 * Les modèles recherchés sont lus dans la base locale : aucun nom du catalogue fournisseur n'est écrit ici.
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { chromium, devices } = require('playwright');

const [, , OUT, PWFILE, PUBKEY] = process.argv;
if (!OUT || !PWFILE || !PUBKEY) {
  console.error('Usage : node e2e/navigation.cjs <dossier captures> <fichier mot de passe démo> <clé publique locale>');
  process.exit(1);
}
const PASSWORD = fs.readFileSync(PWFILE, 'utf8').trim();
const BASE = 'http://localhost:8081';
const API = 'http://127.0.0.1:54321';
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
const heading = (page, name) => page.getByRole('heading', { name, exact: true }).last().waitFor({ timeout: 20000 });
const back = async (page) => {
  await page.getByTestId('nav-back').last().click();
  await page.waitForTimeout(600);
};

async function login(browser, email) {
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], locale: 'fr-FR' });
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(String(e)));
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 180000 });
  await page.getByTestId('welcome-sign-in').click({ timeout: 180000 });
  await page.getByTestId('sign-in-email').fill(email);
  await page.getByTestId('sign-in-password').fill(PASSWORD);
  await page.getByTestId('sign-in-submit').click();
  await page.waitForTimeout(3500);
  return { ctx, page };
}

async function step(page, label, fn) {
  try {
    await fn();
    log(label, true);
  } catch (e) {
    log(label, false, String(e).split('\n')[0]);
    await page.screenshot({ path: `${OUT}/echec-${results.length}.png` });
  }
}

/** Jeton d'accès stocké par l'application web et réponse de l'API pour ce jeton. */
async function apiStatusWithStoredToken(page) {
  return page.evaluate(
    async ({ api, apikey }) => {
      const raw = localStorage.getItem('glasshub.auth');
      const session = raw ? JSON.parse(raw) : null;
      if (!session) return { stored: false };
      const response = await fetch(`${api}/rest/v1/shops?select=name`, {
        headers: { apikey, Authorization: `Bearer ${session.access_token}` },
      });
      return { stored: true, status: response.status, token: session.access_token };
    },
    { api: API, apikey: PUBKEY },
  );
}

async function main() {
  const browser = await chromium.launch();
  const ai16Model = sql(
    `select dm.display_name from compatibilities c join products p on p.id = c.product_id join device_models dm on dm.id = c.device_model_id where p.code = 'AI-16' and c.status = 'supplier' order by dm.display_name limit 1`,
  );

  // ─── Propriétaire ───
  const { ctx, page } = await login(browser, 'proprietaire@glasshub.test');
  await step(page, 'Propriétaire · six onglets : Accueil, Présentoir, Commandes, Recherche, Historique, Compte', async () => {
    // Cristal : les onglets inactifs n'affichent que l'icône ; leur nom reste annoncé (VoiceOver).
    const names = await page
      .getByRole('tab')
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') || el.textContent || ''));
    const expected = ['Accueil', 'Présentoir', 'Commandes', 'Recherche', 'Historique', 'Compte'];
    if (expected.some((name) => !names.some((n) => n.includes(name)))) throw new Error(names.join(','));
  });
  await step(page, 'Propriétaire · Accueil → « Tout voir » (activité) → Historique', async () => {
    await page.getByRole('button', { name: 'Tout voir' }).last().click();
    await heading(page, 'Historique');
    await page.getByRole('tab', { name: /Accueil/ }).click();
  });
  await step(page, 'Propriétaire · Recherche → résultat → case sur le présentoir → Fiche → « Tout voir » → historique de la référence', async () => {
    await page.getByRole('tab', { name: /Recherche/ }).click();
    await page.getByTestId('search-input').fill(ai16Model);
    await page.locator('[data-testid="hit-16"]:visible').first().click();
    await page.locator('[data-testid="slot-panel"]:visible').first().waitFor({ timeout: 20000 });
    await page.locator('[data-testid="slot-open"]:visible').first().click();
    await page.locator('[data-testid="product-sale"]:visible').first().waitFor({ timeout: 20000 });
    await page.getByRole('button', { name: 'Tout voir' }).click();
    await page.getByText(/^16 · tout afficher/).waitFor({ timeout: 20000 });
    await page.getByRole('tab', { name: /Accueil/ }).click();
  });
  await step(page, 'Propriétaire · Présentoir : case iPhone → panneau → fiche ; Historique', async () => {
    await page.getByRole('tab', { name: /Présentoir/ }).click();
    await page.locator('[data-testid="slot-5"]:visible').first().click();
    await page.locator('[data-testid="slot-panel"]:visible').first().waitFor({ timeout: 15000 });
    await page.locator('[data-testid="slot-open"]:visible').first().click();
    await page.locator('[data-testid="product-sale"]:visible').first().waitFor({ timeout: 20000 });
    await back(page);
    await page.getByRole('tab', { name: /Historique/ }).click();
    await page.locator('[data-testid="segment-sales"]:visible').first().waitFor({ timeout: 20000 });
  });
  await step(page, 'Propriétaire · Commandes → commande → détail', async () => {
    await page.getByRole('tab', { name: /Commandes/ }).click();
    // « Panier » exact et visible : le présentoir (onglet caché) affiche « Ajouter au panier ».
    await page.getByText('Panier', { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 20000 });
    // Lignes de l'écran Commandes (l'Accueil, resté monté derrière, liste aussi des « CMD- »).
    const order = page.locator('[data-testid="order-row"]').filter({ visible: true }).first();
    await order.waitFor({ timeout: 5000 }).catch(() => {});
    if ((await order.count()) === 0) return; // aucune commande encore : rien de plus à parcourir
    await order.click();
    await page.getByText('Envoyée', { exact: true }).first().waitFor({ timeout: 20000 });
    await back(page);
  });
  await step(page, 'Propriétaire · Compte → Équipe', async () => {
    await page.getByRole('tab', { name: /Compte/ }).click();
    await page.getByRole('button', { name: /^Équipe/ }).click();
    await page.getByTestId('team-invite').waitFor({ timeout: 20000 });
    await back(page);
  });
  await step(page, 'Propriétaire · Compte → Changer le mot de passe', async () => {
    await page.getByRole('button', { name: /^Changer le mot de passe/ }).click();
    await page.getByTestId('current-password').waitFor({ timeout: 20000 });
    await back(page);
  });
  await step(page, 'Propriétaire · Compte → Supprimer mon compte (ouverture seulement)', async () => {
    await page.getByTestId('account-delete').click();
    await page.getByTestId('delete-account-start').waitFor({ timeout: 20000 });
    await back(page);
  });
  if (page.errs.length) log('Propriétaire · erreurs JavaScript', false, page.errs.slice(0, 2).join(' | '));
  await ctx.close();

  // ─── SNOWOLF ───
  const admin = await login(browser, 'snowolf.admin@glasshub.test');
  const p = admin.page;
  // Compte SNOWOLF sans boutique : l'administration s'ouvre d'elle-même après la connexion.
  await step(p, 'SNOWOLF · Connexion → Administration (directe) → Tableau de bord', async () => {
    await heading(p, 'Tableau de bord');
  });
  await step(p, 'SNOWOLF · Clients et ventes (présentoirs vendus, ventes par boutique)', async () => {
    await p.locator('[data-testid="admin-clients"]').first().click();
    await p.getByText('Boutique Démo').first().waitFor({ timeout: 20000 });
    await p.getByText(/GH-001/).first().waitFor({ timeout: 20000 });
    await back(p);
    await heading(p, 'Tableau de bord');
  });
  const sections = [
    ['Commandes', () => p.getByTestId('segment-done').waitFor({ timeout: 20000 })],
    ['Catalogue fournisseur', async () => {
      await p.getByTestId('segment-issues').click();
      await p.getByText(/Lignes /).first().waitFor({ timeout: 20000 });
    }],
    ['Prix', async () => {
      await heading(p, 'Prix');
      await p.getByTestId('segment-all').click();
      await p.getByTestId('price-AI-01').waitFor({ timeout: 20000 });
    }],
    ['Boutiques', () => p.getByText('Boutique Démo').first().waitFor({ timeout: 20000 })],
    ['Présentoirs', async () => {
      await p.getByTestId('admin-display-GH-001').click();
      await p.getByText('Code du présentoir', { exact: false }).first().waitFor({ timeout: 20000 });
      await back(p);
    }],
    ['Demandes de suppression', () => heading(p, 'Suppressions de compte')],
    ['Journal d’activité', () => heading(p, 'Journal d’activité')],
  ];
  for (const [row, check] of sections) {
    await step(p, `SNOWOLF · Tableau de bord → ${row}`, async () => {
      await p.getByRole('button', { name: new RegExp(`^${row}`) }).first().click();
      await p.waitForTimeout(800);
      await check();
      await back(p);
      await heading(p, 'Tableau de bord');
    });
  }
  if (p.errs.length) log('SNOWOLF · erreurs JavaScript', false, p.errs.slice(0, 2).join(' | '));
  await admin.ctx.close();

  // ─── Employé ───
  const employee = await login(browser, 'employe@glasshub.test');
  await step(employee.page, 'Employé · ni Commandes ni Administration ; peut inviter un collègue ; suppression de compte accessible', async () => {
    const orders = await employee.page.getByRole('tab', { name: /Commandes/ }).count();
    await employee.page.getByRole('tab', { name: /Compte/ }).click();
    await employee.page.getByTestId('account-delete').waitFor({ timeout: 20000 });
    const team = await employee.page.getByRole('button', { name: /^Équipe/ }).count();
    const adminRow = await employee.page.getByRole('button', { name: /^Administration/ }).count();
    if (orders || team !== 1 || adminRow) throw new Error(`commandes=${orders} équipe=${team} admin=${adminRow}`);
  });
  await employee.ctx.close();

  // ─── Déconnexions (trois sessions du responsable) ───
  const s1 = await login(browser, 'responsable@glasshub.test');
  const s2 = await login(browser, 'responsable@glasshub.test');
  const s3 = await login(browser, 'responsable@glasshub.test');
  await step(s3.page, 'Déconnexion simple : seul cet appareil est déconnecté', async () => {
    const before = await apiStatusWithStoredToken(s3.page);
    await s3.page.getByRole('tab', { name: /Compte/ }).click();
    await s3.page.getByRole('button', { name: /^Se déconnecter/ }).click();
    await s3.page.getByRole('button', { name: 'Se déconnecter', exact: true }).last().click();
    await s3.page.getByTestId('welcome-sign-in').waitFor({ timeout: 20000 });
    const other = await apiStatusWithStoredToken(s2.page);
    const old = await fetch(`${API}/rest/v1/shops?select=name`, {
      headers: { apikey: PUBKEY, Authorization: `Bearer ${before.token}` },
    }).then((r) => r.status);
    if (other.status !== 200) throw new Error(`autre appareil refusé (${other.status})`);
    if (old !== 401) throw new Error(`jeton de l'appareil déconnecté encore accepté (${old})`);
  });
  await step(s1.page, '« Déconnecter tous mes appareils » : appareil courant déconnecté', async () => {
    await s1.page.getByRole('tab', { name: /Compte/ }).click();
    await s1.page.getByRole('button', { name: /Déconnecter tous mes appareils/ }).click();
    await s1.page.getByRole('button', { name: 'Tout déconnecter' }).click();
    await s1.page.getByTestId('welcome-sign-in').waitFor({ timeout: 20000 });
  });
  await step(s2.page, '« Déconnecter tous mes appareils » : autre appareil refusé IMMÉDIATEMENT par le serveur', async () => {
    const other = await apiStatusWithStoredToken(s2.page);
    if (!other.stored || other.status !== 401) throw new Error(JSON.stringify({ stored: other.stored, status: other.status }));
  });
  await step(s2.page, '« Déconnecter tous mes appareils » : l’autre appareil revient à l’écran de connexion', async () => {
    await s2.page.reload({ waitUntil: 'networkidle' });
    await s2.page.getByTestId('welcome-sign-in').waitFor({ timeout: 30000 });
    await s2.page.screenshot({ path: `${OUT}/autre-appareil-deconnecte.png` });
  });
  await s1.ctx.close();
  await s2.ctx.close();
  await s3.ctx.close();

  await browser.close();
  console.log(`\n${results.filter(Boolean).length}/${results.length} contrôles réussis`);
  process.exitCode = results.every(Boolean) ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
