/** Une case du présentoir contient 10 vitres au plus : base des quantités à commander. */
export const CASE_CAPACITY = 10;

/** Quantité proposée pour remplir la case (au moins 1). */
export function fillQuantity(stock: number): number {
  return Math.max(1, CASE_CAPACITY - Math.max(0, stock));
}
