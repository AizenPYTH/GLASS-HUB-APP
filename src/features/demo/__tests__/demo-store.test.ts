import {
  demoMovements,
  demoOverview,
  demoQuantityForSlot,
  demoRecordMovement,
  demoRecordSale,
  demoSetSettings,
  demoStockLines,
  getDemoSnapshot,
  isDemoActive,
  seedDemo,
  startDemo,
  stopDemo,
  type DemoProduct,
} from '../demo-store';

const products: DemoProduct[] = Array.from({ length: 20 }, (_, index) => ({
  productId: `p${index + 1}`,
  code: `AI-${String(index + 1).padStart(2, '0')}`,
  status: 'active',
  slotNumber: index + 1,
  unitPriceCents: null,
}));

function quantityOf(productId: string) {
  return demoStockLines().find((line) => line.productId === productId)!.quantity;
}

beforeEach(() => {
  startDemo(new Date('2026-12-02T09:00:00Z'));
  seedDemo(products);
});

afterAll(() => stopDemo());

describe('stock de démonstration', () => {
  it('est identique à chaque lancement et couvre tous les niveaux de stock', () => {
    const quantities = demoStockLines().map((line) => line.quantity);
    expect(quantities).toEqual(products.map((p) => demoQuantityForSlot(p.slotNumber)));
    expect(quantities.some((q) => q === 0)).toBe(true);
    expect(quantities.some((q) => q > 0 && q <= 2)).toBe(true);
    expect(quantities.some((q) => q > 2)).toBe(true);
    const overview = demoOverview();
    expect(overview.references_total).toBe(20);
    expect(overview.out_of_stock).toBe(2);
    expect(overview.sales_today).toBe(0);
  });

  it('trace un « stock initial » par référence en stock', () => {
    const initial = demoMovements({ types: ['initial'], limit: 100 });
    expect(initial).toHaveLength(demoStockLines().filter((l) => l.quantity > 0).length);
    expect(initial[0]?.reason).toBe('Stock de démonstration');
  });
});

describe('vente de démonstration (mêmes règles que record_sale)', () => {
  it('décrémente le stock, trace la vente et compte dans les ventes du jour', () => {
    const before = quantityOf('p1');
    expect(demoRecordSale({ productId: 'p1', quantity: 2, requestId: 'r1' })).toEqual({
      quantity: before - 2,
      duplicate: false,
    });
    expect(quantityOf('p1')).toBe(before - 2);
    expect(demoOverview().sales_today).toBe(2);
    expect(demoMovements({ productId: 'p1', types: ['sale'] })[0]?.quantity_delta).toBe(-2);
  });

  it('refuse une vente au-delà du stock (rupture)', () => {
    const out = demoStockLines().find((line) => line.quantity === 0)!;
    expect(() => demoRecordSale({ productId: out.productId, quantity: 1 })).toThrow(
      'GH_STOCK_INSUFFICIENT',
    );
  });

  it('refuse les quantités invalides et les références absentes du présentoir', () => {
    expect(() => demoRecordSale({ productId: 'p1', quantity: 0 })).toThrow('GH_INVALID_QUANTITY');
    expect(() => demoRecordSale({ productId: 'p1', quantity: 101 })).toThrow('GH_INVALID_QUANTITY');
    expect(() => demoRecordSale({ productId: 'inconnu', quantity: 1 })).toThrow(
      'GH_PRODUCT_NOT_IN_DISPLAY',
    );
  });

  it('ne compte pas deux fois la même vente (anti-doublon)', () => {
    const first = demoRecordSale({ productId: 'p2', quantity: 1, requestId: 'same' });
    const second = demoRecordSale({ productId: 'p2', quantity: 1, requestId: 'same' });
    expect(second).toEqual({ quantity: first.quantity, duplicate: true });
    expect(demoMovements({ productId: 'p2', types: ['sale'] })).toHaveLength(1);
  });
});

describe('mouvements et seuils (mêmes règles que le serveur)', () => {
  it('entrée, sortie avec motif obligatoire, inventaire', () => {
    const start = quantityOf('p1');
    expect(demoRecordMovement({ productId: 'p1', type: 'manual_in', quantity: 3 }).quantity).toBe(
      start + 3,
    );
    expect(() => demoRecordMovement({ productId: 'p1', type: 'manual_out', quantity: 1 })).toThrow(
      'GH_REASON_REQUIRED',
    );
    expect(
      demoRecordMovement({ productId: 'p1', type: 'adjustment', quantity: 5, reason: 'Comptage' })
        .quantity,
    ).toBe(5);
  });

  it('seuil d’alerte et quantité cible', () => {
    demoSetSettings({ productId: 'p1', alertThreshold: 4, targetQuantity: 10 });
    const line = demoStockLines().find((l) => l.productId === 'p1')!;
    expect(line.alertThreshold).toBe(4);
    expect(line.targetQuantity).toBe(10);
    expect(() =>
      demoSetSettings({ productId: 'p1', alertThreshold: -1, targetQuantity: null }),
    ).toThrow('GH_INVALID_QUANTITY');
  });
});

describe('cycle de vie', () => {
  it('quitter la démonstration efface tout ; une nouvelle démonstration repart à zéro', () => {
    demoRecordSale({ productId: 'p1', quantity: 1 });
    stopDemo();
    expect(isDemoActive()).toBe(false);
    expect(getDemoSnapshot().active).toBe(false);
    expect(() => demoStockLines()).toThrow('GH_DISPLAY_NOT_FOUND');
    startDemo();
    seedDemo(products);
    expect(demoOverview().sales_today).toBe(0);
    expect(quantityOf('p1')).toBe(demoQuantityForSlot(1));
  });
});
