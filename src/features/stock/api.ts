import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { newRequestId } from '@/lib/request-id';
import { supabase } from '@/lib/supabase/client';

import { prettyModelName } from './cell-identity';
import { referenceLabel } from './physical-layout';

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
  /** Code affiché : étiquette iPhone pour la rangée du haut, sinon AI-xx. */
  code: string | null;
  /** Modèle principal (fournisseur), pour la marque et le nom affichés sur le plan. */
  mainModel: string | null;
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
      const { data, error } = await supabase
        .from('stock_levels')
        .select(
          `product_id, quantity, alert_threshold, target_quantity,
           products ( status, unit_price_cents, supplier_main_model, display_layout_slots ( slot_number ) )`,
        )
        .eq('display_id', displayId!);
      if (error) throw error;
      return (data ?? [])
        .map((row) => ({
          productId: row.product_id,
          code: referenceLabel(row.products),
          mainModel: row.products?.supplier_main_model ?? null,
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
  products: {
    display_layout_slots?: { slot_number: number }[] | null;
  } | null;
  /** Modèle cherché puis vendu (ventes faites depuis la Recherche). */
  model: string | null;
};

type SoldModel = {
  device_models: { display_name: string; brands: { name: string } | null } | null;
} | null;

/** Nom lisible du modèle rattaché à une vente (null si la vente n'en a pas). */
function soldModelName(sold: SoldModel | SoldModel[] | undefined): string | null {
  const model = (Array.isArray(sold) ? sold[0] : sold)?.device_models;
  return model ? prettyModelName(model.display_name, model.brands?.name) : null;
}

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
      let query = supabase
        .from('stock_movements')
        .select(
          'id, movement_type, quantity_delta, quantity_after, reason, performed_at, product_id, products ( display_layout_slots ( slot_number ) ), sale_models ( device_models ( display_name, brands ( name ) ) )',
        )
        .eq('display_id', displayId!)
        .order('performed_at', { ascending: false })
        .limit(limit);
      if (productId) query = query.eq('product_id', productId);
      if (types && types.length > 0) query = query.in('movement_type', [...types]);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []).map(({ sale_models: sold, ...movement }) => ({
        ...movement,
        model: soldModelName(sold),
      }));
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
      queryClient.invalidateQueries({ queryKey: ['restock'] }),
    ]);
}

export type SaleInput = {
  displayId: string;
  productId: string;
  quantity?: number;
  /** Modèle cherché puis vendu (depuis la Recherche) : affiché dans les statistiques. */
  deviceModelId?: string | null;
};

/**
 * Déclare une vente (bloquée côté serveur si le stock est insuffisant). Sur le présentoir de
 * démonstration, la vente est simulée sur l'appareil : aucun appel au serveur.
 */
export async function recordSaleRequest(
  input: SaleInput,
): Promise<{ quantity: number; duplicate: boolean }> {
  const requestId = newRequestId();
  const { data, error } = await supabase.rpc('record_sale', {
    p_display_id: input.displayId,
    p_product_id: input.productId,
    p_quantity: input.quantity ?? 1,
    p_client_request_id: requestId,
    ...(input.deviceModelId ? { p_device_model_id: input.deviceModelId } : {}),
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

/** Ventes et ventes annulées des 7 derniers jours (résumées par `summarizeSales`). */
export function useRecentSales(displayId: string | null | undefined) {
  return useQuery({
    queryKey: ['stock-movements', displayId, 'sales-7d'],
    enabled: !!displayId,
    queryFn: async () => {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      since.setDate(since.getDate() - 6);
      const { data, error } = await supabase
        .from('stock_movements')
        .select(
          'movement_type, quantity_delta, reason, performed_at, product_id, sale_models ( device_models ( display_name, brands ( name ) ) )',
        )
        .eq('display_id', displayId!)
        .in('movement_type', ['sale', 'manual_in'])
        .gte('performed_at', since.toISOString())
        .order('performed_at', { ascending: false })
        .limit(5000);
      if (error) throw error;
      return (data ?? []).map(({ sale_models: sold, ...movement }) => ({
        ...movement,
        model: soldModelName(sold),
      }));
    },
  });
}
