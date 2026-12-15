import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase/client';
import { plural } from '@/lib/format';

/**
 * Réassort calculé par le serveur (`restock_suggestions`) : stock, quantités déjà commandées et
 * rythme des ventes des 4 dernières semaines. Une case est proposée si elle est sous son seuil
 * d'alerte, ou si elle y sera dans 14 jours au rythme actuel.
 */
export type RestockReason = 'empty' | 'threshold' | 'pace';

export type RestockLine = {
  product_id: string;
  slot_number: number;
  main_model: string | null;
  quantity: number;
  alert_threshold: number;
  /** Vitres déjà commandées (envoyées, confirmées ou expédiées). */
  incoming: number;
  /** Ventes nettes des 28 derniers jours. */
  sold_28d: number;
  /** Jours de ventes couverts par le stock et les commandes en route (null : aucune vente). */
  days_left: number | null;
  suggested: number;
  reason: RestockReason;
};

/** Pourquoi la case est proposée, en une ligne : « Plus que 2 · ≈ 5 j de ventes · 3 en route ». */
export function restockDetail(line: RestockLine): string {
  const parts: string[] = [];
  if (line.reason === 'empty') parts.push('Vide');
  else parts.push(`Plus que ${line.quantity}`);
  if (line.days_left !== null && line.sold_28d > 0) {
    parts.push(`≈ ${Math.max(1, Math.round(line.days_left))} j de ventes`);
  } else if (line.reason === 'threshold') {
    parts.push(`alerte à ${line.alert_threshold}`);
  }
  if (line.incoming > 0) parts.push(`${line.incoming} en route`);
  return parts.join(' · ');
}

/** Libellé court du badge : « Vide », « Sous le seuil » ou « Bientôt vide » (rythme des ventes). */
export function restockBadge(line: RestockLine): { label: string; tone: 'danger' | 'warning' } {
  if (line.reason === 'empty') return { label: 'Vide', tone: 'danger' };
  if (line.reason === 'threshold') return { label: 'Sous le seuil', tone: 'warning' };
  return { label: 'Bientôt vide', tone: 'warning' };
}

/** Message affiché après « Recommander ce qui manque ». */
export function restockFilledMessage(result: { references: number; units: number }): string {
  if (result.references === 0) return 'Le panier contenait déjà tout ce qu’il faut.';
  return `${plural(result.references, 'référence')} · ${plural(result.units, 'vitre')} ajoutée${
    result.units > 1 ? 's' : ''
  } au panier`;
}

export function useRestockSuggestions(displayId: string | null | undefined) {
  return useQuery({
    queryKey: ['restock', displayId],
    enabled: !!displayId,
    queryFn: async (): Promise<RestockLine[]> => {
      const { data, error } = await supabase.rpc('restock_suggestions', {
        p_display_id: displayId!,
      });
      if (error) throw error;
      return (data ?? []) as unknown as RestockLine[];
    },
  });
}

/** Remplit le panier avec toutes les cases à recommander, en une seule opération serveur. */
export function useFillRestockCart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (displayId: string) => {
      const { data, error } = await supabase.rpc('fill_restock_cart', { p_display_id: displayId });
      if (error) throw error;
      return data as unknown as { references: number; units: number };
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['orders'] }),
        queryClient.invalidateQueries({ queryKey: ['restock'] }),
      ]),
  });
}
