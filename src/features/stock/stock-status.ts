import type { BadgeTone } from '@/ui';

export type StockStatus = 'unknown' | 'out' | 'low' | 'ok';

export function getStockStatus(
  quantity: number | null | undefined,
  alertThreshold: number | null | undefined,
): StockStatus {
  if (quantity === null || quantity === undefined) return 'unknown';
  if (quantity <= 0) return 'out';
  if (quantity <= (alertThreshold ?? 0)) return 'low';
  return 'ok';
}

export const stockStatusTone: Record<StockStatus, BadgeTone> = {
  unknown: 'neutral',
  out: 'danger',
  low: 'warning',
  ok: 'success',
};

export function stockStatusLabel(status: StockStatus, quantity?: number | null): string {
  switch (status) {
    case 'out':
      return 'Rupture';
    case 'low':
      return `Stock faible · ${quantity}`;
    case 'ok':
      return `En stock · ${quantity}`;
    default:
      return 'Stock inconnu';
  }
}
