/**
 * Parcours d'activation avec acceptation EXPLICITE d'une invitation (F1) et refus d'une invitation
 * par un membre existant.
 *
 *   node e2e/activation.cjs <clé secrète locale> <clé publique locale> <fichier mot de passe démo> <dossier captures>
 *
 * Base LOCALE uniquement. La clé secrète locale sert à générer le lien d'activation (équivalent de
 * l'e-mail, non envoyé en local) ; elle n'est jamais versionnée ni utilisée hors de la machine.
 */
const fs = require('node:fs');
const { createClient } = require('@supabase/supabase-js');
const { chromium, devices } = require('playwright');

/** Mot de passe jetable généré à l'exécution (compte fictif local) : jamais de valeur en dur. */
const throwawayPassword = () => `Gh${require('node:crypto').randomBytes(9).toString('hex')}9Z`;

async function main() {
const [, , secretKey, publishableKey, passwordFile, outDir] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
const API = 'http://127.0.0.1:54321';
const demoPassword = fs.readFileSync(passwordFile, 'utf8').trim();
const ownerEmail = `nouveau.proprio.${Date.now()}@glasshub.test`;
const ownerPassword = throwawayPassword();
const results = [];
const step = (label, ok, info = '') => { results.push(ok); console.log(`${ok ? 'OK ' : 'ÉCHEC'} ${label}${info ? ' — ' + info : ''}`); };
const admin = createClient(API, secretKey, { auth: { persistSession: false } });
const memberships = async (email) => {
  const { data: users } = await admin.auth.admin.listUsers({ perPage: 200 });
  const user = users.users.find((u) => u.email === email);
  const { data } = await admin.from('shop_members').select('shop_id').eq('user_id', user.id);
  return data.length;
};

// 1. SNOWOLF prépare une boutique (vraie session admin, fonction serveur).
const staff = createClient(API, publishableKey, { auth: { persistSession: false } });
await staff.auth.signInWithPassword({ email: 'snowolf.admin@glasshub.test', password: demoPassword });
const shop = await staff.rpc('admin_create_shop', { p_name: 'Boutique Activation', p_owner_email: ownerEmail, p_city: 'Paris' });
step('SNOWOLF prépare la boutique et l’invitation du propriétaire', !shop.error, shop.error?.message);

// 2. Lien d'activation (équivalent de l'e-mail, non envoyé en local).
const link = await admin.auth.admin.generateLink({ type: 'invite', email: ownerEmail });
step('Lien d’activation généré', !link.error, link.error?.message);

const browser = await chromium.launch();
const page = await (await browser.newContext({ ...devices['iPhone 15 Pro'], locale: 'fr-FR' })).newPage();
await page.goto(`http://localhost:8081/auth/callback?token_hash=${link.data.properties.hashed_token}&type=invite`, { waitUntil: 'networkidle', timeout: 120000 });
await page.getByText('Activez votre compte').waitFor({ timeout: 30000 });
await page.getByLabel('Nouveau mot de passe').fill(ownerPassword);
await page.getByLabel('Confirmation').fill(ownerPassword);
await page.getByRole('button', { name: 'Enregistrer' }).click();
step('Mot de passe choisi', true);

// 3. F1 : l'invitation s'affiche, AUCUN rattachement tant qu'elle n'est pas acceptée.
await page.getByText('Boutique Activation').first().waitFor({ timeout: 30000 });
await page.getByRole('button', { name: 'Accepter et rejoindre' }).waitFor();
await page.screenshot({ path: `${outDir}/18-invitation-a-accepter.png` });
await page.waitForTimeout(1500);
const before = await memberships(ownerEmail);
step('F1 · Invitation affichée, utilisateur NON rattaché avant acceptation', before === 0, `adhésions = ${before}`);

await page.getByRole('button', { name: 'Accepter et rejoindre' }).click();
await page.getByText('BOUTIQUE ACTIVATION', { exact: false }).first().waitFor({ timeout: 30000 });
await page.getByText('Aucun présentoir associé').waitFor({ timeout: 10000 });
await page.screenshot({ path: `${outDir}/19-apres-acceptation.png` });
const after = await memberships(ownerEmail);
const shopRow = await admin.from('shops').select('status').eq('id', shop.data).single();
step('F1 · Rattaché uniquement après « Accepter », boutique activée', after === 1 && shopRow.data.status === 'active', `adhésions = ${after}, boutique = ${shopRow.data.status}`);

// 4. F1 : un membre existant invité ailleurs n'est pas rattaché ; il refuse.
const demoOwner = createClient(API, publishableKey, { auth: { persistSession: false } });
await demoOwner.auth.signInWithPassword({ email: 'proprietaire@glasshub.test', password: demoPassword });
const inv = await demoOwner.rpc('invite_shop_member', { p_shop_id: '0d000000-0000-4000-8000-000000000001', p_email: ownerEmail, p_role: 'employee' });
step('La Boutique Démo invite le nouveau propriétaire', !inv.error, inv.error?.message);
await page.reload({ waitUntil: 'networkidle' });
await page.getByText('Boutique Démo').first().waitFor({ timeout: 30000 });
await page.screenshot({ path: `${outDir}/20-invitation-sur-accueil.png` });
const stillOne = await memberships(ownerEmail);
step('F1 · Rechargement de session : toujours 1 seule boutique (pas de rattachement implicite)', stillOne === 1, `adhésions = ${stillOne}`);
await page.getByRole('button', { name: 'Refuser' }).first().click();
await page.getByRole('button', { name: 'Refuser l’invitation' }).click();
await page.getByText('Boutique Démo').first().waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
await page.waitForTimeout(1000);
const declined = await admin.from('shop_invitations').select('declined_at, accepted_at').eq('id', inv.data).single();
const finalCount = await memberships(ownerEmail);
step('F1 · Refus enregistré, aucun rattachement', !!declined.data.declined_at && !declined.data.accepted_at && finalCount === 1, `refusée = ${!!declined.data.declined_at}, adhésions = ${finalCount}`);

await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} étapes réussies`);
console.log(`OTHER_OWNER=${ownerEmail}`);
console.log(`OTHER_OWNER_PASSWORD=${ownerPassword}`);
  process.exitCode = results.every(Boolean) ? 0 : 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
