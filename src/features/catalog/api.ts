import { useQuery } from '@tanstack/react-query';

import { ensureDemoReady } from '@/features/demo/demo-catalog';
import { isDemoDisplay } from '@/features/demo/demo-display';
import { demoLevel } from '@/features/demo/demo-store';
import { supabase } from '@/lib/supabase/client';

export type CatalogHit = {
  deviceModelId: string;
  modelName: string;
  supplierName: string;
  regionVariant: string | null;
  brandId: string | null;
  brandName: string | null;
  productId: string;
  productCode: string | null;
  productStatus: 'active' | 'cancelled' | 'unnumbered';
  slotNumber: number | null;
  compatibilityStatus: 'supplier' | 'flagged' | 'validated' | 'rejected';
  flagReasons: string[];
  stockQuantity: number | null;
  alertThreshold: number | null;
};

export async function searchCatalog(params: {
  query: string;
  brandId: string | null;
  displayId: string | null;
}): Promise<CatalogHit[]> {
  // Présentoir de démonstration : recherche réelle dans le catalogue (lecture seule), sans
  // présentoir, puis stock de démonstration superposé sur l'appareil.
  const demo = isDemoDisplay(params.displayId);
  if (demo) await ensureDemoReady();
  const { data, error } = await supabase.rpc('search_catalog', {
    p_query: params.query,
    p_brand_id: params.brandId ?? undefined,
    p_display_id: demo ? undefined : (params.displayId ?? undefined),
    p_limit: 80,
  });
  if (error) throw error;
  // Les colonnes issues de jointures externes peuvent être nulles : on normalise explicitement.
  const hits = (data ?? []).map((row) => ({
    deviceModelId: row.device_model_id,
    modelName: row.model_name,
    supplierName: row.supplier_name,
    regionVariant: row.region_variant ?? null,
    brandId: row.brand_id ?? null,
    brandName: row.brand_name ?? null,
    productId: row.product_id,
    productCode: row.product_code ?? null,
    productStatus: row.product_status,
    slotNumber: row.slot_number ?? null,
    compatibilityStatus: row.compatibility_status,
    flagReasons: row.flag_reasons ?? [],
    stockQuantity: row.stock_quantity ?? null,
    alertThreshold: row.alert_threshold ?? null,
  }));
  if (!demo) return hits;
  return hits.map((hit) => {
    const level = demoLevel(hit.productId);
    return {
      ...hit,
      stockQuantity: level?.quantity ?? null,
      alertThreshold: level?.alertThreshold ?? null,
    };
  });
}

export function useCatalogSearch(query: string, brandId: string | null, displayId: string | null) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ['catalog-search', trimmed, brandId, displayId],
    queryFn: () => searchCatalog({ query: trimmed, brandId, displayId }),
    enabled: trimmed.length >= 2 || !!brandId,
    placeholderData: (previous) => previous,
  });
}

export function useBrands() {
  return useQuery({
    queryKey: ['brands'],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('brands')
        .select('id, name, sort_order')
        .eq('is_active', true)
        .order('sort_order')
        .order('name');
      if (error) throw error;
      return data;
    },
  });
}

/** Détail d'une référence AI : case, prix et modèles compatibles. */
export function useProduct(productId: string | undefined) {
  return useQuery({
    queryKey: ['product', productId],
    enabled: !!productId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products')
        .select(
          `id, code, status, supplier_main_model, supplier_ref_label, unit_price_cents,
           recommended_retail_price_cents, currency, notes, prices_updated_at,
           display_layout_slots ( slot_number, label ),
           compatibilities ( id, status, flag_reasons, review_note,
             device_models ( id, display_name, supplier_name, region_variant, brands ( name ) ) )`,
        )
        .eq('id', productId!)
        .single();
      if (error) throw error;
      return data;
    },
  });
}

/**
 * Références du catalogue sans numéro AI (ex. iPhone 17 Air, présent sur la rangée iPhone du
 * présentoir) : lecture seule, pour ouvrir leur fiche depuis le plan.
 */
export function useUnnumberedProducts() {
  return useQuery({
    queryKey: ['products', 'unnumbered'],
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products')
        .select('id, supplier_main_model')
        .eq('status', 'unnumbered');
      if (error) throw error;
      return data ?? [];
    },
  });
}
