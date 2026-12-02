/**
 * Crée, via l'API réelle, le propriétaire d'une seconde boutique fictive et termine sa première
 * connexion (nouveau mot de passe + e-mail) : compte utilisé par les sondes de sécurité
 * (isolation entre boutiques). Base LOCALE uniquement.
 *
 *   node e2e/create-test-owner.cjs <clé-publique> <fichier-mot-de-passe-demo>
 * Affiche OTHER_OWNER=<adresse de connexion> et OTHER_OWNER_PASSWORD=<mot de passe aléatoire>.
 */
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const { createClient } = require('@supabase/supabase-js');

const [, , publishableKey, demoPasswordFile] = process.argv;
const API = 'http://127.0.0.1:54321';
const client = () => createClient(API, publishableKey, { auth: { persistSession: false } });

(async () => {
  const admin = client();
  const demoPassword = fs.readFileSync(demoPasswordFile, 'utf8').trim();
  const signIn = await admin.auth.signInWithPassword({ email: 'snowolf.admin@glasshub.test', password: demoPassword });
  if (signIn.error) throw signIn.error;
  const created = await admin.rpc('admin_create_shop_account', {
    p_shop_name: `Boutique sonde ${Date.now().toString().slice(-5)}`,
    p_owner_name: 'Sonde Propriétaire',
  });
  if (created.error) throw created.error;
  const email = `${created.data.login_id}@id.glasshub.invalid`;
  const password = `Sonde${randomBytes(6).toString('hex')}A1`;
  const owner = client();
  const first = await owner.auth.signInWithPassword({ email, password: created.data.code });
  if (first.error) throw first.error;
  const update = await owner.auth.updateUser({ password });
  if (update.error) throw update.error;
  const done = await owner.rpc('complete_first_login', { p_email: 'sonde@boutique.test' });
  if (done.error) throw done.error;
  console.log(`OTHER_OWNER=${email}`);
  console.log(`OTHER_OWNER_PASSWORD=${password}`);
})().catch((e) => {
  console.error('ÉCHEC', e.message ?? e);
  process.exit(1);
});
