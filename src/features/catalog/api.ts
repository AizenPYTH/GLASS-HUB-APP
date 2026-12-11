import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { latinName, latinRegion } from '@/features/catalog/latin-name';
import { referenceLabel, slotLabel } from '@/features/stock/physical-layout';
import { supabase } from '@/lib/supabase/client';

export type CatalogHit = {
  deviceModelId: string;
  modelName: string;
  regionVariant: string | null;
  brandId: string | null;
  brandName: string | null;
  productId: string;
  /** Désignation de la case (« 16 », « IP12PM », « 17AIR ») : jamais de référence fournisseur. */
  productCode: string | null;
  productStatus: 'active' | 'cancelled' | 'unnumbered';
  slotNumber: number | null;
  stockQuantity: number | null;
  alertThreshold: number | null;
};

export type CatalogSearchResult = {
  hits: CatalogHit[];
  /** Plus de résultats que la limite du serveur : il faut préciser la recherche. */
  truncated: boolean;
};

/** Refus du serveur (limite de fréquence, blocage temporaire, accès suspendu). */
export class CatalogAccessError extends Error {
  readonly retryAfter: number | null;
  constructor(outcome: string, retryAfter: number | null) {
    super(
      outcome === 'blocked'
        ? 'GH_CATALOG_BLOCKED'
        : outcome === 'disabled'
          ? 'GH_CATALOG_DISABLED'
          : 'GH_RATE_LIMITED',
    );
    this.name = 'CatalogAccessError';
    this.retryAfter = retryAfter;
  }
}

type SearchRow = {
  device_model_id: string;
  model_name: string;
  region_variant: string | null;
  brand_id: string | null;
  brand_name: string | null;
  product_id: string;
  product_status: CatalogHit['productStatus'];
  slot_number: number | null;
  stock_quantity: number | null;
  alert_threshold: number | null;
};

type SearchResponse = {
  outcome: 'ok' | 'too_short' | 'rate_limited' | 'blocked' | 'disabled';
  retry_after: number | null;
  truncated: boolean;
  results: SearchRow[];
};

/**
 * Recherche protégée par le serveur : nombre de résultats limité, fréquence limitée, recherche
 * journalisée. Le serveur ne renvoie ni code fournisseur ni nom d'origine.
 */
export async function searchCatalog(params: {
  query: string;
  brandId: string | null;
  displayId: string | null;
}): Promise<CatalogSearchResult> {
  const { data, error } = await supabase.rpc('catalog_search', {
    p_query: params.query,
    p_brand_id: params.brandId ?? undefined,
    p_display_id: params.displayId ?? undefined,
  });
  if (error) throw error;
  const response = data as unknown as SearchResponse;
  if (response.outcome === 'too_short') return { hits: [], truncated: false };
  if (response.outcome !== 'ok') {
    throw new CatalogAccessError(response.outcome, response.retry_after ?? null);
  }
  return {
    truncated: !!response.truncated,
    // Les colonnes issues de jointures externes peuvent être nulles : on normalise explicitement.
    hits: (response.results ?? []).map((row) => ({
      deviceModelId: row.device_model_id,
      modelName: latinName(row.model_name) ?? row.model_name,
      regionVariant: latinRegion(row.region_variant),
      brandId: row.brand_id ?? null,
      brandName: row.brand_name ?? null,
      productId: row.product_id,
      productCode: row.slot_number ? slotLabel(row.slot_number) : null,
      productStatus: row.product_status,
      slotNumber: row.slot_number ?? null,
      stockQuantity: row.stock_quantity ?? null,
      alertThreshold: row.alert_threshold ?? null,
    })),
  };
}

export function useCatalogSearch(query: string, brandId: string | null, displayId: string | null) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ['catalog-search', trimmed, brandId, displayId],
    queryFn: () => searchCatalog({ query: trimmed, brandId, displayId }),
    // Une recherche exige au moins 2 caractères : pas de parcours d'une marque entière.
    enabled: trimmed.length >= 2,
    placeholderData: (previous) => previous,
    // Un refus du serveur (limite, blocage) n'est pas une panne : on ne réessaie pas en boucle.
    retry: (count, error) => !(error instanceof CatalogAccessError) && count < 2,
    staleTime: 60_000,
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

export type ProductCompatibility = {
  id: string;
  status: 'supplier' | 'flagged' | 'validated' | 'rejected';
  device_models: {
    id: string;
    display_name: string;
    region_variant: string | null;
    brands: { name: string } | null;
  } | null;
};

export type ProductSheet = {
  id: string;
  status: 'active' | 'cancelled' | 'unnumbered';
  supplier_main_model: string | null;
  unit_price_cents: number | null;
  recommended_retail_price_cents: number | null;
  currency: string;
  prices_updated_at: string | null;
  display_layout_slots: { slot_number: number; label: string | null }[];
  /** Modèles compatibles : transmis seulement si SNOWOLF a autorisé la liste complète. */
  compatibilities: ProductCompatibility[];
  /** Nombre de modèles compatibles : null sans autorisation. */
  compatible_total: number | null;
  /** none : aucune compatibilité transmise ; full : liste complète autorisée par SNOWOLF. */
  compatibility_mode: 'none' | 'full';
  /** Refus éventuel de la partie compatibilités (limite, blocage) : la fiche reste utilisable. */
  outcome: 'ok' | 'rate_limited' | 'blocked' | 'disabled';
  retry_after: number | null;
};

/**
 * Fiche d'une case : prix, case et stock. Les modèles compatibles avec la vitre ne sont envoyés
 * par le serveur que si SNOWOLF a autorisé la liste complète pour la boutique.
 */
export function useProduct(productId: string | undefined, context: { displayId?: string | null } = {}) {
  const displayId = context.displayId ?? null;
  return useQuery({
    queryKey: ['product', productId, displayId],
    enabled: !!productId,
    queryFn: async (): Promise<ProductSheet> => {
      const { data, error } = await supabase.rpc('catalog_product', {
        p_product_id: productId!,
        p_display_id: displayId ?? undefined,
      });
      if (error) throw error;
      return data as unknown as ProductSheet;
    },
  });
}

/**
 * Références du catalogue sans numéro de case (ex. iPhone 17 Air, présent sur la rangée iPhone du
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
  /** Désignation de la case sur le présentoir : 16, IP12PM, 17AIR… */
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
        .select('id, supplier_main_model, position, display_layout_slots ( slot_number )')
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
              referenceLabel({ display_layout_slots: slots }) ??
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
