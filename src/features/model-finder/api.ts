import { useMutation, useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase/client';

/**
 * Adresse de la page web « Votre modèle » (site-modele/, hébergée sur Expo Hosting).
 * Publique : c'est l'adresse contenue dans le QR que le client scanne.
 */
export const MODEL_PAGE_URL = (
  process.env.EXPO_PUBLIC_MODEL_PAGE_URL?.trim() || 'https://glasshub-pro.expo.app'
).replace(/\/+$/, '');

/** Lien du QR : la page détecte le modèle et l'envoie avec ce jeton à usage unique. */
export function modelPageLink(token: string, base: string = MODEL_PAGE_URL): string {
  return `${base}/?c=${encodeURIComponent(token)}`;
}

export type ModelLookupTicket = { id: string; token: string; expiresAt: string };

export type ModelLookup = {
  id: string;
  expiresAt: string;
  detectedAt: string | null;
  confirmedAt: string | null;
  platform: 'ios' | 'android' | 'other' | null;
  brand: string | null;
  modelCode: string | null;
  modelName: string | null;
  candidates: string[];
  searchQuery: string | null;
};

/** Nouveau QR (valable 15 minutes) pour la boutique active. */
export function useCreateModelLookup() {
  return useMutation({
    mutationFn: async (shopId: string): Promise<ModelLookupTicket> => {
      const { data, error } = await supabase.rpc('create_model_lookup', { p_shop_id: shopId });
      if (error) throw error;
      const row = data?.[0];
      if (!row) throw new Error('GH_UNKNOWN');
      return { id: row.id, token: row.token, expiresAt: row.expires_at };
    },
  });
}

export function isLookupFinished(lookup: ModelLookup | undefined, now = Date.now()): boolean {
  if (!lookup) return false;
  return !!lookup.confirmedAt || new Date(lookup.expiresAt).getTime() <= now;
}

/** Résultat envoyé par le téléphone du client : relu toutes les 1,5 s jusqu'à confirmation. */
export function useModelLookup(id: string | undefined) {
  return useQuery({
    queryKey: ['model-lookup', id],
    enabled: !!id,
    refetchInterval: (query) => (isLookupFinished(query.state.data) ? false : 1500),
    refetchIntervalInBackground: false,
    queryFn: async (): Promise<ModelLookup> => {
      const { data, error } = await supabase
        .from('model_lookups')
        .select(
          'id, expires_at, detected_at, confirmed_at, platform, brand, model_code, model_name, candidates, search_query',
        )
        .eq('id', id!)
        .single();
      if (error) throw error;
      return {
        id: data.id,
        expiresAt: data.expires_at,
        detectedAt: data.detected_at,
        confirmedAt: data.confirmed_at,
        platform: (data.platform as ModelLookup['platform']) ?? null,
        brand: data.brand,
        modelCode: data.model_code,
        modelName: data.model_name,
        candidates: data.candidates ?? [],
        searchQuery: data.search_query,
      };
    },
  });
}
