/**
 * Résumé des ventes (pur, testable) : ventes par jour sur 7 jours, ventes du jour, chiffre
 * d'affaires et cases les plus vendues. Une vente annulée (« Annuler » après « Vendu ») est une
 * remise en stock au motif « Vente annulée » : elle est déduite.
 */
export type SaleMovement = {
  movement_type: string;
  quantity_delta: number;
  reason: string | null;
  performed_at: string;
  product_id: string;
};

const UNDO_REASON = 'Vente annulée';
const DAY_LETTERS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

function dayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

/** Ventes nettes d'un mouvement : +n pour une vente, −n pour une vente annulée, 0 sinon. */
export function soldUnits(
  movement: Pick<SaleMovement, 'movement_type' | 'quantity_delta' | 'reason'>,
) {
  if (movement.movement_type === 'sale') return -movement.quantity_delta;
  if (movement.movement_type === 'manual_in' && movement.reason === UNDO_REASON)
    return -movement.quantity_delta;
  return 0;
}

export function summarizeSales(
  movements: readonly SaleMovement[],
  prices: ReadonlyMap<string, number>,
  now = new Date(),
) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index));
    return { key: dayKey(date), label: DAY_LETTERS[date.getDay()]!, date, count: 0 };
  });
  const byDay = new Map(days.map((day) => [day.key, day]));
  const byProduct = new Map<string, number>();
  const todayKey = dayKey(now);
  let todayRevenue = 0;
  let todayMissingPrice = 0;

  for (const movement of movements) {
    const units = soldUnits(movement);
    if (!units) continue;
    const key = dayKey(new Date(movement.performed_at));
    const day = byDay.get(key);
    if (!day) continue;
    day.count += units;
    byProduct.set(movement.product_id, (byProduct.get(movement.product_id) ?? 0) + units);
    if (key === todayKey) {
      const price = prices.get(movement.product_id);
      if (price === undefined) todayMissingPrice += units;
      else todayRevenue += units * price;
    }
  }

  const top = [...byProduct.entries()]
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([productId, count]) => ({ productId, count }));

  return {
    days: days.map((day) => ({ ...day, count: Math.max(0, day.count) })),
    today: Math.max(0, days[6]!.count),
    todayRevenueCents: todayRevenue,
    /** Ventes du jour sans prix de boutique : le chiffre d'affaires est alors incomplet. */
    todayMissingPrice,
    top,
  };
}
