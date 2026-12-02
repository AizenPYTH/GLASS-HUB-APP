/**
 * Garantie de séparation : sur le présentoir de démonstration, ventes, mouvements et seuils ne
 * déclenchent AUCUN appel serveur ; seule la lecture du plan du présentoir (catalogue) est faite.
 */
import {
  recordSaleRequest,
  recordStockMovementRequest,
  setStockSettingsRequest,
} from '@/features/stock/api';

import { clearDemoCatalogCache } from '../demo-catalog';
import { DEMO_DISPLAY_ID } from '../demo-display';
import { startDemo, stopDemo } from '../demo-store';

// Fonctions espionnes (le préfixe « mock » autorise leur usage dans jest.mock, remonté par Jest).
const mockRpc = jest.fn();
const mockFrom = jest.fn();

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

const layout = {
  name: 'GlassHub 76',
  grid_columns: 4,
  notes: null,
  display_layout_slots: [1, 2, 3].map((slot) => ({
    slot_number: slot,
    label: `AI-0${slot}`,
    product_id: `p${slot}`,
    needs_review: false,
    products: { code: `AI-0${slot}`, status: 'active', unit_price_cents: null },
  })),
};

beforeEach(() => {
  mockRpc.mockReset();
  mockFrom.mockReset();
  // Lecture seule du plan : from('display_layouts').select(...).eq('code', ...).single()
  mockFrom.mockImplementation(() => ({
    select: () => ({ eq: () => ({ single: async () => ({ data: layout, error: null }) }) }),
  }));
  clearDemoCatalogCache();
  startDemo();
});

afterAll(() => stopDemo());

describe('présentoir de démonstration', () => {
  it('vente, mouvement et seuils simulés : aucun appel de fonction serveur', async () => {
    const sale = await recordSaleRequest({
      displayId: DEMO_DISPLAY_ID,
      productId: 'p1',
      quantity: 1,
    });
    expect(sale.duplicate).toBe(false);
    await recordStockMovementRequest({
      displayId: DEMO_DISPLAY_ID,
      productId: 'p1',
      type: 'manual_in',
      quantity: 2,
    });
    await setStockSettingsRequest({
      displayId: DEMO_DISPLAY_ID,
      productId: 'p1',
      alertThreshold: 3,
      targetQuantity: null,
    });
    expect(mockRpc).not.toHaveBeenCalled();
    // Seule lecture : le plan GH76 (catalogue réel), une fois pour toute la démonstration.
    expect(mockFrom).toHaveBeenCalledTimes(1);
    expect(mockFrom).toHaveBeenCalledWith('display_layouts');
  });

  it('une vente impossible renvoie le même message qu’en réel, sans appel serveur', async () => {
    // Case 3 : stock de démonstration à 0 (rupture).
    await expect(
      recordSaleRequest({ displayId: DEMO_DISPLAY_ID, productId: 'p3', quantity: 1 }),
    ).rejects.toThrow('GH_STOCK_INSUFFICIENT');
    expect(mockRpc).not.toHaveBeenCalled();
  });
});

describe('présentoir réel', () => {
  it('passe toujours par la fonction serveur record_sale', async () => {
    mockRpc.mockResolvedValue({ data: { quantity: 4, duplicate: false }, error: null });
    const realId = '8e1f0b4c-2b8e-4a7e-9a0c-1f2e3d4c5b6a';
    await recordSaleRequest({ displayId: realId, productId: 'p1' });
    expect(mockRpc).toHaveBeenCalledWith(
      'record_sale',
      expect.objectContaining({ p_display_id: realId }),
    );
  });
});
