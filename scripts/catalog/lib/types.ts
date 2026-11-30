/** Ligne du fichier fournisseur, conservée à l'identique + valeurs résolues. */
export type RawRow = {
  rowNumber: number;
  /** Valeurs exactes des cellules (null si vide ou cellule secondaire d'une fusion). */
  cell: { ref: string | null; mainModel: string | null; model: string | null; brand: string | null };
  /** Valeurs après résolution des cellules fusionnées (et rattachement au groupe de référence). */
  ref: string | null;
  refInherited: boolean;
  mainModel: string | null;
  model: string | null;
  brand: string | null;
  /** Couleur de police / surlignage d'origine par colonne (ARGB). */
  styles: Partial<Record<'A' | 'B' | 'C' | 'D', { font?: string; fill?: string }>>;
};

export type ParsedWorkbook = {
  fileName: string;
  sha256: string;
  sheetName: string;
  title: string | null;
  headers: string[];
  rows: RawRow[];
};

export type IssueSeverity = 'blocking' | 'warning' | 'info';

export type CatalogIssue = {
  type: string;
  severity: IssueSeverity;
  title: string;
  details?: string;
  rows: number[];
  productCodes: string[];
};

export type ProductDraft = {
  importKey: string;
  code: string | null;
  supplierRefLabel: string;
  supplierMainModel: string | null;
  status: 'active' | 'cancelled' | 'unnumbered';
  position: number;
  rows: number[];
};

export type BrandDraft = { name: string; slug: string; sortOrder: number };

export type BrandAliasDraft = {
  supplierLabel: string;
  brandName: string | null;
  needsReview: boolean;
  note: string | null;
};

export type ModelDraft = {
  brandName: string | null;
  supplierName: string;
  modelKey: string;
  displayName: string;
  regionVariant: string | null;
  searchText: string;
  needsReview: boolean;
};

export type CompatibilityDraft = {
  productImportKey: string;
  brandName: string | null;
  modelKey: string;
  status: 'supplier' | 'flagged';
  flagReasons: string[];
  rows: number[];
};

export type SlotDraft = {
  slotNumber: number;
  productImportKey: string | null;
  needsReview: boolean;
  note: string | null;
};

export type CatalogAnalysis = {
  products: ProductDraft[];
  brands: BrandDraft[];
  brandAliases: BrandAliasDraft[];
  models: ModelDraft[];
  compatibilities: CompatibilityDraft[];
  slots: SlotDraft[];
  issues: CatalogIssue[];
  summary: Record<string, number | string>;
};
