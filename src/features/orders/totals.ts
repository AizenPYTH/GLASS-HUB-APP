/**
 * Total d'un panier : n'additionne que les prix connus et signale les références sans prix.
 * `none` : aucune référence n'a de prix d'achat (SNOWOLF communique le montant à part) ; on
 * affiche alors « À confirmer » plutôt qu'un total de 0 €.
 */
export function cartTotals(
  items: readonly { quantity: number; unitPriceCents: number | null | undefined }[],
) {
  let total = 0;
  let unpriced = 0;
  let units = 0;
  for (const item of items) {
    units += item.quantity;
    if (item.unitPriceCents === null || item.unitPriceCents === undefined) unpriced += 1;
    else total += item.unitPriceCents * item.quantity;
  }
  return {
    total,
    unpriced,
    units,
    complete: unpriced === 0,
    none: items.length > 0 && unpriced === items.length,
  };
}
