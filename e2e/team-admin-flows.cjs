/**
 * Parcours équipe, compte et administration SNOWOLF dans le navigateur, avec contrôle en base :
 * invitation, rôles, désactivation, mot de passe, prix, revue « à vérifier » (aucune validation),
 * présentoir (QR, attribution, stock initial, libération refusée), suppression d'un compte
 * TEMPORAIRE créé pour le test, droits de l'employé.
 *
 *   node e2e/team-admin-flows.cjs <dossier captures> <fichier mot de passe démo> <clé secrète locale>
 *   ONLY=team|admin|delete|employee node e2e/team-admin-flows.cjs …   (une seule partie)
 *
 * Base LOCALE uniquement.
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { chromium, devices } = require('playwright');
const { createClient } = require('@supabase/supabase-js');

/** Mot de passe jetable généré à l'exécution (compte fictif local) : jamais de valeur en dur. */
const throwawayPassword = () => `Gh${require('node:crypto').randomBytes(9).toString('hex')}9Z`;

async function main() {
const [, , OUT, PWFILE, SECRET] = process.argv;
const PASSWORD = fs.readFileSync(PWFILE, 'utf8').trim();
const BASE = 'http://localhost:8081';
fs.mkdirSync(OUT, { recursive: true });
const sql = (q) => execFileSync('psql', ['-h', '127.0.0.1', '-p', '54322', '-U', 'postgres', '-d', 'postgres', '-Atc', q], { env: { ...process.env, PGPASSWORD: 'postgres' } }).toString().trim();
const results = [];
const log = (step, ok, info = '') => { results.push(ok); console.log(`${ok ? 'OK ' : 'ÉCHEC'} ${step}${info ? ' — ' + info : ''}`); };
const shot = async (page, name) => { await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/${name}.png` }); };
const toast = (page, text) => page.getByTestId('toast').filter({ hasText: text }).waitFor({ timeout: 15000 });
const browser = await chromium.launch();
async function session(email, password = PASSWORD) {
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], locale: 'fr-FR' });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  await page.goto(BASE, { waitUntil: 'networkidle', timeout: 180000 });
  await page.getByTestId('welcome-sign-in').click({ timeout: 180000 });
  await page.getByTestId('sign-in-email').fill(email);
  await page.getByTestId('sign-in-password').fill(password);
  await page.getByTestId('sign-in-submit').click();
  await page.waitForTimeout(3500);
  return { ctx, page };
}
const go = (page, path) => page.goto(BASE + path, { waitUntil: 'networkidle' });

// ─── Propriétaire : équipe ───
if (!process.env.ONLY || process.env.ONLY === 'team') {
  const { ctx, page } = await session('proprietaire@glasshub.test');
  try {
    const invitee = `nouvel.employe.${Date.now()}@glasshub.test`;
    await go(page, '/team');
    await page.getByTestId('team-invite').click();
    await page.getByTestId('invite-email').fill('pas-un-email');
    await page.getByTestId('invite-confirm').click();
    await page.getByText('Adresse e-mail invalide.').waitFor();
    await page.getByTestId('invite-email').fill(invitee);
    await shot(page, '01-invitation');
    await page.getByTestId('invite-confirm').click();
    await toast(page, 'Invitation enregistrée');
    await page.getByRole('button', { name: invitee }).waitFor();
    await shot(page, '02-equipe-invitation-en-attente');
    const inv = sql(`select role || ' ' || (accepted_at is null) from shop_invitations where email='${invitee}'`);
    log('Invitation (e-mail invalide refusé, puis enregistrée, en attente, sans rattachement)', inv === 'employee true', inv);

    await page.getByRole('button', { name: invitee }).click();
    await page.getByRole('button', { name: 'Annuler l’invitation' }).click();
    await toast(page, 'Invitation annulée');
    log('Invitation annulée', sql(`select revoked_at is not null from shop_invitations where email='${invitee}'`) === 't');

    await page.getByRole('button', { name: 'Sarah Démo' }).click();
    await page.getByRole('tab', { name: 'Employé' }).click();
    await page.getByRole('button', { name: 'Enregistrer le rôle' }).click();
    await toast(page, 'Rôle modifié');
    await page.getByRole('button', { name: 'Enregistrer le rôle' }).waitFor({ state: 'detached' });
    const role = sql(`select sm.role from shop_members sm join profiles p on p.id=sm.user_id where p.email='responsable@glasshub.test'`);
    await page.getByRole('button', { name: 'Sarah Démo' }).click();
    await page.getByRole('tab', { name: 'Responsable' }).click();
    await page.getByRole('button', { name: 'Enregistrer le rôle' }).click();
    await toast(page, 'Rôle modifié');
    log('Changement de rôle tracé (Responsable → Employé → Responsable)', role === 'employee' && sql(`select sm.role from shop_members sm join profiles p on p.id=sm.user_id where p.email='responsable@glasshub.test'`) === 'manager');

    await page.getByRole('button', { name: 'Lucas Démo' }).click();
    await page.getByRole('button', { name: 'Désactiver l’accès' }).click();
    await shot(page, '03-desactivation');
    await page.getByRole('button', { name: 'Désactiver', exact: true }).click();
    await toast(page, 'Accès désactivé');
    await page.getByRole('button', { name: 'Désactiver', exact: true }).waitFor({ state: 'detached' });
    const st = sql(`select sm.status from shop_members sm join profiles p on p.id=sm.user_id where p.email='employe@glasshub.test'`);
    await page.getByRole('button', { name: 'Lucas Démo' }).click();
    await page.getByRole('button', { name: 'Réactiver l’accès' }).click();
    await page.getByRole('button', { name: 'Réactiver', exact: true }).click();
    await toast(page, 'Accès réactivé');
    await page.getByRole('button', { name: 'Réactiver', exact: true }).waitFor({ state: 'detached' });
    log('Désactivation puis réactivation d’un employé', st === 'disabled' && sql(`select sm.status from shop_members sm join profiles p on p.id=sm.user_id where p.email='employe@glasshub.test'`) === 'active');

    const before = await page.getByRole('button', { name: 'Enregistrer le rôle' }).count();
    await page.getByText('Karim Démo (vous)').first().click().catch(() => {});
    await page.waitForTimeout(800);
    const after = await page.getByRole('button', { name: 'Enregistrer le rôle' }).count();
    log('Propriétaire (soi-même) non modifiable depuis l’app', before === 0 && after === 0);
    await shot(page, '04-equipe');

    await go(page, '/change-password');
    await page.getByTestId('current-password').fill('MauvaisMotDePasse1');
    await page.getByTestId('new-password').fill('NouveauPasse2026');
    await page.getByTestId('confirm-password').fill('NouveauPasse2026');
    await page.getByTestId('change-password-submit').click();
    await page.getByText('Mot de passe actuel incorrect.').waitFor({ timeout: 15000 });
    await shot(page, '05-mot-de-passe-actuel-faux');
    await page.getByTestId('current-password').fill(PASSWORD);
    await page.getByTestId('change-password-submit').click();
    await toast(page, 'Mot de passe modifié');
    // Remise du mot de passe d'origine pour les autres parcours.
    await go(page, '/change-password');
    await page.getByTestId('current-password').fill('NouveauPasse2026');
    await page.getByTestId('new-password').fill(PASSWORD);
    await page.getByTestId('confirm-password').fill(PASSWORD);
    await page.getByTestId('change-password-submit').click();
    await toast(page, 'Mot de passe modifié');
    log('Mot de passe : actuel faux refusé, changement puis retour à l’original', true);
    if (page.errors.length) log('Erreurs JS', false, page.errors.slice(0, 2).join(' | '));
  } catch (e) {
    log('Parcours équipe/compte', false, String(e).split('\n')[0]);
    await shot(page, 'zz-equipe');
  }
  await ctx.close();
}

// ─── SNOWOLF : prix, revue, présentoir, stock initial ───
if (!process.env.ONLY || process.env.ONLY === 'admin') {
  const { ctx, page } = await session('snowolf.admin@glasshub.test');
  try {
    await go(page, '/admin');
    await page.getByText('Tableau de bord').waitFor();
    await shot(page, '06-admin-tableau-de-bord');
    await page.getByTestId('admin-prices').click();
    await page.getByTestId('price-AI-16').click();
    await page.getByTestId('price-unit').fill('3,5');
    await page.getByTestId('price-retail').fill('2');
    await page.getByTestId('price-save').click();
    await page.getByText('inférieur au prix d’achat').waitFor();
    await page.getByTestId('price-retail').fill('14,90');
    await shot(page, '07-saisie-prix');
    await page.getByTestId('price-save').click();
    await toast(page, 'Prix enregistrés');
    const p = sql(`select unit_price_cents || '/' || recommended_retail_price_cents from products where code='AI-16'`);
    log('Prix saisis (incohérence signalée, puis 3,50 € HT / 14,90 €) et journalisés', p === '350/1490' && sql(`select count(*) from audit_log where action='product.prices_updated'`) !== '0', p);

    await go(page, '/admin/catalog');
    const firstCompat = page.locator('[data-testid^="compat-"]').first();
    await firstCompat.click();
    await page.getByRole('tab', { name: 'À vérifier' }).click();
    const disabled = await page.getByTestId('compat-review-confirm').isDisabled();
    await page.getByTestId('compat-review-note').fill('Doute confirmé par un essai, à recontrôler');
    await shot(page, '08-revue-compatibilite');
    await page.getByTestId('compat-review-confirm').click();
    await toast(page, 'Décision enregistrée');
    const review = sql(`select count(*) from compatibilities where review_note = 'Doute confirmé par un essai, à recontrôler' and status='flagged' and reviewed_by is not null`);
    log('Revue humaine : motif obligatoire, décision « À vérifier » tracée (aucune validation)', disabled && review === '1', `bouton bloqué sans motif = ${disabled}`);

    await go(page, '/admin/displays');
    await page.getByTestId('admin-create-display').click();
    await page.getByRole('button', { name: 'Créer', exact: true }).click();
    await toast(page, 'créé');
    await page.getByLabel(/QR code du présentoir GH-/).waitFor({ timeout: 20000 });
    await shot(page, '09-presentoir-qr');
    const code = (await page.getByLabel(/QR code du présentoir GH-/).getAttribute('aria-label')).replace('QR code du présentoir ', '');
    await page.getByTestId('display-assign').click();
    await page.getByRole('button', { name: 'Boutique Démo' }).click();
    await page.getByRole('button', { name: 'Attribuer', exact: true }).click();
    await toast(page, 'attribué');
    await page.getByTestId('display-initial').click();
    await page.getByRole('button', { name: 'Augmenter Quantité AI-01' }).click();
    await page.getByRole('button', { name: 'Augmenter Quantité AI-01' }).click();
    await page.getByRole('button', { name: 'Augmenter Quantité AI-02' }).click();
    await shot(page, '10-stock-initial');
    await page.getByTestId('initial-confirm').click();
    await toast(page, 'Stock initial enregistré');
    const mv = sql(`select count(*) || '/' || sum(quantity_delta) from stock_movements m join displays d on d.id=m.display_id where d.code='${code}' and movement_type='initial'`);
    log(`Présentoir ${code} créé, QR affiché, attribué, stock initial tracé`, mv === '2/3', `mouvements initial = ${mv}`);
    const again = await page.getByTestId('display-initial').count();
    await page.getByTestId('display-release').click();
    await page.getByRole('button', { name: 'Libérer', exact: true }).click();
    await page.getByText('contient encore du stock').waitFor({ timeout: 15000 });
    await shot(page, '11-liberation-refusee');
    log('Stock initial non ressaisissable ; libération refusée tant qu’il reste du stock', again === 0);
    if (page.errors.length) log('Erreurs JS', false, page.errors.slice(0, 2).join(' | '));
  } catch (e) {
    log('Parcours SNOWOLF', false, String(e).split('\n')[0]);
    await shot(page, 'zz-admin');
  }
  await ctx.close();
}

// ─── Suppression de compte (compte temporaire) ───
if (!process.env.ONLY || process.env.ONLY === 'delete') {
  const admin = createClient('http://127.0.0.1:54321', SECRET, { auth: { persistSession: false } });
  const email = `temporaire.${Date.now()}@glasshub.test`;
  const tempPassword = throwawayPassword();
  const created = await admin.auth.admin.createUser({ email, password: tempPassword, email_confirm: true, user_metadata: { full_name: 'Compte Temporaire' } });
  sql(`insert into shop_members (shop_id, user_id, role) values ('0d000000-0000-4000-8000-000000000001', '${created.data.user.id}', 'employee')`);
  const { ctx, page } = await session(email, tempPassword);
  try {
    await page.getByRole('tab', { name: /Compte/ }).click();
    await page.getByTestId('account-delete').click();
    await page.getByTestId('delete-account-start').click();
    const locked = await page.getByTestId('delete-account-confirm').isDisabled();
    await page.getByTestId('delete-account-word').fill('supprimer');
    await shot(page, '12-suppression-compte');
    await page.getByTestId('delete-account-confirm').click();
    await page.getByText('Suppression du compte demandée').waitFor({ timeout: 20000 });
    await shot(page, '13-suppression-demandee');
    const state = sql(`select (select status from shop_members where user_id='${created.data.user.id}') || ' ' || (select status from account_deletion_requests where user_id='${created.data.user.id}')`);
    log('Suppression demandée (mot de confirmation exigé), accès coupés immédiatement', locked && state === 'disabled pending', state);
  } catch (e) {
    log('Suppression de compte', false, String(e).split('\n')[0]);
    await shot(page, 'zz-suppression');
  }
  // La session du compte reste ouverte sur son appareil : elle doit être coupée à l'étape 2.
  const staff = await session('snowolf.admin@glasshub.test');
  const userId = created.data.user.id;
  try {
    await go(staff.page, '/admin/accounts');
    await staff.page.getByTestId(`deletion-anonymize-${email}`).click();
    await staff.page.getByRole('button', { name: 'Anonymiser le profil' }).click();
    await toast(staff.page, 'Profil anonymisé');
    await shot(staff.page, '14-suppression-etape-1');
    const prof = sql(`select coalesce(full_name,'∅') || '/' || coalesce(email,'∅') from profiles where id='${userId}'`);
    log('SNOWOLF étape 1 : profil anonymisé', prof === '∅/∅', prof);

    await staff.page.getByTestId(`deletion-delete-${email}`).click();
    const locked = await staff.page.getByTestId('deletion-delete-confirm').isDisabled();
    await staff.page.getByTestId('deletion-delete-word').fill('SUPPRIMER');
    await shot(staff.page, '15-suppression-etape-2');
    await staff.page.getByTestId('deletion-delete-confirm').click();
    await toast(staff.page, 'Compte supprimé définitivement');
    const gone = sql(`select (select count(*) from auth.users where id='${userId}') || '/' || (select count(*) from auth.sessions where user_id='${userId}') || '/' || (select count(*) from account_deletion_requests where auth_deleted_at is not null and user_id is null and email is null)`);
    log('SNOWOLF étape 2 : compte de connexion et sessions supprimés, demande conservée sans donnée personnelle', locked && gone.startsWith('0/0/') && !gone.endsWith('/0'), `comptes/sessions/demandes = ${gone}`);
  } catch (e) {
    log('Suppression SNOWOLF', false, String(e).split('\n')[0]);
    await shot(staff.page, 'zz-suppression-snowolf');
  }
  await staff.ctx.close();

  try {
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByTestId('welcome-sign-in').waitFor({ timeout: 30000 });
    await shot(page, '16-appareil-du-compte-supprime');
    log('Appareil du compte supprimé : déconnecté immédiatement', true);
  } catch (e) {
    log('Appareil du compte supprimé : déconnecté immédiatement', false, String(e).split('\n')[0]);
    await shot(page, 'zz-appareil-supprime');
  }
  await ctx.close();
}

// ─── Employé : pas d'administration ───
if (!process.env.ONLY || process.env.ONLY === 'employee') {
  const { ctx, page } = await session('employe@glasshub.test');
  await go(page, '/admin');
  await page.waitForTimeout(2000);
  const admin = await page.getByText('Tableau de bord').count();
  await go(page, '/team');
  const invite = await page.getByTestId('team-invite').count();
  log('Employé : administration SNOWOLF inaccessible, pas d’invitation possible', admin === 0 && invite === 0, `admin=${admin} inviter=${invite}`);
  await ctx.close();
}
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} étapes réussies`);
  process.exitCode = results.every(Boolean) ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
