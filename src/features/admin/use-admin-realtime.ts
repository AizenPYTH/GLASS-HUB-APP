import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase/client';
import { useToast } from '@/ui';

import { isFreshSubmission, type OrderRow } from './order-alerts';

/**
 * Espace SNOWOLF en direct : chaque commande envoyée par une boutique déclenche une alerte
 * (message et vibration) et rafraîchit le tableau de bord ; chaque vente met à jour le suivi des
 * clients. Le serveur filtre : seule l'équipe SNOWOLF reçoit les commandes de toutes les boutiques.
 * En secours (réseau instable), les données sont relues chaque minute et au retour dans l'app.
 */
export function useAdminRealtime() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const toastRef = useRef(toast);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);
  const announced = useRef(new Set<string>());

  useEffect(() => {
    let pending: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (pending) return;
      pending = setTimeout(() => {
        pending = null;
        void queryClient.invalidateQueries({ queryKey: ['admin'] });
      }, 800);
    };
    const channel = supabase
      .channel(`admin-live-${Math.random().toString(36).slice(2, 10)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
        refresh();
        const order = payload.new as OrderRow;
        if (isFreshSubmission(order) && !announced.current.has(order.id!)) {
          announced.current.add(order.id!);
          toastRef.current({
            tone: 'info',
            title: 'Nouvelle commande',
            message: order.reference
              ? `Commande ${order.reference} à traiter`
              : 'Une boutique vient d’envoyer sa commande',
            action: { label: 'Voir', onPress: () => router.navigate('/admin/orders') },
          });
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'stock_levels' }, refresh)
      .subscribe();
    const timer = setInterval(refresh, 60_000);
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      if (pending) clearTimeout(pending);
      clearInterval(timer);
      appState.remove();
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);
}
