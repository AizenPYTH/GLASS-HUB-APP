import { useMutation, useQuery } from '@tanstack/react-query';
import { Linking, Platform } from 'react-native';

import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase/client';

import type { StatsBucket } from './compute';

export type ShopStats = {
  /** 12 semaines, de la plus ancienne à la semaine en cours. */
  weeks: StatsBucket[];
  /** 12 mois, du plus ancien au mois en cours. */
  months: StatsBucket[];
  /** Modèles les plus vendus sur 30 jours (quand le modèle a été cherché avant la vente). */
  top_models: { display_name: string; brand: string | null; units: number }[];
  /** Cases les plus vendues sur 30 jours. */
  top_references: {
    product_id: string;
    slot_number: number | null;
    main_model: string | null;
    units: number;
  }[];
  /** SNOWOLF a fixé des prix d'achat : la marge peut être calculée. */
  has_purchase_prices: boolean;
  /** La boutique a fixé des prix de vente : le chiffre d'affaires peut être calculé. */
  has_shop_prices: boolean;
};

/** Statistiques de la boutique (propriétaire et équipe SNOWOLF, vérifié par le serveur). */
export function useShopStats(shopId: string | null | undefined) {
  return useQuery({
    queryKey: ['shop-stats', shopId],
    enabled: !!shopId,
    queryFn: async (): Promise<ShopStats> => {
      const { data, error } = await supabase.rpc('shop_sales_stats', { p_shop_id: shopId! });
      if (error) throw error;
      return data as unknown as ShopStats;
    },
  });
}

export type ExportKind = 'sales' | 'orders';

/** Adresse de téléchargement d'un export (ticket à usage unique, valable 5 minutes). */
export function exportUrl(token: string, base: string = env.supabaseUrl): string {
  return `${base.replace(/\/+$/, '')}/functions/v1/export-csv?t=${encodeURIComponent(token)}`;
}

/**
 * Export comptable : le serveur crée un ticket, puis le navigateur télécharge le fichier CSV
 * (sur iPhone : aperçu, « Enregistrer dans Fichiers » ou envoi par e-mail au comptable).
 */
export function useExportMonth() {
  return useMutation({
    mutationFn: async (input: { shopId: string; kind: ExportKind; month: string }) => {
      const { data, error } = await supabase.rpc('create_export_ticket', {
        p_shop_id: input.shopId,
        p_kind: input.kind,
        p_month: input.month,
      });
      if (error) throw error;
      const ticket = data as unknown as { token: string; filename: string };
      const url = exportUrl(ticket.token);
      // Site : téléchargement direct dans l'onglet (un nouvel onglet ouvert après un appel réseau
      // serait bloqué par Safari). iPhone : Safari s'ouvre et propose le fichier.
      if (Platform.OS === 'web') window.location.assign(url);
      else await Linking.openURL(url);
      return ticket;
    },
  });
}
