import type { StockLine } from '@/features/stock/api';
import { CASE_CAPACITY } from '@/features/stock/capacity';

/** Quantité de réassort proposée : jusqu'à la cible, sinon la case pleine (10 vitres au plus). */
export function suggestedQuantity(
  line: Pick<StockLine, 'quantity' | 'alertThreshold' | 'targetQuantity'>,
) {
  const goal = Math.min(line.targetQuantity ?? CASE_CAPACITY, CASE_CAPACITY);
  return Math.max(goal - line.quantity, 1);
}
