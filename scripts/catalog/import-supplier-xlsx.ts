/**
 * Import du catalogue fournisseur GlassHub.
 *
 *   npm run catalog:import -- <chemin/vers/fichier.xlsx> [--out .data/catalog]
 *
 * Produit, dans le dossier de sortie (ignoré par git — données fournisseur privées) :
 *   - import.sql   : script transactionnel à exécuter sur la base (psql ou éditeur SQL Supabase)
 *   - rapport.md   : rapport d'anomalies lisible
 *   - anomalies.csv: anomalies au format tableur (pour le fournisseur)
 *   - analysis.json: résultat complet de l'analyse
 *
 * Le script ne se connecte à aucune base et n'envoie rien sur le réseau.
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { analyzeCatalog } from './lib/analyze';
import { buildIssuesCsv, buildMarkdownReport } from './lib/report';
import { buildImportSql } from './lib/sql';
import { readSupplierWorkbook } from './lib/workbook';

async function main() {
  const args = process.argv.slice(2);
  const input = args.find((arg: string) => !arg.startsWith('--'));
  const outIndex = args.indexOf('--out');
  const outDir = resolve(outIndex >= 0 && args[outIndex + 1] ? args[outIndex + 1]! : '.data/catalog');
  if (!input) {
    console.error('Usage : npm run catalog:import -- <fichier.xlsx> [--out dossier]');
    process.exit(1);
  }

  const workbook = await readSupplierWorkbook(resolve(input));
  const analysis = analyzeCatalog(workbook);
  const importId = randomUUID();

  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'import.sql'), buildImportSql(workbook, analysis, importId));
  writeFileSync(join(outDir, 'rapport.md'), buildMarkdownReport(workbook, analysis));
  writeFileSync(join(outDir, 'anomalies.csv'), buildIssuesCsv(analysis));
  writeFileSync(join(outDir, 'analysis.json'), JSON.stringify({ importId, ...analysis }, null, 2));

  console.warn(`Analyse terminée : ${outDir}`);
  console.warn(JSON.stringify(analysis.summary, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
