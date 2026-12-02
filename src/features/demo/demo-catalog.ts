/**
 * Données réelles utilisées par la démonstration, en LECTURE SEULE : le plan du présentoir
 * GlassHub 76 (cases et références) tel qu'il est enregistré sur le serveur. Seul le stock est
 * simulé (demo-store). Aucune écriture n'est faite ici.
 */
import { supabase } from '@/lib/supabase/client';

import { DEMO_LAYOUT_CODE } from './demo-display';
import { isDemoSeeded, seedDemo, type DemoProduct } from './demo-store';

export type DemoLayout = {
  name: string;
  columns: number;
  notes: string | null;
  slots: { slot_number: number; label: string; product_id: string | null; needs_review: boolean }[];
  products: DemoProduct[];
};

let cache: Promise<DemoLayout> | null = null;

async function fetchLayout(): Promise<DemoLayout> {
  const { data, error } = await supabase
    .from('display_layouts')
    .select(
      'name, grid_columns, notes, display_layout_slots ( slot_number, label, product_id, needs_review, products ( code, status, unit_price_cents ) )',
    )
    .eq('code', DEMO_LAYOUT_CODE)
    .single();
  if (error) throw error;
  const slots = [...(data.display_layout_slots ?? [])].sort(
    (a, b) => a.slot_number - b.slot_number,
  );
  return {
    name: data.name ?? 'GlassHub 76',
    columns: data.grid_columns ?? 4,
    notes: data.notes ?? null,
    slots: slots.map(({ slot_number, label, product_id, needs_review }) => ({
      slot_number,
      label,
      product_id,
      needs_review,
    })),
    products: slots
      .filter((slot) => slot.product_id)
      .map((slot) => ({
        productId: slot.product_id!,
        code: slot.products?.code ?? null,
        status: slot.products?.status ?? 'active',
        slotNumber: slot.slot_number,
        unitPriceCents: slot.products?.unit_price_cents ?? null,
      })),
  };
}

/** Plan du présentoir de démonstration (mis en cache pour la durée de la démonstration). */
export function loadDemoLayout(): Promise<DemoLayout> {
  if (!cache) {
    cache = fetchLayout().catch((error: unknown) => {
      cache = null;
      throw error;
    });
  }
  return cache;
}

/** Plan chargé et stock de démonstration initialisé. */
export async function ensureDemoReady(): Promise<DemoLayout> {
  const layout = await loadDemoLayout();
  if (!isDemoSeeded()) seedDemo(layout.products);
  return layout;
}

export function clearDemoCatalogCache() {
  cache = null;
}
