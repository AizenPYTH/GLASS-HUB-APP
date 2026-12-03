import { CASE_CAPACITY, fillQuantity } from '@/features/stock/capacity';

import { suggestedQuantity } from '../suggest';

describe('quantités à commander (10 vitres par case)', () => {
  it('remplit la case quand aucune cible n’est fixée', () => {
    expect(CASE_CAPACITY).toBe(10);
    expect(suggestedQuantity({ quantity: 3, alertThreshold: 2, targetQuantity: null })).toBe(7);
    expect(fillQuantity(0)).toBe(10);
    expect(fillQuantity(10)).toBe(1);
  });

  it('respecte la cible fixée sans jamais dépasser la capacité', () => {
    expect(suggestedQuantity({ quantity: 3, alertThreshold: 2, targetQuantity: 8 })).toBe(5);
    expect(suggestedQuantity({ quantity: 0, alertThreshold: 2, targetQuantity: 40 })).toBe(10);
    expect(suggestedQuantity({ quantity: 9, alertThreshold: 2, targetQuantity: 8 })).toBe(1);
  });
});
