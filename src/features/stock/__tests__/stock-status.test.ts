import { getStockStatus, stockStatusLabel } from '../stock-status';

describe('getStockStatus', () => {
  it('classe le stock par rapport au seuil d’alerte', () => {
    expect(getStockStatus(0, 2)).toBe('out');
    expect(getStockStatus(1, 2)).toBe('low');
    expect(getStockStatus(2, 2)).toBe('low');
    expect(getStockStatus(3, 2)).toBe('ok');
    expect(getStockStatus(5, 0)).toBe('ok');
  });

  it('signale un stock inconnu', () => {
    expect(getStockStatus(null, 2)).toBe('unknown');
    expect(getStockStatus(undefined, undefined)).toBe('unknown');
  });

  it('produit des libellés français explicites', () => {
    expect(stockStatusLabel('out', 0)).toBe('Rupture');
    expect(stockStatusLabel('low', 1)).toBe('Stock faible · 1');
    expect(stockStatusLabel('ok', 7)).toBe('En stock · 7');
  });
});
