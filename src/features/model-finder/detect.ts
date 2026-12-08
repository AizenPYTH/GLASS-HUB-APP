/**
 * Détection du modèle de téléphone depuis un navigateur web.
 *
 * Utilisé par la page web que le client ouvre en scannant le QR du vendeur (site-modele/) :
 * ce fichier est autonome (aucun import) car il est recopié tel quel dans cette page par
 * scripts/build/model-page.mjs.
 *
 *   • Android : le navigateur donne le code fabricant (ex. « SM-A546B ») → nom commercial ;
 *   • iPhone : Safari ne donne jamais le modèle exact, seulement la taille d'écran → liste des
 *     iPhone de même taille (le client confirme le sien) ;
 *   • sinon : le client saisit le nom lu dans les réglages de son téléphone.
 *
 * Uniquement des noms commerciaux publics (aucune donnée propre au fournisseur).
 */

export type DetectedPlatform = 'ios' | 'android' | 'other';

export type BrowserInfo = {
  userAgent: string;
  /** `navigator.userAgentData.getHighEntropyValues(['model']).model` (Chrome, Samsung Internet). */
  hintModel?: string | null;
  screenWidth: number;
  screenHeight: number;
  pixelRatio: number;
  maxTouchPoints: number;
};

export type Detection = {
  platform: DetectedPlatform;
  brand: string | null;
  /** Code fabricant brut (Android), ex. « SM-A546B ». */
  modelCode: string | null;
  /** Nom commercial sûr, ex. « Galaxy A54 5G ». Null s'il reste plusieurs possibilités. */
  modelName: string | null;
  /** Modèles possibles (iPhone de même taille d'écran), du plus récent au plus ancien. */
  candidates: string[];
  isTablet: boolean;
};

// ─── Samsung : « SM-A546B » → lettre + 3 chiffres → nom commercial ─────────
const SAMSUNG = Object.fromEntries(
  (
    'A015:A01,A013:A01 Core,A022:A02,A025:A02s,A032:A03 Core,A035:A03,A037:A03s,A042:A04e,' +
    'A045:A04,A047:A04s,A055:A05,A057:A05s,A065:A06,A075:A07,A102:A10e,A105:A10,A107:A10s,' +
    'A115:A11,A125:A12,A127:A12,A135:A13,A137:A13,A136:A13 5G,A145:A14,A146:A14 5G,A155:A15,' +
    'A156:A15 5G,A165:A16,A166:A16 5G,A175:A17,A176:A17 5G,A202:A20e,A205:A20,A207:A20s,' +
    'A215:A21,A217:A21s,A225:A22,A226:A22 5G,A235:A23,A236:A23 5G,A245:A24,A256:A25 5G,' +
    'A266:A26 5G,A305:A30,A307:A30s,A315:A31,A325:A32,A326:A32 5G,A336:A33 5G,A346:A34 5G,' +
    'A356:A35 5G,A366:A36 5G,A405:A40,A415:A41,A426:A42 5G,A505:A50,A507:A50s,A515:A51,' +
    'A516:A51 5G,A525:A52,A526:A52 5G,A528:A52s 5G,A536:A53 5G,A546:A54 5G,A556:A55 5G,' +
    'A566:A56 5G,A705:A70,A707:A70s,A715:A71,A716:A71 5G,A725:A72,A736:A73 5G,A805:A80,' +
    'A320:A3 (2017),A520:A5 (2017),A530:A8 (2018),A600:A6 (2018),A605:A6+ (2018),' +
    'A730:A8+ (2018),A750:A7 (2018),A920:A9 (2018),' +
    'G930:S7,G935:S7 edge,G950:S8,G955:S8+,G960:S9,G965:S9+,G970:S10e,G973:S10,G975:S10+,' +
    'G977:S10 5G,G770:S10 Lite,G980:S20,G981:S20 5G,G985:S20+,G986:S20+ 5G,G988:S20 Ultra,' +
    'G780:S20 FE,G781:S20 FE 5G,G990:S21 FE,G991:S21,G996:S21+,G998:S21 Ultra,S901:S22,' +
    'S906:S22+,S908:S22 Ultra,S911:S23,S916:S23+,S918:S23 Ultra,S711:S23 FE,S921:S24,' +
    'S926:S24+,S928:S24 Ultra,S721:S24 FE,S931:S25,S936:S25+,S938:S25 Ultra,S937:S25 Edge,' +
    'S731:S25 FE,N950:Note8,N960:Note9,N970:Note10,N975:Note10+,N976:Note10+ 5G,' +
    'N770:Note10 Lite,N980:Note20,N981:Note20 5G,N985:Note20 Ultra,N986:Note20 Ultra 5G,' +
    'F700:Z Flip,F707:Z Flip 5G,F711:Z Flip3,F721:Z Flip4,F731:Z Flip5,F741:Z Flip6,' +
    'F766:Z Flip7,F761:Z Flip7 FE,F900:Fold,F916:Z Fold2,F926:Z Fold3,F936:Z Fold4,' +
    'F946:Z Fold5,F956:Z Fold6,F966:Z Fold7,M115:M11,M127:M12,M135:M13,M215:M21,M236:M23,' +
    'M315:M31,M336:M33,M515:M51,M526:M52,M536:M53,G715:Xcover Pro,G525:Xcover 5,' +
    'G736:Xcover6 Pro,G556:Xcover7'
  )
    .split(',')
    .map((entry) => entry.split(':') as [string, string]),
);

// ─── Huawei : « VOG-L29 » → 3 lettres → nom commercial ────────────────────
const HUAWEI: Record<string, string> = {
  ELE: 'P30',
  VOG: 'P30 Pro',
  MAR: 'P30 lite',
  EML: 'P20',
  CLT: 'P20 Pro',
  ANE: 'P20 lite',
  POT: 'P smart 2019',
};

// ─── iPhone : taille d'écran (points CSS, portrait) @ densité → modèles ────
// [nom, écran, version d'iOS livrée]. Du plus récent au plus ancien.
const IPHONES: [string, string, number][] = [
  ['iPhone 17 Pro Max', '440x956@3', 26],
  ['iPhone 16 Pro Max', '440x956@3', 18],
  ['iPhone Air', '420x912@3', 26],
  ['iPhone 17 Pro', '402x874@3', 26],
  ['iPhone 17', '402x874@3', 26],
  ['iPhone 16 Pro', '402x874@3', 18],
  ['iPhone 16 Plus', '430x932@3', 18],
  ['iPhone 15 Pro Max', '430x932@3', 17],
  ['iPhone 15 Plus', '430x932@3', 17],
  ['iPhone 14 Pro Max', '430x932@3', 16],
  ['iPhone 16', '393x852@3', 18],
  ['iPhone 15 Pro', '393x852@3', 17],
  ['iPhone 15', '393x852@3', 17],
  ['iPhone 14 Pro', '393x852@3', 16],
  ['iPhone 16e', '390x844@3', 18],
  ['iPhone 14', '390x844@3', 16],
  ['iPhone 13 Pro', '390x844@3', 15],
  ['iPhone 13', '390x844@3', 15],
  ['iPhone 12 Pro', '390x844@3', 14],
  ['iPhone 12', '390x844@3', 14],
  ['iPhone 14 Plus', '428x926@3', 16],
  ['iPhone 13 Pro Max', '428x926@3', 15],
  ['iPhone 12 Pro Max', '428x926@3', 14],
  ['iPhone 13 mini', '375x812@3', 15],
  ['iPhone 12 mini', '375x812@3', 14],
  ['iPhone 11 Pro', '375x812@3', 13],
  ['iPhone XS', '375x812@3', 12],
  ['iPhone X', '375x812@3', 11],
  ['iPhone 11 Pro Max', '414x896@3', 13],
  ['iPhone XS Max', '414x896@3', 12],
  ['iPhone 11', '414x896@2', 13],
  ['iPhone XR', '414x896@2', 12],
  ['iPhone SE (3e génération)', '375x667@2', 15],
  ['iPhone SE (2e génération)', '375x667@2', 13],
  ['iPhone 8', '375x667@2', 11],
  ['iPhone 7', '375x667@2', 10],
  ['iPhone 6s', '375x667@2', 9],
  ['iPhone 8 Plus', '414x736@3', 11],
  ['iPhone 7 Plus', '414x736@3', 10],
  ['iPhone 6s Plus', '414x736@3', 9],
  ['iPhone SE (1re génération)', '320x568@2', 9],
];

// ─── Affichage agrandi (Réglages › Luminosité et affichage › Affichage) ─────
// L'iPhone annonce alors l'écran d'un modèle plus petit : un grand iPhone récent peut se
// présenter comme un « XS Max » (414 × 896). Ces modèles sont ajoutés aux propositions.
// Liste volontairement large : un choix en trop coûte moins qu'un modèle absent.
const ZOOMED: Record<string, string[]> = {
  '414x896@3': [
    'iPhone 17 Pro Max',
    'iPhone 16 Pro Max',
    'iPhone Air',
    'iPhone 16 Plus',
    'iPhone 15 Pro Max',
    'iPhone 15 Plus',
    'iPhone 14 Pro Max',
    'iPhone 14 Plus',
    'iPhone 13 Pro Max',
    'iPhone 12 Pro Max',
  ],
  '375x812@3': [
    'iPhone 17 Pro',
    'iPhone 17',
    'iPhone Air',
    'iPhone 16 Pro',
    'iPhone 16 Plus',
    'iPhone 15 Pro Max',
    'iPhone 15 Plus',
    'iPhone 14 Pro Max',
    'iPhone 14 Plus',
    'iPhone 13 Pro Max',
    'iPhone 12 Pro Max',
    'iPhone 11 Pro Max',
    'iPhone XS Max',
  ],
  '320x693@3': [
    'iPhone 16',
    'iPhone 16e',
    'iPhone 15 Pro',
    'iPhone 15',
    'iPhone 14 Pro',
    'iPhone 14',
    'iPhone 13 Pro',
    'iPhone 13',
    'iPhone 13 mini',
    'iPhone 12 Pro',
    'iPhone 12',
    'iPhone 12 mini',
    'iPhone 11 Pro',
    'iPhone XS',
    'iPhone X',
  ],
  '375x812@2': ['iPhone 11', 'iPhone XR'],
  '375x667@3': ['iPhone 8 Plus', 'iPhone 7 Plus', 'iPhone 6s Plus'],
  '320x568@2': [
    'iPhone SE (3e génération)',
    'iPhone SE (2e génération)',
    'iPhone 8',
    'iPhone 7',
    'iPhone 6s',
  ],
};

/** iPhone possibles d'après l'écran (affichage standard ou agrandi), du plus récent au plus
 *  ancien. La version d'iOS n'écarte des modèles que si elle est < 18 (Safari 26 et suivants
 *  annoncent une version figée). */
export function iphoneCandidates(
  width: number,
  height: number,
  pixelRatio: number,
  iosMajor: number | null = null,
): string[] {
  const key = `${Math.round(Math.min(width, height))}x${Math.round(Math.max(width, height))}@${Math.round(pixelRatio)}`;
  const zoomed = ZOOMED[key] ?? [];
  const possible = IPHONES.filter(([name, screen]) => screen === key || zoomed.includes(name))
    // Du plus récent au plus ancien (version d'iOS de sortie), ordre du tableau sinon.
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => b.entry[2] - a.entry[2] || a.index - b.index)
    .map(({ entry }) => entry);
  const filtered =
    iosMajor !== null && iosMajor < 18
      ? possible.filter(([, , minimum]) => minimum <= iosMajor)
      : possible;
  return (filtered.length > 0 ? filtered : possible).map(([name]) => name);
}

/** Nom commercial d'un code fabricant Android (null si inconnu). */
export function androidModelName(code: string): { brand: string | null; name: string | null } {
  const value = code.trim();
  const samsung = /^SM-([A-Z]\d{3})/i.exec(value);
  if (samsung?.[1]) {
    const name = SAMSUNG[samsung[1].toUpperCase()];
    return { brand: 'Samsung', name: name ? `Galaxy ${name}` : null };
  }
  const huawei = /^([A-Z]{3})-[A-Z]{1,3}\d/.exec(value);
  if (huawei?.[1] && HUAWEI[huawei[1]]) return { brand: 'Huawei', name: HUAWEI[huawei[1]] ?? null };
  // Certains fabricants donnent directement le nom commercial (« Pixel 8 », « moto g54 5G »…).
  if (/[a-z]/.test(value) || / /.test(value)) {
    const brand = /^pixel/i.test(value)
      ? 'Google'
      : /^(moto|motorola)/i.test(value)
        ? 'Motorola'
        : /(redmi|poco|^mi\s|xiaomi)/i.test(value)
          ? 'Xiaomi'
          : /^galaxy/i.test(value)
            ? 'Samsung'
            : /^nokia/i.test(value)
              ? 'Nokia'
              : /^oneplus/i.test(value)
                ? 'OnePlus'
                : null;
    return { brand, name: value.slice(0, 60) };
  }
  return { brand: null, name: null };
}

/** Code fabricant lu dans l'identifiant du navigateur (anciens navigateurs, Samsung Internet). */
export function modelFromUserAgent(userAgent: string): string | null {
  const samsung = /\b(SM-[A-Z]\d{3}[A-Z0-9]*)\b/.exec(userAgent);
  if (samsung?.[1]) return samsung[1];
  const android = /Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?\)/.exec(userAgent);
  const model = android?.[1]?.trim();
  // Navigateurs récents : identifiant réduit (« Android 10; K ») sans modèle.
  if (!model || model === 'K' || /^(wv|Mobile|Linux|U)$/i.test(model)) return null;
  return model;
}

export function detectDevice(info: BrowserInfo): Detection {
  const ua = info.userAgent;
  const iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && info.maxTouchPoints > 1);
  if (/iPhone|iPod/.test(ua) || iPad) {
    const ios = /OS (\d+)[_.]\d/.exec(ua);
    const candidates = iPad
      ? []
      : iphoneCandidates(
          info.screenWidth,
          info.screenHeight,
          info.pixelRatio,
          ios?.[1] ? Number(ios[1]) : null,
        );
    return {
      platform: 'ios',
      brand: 'Apple',
      modelCode: null,
      modelName: candidates.length === 1 ? (candidates[0] ?? null) : null,
      candidates,
      isTablet: iPad,
    };
  }
  if (/Android/i.test(ua)) {
    const hint = info.hintModel?.trim() || null;
    const code = hint || modelFromUserAgent(ua);
    const known = code ? androidModelName(code) : { brand: null, name: null };
    return {
      platform: 'android',
      brand: known.brand,
      modelCode: code,
      modelName: known.name,
      candidates: [],
      isTablet: !/Mobile/.test(ua) || (!!code && /^SM-[TX]/i.test(code)),
    };
  }
  return {
    platform: 'other',
    brand: null,
    modelCode: null,
    modelName: null,
    candidates: [],
    isTablet: false,
  };
}

/** Texte à chercher dans le catalogue : sans marque, réseau ni génération entre parenthèses. */
export function searchQueryFor(name: string): string {
  return name
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^(samsung|apple|huawei|google|xiaomi|motorola)\s+/i, '')
    .replace(/\s+(5G|4G|LTE)$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Nom affiché : marque + modèle, sans répéter la marque. */
export function displayName(brand: string | null, name: string): string {
  if (!brand || brand === 'Apple' || name.toLowerCase().startsWith(brand.toLowerCase()))
    return name;
  return `${brand} ${name}`;
}
