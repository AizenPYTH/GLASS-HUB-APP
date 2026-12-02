import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase/client';

/**
 * Synchronisation entre les téléphones de la boutique : chaque changement de quantité du
 * présentoir (vente, retrait, réception…) est reçu en direct et rafraîchit les écrans.
 * Les règles d'accès du serveur s'appliquent : seuls les membres de la boutique sont notifiés.
 * En secours (réseau instable), le stock est relu toutes les 30 s et au retour dans l'application.
 */
export function useStockRealtime(displayId: string | null | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!displayId) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['stock-levels', displayId] });
      void queryClient.invalidateQueries({ queryKey: ['display-overview', displayId] });
      void queryClient.invalidateQueries({ queryKey: ['stock-movements', displayId] });
      void queryClient.invalidateQueries({ queryKey: ['catalog-search'] });
    };
    // Canal propre à chaque abonnement : un écran remonté rapidement ne réutilise jamais un canal
    // déjà ouvert (le client refuse d'y ajouter des écouteurs après « subscribe »).
    const channel = supabase
      .channel(`stock-${displayId}-${Math.random().toString(36).slice(2, 10)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stock_levels', filter: `display_id=eq.${displayId}` },
        refresh,
      )
      .subscribe();
    const timer = setInterval(
      () => void queryClient.invalidateQueries({ queryKey: ['stock-levels', displayId] }),
      30_000,
    );
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      appState.remove();
      void supabase.removeChannel(channel);
    };
  }, [displayId, queryClient]);
}
