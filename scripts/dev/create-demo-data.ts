/**
 * Données de démonstration — DÉVELOPPEMENT LOCAL UNIQUEMENT.
 *
 *   DEMO_PASSWORD='…' SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SECRET_KEY='<clé secrète locale>' \
 *     npx tsx scripts/dev/create-demo-data.ts
 *
 * Crée une boutique fictive « Boutique Démo », le présentoir GH-001, quatre comptes
 * (@glasshub.test) et des quantités de stock fictives. Refuse de s'exécuter sur une
 * autre adresse que la machine locale. La clé secrète locale est affichée par
 * `npx supabase status` ; elle ne doit jamais être versionnée ni utilisée en production.
 * Prérequis : le catalogue a été importé (npm run catalog:import puis psql).
 */
import { createClient } from '@supabase/supabase-js';

import type { Database } from '../../src/lib/supabase/database.types';

const url = process.env.SUPABASE_URL ?? '';
const secretKey = process.env.SUPABASE_SECRET_KEY ?? '';
const password = process.env.DEMO_PASSWORD ?? '';

if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) {
  console.error('Refus : ce script ne s’exécute que sur une pile Supabase locale (http://127.0.0.1:54321).');
  process.exit(1);
}
if (!secretKey || password.length < 10) {
  console.error('SUPABASE_SECRET_KEY et DEMO_PASSWORD (10 caractères minimum, majuscules, minuscules, chiffres) sont requis.');
  process.exit(1);
}

const admin = createClient<Database>(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

const accounts = [
  { key: 'staff', email: 'snowolf.admin@glasshub.test', fullName: 'Équipe SNOWOLF' },
  { key: 'owner', email: 'proprietaire@glasshub.test', fullName: 'Karim Démo' },
  { key: 'manager', email: 'responsable@glasshub.test', fullName: 'Sarah Démo' },
  { key: 'employee', email: 'employe@glasshub.test', fullName: 'Lucas Démo' },
] as const;

function fail(step: string, error: unknown): never {
  console.error(`Échec : ${step}`, error);
  process.exit(1);
}

async function ensureUser(email: string, fullName: string): Promise<string> {
  const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 200 });
  if (listError) fail('liste des utilisateurs', listError);
  const existing = list.users.find((u) => u.email === email);
  if (existing) return existing.id;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error) fail(`création de ${email}`, error);
  return data.user.id;
}

async function main() {
  const ids: Record<string, string> = {};
  for (const account of accounts) ids[account.key] = await ensureUser(account.email, account.fullName);

  const staff = await admin
    .from('platform_admins')
    .upsert({ user_id: ids.staff!, role: 'admin', note: 'Compte de démonstration' });
  if (staff.error) fail('administrateur SNOWOLF', staff.error);

  const shop = await admin
    .from('shops')
    .upsert({
      id: '0d000000-0000-4000-8000-000000000001',
      name: 'Boutique Démo',
      city: 'Lyon',
      status: 'active',
      activated_at: new Date().toISOString(),
    })
    .select('id')
    .single();
  if (shop.error) fail('boutique', shop.error);
  const shopId = shop.data.id;

  const members = await admin.from('shop_members').upsert(
    [
      { shop_id: shopId, user_id: ids.owner!, role: 'admin', is_owner: true },
      { shop_id: shopId, user_id: ids.manager!, role: 'manager', is_owner: false },
      { shop_id: shopId, user_id: ids.employee!, role: 'employee', is_owner: false },
    ],
    { onConflict: 'shop_id,user_id' },
  );
  if (members.error) fail('membres', members.error);

  const layout = await admin.from('display_layouts').select('id').eq('code', 'GH76-V1').single();
  if (layout.error) fail('plan GH76-V1', layout.error);

  const display = await admin
    .from('displays')
    .upsert(
      {
        code: 'GH-001',
        layout_id: layout.data.id,
        shop_id: shopId,
        status: 'active',
        name: 'Comptoir',
        assigned_at: new Date().toISOString(),
      },
      { onConflict: 'code' },
    )
    .select('id, qr_token')
    .single();
  if (display.error) fail('présentoir', display.error);

  const slots = await admin
    .from('display_layout_slots')
    .select('slot_number, product_id')
    .eq('layout_id', layout.data.id)
    .not('product_id', 'is', null);
  if (slots.error) fail('cases', slots.error);

  // Quantités FICTIVES et déterministes : quelques ruptures et stocks faibles pour la démonstration.
  const levels = slots.data.map((slot) => {
    const n = slot.slot_number;
    const quantity = n % 11 === 0 ? 0 : n % 7 === 0 ? 1 : 3 + (n % 6);
    return {
      display_id: display.data.id,
      product_id: slot.product_id!,
      shop_id: shopId,
      quantity,
      alert_threshold: 2,
      target_quantity: 8,
    };
  });
  const stock = await admin.from('stock_levels').upsert(levels, { onConflict: 'display_id,product_id' });
  if (stock.error) fail('stock', stock.error);

  console.warn('Données de démonstration prêtes (local).');
  console.warn('Comptes :', accounts.map((a) => a.email).join(', '));
  console.warn(`QR du présentoir GH-001 : glasshub://d/${display.data.qr_token}`);
}

void main();
