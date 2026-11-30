import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

import ExcelJS from 'exceljs';

import type { ParsedWorkbook, RawRow } from './types';

const COLUMNS = ['A', 'B', 'C', 'D'] as const;
const FIRST_DATA_ROW = 3; // Ligne 1 : titre ; ligne 2 : en-têtes (编号, 主型号, 通用型号, 品牌).

function cellText(value: ExcelJS.CellValue): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') {
    if ('richText' in value) return value.richText.map((part) => part.text).join('');
    if ('text' in value && typeof value.text === 'string') return value.text;
    if ('result' in value) return value.result === undefined ? null : String(value.result);
  }
  const text = String(value);
  return text.length > 0 ? text : null;
}

function styleOf(cell: ExcelJS.Cell): { font?: string; fill?: string } | undefined {
  const font = cell.font?.color?.argb;
  const fill = cell.fill?.type === 'pattern' ? cell.fill.fgColor?.argb : undefined;
  const style: { font?: string; fill?: string } = {};
  if (font && font !== 'FF000000') style.font = font;
  if (fill && fill !== 'FFFFFFFF' && fill !== '00000000') style.fill = fill;
  return style.font || style.fill ? style : undefined;
}

/**
 * Lit le fichier fournisseur SANS rien modifier :
 * - chaque cellule est conservée telle quelle (`cell`) ;
 * - les cellules fusionnées sont résolues vers leur cellule principale ;
 * - une ligne sans référence propre est rattachée au groupe de référence qui la précède
 *   (structure du fichier : la référence n'est écrite qu'une fois par groupe).
 */
export async function readSupplierWorkbook(path: string): Promise<ParsedWorkbook> {
  const buffer = readFileSync(path);
  const sha256 = createHash('sha256').update(buffer).digest('hex');
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error('Le classeur ne contient aucune feuille.');

  const title = cellText(sheet.getCell('A1').value);
  const headers = COLUMNS.map((col) => cellText(sheet.getCell(`${col}2`).value) ?? '');

  const rows: RawRow[] = [];
  let currentRef: string | null = null;
  let currentMainModel: string | null = null;

  for (let rowNumber = FIRST_DATA_ROW; rowNumber <= sheet.rowCount; rowNumber += 1) {
    const raw: Record<(typeof COLUMNS)[number], string | null> = { A: null, B: null, C: null, D: null };
    const resolved: Record<(typeof COLUMNS)[number], string | null> = { A: null, B: null, C: null, D: null };
    const styles: RawRow['styles'] = {};

    for (const col of COLUMNS) {
      const cell = sheet.getCell(`${col}${rowNumber}`);
      const isSecondaryMergedCell = cell.isMerged && cell.master.address !== cell.address;
      raw[col] = isSecondaryMergedCell ? null : cellText(cell.value);
      resolved[col] = isSecondaryMergedCell ? cellText(cell.master.value) : raw[col];
      const style = styleOf(cell);
      if (style) styles[col] = style;
    }

    let refInherited = false;
    if (resolved.A !== null && resolved.A.trim() !== '') {
      if (resolved.A !== currentRef) currentMainModel = null;
      currentRef = resolved.A;
    } else {
      refInherited = currentRef !== null;
    }
    if (resolved.B !== null && resolved.B.trim() !== '') currentMainModel = resolved.B;

    rows.push({
      rowNumber,
      cell: { ref: raw.A, mainModel: raw.B, model: raw.C, brand: raw.D },
      ref: currentRef,
      refInherited,
      mainModel: currentMainModel,
      model: resolved.C,
      brand: resolved.D,
      styles,
    });
  }

  return { fileName: basename(path), sha256, sheetName: sheet.name, title, headers, rows };
}
