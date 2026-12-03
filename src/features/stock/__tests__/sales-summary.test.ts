import { summarizeSales, type SaleMovement } from '../sales-summary';

const now = new Date(2026, 11, 2, 15, 0); // mercredi 2 décembre 2026
const at = (daysAgo: number, hour = 10) => new Date(2026, 11, 2 - daysAgo, hour, 0).toISOString();
const sale = (productId: string, daysAgo: number, units = 1): SaleMovement => ({
  movement_type: 'sale',
  quantity_delta: -units,
  reason: null,
  performed_at: at(daysAgo),
  product_id: productId,
});

describe('résumé des ventes', () => {
  it('compte les ventes par jour sur 7 jours, aujourd’hui en dernier', () => {
    const summary = summarizeSales(
      [sale('a', 0, 2), sale('b', 1), sale('a', 6), sale('a', 9)],
      new Map(),
      now,
    );
    expect(summary.days.map((d) => d.count)).toEqual([1, 0, 0, 0, 0, 1, 2]);
    expect(summary.days[6]!.label).toBe('M');
    expect(summary.today).toBe(2);
  });

  it('déduit une vente annulée et calcule le chiffre d’affaires du jour', () => {
    const undo: SaleMovement = {
      ...sale('a', 0),
      movement_type: 'manual_in',
      quantity_delta: 1,
      reason: 'Vente annulée',
    };
    const entry: SaleMovement = {
      ...sale('b', 0),
      movement_type: 'manual_in',
      quantity_delta: 5,
      reason: 'Réassort',
    };
    const summary = summarizeSales(
      [sale('a', 0, 3), undo, sale('b', 0), entry],
      new Map([['a', 1990]]),
      now,
    );
    expect(summary.today).toBe(3);
    expect(summary.todayRevenueCents).toBe(2 * 1990);
    expect(summary.todayMissingPrice).toBe(1);
  });

  it('classe les cases les plus vendues (3 au plus)', () => {
    const summary = summarizeSales(
      [sale('a', 1, 2), sale('b', 2, 5), sale('c', 0), sale('d', 3, 3)],
      new Map(),
      now,
    );
    expect(summary.top).toEqual([
      { productId: 'b', model: null, count: 5 },
      { productId: 'd', model: null, count: 3 },
      { productId: 'a', model: null, count: 2 },
    ]);
  });

  it('classe par modèle vendu (cherché puis vendu) et déduit l’annulation du bon modèle', () => {
    const forModel = (model: string, daysAgo: number, hour: number): SaleMovement => ({
      ...sale('a', daysAgo),
      performed_at: at(daysAgo, hour),
      model,
    });
    const undo: SaleMovement = {
      ...sale('a', 0),
      performed_at: at(0, 12),
      movement_type: 'manual_in',
      quantity_delta: 1,
      reason: 'Vente annulée',
    };
    const summary = summarizeSales(
      [forModel('Phone X', 1, 9), forModel('Phone X', 0, 9), forModel('Phone Y', 0, 11), undo],
      new Map(),
      now,
    );
    expect(summary.top).toEqual([{ productId: 'a', model: 'Phone X', count: 2 }]);
    expect(summary.today).toBe(1);
  });
});
