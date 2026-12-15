import { restockBadge, restockDetail, restockFilledMessage, type RestockLine } from '../restock';

const line = (over: Partial<RestockLine> = {}): RestockLine => ({
  product_id: 'p1',
  slot_number: 16,
  main_model: null,
  quantity: 2,
  alert_threshold: 2,
  incoming: 0,
  sold_28d: 0,
  days_left: null,
  suggested: 8,
  reason: 'threshold',
  ...over,
});

describe('réassort', () => {
  it('explique pourquoi la case est proposée', () => {
    expect(restockDetail(line())).toBe('Plus que 2 · alerte à 2');
    expect(restockDetail(line({ quantity: 0, reason: 'empty' }))).toBe('Vide');
    expect(restockDetail(line({ quantity: 5, reason: 'pace', sold_28d: 20, days_left: 7.4 }))).toBe(
      'Plus que 5 · ≈ 7 j de ventes',
    );
    expect(restockDetail(line({ incoming: 3 }))).toBe('Plus que 2 · alerte à 2 · 3 en route');
    expect(restockDetail(line({ sold_28d: 50, days_left: 0.2 }))).toBe(
      'Plus que 2 · ≈ 1 j de ventes',
    );
  });

  it('badge selon la raison', () => {
    expect(restockBadge(line({ reason: 'empty' }))).toEqual({ label: 'Vide', tone: 'danger' });
    expect(restockBadge(line())).toEqual({ label: 'Sous le seuil', tone: 'warning' });
    expect(restockBadge(line({ reason: 'pace' }))).toEqual({
      label: 'Bientôt vide',
      tone: 'warning',
    });
  });

  it('message après le remplissage du panier', () => {
    expect(restockFilledMessage({ references: 3, units: 21 })).toBe(
      '3 références · 21 vitres ajoutées au panier',
    );
    expect(restockFilledMessage({ references: 1, units: 1 })).toBe(
      '1 référence · 1 vitre ajoutée au panier',
    );
    expect(restockFilledMessage({ references: 0, units: 0 })).toBe(
      'Le panier contenait déjà tout ce qu’il faut.',
    );
  });
});
