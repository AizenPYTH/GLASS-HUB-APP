/** Total d'un panier : n'additionne que les prix connus et signale les références sans prix. */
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
  return { total, unpriced, units, complete: unpriced === 0 };
}
