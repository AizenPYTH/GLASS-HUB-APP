/**
 * Le QR imprimé sur les présentoirs est COMMUN : il contient exactement « glasshub://connexion »,
 * sans code boutique, identifiant ni jeton. Décodage indépendant (zxing, hors application).
 *
 *   node e2e/qr-commun.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');

(async () => {
  const { readBarcodes, prepareZXingModule } = await import('zxing-wasm/reader');
  const wasm = fs.readFileSync(require.resolve('zxing-wasm/reader/zxing_reader.wasm'));
  await prepareZXingModule({ overrides: { wasmBinary: wasm }, fireImmediately: true });
  const files = ['qr-connexion-seul.png', 'qr-presentoir.png'];
  const svg = fs.readFileSync(path.join(__dirname, '../docs/qr/qr-connexion.svg'), 'utf8');
  let ok = 0;
  for (const file of files) {
    const png = PNG.sync.read(fs.readFileSync(path.join(__dirname, '../docs/qr', file)));
    const image = { data: new Uint8ClampedArray(png.data), width: png.width, height: png.height, colorSpace: 'srgb' };
    const texts = (await readBarcodes(image, { formats: ['QRCode'] })).map((r) => r.text);
    const good = texts.length === 1 && texts[0] === 'glasshub://connexion';
    ok += good ? 1 : 0;
    console.log(`${good ? 'OK    ' : 'ÉCHEC '} ${file} : ${JSON.stringify(texts)}`);
  }
  // Le SVG ne contient aucun texte lisible propre à une boutique (code « XXXX-XXXX », GH-…).
  const svgClean = !/[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}|GH-\d{3}/.test(svg);
  ok += svgClean ? 1 : 0;
  console.log(`${svgClean ? 'OK    ' : 'ÉCHEC '} qr-connexion.svg : aucun code boutique ni présentoir`);
  console.log(`\n${ok}/${files.length + 1} contrôles du QR commun`);
  process.exit(ok === files.length + 1 ? 0 : 1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
