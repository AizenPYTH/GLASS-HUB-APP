/**
 * Pilotage SNOWOLF (pur, testable) : boutiques sans vente depuis X jours.
 */
export const INACTIVITY_OPTIONS = [7, 14, 30] as const;
export type InactivityDays = (typeof INACTIVITY_OPTIONS)[number];

const DAY = 24 * 60 * 60 * 1000;

/** Nombre de jours entiers depuis la dernière vente (`null` : aucune vente). */
export function daysSinceSale(lastSaleAt: string | null, now: Date = new Date()): number | null {
  if (!lastSaleAt) return null;
  return Math.max(0, Math.floor((now.getTime() - new Date(lastSaleAt).getTime()) / DAY));
}

/**
 * Boutiques qui n'ont rien vendu depuis `days` jours (ou jamais), la plus ancienne vente
 * d'abord ; les boutiques sans aucune vente sont en tête.
 */
export function inactiveClients<T extends { last_sale_at: string | null }>(
  clients: readonly T[],
  days: number,
  now: Date = new Date(),
): T[] {
  return clients
    .filter((client) => {
      const since = daysSinceSale(client.last_sale_at, now);
      return since === null || since >= days;
    })
    .sort((a, b) => {
      if (!a.last_sale_at) return b.last_sale_at ? -1 : 0;
      if (!b.last_sale_at) return 1;
      return a.last_sale_at.localeCompare(b.last_sale_at);
    });
}

/** « Aucune vente », « Dernière vente il y a 12 jours », « Dernière vente hier ». */
export function inactivityLabel(lastSaleAt: string | null, now: Date = new Date()): string {
  const since = daysSinceSale(lastSaleAt, now);
  if (since === null) return 'Aucune vente';
  if (since === 0) return 'Dernière vente aujourd’hui';
  if (since === 1) return 'Dernière vente hier';
  return `Dernière vente il y a ${since} jours`;
}
