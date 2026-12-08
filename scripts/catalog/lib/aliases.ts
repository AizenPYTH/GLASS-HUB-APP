import { latinName } from '../../../src/features/catalog/latin-name';
import { compactSearchKey } from '../../../src/features/catalog/search-key';

/**
 * Aides à la recherche UNIQUEMENT : ces alias permettent de retrouver « SAM X12 » en tapant
 * « Galaxy X12 » ou « 红米NOTE0 » en tapant « Redmi Note 0 » (exemples fictifs). Ils ne modifient ni le nom
 * fournisseur affiché ni les compatibilités.
 */

/** Mentions de variante régionale → libellé français affiché à côté du modèle. */
const REGION_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /国际版|国际/u, label: 'International' },
  { pattern: /国内版|国内/u, label: 'Chine' },
  { pattern: /印度版|印度|INDIA版|\(INDIA\)/iu, label: 'Inde' },
  { pattern: /欧版/u, label: 'Europe' },
  { pattern: /国外版|国外/u, label: 'Hors Chine' },
  { pattern: /香港/u, label: 'Hong Kong' },
  { pattern: /俄罗斯/u, label: 'Russie' },
  { pattern: /解锁版/u, label: 'Débloquée (à confirmer)' },
];

const REGION_STRIP = /国际版|国际|国内版|国内|印度版|印度|INDIA版|欧版|国外版|国外|香港|俄罗斯|解锁版/giu;

export function extractRegionVariant(supplierName: string): string | null {
  return REGION_PATTERNS.find((entry) => entry.pattern.test(supplierName))?.label ?? null;
}

/** Équivalents latins de termes chinois courants dans les noms du fichier fournisseur. */
const CHINESE_TERMS: [RegExp, string][] = [
  [/红米/gu, 'REDMI'],
  [/小米/gu, 'XIAOMI'],
  [/荣耀/gu, 'HONOR'],
  [/华为/gu, 'HUAWEI'],
  [/一加/gu, 'ONEPLUS'],
  [/三星/gu, 'SAMSUNG'],
  [/诺基亚/gu, 'NOKIA'],
  [/传音/gu, ''],
  [/[黒黑]鲨/gu, 'BLACKSHARK'],
  [/红魔/gu, 'REDMAGIC'],
  [/魔术/gu, 'MAGIC'],
  [/畅享/gu, 'ENJOY'],
  [/畅玩/gu, 'PLAY'],
  [/麦芒/gu, 'MAIMANG'],
  [/青春/gu, 'YOUTH'],
];

/** Abréviations de marque utilisées en préfixe par le fournisseur. */
const PREFIXES: [RegExp, string[]][] = [
  [/^SAM(?=[A-Z0-9])/u, ['SAMSUNG', 'GALAXY', 'SAMSUNGGALAXY', '']],
  [/^IP(?=[0-9XS])/u, ['IPHONE', 'APPLEIPHONE']],
  [/^OP(?=[A-Z0-9])/u, ['OPPO', '']],
  [/^VO(?=[A-Z0-9])/u, ['VIVO', '']],
  [/^RM(?=[A-Z0-9])/u, ['REDMI', '']],
  [/^NK(?=[A-Z0-9])/u, ['NOKIA', '']],
  [/^HW(?=[A-Z0-9])/u, ['HUAWEI', '']],
  [/^INF(?=[A-Z0-9])/u, ['INFINIX', '']],
  [/^MI(?=POCO)/u, ['XIAOMI', '']],
];

const BRAND_WORDS: Record<string, string[]> = {
  Apple: ['APPLE', 'IPHONE'],
  Samsung: ['SAMSUNG', 'GALAXY', 'SAMSUNGGALAXY'],
  Xiaomi: ['XIAOMI', 'MI'],
  Redmi: ['REDMI', 'XIAOMIREDMI'],
  POCO: ['POCO', 'XIAOMIPOCO'],
  OPPO: ['OPPO'],
  realme: ['REALME'],
  OnePlus: ['ONEPLUS'],
  vivo: ['VIVO'],
  iQOO: ['IQOO', 'VIVOIQOO'],
  Huawei: ['HUAWEI'],
  Honor: ['HONOR'],
  Motorola: ['MOTOROLA', 'MOTO'],
  Google: ['GOOGLE'],
  Nokia: ['NOKIA'],
  Infinix: ['INFINIX'],
  Tecno: ['TECNO'],
  ZTE: ['ZTE'],
  TCL: ['TCL'],
  Asus: ['ASUS'],
  'Nubia / Red Magic': ['NUBIA', 'REDMAGIC'],
  LG: ['LG'],
  Wiko: ['WIKO'],
};

/** Génère les clés de recherche compactes d'un modèle (séparées par des espaces). */
export function buildSearchText(supplierName: string, brandName: string | null): string {
  const keys = new Set<string>();
  const base = compactSearchKey(supplierName);
  keys.add(base);

  let latin = base;
  for (const [pattern, replacement] of CHINESE_TERMS) latin = latin.replace(pattern, replacement);
  const withoutRegion = latin.replace(REGION_STRIP, '');
  // Nom affiché (caractères latins, « Vitality », « Ultra »…) : la saisie de ce nom doit le trouver.
  const displayed = compactSearchKey(latinName(supplierName));
  const cores = new Set([latin, withoutRegion, displayed]);

  for (const core of [...cores]) {
    for (const [pattern, expansions] of PREFIXES) {
      if (pattern.test(core)) {
        const rest = core.replace(pattern, '');
        for (const expansion of expansions) cores.add(`${expansion}${rest}`);
        // iPhone : « IP 9G » → « IPHONE9 » (G = génération ; exemple fictif).
        if (expansions.includes('IPHONE') && /^[0-9]+G$/.test(rest)) cores.add(`IPHONE${rest.slice(0, -1)}`);
      }
    }
  }

  const brandWords = brandName ? (BRAND_WORDS[brandName] ?? [compactSearchKey(brandName)]) : [];
  // Nom sans le préfixe de marque (« VIVOQ9 » → « Q9 », exemple fictif) pour qu'une saisie courte trouve le modèle exact.
  for (const core of [...cores]) {
    for (const word of brandWords) {
      if (core.startsWith(word) && core.length > word.length + 1) cores.add(core.slice(word.length));
    }
  }
  for (const core of cores) {
    if (!core) continue;
    keys.add(core);
    for (const word of brandWords) {
      if (!core.startsWith(word)) keys.add(`${word}${core}`);
    }
  }
  return [...keys].filter(Boolean).join(' ');
}
