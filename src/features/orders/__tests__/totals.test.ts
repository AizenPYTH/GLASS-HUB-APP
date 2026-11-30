import { cartTotals } from '../totals';

describe('cartTotals', () => {
  it('additionne prix × quantité', () => {
    expect(
      cartTotals([
        { quantity: 2, unitPriceCents: 300 },
        { quantity: 1, unitPriceCents: 450 },
      ]),
    ).toEqual({
      total: 1050,
      unpriced: 0,
      units: 3,
      complete: true,
    });
  });

  it('n’invente jamais de prix : les références sans prix sont comptées à part', () => {
    const totals = cartTotals([
      { quantity: 2, unitPriceCents: 300 },
      { quantity: 5, unitPriceCents: null },
    ]);
    expect(totals).toEqual({ total: 600, unpriced: 1, units: 7, complete: false });
  });

  it('panier vide', () => {
    expect(cartTotals([])).toEqual({ total: 0, unpriced: 0, units: 0, complete: true });
  });
});
