/**
 * Charge le catalogue préparé (`.data/catalog/import.sql`) dans la base Supabase LOCALE, sans
 * `psql` sur la machine : le fichier est copié dans le conteneur Postgres local puis exécuté.
 * Fonctionne sous Windows (PowerShell), macOS et Linux ; Docker doit être démarré.
 *
 *   npm run catalog:load
 *
 * Le fichier fournisseur d'origine n'est ni lu ni modifié ici ; seul le SQL généré est exécuté
 * (il contient sa propre transaction : en cas d'erreur, rien n'est importé).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const sqlFile = resolve('.data/catalog/import.sql');
const config = readFileSync(resolve('supabase/config.jsonc'), 'utf8');
const projectId = config.match(/"project_id"\s*:\s*"([a-z0-9_-]+)"/i)?.[1];
const container = `supabase_db_${projectId}`;

if (!projectId) {
  console.error('project_id introuvable dans supabase/config.jsonc.');
  process.exit(1);
}
if (!existsSync(sqlFile)) {
  console.error('Fichier .data/catalog/import.sql absent : lancez d’abord « npm run catalog:import -- <fichier.xlsx> ».');
  process.exit(1);
}

function docker(args, options = {}) {
  return execFileSync('docker', args, { stdio: ['ignore', 'pipe', 'pipe'], ...options }).toString().trim();
}

try {
  const running = docker(['ps', '--filter', `name=^${container}$`, '--format', '{{.Names}}']);
  if (running !== container) {
    console.error(`Conteneur ${container} introuvable : démarrez la base locale avec « npm run db:start ».`);
    process.exit(1);
  }
  docker(['cp', sqlFile, `${container}:/tmp/glasshub-import.sql`]);
  docker([
    'exec', container, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1',
    '-q', '-f', '/tmp/glasshub-import.sql',
  ]);
  docker(['exec', container, 'rm', '-f', '/tmp/glasshub-import.sql']);
  const counts = docker([
    'exec', container, 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc',
    'select count(*) from public.products',
  ]);
  console.warn(`Catalogue chargé dans la base locale (${counts} références).`);
} catch (error) {
  const stderr = error?.stderr?.toString() ?? String(error);
  console.error('Échec du chargement du catalogue :', stderr.split('\n').slice(0, 5).join('\n'));
  process.exit(1);
}
