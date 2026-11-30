/**
 * Formatage des valeurs affichées (France, français). Aucune valeur n'est inventée :
 * un prix absent est affiché « Prix à définir », jamais 0 €.
 */

const priceFormatter = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const integerFormatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const shortDateFormatter = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const timeFormatter = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export const PRICE_MISSING_LABEL = 'Prix à définir';

/** Montant en centimes → « 12,90 € ». Absent → « Prix à définir ». */
export function formatPrice(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return PRICE_MISSING_LABEL;
  return priceFormatter.format(cents / 100);
}

/** Saisie utilisateur (« 12,9 », « 12.90 », « 12 € ») → centimes ; vide → null ; invalide → undefined. */
export function parsePriceInput(input: string): number | null | undefined {
  const cleaned = input.replace(/[\s\u00a0\u202f\u20ac]/g, '').replace(',', '.');
  if (cleaned === '') return null;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(cleaned)) return undefined;
  return Math.round(Number(cleaned) * 100);
}

/** Centimes → valeur de champ de saisie (« 12,90 »), vide si absent. */
export function priceToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return '';
  return (cents / 100).toFixed(2).replace('.', ',');
}

export function formatCount(value: number): string {
  return integerFormatter.format(value);
}

/** « 1 référence », « 3 références » (le pluriel par défaut ajoute un « s »). */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${formatCount(count)} ${Math.abs(count) >= 2 ? pluralForm : singular}`;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** « 30 nov. 2026 à 14:05 ». */
export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return `${dateFormatter.format(date)} à ${timeFormatter.format(date)}`;
}

export function formatDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return dateFormatter.format(date);
}

/** Date relative lisible au comptoir : « à l’instant », « il y a 5 min », « hier à 14:05 »… */
export function formatRelative(value: string | Date, now: Date = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  if (seconds < 45) return 'à l’instant';
  if (seconds < 3600) return `il y a ${Math.max(1, Math.round(seconds / 60))} min`;
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return `il y a ${Math.round(seconds / 3600)} h`;
  if (days === 1) return `hier à ${timeFormatter.format(date)}`;
  if (days < 7 && days > 1) return `il y a ${days} jours`;
  if (date.getFullYear() === now.getFullYear()) return shortDateFormatter.format(date);
  return dateFormatter.format(date);
}
