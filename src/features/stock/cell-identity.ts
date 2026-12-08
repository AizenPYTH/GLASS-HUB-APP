import { latinName } from '@/features/catalog/latin-name';

/**
 * Marque et nom d'une case, lus dans le « modèle principal » de la référence (donnée fournisseur,
 * affichée seulement : rien n'est modifié ni validé). Rangée iPhone : marque Apple, sans nom AI.
 * Quand la marque n'est pas certaine, elle n'est pas affichée.
 */
const PREFIXES: readonly { pattern: RegExp; brand: string; replaceWith?: string }[] = [
  { pattern: /^SAM\s*/i, brand: 'Samsung' },
  { pattern: /^(?:RM|REDMI)\s+/i, brand: 'Redmi' },
  { pattern: /^REDMI(?=\d)/i, brand: 'Redmi' },
  { pattern: /^红米\s*/, brand: 'Redmi' },
  { pattern: /^小米\s*/, brand: 'Xiaomi' },
  { pattern: /^POCO\s*/i, brand: 'POCO' },
  { pattern: /^(?:OP|OPPO)\s+/i, brand: 'OPPO' },
  { pattern: /^(?=RENO)/i, brand: 'OPPO' },
  { pattern: /^VIVO\s*/i, brand: 'vivo' },
  { pattern: /^HUAWEI\s*/i, brand: 'Huawei' },
  { pattern: /^(?=NOVA)/i, brand: 'Huawei' },
  { pattern: /^荣耀\s*/, brand: 'Honor' },
  { pattern: /^畅玩\s*/, brand: 'Honor', replaceWith: 'Play ' },
  { pattern: /^(?=HOT\s)/i, brand: 'Infinix' },
];

/** Nom en caractères latins : chiffres et sigles en majuscules, le reste en casse titre. */
function tidy(name: string): string {
  return latinName(name)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      word.startsWith('(') || /[^\x00-\x7F]/.test(word)
        ? word
        : /\d/.test(word) || word.length <= 2
          ? word.toUpperCase()
          : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .join(' ');
}

export function cellIdentity(
  mainModel: string | null | undefined,
  options: { iphoneRow?: boolean } = {},
): { brand: string | null; name: string | null } {
  if (options.iphoneRow) return { brand: 'Apple', name: null };
  if (!mainModel) return { brand: null, name: null };
  // Annotations entre parenthèses et tailles d'écran (« 6.1寸 ») retirées de l'affichage.
  let rest = mainModel
    .replace(/（[^）]*）|\([^)]*\)/g, ' ')
    .replace(/\d+(?:\.\d+)?寸/g, ' ')
    .trim();
  let brand: string | null = null;
  for (const prefix of PREFIXES) {
    if (prefix.pattern.test(rest)) {
      brand = prefix.brand;
      rest = rest.replace(prefix.pattern, prefix.replaceWith ?? '').trim();
      break;
    }
  }
  const name = tidy(rest);
  return { brand, name: name || null };
}

/**
 * Nom de modèle lisible (affichage seulement ; la recherche utilise les noms d'origine) :
 * « IP 15 PRO MAX » → « iPhone 15 Pro Max », « SAM A54 5G » reste reconnaissable.
 */
/** Abréviations du fournisseur en tête de nom → nom commercial (affichage seulement). */
const MODEL_PREFIXES: Record<string, [RegExp, string]> = {
  Apple: [/^(?:IP|IPHONE)?\s*/i, 'iPhone '],
  Samsung: [/^(?:SAM|SAMSUNG)?\s*(?:GALAXY\s*)?/i, 'Galaxy '],
  Redmi: [/^(?:RM|REDMI|红米)?\s*/i, 'Redmi '],
  Xiaomi: [/^(?:XIAOMI|MI|小米)?\s*/i, 'Xiaomi '],
  OPPO: [/^(?:OPPO|OP(?=\s))?\s*/i, 'OPPO '],
  vivo: [/^(?:VIVO)?\s*/i, 'vivo '],
  Huawei: [/^(?:HUAWEI)?\s*/i, 'Huawei '],
  Honor: [/^(?:HONOR|荣耀)?\s*/i, 'Honor '],
};

export function prettyModelName(name: string, brand?: string | null): string {
  const tidied = tidy(name.trim());
  const rule = brand ? MODEL_PREFIXES[brand] : undefined;
  return rule ? tidied.replace(rule[0], rule[1]).trim() : tidied;
}
