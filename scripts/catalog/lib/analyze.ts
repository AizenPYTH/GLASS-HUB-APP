import { compactSearchKey } from '../../../src/features/catalog/search-key';
import { latinName } from '../../../src/features/catalog/latin-name';
import { buildSearchText, extractRegionVariant } from './aliases';
import { resolveBrand } from './brands';
import type {
  BrandAliasDraft,
  BrandDraft,
  CatalogAnalysis,
  CatalogIssue,
  CompatibilityDraft,
  ModelDraft,
  ParsedWorkbook,
  ProductDraft,
  SlotDraft,
} from './types';

/** Motifs consignés pour information, sans rendre la compatibilité « à vérifier ». */
const INFORMATIONAL_FLAGS: ReadonlySet<string> = new Set(['model_in_multiple_refs']);

const SLOT_COUNT = 76;
const RED = 'FFFF0000';
const YELLOW = 'FFFFFF00';
const CJK = /[㐀-鿿]/u;

/** Coquilles probables, signalées mais JAMAIS corrigées dans les données. */
const SUSPECTED_TYPOS: { pattern: RegExp; hint: string }[] = [
  { pattern: /\bRPO\b/u, hint: '« RPO » pour « PRO » ?' },
  { pattern: /UITR/u, hint: '« UITR » pour « ULTRA » ?' },
  { pattern: /\bPLAT\b/u, hint: '« PLAT » pour « PLAY » ?' },
  { pattern: /TUBRO/iu, hint: '« TUBRO » pour « TURBO » ?' },
  { pattern: /^REALM\b/u, hint: '« REALM » pour « REALME » ?' },
];

/** Nettoyage minimal : espaces insécables et retours à la ligne uniquement. */
export function cleanText(value: string | null): string | null {
  if (value === null) return null;
  const cleaned = value.replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned.length > 0 ? cleaned : null;
}

function firstLine(value: string | null): string | null {
  if (value === null) return null;
  const line = value
    .split(/\r?\n/)
    .map((part) => part.replace(/ /g, ' ').trim())
    .find((part) => part.length > 0);
  return line ?? null;
}

function cancelledFromTitle(title: string | null): Set<string> {
  const match = title?.match(/((?:\d{1,2}\s*)+)取消/u);
  const numbers = match?.[1]?.trim().split(/\s+/) ?? [];
  return new Set(numbers.map((n) => `AI-${n.padStart(2, '0')}`));
}

export function analyzeCatalog(workbook: ParsedWorkbook): CatalogAnalysis {
  const issues: CatalogIssue[] = [];
  const products = new Map<string, ProductDraft>();
  const productByRefLabel = new Map<string, ProductDraft>();
  const brandAliases = new Map<string, BrandAliasDraft>();
  const brands = new Map<string, BrandDraft>();
  const models = new Map<string, ModelDraft & { spellings: Set<string> }>();
  const compat = new Map<string, CompatibilityDraft & { flags: Set<string> }>();
  const orphanBrandRows: number[] = [];
  const redRows: number[] = [];
  const yellowRows: number[] = [];
  const typoRows: { row: number; text: string; hint: string }[] = [];
  let unnumberedCount = 0;
  let inheritedRefRows = 0;

  for (const row of workbook.rows) {
    if (Object.values(row.styles).some((s) => s?.font === RED)) redRows.push(row.rowNumber);
    if (Object.values(row.styles).some((s) => s?.fill === YELLOW)) yellowRows.push(row.rowNumber);
    if (row.refInherited) inheritedRefRows += 1;

    const refLabel = cleanText(row.ref);
    if (!refLabel) continue;

    let product = productByRefLabel.get(refLabel);
    if (!product) {
      const codeMatch = refLabel.toUpperCase().match(/^AI-?(\d{1,2})$/u);
      const code = codeMatch?.[1] ? `AI-${codeMatch[1].padStart(2, '0')}` : null;
      if (!code) unnumberedCount += 1;
      product = {
        importKey: code ?? `SANS-NUMERO-${unnumberedCount}`,
        code,
        supplierRefLabel: refLabel,
        supplierMainModel: firstLine(row.mainModel),
        status: code ? 'active' : 'unnumbered',
        position: products.size + 1,
        rows: [],
      };
      products.set(product.importKey, product);
      productByRefLabel.set(refLabel, product);
    }
    product.rows.push(row.rowNumber);
    if (!product.supplierMainModel) product.supplierMainModel = firstLine(row.mainModel);

    const supplierName = cleanText(row.model);
    const brandLabel = cleanText(row.brand);
    if (!supplierName) {
      if (brandLabel) orphanBrandRows.push(row.rowNumber);
      continue;
    }

    for (const typo of SUSPECTED_TYPOS) {
      if (typo.pattern.test(supplierName)) typoRows.push({ row: row.rowNumber, text: supplierName, hint: typo.hint });
    }

    const brand = resolveBrand(brandLabel);
    if (brand) {
      brandAliases.set(brand.supplierLabel, {
        supplierLabel: brand.supplierLabel,
        brandName: brand.brand?.name ?? null,
        needsReview: brand.needsReview,
        note: brand.note,
      });
      if (brand.brand) brands.set(brand.brand.name, brand.brand);
    }
    const brandName = brand?.brand?.name ?? null;
    const modelKey = compactSearchKey(supplierName);
    const identity = `${brandName ?? '∅'}|${modelKey}`;

    let model = models.get(identity);
    if (!model) {
      model = {
        brandName,
        supplierName,
        modelKey,
        displayName: latinName(supplierName),
        regionVariant: extractRegionVariant(supplierName),
        searchText: '',
        needsReview: !brand || brand.needsReview,
        spellings: new Set(),
      };
      models.set(identity, model);
    }
    model.spellings.add(supplierName);

    const compatKey = `${product.importKey}|${identity}`;
    let entry = compat.get(compatKey);
    if (!entry) {
      entry = {
        productImportKey: product.importKey,
        brandName,
        modelKey,
        status: 'supplier',
        flagReasons: [],
        rows: [],
        flags: new Set(),
      };
      compat.set(compatKey, entry);
    }
    entry.rows.push(row.rowNumber);
    if (!brand) entry.flags.add('missing_brand');
    else if (brand.needsReview) entry.flags.add('ambiguous_brand_label');
    if (product.status === 'unnumbered') entry.flags.add('unnumbered_reference');
  }

  // ─── Références sans aucun modèle : annulées ───────────────────────────
  const cancelledInTitle = cancelledFromTitle(workbook.title);
  for (const product of products.values()) {
    const hasModels = [...compat.values()].some((c) => c.productImportKey === product.importKey);
    if (!hasModels) {
      product.status = 'cancelled';
      const announced = product.code ? cancelledInTitle.has(product.code) : false;
      issues.push({
        type: 'cancelled_reference',
        severity: announced ? 'warning' : 'blocking',
        title: announced
          ? `${product.code} annulée par le fournisseur : contenu de la case ${Number(product.code?.slice(3))} à confirmer`
          : `${product.code ?? product.supplierRefLabel} ne contient aucun modèle (annulation non annoncée)`,
        rows: product.rows,
        productCodes: product.code ? [product.code] : [],
      });
    }
  }

  // ─── Doublons et modèles présents dans plusieurs références ───────────
  const refsByModel = new Map<string, Set<string>>();
  for (const entry of compat.values()) {
    const identity = `${entry.brandName ?? '∅'}|${entry.modelKey}`;
    if (!refsByModel.has(identity)) refsByModel.set(identity, new Set());
    refsByModel.get(identity)!.add(entry.productImportKey);
    if (entry.rows.length > 1) {
      entry.flags.add('duplicate_in_ref');
      const model = models.get(identity)!;
      issues.push({
        type: 'duplicate_in_ref',
        severity: 'info',
        title: `« ${model.supplierName} » listé ${entry.rows.length} fois dans ${products.get(entry.productImportKey)?.code ?? entry.productImportKey}`,
        rows: entry.rows,
        productCodes: [products.get(entry.productImportKey)?.code ?? entry.productImportKey],
      });
    }
  }
  for (const [identity, refs] of refsByModel) {
    if (refs.size < 2) continue;
    const model = models.get(identity)!;
    const entries = [...compat.values()].filter((c) => `${c.brandName ?? '∅'}|${c.modelKey}` === identity);
    for (const entry of entries) entry.flags.add('model_in_multiple_refs');
    const codes = [...refs].map((key) => products.get(key)?.code ?? key);
    issues.push({
      type: 'model_in_multiple_refs',
      severity: 'info',
      title: `${model.brandName ?? 'Sans marque'} « ${[...model.spellings].join(' » / « ')} » indiqué pour ${codes.join(' et ')}`,
      details:
        'Un même modèle peut convenir à plusieurs cases : information, pas une erreur par défaut.',
      rows: entries.flatMap((e) => e.rows).sort((a, b) => a - b),
      productCodes: codes,
    });
  }

  // ─── Autres signalements ───────────────────────────────────────────────
  for (const product of products.values()) {
    if (product.status === 'unnumbered') {
      issues.push({
        type: 'unnumbered_reference',
        severity: 'blocking',
        title: `Référence sans numéro (« ${product.supplierMainModel ?? product.supplierRefLabel} ») : case physique à confirmer`,
        rows: product.rows,
        productCodes: [],
      });
    }
  }
  const missingBrandRows = [...compat.values()].filter((c) => c.flags.has('missing_brand')).flatMap((c) => c.rows);
  if (missingBrandRows.length) {
    issues.push({
      type: 'missing_brand',
      severity: 'warning',
      title: `${missingBrandRows.length} modèle(s) sans marque`,
      rows: missingBrandRows,
      productCodes: [],
    });
  }
  for (const alias of brandAliases.values()) {
    if (alias.needsReview) {
      issues.push({
        type: 'ambiguous_brand_label',
        severity: 'warning',
        title: `Libellé de marque « ${alias.supplierLabel} » à vérifier`,
        details: alias.note ?? undefined,
        rows: [...compat.values()]
          .filter((c) => c.flags.has('ambiguous_brand_label') && c.brandName === alias.brandName)
          .flatMap((c) => c.rows),
        productCodes: [],
      });
    }
  }
  const maxCode = Math.max(...[...products.values()].map((p) => (p.code ? Number(p.code.slice(3)) : 0)));
  const titleRange = workbook.title?.match(/Ai\s*0?1\s*-\s*Ai\s*(\d+)/iu);
  if (titleRange?.[1] && Number(titleRange[1]) !== maxCode) {
    issues.push({
      type: 'title_mismatch',
      severity: 'warning',
      title: `Le titre annonce AI-01 à AI-${titleRange[1]} mais le fichier va jusqu’à AI-${String(maxCode).padStart(2, '0')}`,
      rows: [1],
      productCodes: [],
    });
  }
  if (redRows.length) {
    issues.push({
      type: 'color_marking_red',
      severity: 'info',
      title: `${redRows.length} ligne(s) marquée(s) en rouge par le fournisseur (signification à confirmer)`,
      details: 'Signification des marquages rouges à confirmer avec le fournisseur.',
      rows: redRows,
      productCodes: [],
    });
  }
  if (yellowRows.length) {
    issues.push({
      type: 'color_marking_yellow',
      severity: 'info',
      title: `${yellowRows.length} ligne(s) surlignée(s) en jaune (signification à confirmer)`,
      rows: yellowRows,
      productCodes: [],
    });
  }
  if (orphanBrandRows.length) {
    issues.push({
      type: 'orphan_brand_cell',
      severity: 'info',
      title: `${orphanBrandRows.length} ligne(s) avec une marque mais sans modèle`,
      rows: orphanBrandRows,
      productCodes: [],
    });
  }
  if (typoRows.length) {
    issues.push({
      type: 'suspected_typo',
      severity: 'info',
      title: `${typoRows.length} coquille(s) probable(s), conservée(s) telle(s) quelle(s)`,
      details: typoRows.map((t) => `ligne ${t.row} : ${t.text} — ${t.hint}`).join('\n'),
      rows: typoRows.map((t) => t.row),
      productCodes: [],
    });
  }
  const modelList = [...models.values()];
  const cjkModels = modelList.filter((m) => CJK.test(m.supplierName));
  if (cjkModels.length) {
    issues.push({
      type: 'non_latin_names',
      severity: 'info',
      title: `${cjkModels.length} nom(s) de modèle en chinois : alias de recherche générés, traduction d’affichage à valider`,
      rows: [],
      productCodes: [],
    });
  }
  const spellingVariants = modelList.filter((m) => m.spellings.size > 1);
  if (spellingVariants.length) {
    issues.push({
      type: 'spelling_variants',
      severity: 'info',
      title: `${spellingVariants.length} modèle(s) écrit(s) de plusieurs façons (regroupés pour la recherche)`,
      details: spellingVariants.map((m) => [...m.spellings].join(' / ')).join('\n'),
      rows: [],
      productCodes: [],
    });
  }

  // ─── Plan du présentoir : case n ↔ AI-n ────────────────────────────────
  const slots: SlotDraft[] = [];
  for (let slot = 1; slot <= SLOT_COUNT; slot += 1) {
    const code = `AI-${String(slot).padStart(2, '0')}`;
    const product = products.get(code);
    if (product && product.status === 'active') {
      slots.push({ slotNumber: slot, productImportKey: code, needsReview: false, note: null });
    } else {
      slots.push({
        slotNumber: slot,
        productImportKey: null,
        needsReview: true,
        note: product ? `${code} annulée par le fournisseur : contenu de la case à confirmer.` : `${code} absente du fichier fournisseur.`,
      });
    }
  }

  // ─── Finalisation ──────────────────────────────────────────────────────
  const finalModels: ModelDraft[] = modelList.map(({ spellings, ...model }) => ({
    ...model,
    searchText: [...new Set([...spellings].flatMap((name) => buildSearchText(name, model.brandName).split(' ')))].join(' '),
  }));
  const finalCompat: CompatibilityDraft[] = [...compat.values()].map(({ flags, ...entry }) => ({
    ...entry,
    flagReasons: [...flags].sort(),
    // Motif informatif seul (modèle indiqué pour plusieurs références) : compatibilité normale.
    status: [...flags].some((flag) => !INFORMATIONAL_FLAGS.has(flag)) ? 'flagged' : 'supplier',
  }));
  const severityOrder = { blocking: 0, warning: 1, info: 2 } as const;
  issues.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity] || (a.rows[0] ?? 0) - (b.rows[0] ?? 0));

  const productList = [...products.values()];
  return {
    products: productList,
    brands: [...brands.values()].sort((a, b) => a.sortOrder - b.sortOrder),
    brandAliases: [...brandAliases.values()],
    models: finalModels,
    compatibilities: finalCompat,
    slots,
    issues,
    summary: {
      rows: workbook.rows.length,
      model_rows: finalCompat.reduce((sum, c) => sum + c.rows.length, 0),
      references_with_models: productList.filter((p) => p.status !== 'cancelled').length,
      references_cancelled: productList.filter((p) => p.status === 'cancelled').length,
      references_unnumbered: productList.filter((p) => p.status === 'unnumbered').length,
      models: finalModels.length,
      compatibilities: finalCompat.length,
      compatibilities_flagged: finalCompat.filter((c) => c.status === 'flagged').length,
      brands: brands.size,
      rows_inheriting_reference: inheritedRefRows,
      issues_blocking: issues.filter((i) => i.severity === 'blocking').length,
      issues_warning: issues.filter((i) => i.severity === 'warning').length,
      issues_info: issues.filter((i) => i.severity === 'info').length,
    },
  };
}
