import { buildSearchText, extractRegionVariant } from '../lib/aliases';
import { analyzeCatalog } from '../lib/analyze';
import type { ParsedWorkbook, RawRow } from '../lib/types';

/** Classeur 100 % fictif reproduisant les situations rencontrées dans le fichier fournisseur. */
function row(
  rowNumber: number,
  ref: string | null,
  model: string | null,
  brand: string | null,
  styles: RawRow['styles'] = {},
): RawRow {
  return {
    rowNumber,
    cell: { ref, mainModel: null, model, brand },
    ref,
    refInherited: false,
    mainModel: 'PRINCIPAL',
    model,
    brand,
    styles,
  };
}

const workbook: ParsedWorkbook = {
  fileName: 'fictif.xlsx',
  sha256: '0'.repeat(64),
  sheetName: 'Feuille',
  title: 'Tableau (Ai01-Ai03) (03取消)',
  headers: ['编号', '主型号', '通用型号', '品牌'],
  rows: [
    row(3, 'AI-01', 'TEST A1', 'SAM/三星'),
    row(4, 'AI-01', 'TEST A2', 'SAM/三星', { C: { font: 'FFFF0000' } }),
    row(5, 'AI-02', 'TEST  A1', 'SAM/三星'),
    row(6, 'AI-02', 'MODEL Z', null),
    row(7, 'AI-02', 'MODEL Z', null),
    row(8, 'AI-02', 'PHONE T', 'TCL/中兴'),
    row(9, 'AI-03', null, null),
    row(10, '不用编号', 'PHONE X', 'IPHONE/苹果'),
    row(11, 'AI-04', 'PHONE Y', 'OPPO'),
  ],
};

describe('analyzeCatalog', () => {
  const analysis = analyzeCatalog(workbook);
  const compat = (code: string, modelKey: string) =>
    analysis.compatibilities.find((c) => c.productImportKey === code && c.modelKey === modelKey);

  it('ne valide jamais une compatibilité automatiquement', () => {
    expect(analysis.compatibilities.every((c) => c.status === 'supplier' || c.status === 'flagged')).toBe(true);
  });

  it('consigne un modèle indiqué pour plusieurs références sans le traiter comme une erreur', () => {
    // Même avec un espacement différent, le modèle est reconnu dans les deux références…
    expect(compat('AI-01', 'TESTA1')?.flagReasons).toContain('model_in_multiple_refs');
    expect(compat('AI-02', 'TESTA1')?.flagReasons).toContain('model_in_multiple_refs');
    // … mais un même modèle peut convenir à plusieurs cases : information, pas « à vérifier ».
    expect(compat('AI-01', 'TESTA1')?.status).toBe('supplier');
    expect(compat('AI-02', 'TESTA1')?.status).toBe('supplier');
    expect(analysis.issues.some((i) => i.type === 'model_in_multiple_refs' && i.severity === 'info')).toBe(true);
    expect(analysis.issues.some((i) => i.type === 'model_in_multiple_refs' && i.severity === 'blocking')).toBe(false);
  });

  it('conserve un modèle non ambigu tel que fourni', () => {
    expect(compat('AI-01', 'TESTA2')).toMatchObject({ status: 'supplier', flagReasons: [] });
  });

  it('signale doublon, marque manquante et libellé de marque ambigu', () => {
    expect(compat('AI-02', 'MODELZ')?.flagReasons).toEqual(['duplicate_in_ref', 'missing_brand']);
    expect(compat('AI-02', 'PHONET')?.flagReasons).toEqual(['ambiguous_brand_label']);
  });

  it('marque la référence vide comme annulée et la case à vérifier', () => {
    expect(analysis.products.find((p) => p.code === 'AI-03')?.status).toBe('cancelled');
    expect(analysis.slots.find((s) => s.slotNumber === 3)).toMatchObject({ productImportKey: null, needsReview: true });
    expect(analysis.issues.find((i) => i.type === 'cancelled_reference')?.severity).toBe('warning');
  });

  it('gère la référence sans numéro', () => {
    const product = analysis.products.find((p) => p.status === 'unnumbered');
    expect(product?.supplierRefLabel).toBe('不用编号');
    expect(compat(product!.importKey, 'PHONEX')?.flagReasons).toContain('unnumbered_reference');
  });

  it('relie la case n à la référence AI-n', () => {
    expect(analysis.slots.find((s) => s.slotNumber === 1)?.productImportKey).toBe('AI-01');
    expect(analysis.slots).toHaveLength(76);
  });

  it('signale le titre incohérent et les marquages de couleur', () => {
    expect(analysis.issues.some((i) => i.type === 'title_mismatch')).toBe(true);
    expect(analysis.issues.find((i) => i.type === 'color_marking_red')?.rows).toEqual([4]);
  });
});

describe('alias de recherche', () => {
  it('permet de trouver un modèle Samsung abrégé', () => {
    const keys = buildSearchText('SAM X12印度版', 'Samsung').split(' ');
    expect(keys).toEqual(expect.arrayContaining(['SAMX12印度版', 'X12', 'GALAXYX12', 'SAMSUNGX12']));
  });

  it('traduit les noms chinois courants pour la recherche', () => {
    const keys = buildSearchText('红米NOTE0', 'Redmi').split(' ');
    expect(keys).toEqual(expect.arrayContaining(['红米NOTE0', 'REDMINOTE0', 'NOTE0']));
  });

  it('trouve le nom affiché en caractères latins (édition traduite)', () => {
    const keys = buildSearchText('荣耀00活力版', 'Honor').split(' ');
    expect(keys).toEqual(expect.arrayContaining(['HONOR00VITALITY', '00VITALITY']));
  });

  it('retire le préfixe de marque pour les saisies courtes', () => {
    expect(buildSearchText('VIVO Q9', 'vivo').split(' ')).toContain('Q9');
  });

  it('extrait la variante régionale', () => {
    expect(extractRegionVariant('TEST10 5G国际版')).toBe('International');
    expect(extractRegionVariant('TEST10 5G国内版')).toBe('Chine');
    expect(extractRegionVariant('SAM X02S(欧版)')).toBe('Europe');
    expect(extractRegionVariant('SAM X12')).toBeNull();
  });
});
