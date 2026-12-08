/**
 * Site GlassHub Pro (Vercel) : `npm run site:web`.
 *
 *   1. Contrôle des variables publiques, comme pour un build App Store : serveur en https, hors
 *      réseau local, clé PUBLIQUE (une clé secrète est toujours refusée). `--local` n'exige pas le
 *      https (essai sur la machine de développement) mais refuse toujours une clé secrète.
 *   2. `expo export -p web` (application monopage) dans `dist/` (ou `--out <dossier>`).
 *   3. Préchargement des polices principales (Schibsted Grotesk 400/600/700, JetBrains Mono 700)
 *      dans index.html : leurs noms contiennent une empreinte connue seulement après l'export.
 *
 * Aucune valeur de variable n'est affichée.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { checkBuildEnv } = require('./check-build-env.cjs');

const args = process.argv.slice(2);
const local = args.includes('--local');
const outIndex = args.indexOf('--out');
const outDir = path.resolve(outIndex >= 0 ? args[outIndex + 1] : 'dist');

const PRELOAD = [
  'SchibstedGrotesk_400Regular',
  'SchibstedGrotesk_600SemiBold',
  'SchibstedGrotesk_700Bold',
  'JetBrainsMono_700Bold',
];

// 1. Variables publiques (celles de l'hébergeur, sinon .env.local / .env comme Expo).
for (const file of ['.env.local', '.env']) {
  if (existsSync(file)) process.loadEnvFile(file);
}
const result = checkBuildEnv({ ...process.env, EAS_BUILD_PROFILE: 'production' });
const errors = local
  ? result.errors.filter((error) => error.includes('SECRÈTE') || error.includes('absente'))
  : result.errors;
if (errors.length > 0) {
  for (const error of errors) console.error(`ERREUR : ${error}`);
  console.error(
    'Site non construit : corrigez les variables EXPO_PUBLIC_* (voir docs/site-web.md).',
  );
  process.exit(1);
}

// 2. Export web.
const exported = spawnSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', outDir], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
if (exported.status !== 0) process.exit(exported.status ?? 1);

// 3. Préchargement des polices.
function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}
const assetsDir = path.join(outDir, 'assets');
const fonts = existsSync(assetsDir) ? listFiles(assetsDir).filter((f) => f.endsWith('.ttf')) : [];
const links = PRELOAD.map((family) => {
  const file = fonts.find((f) => path.basename(f).startsWith(`${family}.`));
  if (!file) {
    console.warn(`ATTENTION : police ${family} introuvable, non préchargée.`);
    return null;
  }
  const href = '/' + path.relative(outDir, file).split(path.sep).join('/');
  return `<link rel="preload" href="${href}" as="font" type="font/ttf" crossorigin />`;
}).filter(Boolean);
const indexPath = path.join(outDir, 'index.html');
const html = readFileSync(indexPath, 'utf8');
if (!html.includes('rel="preload" href="/assets/')) {
  writeFileSync(indexPath, html.replace('</title>', `</title>\n    ${links.join('\n    ')}`));
}
console.warn(
  `Site construit dans ${path.relative(process.cwd(), outDir) || '.'} (${links.length} polices préchargées).`,
);
