import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { reportIfSessionRevoked } from './session-events';

export const queryClient = new QueryClient({
  // Toute réponse « session révoquée » déconnecte l'appareil (voir SessionRevokedWatcher).
  queryCache: new QueryCache({ onError: reportIfSessionRevoked }),
  mutationCache: new MutationCache({ onError: reportIfSessionRevoked }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => {
        // Ne pas réessayer une erreur de droits ou métier : seulement les erreurs réseau.
        const message = (error as { message?: string })?.message ?? '';
        if (/GH_|42501|PT401|JWT/i.test(message)) return false;
        return failureCount < 2;
      },
    },
    mutations: { retry: false },
  },
});
