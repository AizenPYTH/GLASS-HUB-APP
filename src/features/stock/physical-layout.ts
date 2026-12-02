/**
 * Disposition PHYSIQUE du présentoir GlassHub 76 (code de plan « GH76-V1 »), relevée sur photo
 * du présentoir réel : 17 emplacements de large × 5 rangées.
 *
 * - Rangée 1 : les iPhone. Les étiquettes du présentoir ne portent pas de numéro AI ; les
 *   15 premières correspondent aux références AI-01 à AI-15 (vérifié avec les modèles compatibles
 *   du catalogue), puis « 17AIR » (référence sans numéro du catalogue) et « 18DUO » (aucune
 *   référence dans le catalogue actuel).
 * - Rangées 2 à 5 : étiquettes Ai16 à Ai76. Les numéros 41, 47 et 48 n'existent pas sur le
 *   présentoir : on passe de Ai40 à Ai42, puis de Ai46 à Ai49. Aucun emplacement ne leur est donné.
 * - Rangée 5 : après Ai76, emplacements vides étiquetés Ai77 à Ai82, puis 4 emplacements vides
 *   dont l'étiquette n'est pas lisible sur la photo.
 *
 * Les cases restent reliées aux références par leur numéro (case n ↔ AI-n), comme en base : seule
 * la représentation change. Aucune donnée de la base n'est modifiée.
 */

export type PhysicalCell =
  /** Référence numérotée du catalogue (case n ↔ AI-n). */
  | { kind: 'slot'; slotNumber: number; label: string }
  /** Référence du catalogue sans numéro AI (iPhone 17 Air). */
  | { kind: 'unnumbered'; label: string }
  /** Étiquette présente sur le présentoir, sans référence dans le catalogue. */
  | { kind: 'unlisted'; label: string }
  /** Emplacement vide (étiquette lisible ou non). */
  | { kind: 'empty'; label: string | null };

export type PhysicalLayout = {
  code: string;
  columns: number;
  rows: PhysicalCell[][];
};

/** Étiquettes de la rangée iPhone, telles qu'imprimées sous les cases (AI-01 à AI-15). */
const IPHONE_ROW_LABELS = [
  'IP6/7/8',
  'IP6P 7P/8P',
  'IP11PRO XS',
  'IP11XR',
  'IP11PM XSM',
  'IP12 12PRO',
  'IP12PM',
  'IP14 13PRO/13',
  'IP14PL 13PM',
  '14PRO 15/16',
  'IP14PM 15PL/16PL',
  '16PRO/17/17PRO 18/18PRO',
  '16PM/17PM 18PM',
  '15PRO',
  '15PM',
] as const;

const slot = (n: number): PhysicalCell => ({ kind: 'slot', slotNumber: n, label: `Ai${n}` });
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);

const GH76_V1: PhysicalLayout = {
  code: 'GH76-V1',
  columns: 17,
  rows: [
    [
      ...IPHONE_ROW_LABELS.map((label, index): PhysicalCell => ({
        kind: 'slot',
        slotNumber: index + 1,
        label,
      })),
      { kind: 'unnumbered', label: '17AIR' },
      { kind: 'unlisted', label: '18DUO' },
    ],
    range(16, 32).map(slot),
    [...range(33, 40), ...range(42, 46), ...range(49, 52)].map(slot),
    range(53, 69).map(slot),
    [
      ...range(70, 76).map(slot),
      ...range(77, 82).map((n): PhysicalCell => ({ kind: 'empty', label: `Ai${n}` })),
      ...range(1, 4).map((): PhysicalCell => ({ kind: 'empty', label: null })),
    ],
  ],
};

const layouts: Record<string, PhysicalLayout> = { [GH76_V1.code]: GH76_V1 };

/** Disposition physique connue pour un code de plan (sinon : grille simple issue de la base). */
export function physicalLayoutFor(code: string | null | undefined): PhysicalLayout | null {
  return code ? (layouts[code] ?? null) : null;
}

const positions = new Map<number, { row: number; column: number; label: string }>();
GH76_V1.rows.forEach((cells, rowIndex) =>
  cells.forEach((cell, columnIndex) => {
    if (cell.kind === 'slot') {
      positions.set(cell.slotNumber, {
        row: rowIndex + 1,
        column: columnIndex + 1,
        label: cell.label,
      });
    }
  }),
);

/** Emplacement d'une case sur le présentoir : rangée (1 = haut), colonne et étiquette imprimée. */
export function slotPosition(slotNumber: number | null | undefined) {
  return slotNumber ? (positions.get(slotNumber) ?? null) : null;
}

/**
 * Désignation courte d'une case, telle que lue sur le présentoir : « 16 » pour la case Ai16,
 * l'étiquette imprimée pour la rangée iPhone (ex. « IP12PM »), qui ne porte pas de numéro.
 */
export function slotLabel(slotNumber: number | null | undefined): string {
  if (!slotNumber) return '?';
  const position = positions.get(slotNumber);
  return position && position.row === 1 ? position.label : String(slotNumber);
}

/** « Case 16 », « Case IP12PM » ; « Case à confirmer » si la référence n'a pas de case. */
export function slotTitle(slotNumber: number | null | undefined): string {
  return slotNumber ? `Case ${slotLabel(slotNumber)}` : 'Case à confirmer';
}

/**
 * Nom affiché d'une référence : sur la rangée iPhone, l'étiquette du présentoir (ex. « IP12PM »),
 * jamais un numéro AI ; ailleurs, le code AI (ex. « AI-16 »).
 */
export function displayCode(code: string | null | undefined): string | null {
  const match = code?.match(/^AI-(\d{2})$/);
  const n = match ? Number(match[1]) : 0;
  return n >= 1 && n <= 15 ? slotLabel(n) : (code ?? null);
}
