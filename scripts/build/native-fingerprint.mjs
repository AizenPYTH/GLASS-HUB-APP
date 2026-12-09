/**
 * Garde-fou des mises à jour à distance (EAS Update).
 *
 * Une mise à jour à distance remplace le JavaScript et les images, pas le code natif déjà installé
 * sur les iPhone. L'app suit la politique « appVersion » : toutes les apps en version 1.0.0
 * (app.json → expo.version) reçoivent les mises à jour publiées pour 1.0.0. Si le code natif
 * change (module natif, réglage iOS d'app.json, icône…), il faut un nouveau build ET une nouvelle
 * version, sinon une mise à jour pourrait faire planter les apps déjà installées.
 *
 * Ce script mémorise l'empreinte du code natif iOS pour la version courante, dans
 * native-fingerprint.json :
 *   node scripts/build/native-fingerprint.mjs record  → après avoir changé expo.version pour un
 *                                                       changement natif (puis nouveau build)
 *   node scripts/build/native-fingerprint.mjs check   → avant chaque build et chaque mise à jour
 *
 * `check` échoue si le code natif a changé depuis l'enregistrement.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createFingerprintAsync, SourceSkips } from '@expo/fingerprint';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const recordPath = join(root, 'scripts', 'build', 'native-fingerprint.json');

// La version est suivie à part ; les scripts npm et le .gitignore ne changent pas le code natif.
// eas.json (canal, profil d'envoi) ne touche pas au code natif déjà installé : un mauvais canal
// empêche seulement la mise à jour d'arriver, sans risque de plantage.
const sourceSkips =
  SourceSkips.ExpoConfigVersions |
  SourceSkips.PackageJsonScriptsAll |
  SourceSkips.GitIgnore |
  SourceSkips.EasJson |
  SourceSkips.Easignore;

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function appVersion() {
  return JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo.version;
}

async function current() {
  const fingerprint = await createFingerprintAsync(root, { platforms: ['ios'], sourceSkips });
  const sources = {};
  for (const source of fingerprint.sources) {
    const key = `${source.type}:${source.id ?? source.filePath ?? source.name}`;
    sources[key] = source.hash ?? null;
  }
  return {
    version: appVersion(),
    fingerprint: fingerprint.hash,
    sources: Object.fromEntries(Object.entries(sources).sort(([a], [b]) => a.localeCompare(b))),
  };
}

function changedSources(before, after) {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys].filter((key) => before?.[key] !== after?.[key]).sort();
}

const command = process.argv[2];
const now = await current();
const saved = existsSync(recordPath) ? JSON.parse(readFileSync(recordPath, 'utf8')) : null;

if (command === 'record') {
  if (saved && saved.fingerprint !== now.fingerprint && saved.version === now.version) {
    fail(
      `Le code natif a changé (${changedSources(saved.sources, now.sources).join(', ')}).\n` +
        `  Les iPhone en version ${now.version} ne l'ont pas : augmentez expo.version dans app.json\n` +
        '  (ex. 1.0.1), relancez cette commande, puis faites un nouveau build.',
    );
  }
  writeFileSync(recordPath, `${JSON.stringify(now, null, 2)}\n`);
  process.stdout.write(
    `✓ Empreinte native enregistrée pour la version ${now.version} : ${now.fingerprint}\n`,
  );
} else if (command === 'check') {
  if (!saved)
    fail(
      'Aucune empreinte enregistrée : lancez « node scripts/build/native-fingerprint.mjs record ».',
    );
  if (saved.version !== now.version) {
    fail(
      `app.json est en version ${now.version}, l'empreinte enregistrée est celle de la ${saved.version}.\n` +
        '  Lancez « node scripts/build/native-fingerprint.mjs record », puis faites un nouveau build.',
    );
  }
  if (saved.fingerprint !== now.fingerprint) {
    fail(
      `Le code natif a changé depuis le build ${saved.version} : ${changedSources(saved.sources, now.sources).join(', ')}.\n` +
        '  Une mise à jour à distance ne suffit pas : nouvelle version + nouveau build.',
    );
  }
  process.stdout.write(`✓ Code natif identique au build ${now.version} (${now.fingerprint}).\n`);
} else {
  fail('Usage : node scripts/build/native-fingerprint.mjs record|check');
}
