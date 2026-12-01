/**
 * Charge le catalogue préparé (`.data/catalog/import.sql`) dans une base GlassHub, sans `psql` sur la
 * machine (Docker suffit). Fonctionne sous Windows (PowerShell), macOS et Linux.
 *
 *   npm run catalog:load
 *       → base Supabase LOCALE (conteneur supabase_db_<project_id>)
 *
 *   $env:SUPABASE_DB_URL = Read-Host "Adresse de connexion"; npm run catalog:load
 *       → base EN LIGNE (adresse « Connection string » du projet, saisie à l'invite : elle n'apparaît
 *         ni dans la commande ni dans l'historique). Le chargement est REFUSÉ si la base cible n'a pas
 *         le schéma GlassHub (protection contre une erreur de projet).
 *
 * Le fichier fournisseur d'origine n'est ni lu ni modifié ici ; seul le SQL généré est exécuté
 * (il contient sa propre transaction : en cas d'erreur, rien n'est importé). Un second chargement
 * du même fichier est refusé par la base (empreinte du fichier unique).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const sqlFile = resolve('.data/catalog/import.sql');
const remoteUrl = process.env.SUPABASE_DB_URL?.trim();

if (!existsSync(sqlFile)) {
  console.error('Fichier .data/catalog/import.sql absent : lancez d’abord « npm run catalog:import -- <fichier.xlsx> ».');
  process.exit(1);
}

function docker(args, options = {}) {
  return execFileSync('docker', args, { stdio: ['ignore', 'pipe', 'pipe'], ...options }).toString().trim();
}

function fail(message, error) {
  const stderr = error?.stderr?.toString() ?? (error ? String(error) : '');
  console.error(message, stderr ? `\n${stderr.split('\n').slice(0, 5).join('\n')}` : '');
  process.exit(1);
}

function loadRemote() {
  let host = '?';
  try {
    host = new URL(remoteUrl).hostname;
  } catch {
    fail('SUPABASE_DB_URL n’est pas une adresse de connexion valide (postgresql://…).');
  }
  // L'adresse (qui contient le mot de passe) est transmise par variable d'environnement, jamais en argument.
  const env = { ...process.env, DATABASE_URL: remoteUrl };
  const psql = (script) =>
    docker(
      ['run', '--rm', '-e', 'DATABASE_URL', '-v', `${dirname(sqlFile)}:/data:ro`, 'postgres:17-alpine', 'sh', '-c', script],
      { env },
    );
  try {
    const schema = psql(`psql "$DATABASE_URL" -Atc "select to_regclass('public.display_layouts') is not null"`);
    if (schema !== 't') {
      fail(`Refus : la base ${host} n’a pas le schéma GlassHub (appliquez d’abord les migrations).`);
    }
    psql('psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -f /data/import.sql');
    const count = psql(`psql "$DATABASE_URL" -Atc "select count(*) from public.products"`);
    console.warn(`Catalogue chargé sur ${host} (${count} références).`);
  } catch (error) {
    fail(`Échec du chargement du catalogue sur ${host} :`, error);
  }
}

function loadLocal() {
  const config = readFileSync(resolve('supabase/config.jsonc'), 'utf8');
  const projectId = config.match(/"project_id"\s*:\s*"([a-z0-9_-]+)"/i)?.[1];
  if (!projectId) fail('project_id introuvable dans supabase/config.jsonc.');
  const container = `supabase_db_${projectId}`;
  try {
    const running = docker(['ps', '--filter', `name=^${container}$`, '--format', '{{.Names}}']);
    if (running !== container) {
      fail(`Conteneur ${container} introuvable : démarrez la base locale avec « npm run db:start ».`);
    }
    docker(['cp', sqlFile, `${container}:/tmp/glasshub-import.sql`]);
    docker([
      'exec', container, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1',
      '-q', '-f', '/tmp/glasshub-import.sql',
    ]);
    docker(['exec', container, 'rm', '-f', '/tmp/glasshub-import.sql']);
    const count = docker([
      'exec', container, 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc',
      'select count(*) from public.products',
    ]);
    console.warn(`Catalogue chargé dans la base locale (${count} références).`);
  } catch (error) {
    fail('Échec du chargement du catalogue :', error);
  }
}

if (remoteUrl) loadRemote();
else loadLocal();
