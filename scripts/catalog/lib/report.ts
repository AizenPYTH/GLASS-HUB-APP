import type { CatalogAnalysis, ParsedWorkbook } from './types';

const severityLabel = { blocking: 'BLOQUANT', warning: 'À VÉRIFIER', info: 'INFO' } as const;

/** Rapport lisible (Markdown) à partager avec SNOWOLF / le fournisseur. */
export function buildMarkdownReport(workbook: ParsedWorkbook, analysis: CatalogAnalysis): string {
  const s = analysis.summary;
  const lines: string[] = [
    `# Rapport d’analyse du catalogue fournisseur`,
    ``,
    `- Fichier : \`${workbook.fileName}\``,
    `- Empreinte SHA-256 : \`${workbook.sha256}\``,
    `- Feuille : ${workbook.sheetName}`,
    `- Titre : ${workbook.title?.replace(/\s+/g, ' ') ?? '—'}`,
    ``,
    `## Chiffres clés`,
    ``,
    `| Indicateur | Valeur |`,
    `|---|---|`,
    ...Object.entries(s).map(([key, value]) => `| ${key} | ${value} |`),
    ``,
    `## Anomalies (${analysis.issues.length})`,
    ``,
    `Aucune donnée n’a été corrigée : chaque point ci-dessous doit être confirmé par le fournisseur ou par SNOWOLF.`,
    ``,
  ];
  for (const issue of analysis.issues) {
    lines.push(`### [${severityLabel[issue.severity]}] ${issue.title}`);
    if (issue.productCodes.length) lines.push(`- Références : ${issue.productCodes.join(', ')}`);
    if (issue.rows.length) lines.push(`- Lignes Excel : ${issue.rows.join(', ')}`);
    if (issue.details) lines.push('', '```', issue.details, '```');
    lines.push('');
  }
  return lines.join('\n');
}

/** Export tableur (CSV ; séparateur point-virgule, compatible Excel FR). */
export function buildIssuesCsv(analysis: CatalogAnalysis): string {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const header = ['gravite', 'type', 'description', 'references', 'lignes_excel', 'details'];
  const rows = analysis.issues.map((issue) =>
    [
      severityLabel[issue.severity],
      issue.type,
      issue.title,
      issue.productCodes.join(' '),
      issue.rows.join(' '),
      issue.details ?? '',
    ]
      .map(escape)
      .join(';'),
  );
  return '﻿' + [header.join(';'), ...rows].join('\r\n') + '\r\n';
}
