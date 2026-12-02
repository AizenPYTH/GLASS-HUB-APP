import { useQueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';

import { clearDemoCatalogCache } from './demo-catalog';
import { DEMO_DISPLAY_ID } from './demo-display';
import { getDemoSnapshot, startDemo, stopDemo, subscribeDemo } from './demo-store';

/** État du mode démonstration (actif ou non). */
export function useDemoMode() {
  return useSyncExternalStore(subscribeDemo, getDemoSnapshot, getDemoSnapshot);
}

/** Démarrage / arrêt de la démonstration, en vidant les données affichées de la précédente. */
export function useDemoControls() {
  const queryClient = useQueryClient();
  const forgetDemoQueries = () =>
    queryClient.removeQueries({
      predicate: (query) => query.queryKey.includes(DEMO_DISPLAY_ID),
    });

  return {
    start: () => {
      forgetDemoQueries();
      clearDemoCatalogCache();
      startDemo();
    },
    stop: () => {
      stopDemo();
      clearDemoCatalogCache();
      forgetDemoQueries();
    },
  };
}
