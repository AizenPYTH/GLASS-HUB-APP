/**
 * Génère le QR code du présentoir de démonstration GH-001 (docs/demo/) avec le MÊME encodeur que
 * l'application (src/lib/qr-matrix.ts) : contenu, niveau de correction et marge identiques.
 *
 *   npx tsx scripts/demo/generate-demo-qr.ts
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { DEMO_DISPLAY_QR } from '../../src/features/demo/demo-display';
import { qrMatrix, qrPath } from '../../src/lib/qr-matrix';

const QUIET_ZONE = 4;
const matrix = qrMatrix(DEMO_DISPLAY_QR);
const count = matrix.length + QUIET_ZONE * 2;

const qrSvg = (size: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${count} ${count}" shape-rendering="crispEdges" role="img" aria-label="QR code du présentoir de démonstration GH-001">` +
  `<rect width="${count}" height="${count}" fill="#FFFFFF"/>` +
  `<path d="${qrPath(matrix)}" fill="#000000" transform="translate(${QUIET_ZONE} ${QUIET_ZONE})"/>` +
  `</svg>`;

const out = resolve(__dirname, '../../docs/demo');
writeFileSync(resolve(out, 'qr-presentoir-demo.svg'), `${qrSvg(480)}\n`);

const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>QR de démonstration · GlassHub Pro</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; font-family: -apple-system, Segoe UI, Roboto, sans-serif; background: #F5F6F9; color: #0B0D12; }
  main { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 24px; box-sizing: border-box; text-align: center; }
  .card { background: #fff; border-radius: 28px; padding: 28px; box-shadow: 0 12px 32px rgba(14,20,36,.12); }
  .card svg { width: min(70vmin, 480px); height: auto; display: block; }
  h1 { margin: 0; font-size: 28px; }
  code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 15px; }
  .code { font: 700 40px ui-monospace, Menlo, Consolas, monospace; letter-spacing: 1px; }
  p { margin: 0; color: #545C6B; max-width: 560px; line-height: 1.45; }
  @media print { body { background: #fff; } .card { box-shadow: none; } }
</style>
</head>
<body>
<main>
  <h1>Présentoir de démonstration</h1>
  <div class="card">${qrSvg(480)}</div>
  <div class="code">GH-001</div>
  <p>Scannez ce code avec GlassHub Pro (Accueil ou Compte → Scanner) ou avec l’appareil photo de l’iPhone.
  Stock et ventes simulés sur l’iPhone : aucune donnée réelle n’est modifiée.</p>
  <p><code>${DEMO_DISPLAY_QR}</code></p>
</main>
</body>
</html>
`;
writeFileSync(resolve(out, 'qr-presentoir-demo.html'), html);
console.warn(`QR de démonstration généré (${matrix.length}×${matrix.length} modules) : docs/demo/`);
