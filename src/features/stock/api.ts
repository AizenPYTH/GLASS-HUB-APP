import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { ensureDemoReady } from '@/features/demo/demo-catalog';
import { DEMO_LAYOUT_CODE, isDemoDisplay } from '@/features/demo/demo-display';
import {
  demoMovements,
  demoOverview,
  demoRecordMovement,
  demoRecordSale,
  demoSetSettings,
  demoStockLines,
} from '@/features/demo/demo-store';
import { newRequestId } from '@/lib/request-id';
import { supabase } from '@/lib/supabase/client';

const overviewSchema = z.object({
  references_total: z.number(),
  out_of_stock: z.number(),
  low_stock: z.number(),
  units_total: z.number(),
  sales_today: z.number(),
});
export type DisplayOverview = z.infer<typeof overviewSchema>;

export function useDisplayOverview(displayId: string | null | undefined) {
  return useQuery({
    queryKey: ['display-overview', displayId],
    enabled: !!displayId,
    queryFn: async () => {
      if (isDemoDisplay(displayId)) {
        await ensureDemoReady();
        return demoOverview();
      }
      const { data, error } = await supabase.rpc('get_display_overview', {
        p_display_id: displayId!,
      });
      if (error) throw error;
      return overviewSchema.parse(data);
    },
  });
}

export type StockLine = {
  productId: string;
  code: string | null;
  status: string;
  quantity: number;
  alertThreshold: number;
  targetQuantity: number | null;
  slotNumber: number | null;
  unitPriceCents: number | null;
};

/** Stock du présentoir, une ligne par référence, triée par numéro de case. */
export function useStockLevels(displayId: string | null | undefined) {
  return useQuery({
    queryKey: ['stock-levels', displayId],
    enabled: !!displayId,
    queryFn: async (): Promise<StockLine[]> => {
      if (isDemoDisplay(displayId)) {
        await ensureDemoReady();
        return demoStockLines();
      }
      const { data, error } = await supabase
        .from('stock_levels')
        .select(
          `product_id, quantity, alert_threshold, target_quantity,
           products ( code, status, unit_price_cents, display_layout_slots ( slot_number ) )`,
        )
        .eq('display_id', displayId!);
      if (error) throw error;
      return (data ?? [])
        .map((row) => ({
          productId: row.product_id,
          code: row.products?.code ?? null,
          status: row.products?.status ?? 'active',
          quantity: row.quantity,
          alertThreshold: row.alert_threshold,
          targetQuantity: row.target_quantity,
          slotNumber: row.products?.display_layout_slots?.[0]?.slot_number ?? null,
          unitPriceCents: row.products?.unit_price_cents ?? null,
        }))
        .sort((a, b) => (a.slotNumber ?? 999) - (b.slotNumber ?? 999));
    },
  });
}

export type PlanSlot = {
  slot_number: number;
  label: string;
  product_id: string | null;
  needs_review: boolean;
};

/**
 * Plan du présentoir : toutes les cases (y compris vides ou à confirmer). La disposition (nombre de
 * colonnes) vient de la base : elle pourra suivre le plan physique réel sans modifier l'application.
 */
export function useDisplayPlan(displayId: string | null | undefined) {
  return useQuery({
    queryKey: ['display-plan', displayId],
    enabled: !!displayId,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      if (isDemoDisplay(displayId)) {
        const layout = await ensureDemoReady();
        return {
          layoutCode: DEMO_LAYOUT_CODE as string | null,
          name: `${layout.name} · démonstration`,
          columns: layout.columns,
          notes: layout.notes,
          slots: layout.slots as PlanSlot[],
        };
      }
      const { data, error } = await supabase
        .from('displays')
        .select(
          'id, code, display_layouts ( code, name, slot_count, grid_columns, notes, display_layout_slots ( slot_number, label, product_id, needs_review ) )',
        )
        .eq('id', displayId!)
        .single();
      if (error) throw error;
      const layout = data.display_layouts;
      return {
        layoutCode: layout?.code ?? null,
        name: layout?.name ?? 'Présentoir',
        columns: layout?.grid_columns ?? 4,
        notes: layout?.notes ?? null,
        slots: [...(layout?.display_layout_slots ?? [])].sort(
          (a, b) => a.slot_number - b.slot_number,
        ) as PlanSlot[],
      };
    },
  });
}

export type MovementType =
  'initial' | 'sale' | 'manual_in' | 'manual_out' | 'adjustment' | 'order_receipt';

export type StockMovement = {
  id: number;
  movement_type: MovementType;
  quantity_delta: number;
  quantity_after: number;
  reason: string | null;
  performed_at: string;
  product_id: string;
  products: { code: string | null } | null;
};

/** Historique des mouvements (registre immuable), filtrable par référence et par type. */
export function useStockMovements(
  displayId: string | null | undefined,
  options: { productId?: string; types?: readonly MovementType[]; limit?: number } = {},
) {
  const { productId, types, limit = 30 } = options;
  return useQuery({
    queryKey: ['stock-movements', displayId, productId ?? null, types?.join(',') ?? 'all', limit],
    enabled: !!displayId,
    queryFn: async (): Promise<StockMovement[]> => {
      if (isDemoDisplay(displayId)) {
        await ensureDemoReady();
        return demoMovements({ productId, types, limit });
      }
      let query = supabase
        .from('stock_movements')
        .select(
          'id, movement_type, quantity_delta, quantity_after, reason, performed_at, product_id, products ( code )',
        )
        .eq('display_id', displayId!)
        .order('performed_at', { ascending: false })
        .limit(limit);
      if (productId) query = query.eq('product_id', productId);
      if (types && types.length > 0) query = query.in('movement_type', [...types]);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
  });
}

function useInvalidateStock() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['stock-levels'] }),
      queryClient.invalidateQueries({ queryKey: ['display-overview'] }),
      queryClient.invalidateQueries({ queryKey: ['stock-movements'] }),
      queryClient.invalidateQueries({ queryKey: ['catalog-search'] }),
    ]);
}

export type SaleInput = { displayId: string; productId: string; quantity?: number };

/**
 * Déclare une vente (bloquée côté serveur si le stock est insuffisant). Sur le présentoir de
 * démonstration, la vente est simulée sur l'appareil : aucun appel au serveur.
 */
export async function recordSaleRequest(
  input: SaleInput,
): Promise<{ quantity: number; duplicate: boolean }> {
  const requestId = newRequestId();
  if (isDemoDisplay(input.displayId)) {
    await ensureDemoReady();
    return demoRecordSale({ productId: input.productId, quantity: input.quantity ?? 1, requestId });
  }
  const { data, error } = await supabase.rpc('record_sale', {
    p_display_id: input.displayId,
    p_product_id: input.productId,
    p_quantity: input.quantity ?? 1,
    p_client_request_id: requestId,
  });
  if (error) throw error;
  return data as { quantity: number; duplicate: boolean };
}

export function useRecordSale() {
  const invalidate = useInvalidateStock();
  return useMutation({ mutationFn: recordSaleRequest, onSettled: invalidate });
}

export type ManualMovementType = 'manual_in' | 'manual_out' | 'adjustment';

export type MovementInput = {
  displayId: string;
  productId: string;
  type: ManualMovementType;
  quantity: number;
  reason?: string;
};

/** Entrée, sortie ou inventaire ; simulé sur l'appareil pour le présentoir de démonstration. */
export async function recordStockMovementRequest(
  input: MovementInput,
): Promise<{ quantity: number }> {
  const requestId = newRequestId();
  if (isDemoDisplay(input.displayId)) {
    await ensureDemoReady();
    return demoRecordMovement({ ...input, requestId });
  }
  const { data, error } = await supabase.rpc('record_stock_movement', {
    p_display_id: input.displayId,
    p_product_id: input.productId,
    p_movement_type: input.type,
    p_quantity: input.quantity,
    p_reason: input.reason,
    p_client_request_id: requestId,
  });
  if (error) throw error;
  return data as { quantity: number };
}

export function useRecordStockMovement() {
  const invalidate = useInvalidateStock();
  return useMutation({ mutationFn: recordStockMovementRequest, onSettled: invalidate });
}

export type StockSettingsInput = {
  displayId: string;
  productId: string;
  alertThreshold: number;
  targetQuantity: number | null;
};

/** Seuil d'alerte et quantité cible d'une référence (Administrateur / Responsable). */
export async function setStockSettingsRequest(input: StockSettingsInput): Promise<void> {
  if (isDemoDisplay(input.displayId)) {
    await ensureDemoReady();
    demoSetSettings(input);
    return;
  }
  const { error } = await supabase.rpc('set_stock_settings', {
    p_display_id: input.displayId,
    p_product_id: input.productId,
    p_alert_threshold: input.alertThreshold,
    p_target_quantity: input.targetQuantity ?? undefined,
  });
  if (error) throw error;
}

export function useSetStockSettings() {
  const invalidate = useInvalidateStock();
  return useMutation({ mutationFn: setStockSettingsRequest, onSettled: invalidate });
}

export const movementLabels: Record<string, string> = {
  initial: 'Stock initial',
  sale: 'Vente',
  manual_in: 'Entrée',
  manual_out: 'Sortie',
  adjustment: 'Ajustement',
  order_receipt: 'Réception',
};
