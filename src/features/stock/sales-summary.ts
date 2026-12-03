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
  /** Modèle cherché puis vendu (null : vente faite directement depuis le présentoir). */
  model?: string | null;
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
  // « Les plus vendues » : par modèle vendu quand il est connu, sinon par case.
  const byModel = new Map<string, { productId: string; model: string | null; count: number }>();
  const lastKeyByProduct = new Map<string, string>();
  const todayKey = dayKey(now);
  let todayRevenue = 0;
  let todayMissingPrice = 0;

  // Ordre chronologique : une vente annulée se déduit de la dernière vente de la même case.
  const chronological = [...movements].sort(
    (a, b) => new Date(a.performed_at).getTime() - new Date(b.performed_at).getTime(),
  );
  for (const movement of chronological) {
    const units = soldUnits(movement);
    if (!units) continue;
    const key = dayKey(new Date(movement.performed_at));
    const day = byDay.get(key);
    if (!day) continue;
    day.count += units;
    const topKey =
      units > 0
        ? movement.model
          ? `${movement.product_id}|${movement.model}`
          : movement.product_id
        : (lastKeyByProduct.get(movement.product_id) ?? movement.product_id);
    if (units > 0) lastKeyByProduct.set(movement.product_id, topKey);
    const entry = byModel.get(topKey) ?? {
      productId: movement.product_id,
      model: units > 0 ? (movement.model ?? null) : null,
      count: 0,
    };
    entry.count += units;
    byModel.set(topKey, entry);
    if (key === todayKey) {
      const price = prices.get(movement.product_id);
      if (price === undefined) todayMissingPrice += units;
      else todayRevenue += units * price;
    }
  }

  const top = [...byModel.values()]
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  return {
    days: days.map((day) => ({ ...day, count: Math.max(0, day.count) })),
    today: Math.max(0, days[6]!.count),
    todayRevenueCents: todayRevenue,
    /** Ventes du jour sans prix de boutique : le chiffre d'affaires est alors incomplet. */
    todayMissingPrice,
    top,
  };
}
