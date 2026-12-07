#!/usr/bin/env node
/**
 * Construit la page web « Votre modèle » (site-modele/) en un seul fichier HTML autonome :
 *   node scripts/build/model-page.mjs [--out dist-modele]
 *
 * La page est ouverte par le client en scannant le QR du vendeur (ADR 0020). Elle contient
 * l'URL Supabase et la clé PUBLIQUE (les mêmes que dans l'application), lues dans les variables
 * d'environnement ou dans .env.local / .env — jamais écrites dans le dépôt : le dossier produit
 * est ignoré par git. Une clé secrète est refusée.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const outDir = resolve(root, outIndex >= 0 && args[outIndex + 1] ? args[outIndex + 1] : 'dist-modele');

function readEnvFile(name) {
  const path = join(root, name);
  if (!existsSync(path)) return {};
  const values = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (match) values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
}

const fileEnv = { ...readEnvFile('.env'), ...readEnvFile('.env.local') };
const read = (key) => (process.env[key] ?? fileEnv[key] ?? '').trim();
const supabaseUrl = read('EXPO_PUBLIC_SUPABASE_URL');
const publishableKey = read('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

let origin;
try {
  const url = new URL(supabaseUrl);
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !local) fail('EXPO_PUBLIC_SUPABASE_URL doit être en https.');
  origin = url.origin;
} catch {
  fail(
    'EXPO_PUBLIC_SUPABASE_URL manquante ou invalide. Récupérez les valeurs du build avec :\n' +
      '  npx eas-cli@latest env:pull --environment production',
  );
}
if (publishableKey.length < 20) {
  fail(
    'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY manquante. Récupérez les valeurs du build avec :\n' +
      '  npx eas-cli@latest env:pull --environment production',
  );
}
const jwtPayload = publishableKey.split('.')[1];
const isServiceRole = (() => {
  if (!jwtPayload) return false;
  try {
    return JSON.parse(Buffer.from(jwtPayload, 'base64url').toString()).role === 'service_role';
  } catch {
    return false;
  }
})();
if (publishableKey.startsWith('sb_secret_') || isServiceRole) {
  fail('Clé SECRÈTE détectée : seule la clé publique (publishable / anon) est autorisée.');
}

// Détection : même code que l'application, sans les types ni les « export ».
const detectSource = readFileSync(join(root, 'src/features/model-finder/detect.ts'), 'utf8');
const detectJs = ts
  .transpileModule(detectSource, {
    compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.ESNext, removeComments: true },
  })
  .outputText.replace(/^export \{\};?\s*$/gm, '')
  .replace(/^export /gm, '');

const pageJs = readFileSync(join(root, 'site-modele/page.js'), 'utf8');
const style = readFileSync(join(root, 'site-modele/style.css'), 'utf8');
const config = JSON.stringify({ supabaseUrl: origin, publishableKey });
const script = `(function () {\n'use strict';\nvar GH_CONFIG = ${config};\n${detectJs}\n${pageJs}\n})();`;
if (/<\/(script|style)/i.test(script + style)) fail('Balise fermante inattendue dans le script ou le style.');

const hash = (text) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;
const csp = [
  "default-src 'none'",
  `script-src ${hash(script)}`,
  `style-src ${hash(style)}`,
  'img-src data:',
  `connect-src ${origin}`,
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const html = readFileSync(join(root, 'site-modele/index.html'), 'utf8')
  .replace('__CSP__', () => csp)
  .replace('__STYLE__', () => style)
  .replace('__SCRIPT__', () => script);

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'index.html'), html);
writeFileSync(join(outDir, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log(`✓ Page « Votre modèle » prête : ${join(outDir, 'index.html')} (serveur ${origin})`);
