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

/**
 * Fichier du projet en texte, fins de ligne Unix. Sous Windows, git extrait souvent les fichiers en
 * CRLF ; le navigateur, lui, convertit CRLF en LF avant de vérifier l'empreinte (sha256) du script
 * et du style inscrite dans la politique de sécurité. Sans cette conversion, l'empreinte ne
 * correspond plus : script et style sont bloqués et la page reste sur « Recherche du modèle… ».
 */
function readText(relativePath) {
  return readFileSync(join(root, relativePath), 'utf8').replace(/\r\n?/g, '\n');
}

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
const detectSource = readText('src/features/model-finder/detect.ts');
const detectJs = ts
  .transpileModule(detectSource, {
    compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.ESNext, removeComments: true },
  })
  .outputText.replace(/^export \{\};?\s*$/gm, '')
  .replace(/^export /gm, '');

const pageJs = readText('site-modele/page.js');
const style = readText('site-modele/style.css');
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

const html = readText('site-modele/index.html')
  .replace('__CSP__', () => csp)
  .replace('__STYLE__', () => style)
  .replace('__SCRIPT__', () => script);

if (html.includes('\r')) fail('Retour chariot (CR) dans la page : l’empreinte du script serait refusée.');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'index.html'), html);
writeFileSync(join(outDir, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log(`✓ Page « Votre modèle » prête : ${join(outDir, 'index.html')} (serveur ${origin})`);

// ─── Pages exigées par l'App Store : confidentialité et assistance (docs/app-store.md) ─────────
// L'identité de l'éditeur est lue dans .env.local (jamais dans le dépôt public).
const PRIVACY_UPDATED = '11 décembre 2026';
const identity = {
  editeur: read('GLASSHUB_EDITEUR'),
  adresse: read('GLASSHUB_EDITEUR_ADRESSE'),
  contact: read('GLASSHUB_CONTACT_EMAIL'),
  telephone: read('GLASSHUB_CONTACT_TELEPHONE'),
  siren: read('GLASSHUB_EDITEUR_SIREN'),
};
const missing = [
  ['GLASSHUB_EDITEUR', identity.editeur],
  ['GLASSHUB_EDITEUR_ADRESSE', identity.adresse],
  ['GLASSHUB_CONTACT_EMAIL', identity.contact],
]
  .filter(([, value]) => !value)
  .map(([key]) => key);
if (missing.length) {
  console.warn(
    `! Pages Confidentialité et Assistance NON générées : ajoutez ${missing.join(', ')} dans ` +
      '.env.local (voir docs/app-store.md).',
  );
} else {
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(identity.contact)) {
    fail('GLASSHUB_CONTACT_EMAIL invalide.');
  }
  const escape = (text) =>
    text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const legalCss = readText('site-modele/legal/legal.css');
  const legalCsp = [
    "default-src 'none'",
    `style-src ${hash(legalCss)}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  const mentions = [escape(identity.editeur), identity.siren ? `SIREN ${escape(identity.siren)}` : '']
    .filter(Boolean)
    .join(' · ');
  const values = {
    MAJ: PRIVACY_UPDATED,
    EDITEUR: escape(identity.editeur),
    ADRESSE: escape(identity.adresse),
    CONTACT: escape(identity.contact),
    TELEPHONE: identity.telephone ? `<br>Téléphone : ${escape(identity.telephone)}` : '',
    MENTIONS: `${mentions} · `,
  };
  for (const name of ['confidentialite', 'support']) {
    const page = readText(`site-modele/legal/${name}.html`)
      .replace('__CSP__', () => legalCsp)
      .replace('__STYLE__', () => legalCss)
      .replace(/\{\{([A-Z]+)\}\}/g, (match, key) => {
        if (!(key in values)) fail(`Champ inconnu ${match} dans site-modele/legal/${name}.html`);
        return values[key];
      });
    writeFileSync(join(outDir, `${name}.html`), page);
  }
  console.log('✓ Pages confidentialite.html et support.html prêtes.');
}
