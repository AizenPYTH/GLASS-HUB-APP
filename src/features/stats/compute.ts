/**
 * Statistiques de la boutique (pur, testable) : libellés des périodes, comparaison avec la
 * période précédente, marge et mois proposés pour l'export comptable.
 */
export type StatsBucket = {
  /** Premier jour de la période (AAAA-MM-JJ, heure de Paris). */
  start: string;
  units: number;
  revenue_cents: number;
  /** Vitres vendues sans prix de vente : chiffre d'affaires incomplet. */
  unpriced_units: number;
  cost_cents: number;
  /** Vitres vendues sans prix d'achat SNOWOLF : marge incomplète. */
  uncosted_units: number;
};

export type Period = 'weeks' | 'months';

const MONTHS_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
];
const MONTHS_LONG = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

function parts(start: string) {
  const [year, month, day] = start.split('-').map(Number) as [number, number, number];
  return { year, month, day };
}

/** Étiquette sous une barre : « 14/12 » pour une semaine, « déc. » pour un mois. */
export function bucketLabel(start: string, period: Period): string {
  const { month, day } = parts(start);
  return period === 'weeks'
    ? `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}`
    : MONTHS_SHORT[month - 1]!;
}

/** Nom complet : « semaine du 14 décembre » ou « décembre 2026 ». */
export function bucketTitle(start: string, period: Period): string {
  const { year, month, day } = parts(start);
  return period === 'weeks'
    ? `semaine du ${day} ${MONTHS_LONG[month - 1]}`
    : `${MONTHS_LONG[month - 1]} ${year}`;
}

/** Évolution en % par rapport à la période précédente (null si rien à comparer). */
export function evolution(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** « +12 % », « −8 % », « = » ; vide si rien à comparer. */
export function evolutionLabel(value: number | null): string {
  if (value === null) return '';
  if (value === 0) return '=';
  return `${value > 0 ? '+' : '−'}${Math.abs(value)} %`;
}

/**
 * Marge brute : chiffre d'affaires moins prix d'achat. Seulement si chaque vitre vendue a un prix
 * de vente ET un prix d'achat (sinon le chiffre serait faux) ; `null` quand ce n'est pas le cas.
 */
export function marginOf(bucket: StatsBucket): number | null {
  if (bucket.units <= 0 || bucket.unpriced_units > 0 || bucket.uncosted_units > 0) return null;
  return bucket.revenue_cents - bucket.cost_cents;
}

/** Les `count` derniers mois (le mois en cours d'abord), pour l'export : valeur AAAA-MM-01. */
export function exportMonths(now: Date = new Date(), count = 6) {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`;
    const label = `${MONTHS_LONG[date.getMonth()]!.replace(/^./, (c) => c.toUpperCase())} ${date.getFullYear()}`;
    return { value, label };
  });
}
