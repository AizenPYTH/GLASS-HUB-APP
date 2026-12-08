import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { latinName, latinRegion } from '@/features/catalog/latin-name';
import { displayCode, referenceLabel, slotLabel } from '@/features/stock/physical-layout';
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
  const { data, error } = await supabase.rpc('search_catalog', {
    p_query: params.query,
    p_brand_id: params.brandId ?? undefined,
    p_display_id: params.displayId ?? undefined,
    p_limit: 80,
  });
  if (error) throw error;
  // Les colonnes issues de jointures externes peuvent être nulles : on normalise explicitement.
  return (data ?? []).map((row) => ({
    deviceModelId: row.device_model_id,
    modelName: latinName(row.model_name),
    supplierName: row.supplier_name,
    regionVariant: latinRegion(row.region_variant),
    brandId: row.brand_id ?? null,
    brandName: row.brand_name ?? null,
    productId: row.product_id,
    productCode:
      displayCode(row.product_code) ?? (row.slot_number ? slotLabel(row.slot_number) : null),
    productStatus: row.product_status,
    slotNumber: row.slot_number ?? null,
    compatibilityStatus: row.compatibility_status,
    flagReasons: row.flag_reasons ?? [],
    stockQuantity: row.stock_quantity ?? null,
    alertThreshold: row.alert_threshold ?? null,
  }));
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

/** Prix de vente fixé par la boutique pour une référence (null = pas encore fixé). */
export function useShopPrice(shopId: string | null | undefined, productId: string | undefined) {
  return useQuery({
    queryKey: ['shop-price', shopId, productId],
    enabled: !!shopId && !!productId,
    queryFn: async (): Promise<number | null> => {
      const { data, error } = await supabase
        .from('shop_prices')
        .select('price_cents')
        .eq('shop_id', shopId!)
        .eq('product_id', productId!)
        .maybeSingle();
      if (error) throw error;
      return data?.price_cents ?? null;
    },
  });
}

/** Modifie le prix de vente de la boutique (propriétaire uniquement, vérifié par le serveur). */
export function useSetShopPrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { shopId: string; productId: string; priceCents: number | null }) => {
      const { error } = await supabase.rpc('set_shop_price', {
        p_shop_id: input.shopId,
        p_product_id: input.productId,
        p_price_cents: input.priceCents as number,
      });
      if (error) throw error;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['shop-price'] }),
  });
}

/** Tous les prix de vente de la boutique (référence → centimes), pour la liste de recherche. */
export function useShopPrices(shopId: string | null | undefined) {
  return useQuery({
    queryKey: ['shop-price', shopId, 'all'],
    enabled: !!shopId,
    queryFn: async (): Promise<Map<string, number>> => {
      const { data, error } = await supabase
        .from('shop_prices')
        .select('product_id, price_cents')
        .eq('shop_id', shopId!);
      if (error) throw error;
      return new Map((data ?? []).map((row) => [row.product_id, row.price_cents]));
    },
  });
}

/** Vitre du catalogue telle qu'affichée dans la liste des prix. */
export type PriceListItem = {
  productId: string;
  /** Désignation imprimée sur le présentoir : AI-16, IP12PM, 17AIR… */
  label: string;
  /** Modèle principal, en caractères latins. */
  model: string | null;
  slotNumber: number | null;
};

/** Toutes les vitres du catalogue (références annulées exclues), dans l'ordre du présentoir. */
export function usePriceList() {
  return useQuery({
    queryKey: ['price-list'],
    queryFn: async (): Promise<PriceListItem[]> => {
      const { data, error } = await supabase
        .from('products')
        .select('id, code, supplier_main_model, position, display_layout_slots ( slot_number )')
        .neq('status', 'cancelled')
        .order('position');
      if (error) throw error;
      return (data ?? [])
        .map((row) => {
          const slots = (row.display_layout_slots ?? []) as { slot_number: number }[];
          const slotNumber = slots.length ? Math.min(...slots.map((s) => s.slot_number)) : null;
          return {
            productId: row.id,
            label:
              referenceLabel({ code: row.code, display_layout_slots: slots }) ??
              latinName(row.supplier_main_model) ??
              'Sans numéro',
            model: latinName(row.supplier_main_model),
            slotNumber,
            position: row.position,
          };
        })
        .sort(
          (a, b) =>
            (a.slotNumber ?? Number.MAX_SAFE_INTEGER) - (b.slotNumber ?? Number.MAX_SAFE_INTEGER) ||
            a.position - b.position,
        )
        .map(({ position: _position, ...item }) => item);
    },
    staleTime: 5 * 60_000,
  });
}

export type BulkPriceMode = 'all' | 'missing' | 'adjust';

/**
 * Plusieurs prix en une fois (propriétaire / administrateur, vérifié par le serveur) :
 * même prix pour toutes les vitres, pour celles sans prix, ou ajustement de tous les prix.
 * Renvoie le nombre de prix modifiés.
 */
export function useSetShopPricesBulk() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { shopId: string; mode: BulkPriceMode; cents: number }) => {
      const { data, error } = await supabase.rpc('set_shop_prices_bulk', {
        p_shop_id: input.shopId,
        p_mode: input.mode,
        p_cents: input.cents,
      });
      if (error) throw error;
      return data ?? 0;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['shop-price'] }),
  });
}
