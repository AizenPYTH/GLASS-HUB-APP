/**
 * Noms du fichier fournisseur écrits en partie en chinois (« 红米A2 », « K70至尊版 ») → noms en
 * caractères latins pour l'affichage (« Redmi A2 », « K70 Ultra »). Le nom d'origine reste
 * enregistré tel quel (`supplier_name`, `supplier_main_model`) : rien n'est perdu.
 *
 * Les mentions de version régionale (国内版, 印度版…) sont retirées du nom : elles sont déjà
 * affichées à part (« Version Chine », « Version Inde »).
 */

const CJK = /[　-〿㐀-鿿豈-﫿]/u;

/** Marques et gammes (les plus longues d'abord). */
const NAMES: readonly [RegExp, string][] = [
  [/华为畅享/gu, 'Huawei Enjoy'],
  [/荣耀畅玩/gu, 'Honor Play'],
  [/红米/gu, 'Redmi'],
  [/小米/gu, 'Xiaomi'],
  [/荣耀/gu, 'Honor'],
  [/华为/gu, 'Huawei'],
  [/一加/gu, 'OnePlus'],
  [/三星/gu, 'Samsung'],
  [/诺基亚/gu, 'Nokia'],
  [/传音/gu, 'Infinix'],
  [/[黒黑]鲨/gu, 'Black Shark'],
  [/红魔/gu, 'Red Magic'],
  [/魔术/gu, 'Magic'],
  [/畅享/gu, 'Enjoy'],
  [/畅玩/gu, 'Play'],
  [/麦芒/gu, 'Maimang'],
  [/雷鸟/gu, 'FFalcon'],
  // Éditions
  [/游戏增强版|电竞版/gu, 'Gaming'],
  [/赛车版/gu, 'Racing'],
  [/至尊版/gu, 'Ultra'],
  [/大师版/gu, 'Master Edition'],
  [/探索版/gu, 'Explorer'],
  [/变焦版/gu, 'Zoom'],
  [/活力版/gu, 'Vitality'],
  [/青春版|青春/gu, 'Youth'],
  [/前置指纹/gu, 'empreinte avant'],
  [/骁龙/gu, 'Snapdragon'],
  // Mentions des références (verres)
  [/一体防尘/gu, 'anti-poussière'],
  [/(\d+)\s*厚胶/gu, 'colle épaisse $1'],
  [/厚胶/gu, 'colle épaisse'],
  [/不用编号/gu, 'Sans numéro'],
];

/** Versions régionales : affichées à part, retirées du nom. */
const REGIONS =
  /国际版|国际|国内版|国内|印度版|印度|(?<=INDIA)版|欧版|国外版|国外|香港|俄罗斯|解锁版/giu;

export function hasChinese(value: string | null | undefined): boolean {
  return !!value && CJK.test(value);
}

/** Nom affichable en caractères latins (inchangé s'il ne contient pas de chinois). */
export function latinName(value: string): string;
export function latinName(value: string | null | undefined): string | null;
export function latinName(value: string | null | undefined): string | null {
  if (value == null) return null;
  if (!hasChinese(value) && !/[（）]/u.test(value)) return value;
  let out = value.replace(/（/gu, '(').replace(/）/gu, ')').replace(/　/gu, ' ');
  // Taille d'écran : « 6.1寸 » → « 6.1″ ».
  out = out.replace(/(\d+(?:\.\d+)?)\s*寸/gu, '$1″').replace(/寸/gu, '″');
  out = out.replace(REGIONS, ' ');
  for (const [pattern, latin] of NAMES) out = out.replace(pattern, ` ${latin} `);
  // Mot inconnu restant : retiré plutôt qu'affiché en chinois (le nom d'origine reste enregistré).
  out = out.replace(new RegExp(CJK.source, 'gu'), ' ');
  return out
    .replace(/\(\s*(INDIA)?\s*\)/giu, ' ')
    .replace(/\(\s+/gu, '(')
    .replace(/\s+\)/gu, ')')
    .replace(/(\S)\(/gu, '$1 (')
    .replace(/\s+/gu, ' ')
    .trim();
}

/** Version régionale affichée (« Version « 解锁版 » (à confirmer) » des anciens imports). */
export function latinRegion(value: string | null | undefined): string | null {
  if (!value) return null;
  if (/解锁版/u.test(value)) return 'Débloquée (à confirmer)';
  return hasChinese(value) ? latinName(value) || null : value;
}
