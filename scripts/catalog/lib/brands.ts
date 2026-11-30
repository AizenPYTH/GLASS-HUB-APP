/**
 * Correspondance des libellés de marque du fournisseur vers des marques harmonisées.
 * Seuls les libellés sans ambiguïté sont rattachés automatiquement ; les autres sont
 * marqués « à vérifier » et signalés (jamais corrigés en silence).
 */
type BrandRule = { name: string; slug: string; sortOrder: number };

const BRANDS: Record<string, BrandRule> = {
  APPLE: { name: 'Apple', slug: 'apple', sortOrder: 10 },
  SAMSUNG: { name: 'Samsung', slug: 'samsung', sortOrder: 20 },
  XIAOMI: { name: 'Xiaomi', slug: 'xiaomi', sortOrder: 30 },
  REDMI: { name: 'Redmi', slug: 'redmi', sortOrder: 31 },
  POCO: { name: 'POCO', slug: 'poco', sortOrder: 32 },
  OPPO: { name: 'OPPO', slug: 'oppo', sortOrder: 40 },
  REALME: { name: 'realme', slug: 'realme', sortOrder: 41 },
  ONEPLUS: { name: 'OnePlus', slug: 'oneplus', sortOrder: 42 },
  VIVO: { name: 'vivo', slug: 'vivo', sortOrder: 50 },
  IQOO: { name: 'iQOO', slug: 'iqoo', sortOrder: 51 },
  HUAWEI: { name: 'Huawei', slug: 'huawei', sortOrder: 60 },
  HONOR: { name: 'Honor', slug: 'honor', sortOrder: 61 },
  MOTOROLA: { name: 'Motorola', slug: 'motorola', sortOrder: 70 },
  GOOGLE: { name: 'Google', slug: 'google', sortOrder: 75 },
  NOKIA: { name: 'Nokia', slug: 'nokia', sortOrder: 80 },
  INFINIX: { name: 'Infinix', slug: 'infinix', sortOrder: 90 },
  TECNO: { name: 'Tecno', slug: 'tecno', sortOrder: 91 },
  ZTE: { name: 'ZTE', slug: 'zte', sortOrder: 100 },
  TCL: { name: 'TCL', slug: 'tcl', sortOrder: 101 },
  ASUS: { name: 'Asus', slug: 'asus', sortOrder: 102 },
  NUBIA: { name: 'Nubia / Red Magic', slug: 'nubia-red-magic', sortOrder: 103 },
  LG: { name: 'LG', slug: 'lg', sortOrder: 110 },
  WIKO: { name: 'Wiko', slug: 'wiko', sortOrder: 111 },
};

/** Libellé fournisseur (après majuscules) → marque, avec un éventuel motif de vérification. */
const LABELS: Record<string, { brand: keyof typeof BRANDS; review?: string }> = {
  'IPHONE/苹果': { brand: 'APPLE' },
  'SAM/三星': { brand: 'SAMSUNG' },
  'XIAOMI/小米': { brand: 'XIAOMI' },
  'REDMI/红米': { brand: 'REDMI' },
  POCO: { brand: 'POCO' },
  OPPO: { brand: 'OPPO' },
  'REALME/真我': { brand: 'REALME' },
  REALME: { brand: 'REALME' },
  'ONEPLUS/一加': { brand: 'ONEPLUS' },
  VIVO: { brand: 'VIVO' },
  IQOO: { brand: 'IQOO' },
  'HW/华为': { brand: 'HUAWEI' },
  'HONOR/荣耀': { brand: 'HONOR' },
  'MOTO/摩托罗拉': { brand: 'MOTOROLA' },
  GOOGLE: { brand: 'GOOGLE' },
  'NOKIA/诺基亚': { brand: 'NOKIA' },
  'INFINIX/传音': { brand: 'INFINIX' },
  TECNO: { brand: 'TECNO' },
  ZTE: { brand: 'ZTE' },
  LG: { brand: 'LG' },
  'WIKO/维科': { brand: 'WIKO' },
  'TCL/中兴': { brand: 'TCL', review: 'Libellé ambigu : « TCL » et « 中兴 » (ZTE) désignent deux marques différentes.' },
  'ZEB/华硕': { brand: 'ASUS', review: 'Libellé inhabituel : « ZEB » inconnu, « 华硕 » signifie Asus.' },
  红魔: { brand: 'NUBIA', review: 'Libellé « 红魔 » (Red Magic, marque de Nubia) sans nom latin.' },
};

export type BrandResolution = {
  supplierLabel: string;
  brand: BrandRule | null;
  needsReview: boolean;
  note: string | null;
};

export function resolveBrand(label: string | null): BrandResolution | null {
  if (label === null || label.trim() === '') return null;
  const supplierLabel = label.trim();
  const rule = LABELS[supplierLabel.toUpperCase()];
  if (!rule) {
    return {
      supplierLabel,
      brand: null,
      needsReview: true,
      note: 'Libellé de marque non reconnu : à rattacher manuellement.',
    };
  }
  return {
    supplierLabel,
    brand: BRANDS[rule.brand] ?? null,
    needsReview: !!rule.review,
    note: rule.review ?? null,
  };
}
