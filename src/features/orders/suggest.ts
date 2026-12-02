import type { StockLine } from '@/features/stock/api';

/** Quantité de réassort proposée : jusqu'à la cible, sinon deux fois le seuil d'alerte. */
export function suggestedQuantity(
  line: Pick<StockLine, 'quantity' | 'alertThreshold' | 'targetQuantity'>,
) {
  const goal = line.targetQuantity ?? Math.max(line.alertThreshold * 2, line.alertThreshold + 1);
  return Math.max(goal - line.quantity, 1);
}
