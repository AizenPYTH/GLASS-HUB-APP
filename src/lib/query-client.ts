import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => {
        // Ne pas réessayer une erreur de droits ou métier : seulement les erreurs réseau.
        const message = (error as { message?: string })?.message ?? '';
        if (/GH_|42501|JWT/i.test(message)) return false;
        return failureCount < 2;
      },
    },
    mutations: { retry: false },
  },
});
