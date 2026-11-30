import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { toUserMessage } from '../../../src/lib/errors';

const MIGRATIONS = join(__dirname, '../../../supabase/migrations');
const GENERIC = 'Une erreur est survenue. Réessayez.';

/** Codes d'erreur métier levés par les fonctions serveur (raise exception 'GH_…'). */
function raisedCodes(): string[] {
  const codes = new Set<string>();
  for (const file of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql'))) {
    const sql = readFileSync(join(MIGRATIONS, file), 'utf8');
    for (const match of sql.matchAll(/raise exception '(GH_[A-Z_]+)'/g)) codes.add(match[1]!);
  }
  return [...codes].sort();
}

describe('messages d’erreur', () => {
  it('chaque code GH_* levé par la base a un message français dédié', () => {
    const codes = raisedCodes();
    expect(codes.length).toBeGreaterThan(20);
    const missing = codes.filter((code) => toUserMessage({ message: code }) === GENERIC);
    expect(missing).toEqual([]);
  });

  it('traduit les codes introduits par les corrections F1 à F4', () => {
    expect(toUserMessage({ message: 'GH_INVITATION_EXPIRED' })).toMatch(/plus valable/);
    expect(toUserMessage({ message: 'GH_REQUEST_ID_CONFLICT' })).toMatch(/autre opération/);
    expect(toUserMessage({ message: 'GH_DISPLAY_HAS_STOCK' })).toMatch(/stock/);
    expect(toUserMessage({ message: 'GH_RECEIVED_EXCEEDS_ORDERED' })).toMatch(/dépasser/);
  });
});
