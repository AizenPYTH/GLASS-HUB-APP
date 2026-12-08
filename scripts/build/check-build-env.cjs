/**
 * Contrôle de compilation exécuté par EAS Build avant l'installation des dépendances
 * (script `eas-build-pre-install` de package.json).
 *
 * Les valeurs EXPO_PUBLIC_* sont ÉCRITES DANS L'APPLICATION au moment de la compilation : une clé
 * secrète placée là par erreur serait lisible par n'importe quel testeur. Ce contrôle :
 *   - refuse TOUJOURS une clé secrète Supabase dans une variable publique ;
 *   - pour les profils de distribution App Store (« production », « testflight-sans-serveur »), exige
 *     un serveur en https, hors réseau local, et une clé publique — sauf autorisation explicite d'un
 *     build « sans serveur » (GLASSHUB_ALLOW_UNCONFIGURED_BACKEND=1, posée par le profil
 *     « testflight-sans-serveur »), qui n'affiche alors que l'écran « Configuration requise ».
 *
 * Aucune valeur n'est affichée dans les journaux de compilation.
 */
const { Buffer } = require('node:buffer');

const PRIVATE_HOST =
  /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[?::1\]?$)|\.local$/i;

function looksLikeSecretKey(value) {
  if (!value) return false;
  if (value.startsWith('sb_secret_')) return true;
  const payload = value.split('.')[1];
  if (!payload) return false;
  try {
    const json = JSON.parse(
      Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'),
    );
    return json && json.role === 'service_role';
  } catch {
    return false;
  }
}

/** Profils compilés pour App Store Connect (TestFlight / App Store) : voir eas.json. */
const STORE_PROFILES = new Set(['production', 'testflight-sans-serveur']);

function checkBuildEnv(env) {
  const errors = [];
  const warnings = [];
  const profile = env.EAS_BUILD_PROFILE ?? '(hors EAS)';

  for (const [name, value] of Object.entries(env)) {
    if (name.startsWith('EXPO_PUBLIC_') && looksLikeSecretKey(value)) {
      errors.push(
        `${name} contient une clé SECRÈTE : elle serait lisible dans l'application. Utilisez la clé publique.`,
      );
    }
  }

  if (STORE_PROFILES.has(profile)) {
    const allowUnconfigured = env.GLASSHUB_ALLOW_UNCONFIGURED_BACKEND === '1';
    const problems = [];
    const url = (env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
    const key = (env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
    if (!url) {
      problems.push(
        'EXPO_PUBLIC_SUPABASE_URL absente : l’application afficherait seulement « Configuration requise ».',
      );
    } else {
      let parsed = null;
      try {
        parsed = new URL(url);
      } catch {
        problems.push('EXPO_PUBLIC_SUPABASE_URL n’est pas une adresse valide.');
      }
      if (parsed && parsed.protocol !== 'https:') {
        problems.push(
          'EXPO_PUBLIC_SUPABASE_URL doit utiliser https pour un build TestFlight / App Store.',
        );
      }
      if (parsed && parsed.pathname.replace(/\/+$/, '') !== '') {
        warnings.push(
          'EXPO_PUBLIC_SUPABASE_URL contient un chemin (ex. /rest/v1) : l’application le retire, mais indiquez l’adresse du projet seule (https://<projet>.supabase.co).',
        );
      }
      if (parsed && PRIVATE_HOST.test(parsed.hostname)) {
        problems.push(
          'EXPO_PUBLIC_SUPABASE_URL désigne une machine du réseau local : inaccessible aux testeurs.',
        );
      }
    }
    if (!key) problems.push('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY absente.');
    if (allowUnconfigured) {
      warnings.push(
        ...problems.map((p) => `${p} (accepté : GLASSHUB_ALLOW_UNCONFIGURED_BACKEND=1)`),
      );
    } else {
      errors.push(...problems);
    }
  }

  return { ok: errors.length === 0, errors, warnings, profile };
}

module.exports = { checkBuildEnv, looksLikeSecretKey };

if (require.main === module) {
  const result = checkBuildEnv(process.env);
  console.warn(`Contrôle de compilation GlassHub (profil : ${result.profile})`);
  for (const warning of result.warnings) console.warn(`  ATTENTION : ${warning}`);
  for (const error of result.errors) console.error(`  ERREUR : ${error}`);
  if (!result.ok) {
    console.error(
      'Compilation arrêtée : corrigez les variables d’environnement EAS (voir docs/testflight.md).',
    );
    process.exit(1);
  }
  console.warn('  Configuration conforme.');
}
