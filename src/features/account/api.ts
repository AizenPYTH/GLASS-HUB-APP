import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase/client';

/**
 * Changement de mot de passe : le mot de passe actuel est vérifié par une reconnexion (session
 * récente exigée par `secure_password_change`), puis le nouveau est enregistré.
 */
export async function changePassword(email: string, currentPassword: string, newPassword: string) {
  const check = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password: currentPassword,
  });
  if (check.error) {
    if (check.error.code === 'invalid_credentials')
      throw Object.assign(new Error('current_password'), { code: 'current_password_invalid' });
    throw check.error;
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

/** Déconnexion de tous les appareils (révoque toutes les sessions du compte). */
export async function signOutEverywhere() {
  const { error } = await supabase.auth.signOut({ scope: 'global' });
  if (error) throw error;
}

/** Demande de suppression de compte en cours (visible uniquement par son auteur et SNOWOLF). */
export function useMyDeletionRequest(enabled = true) {
  return useQuery({
    queryKey: ['account-deletion'],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('account_deletion_requests')
        .select('id, status, requested_at')
        .eq('status', 'pending')
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}

/**
 * Demande de suppression de compte (exigence App Store) : les accès aux boutiques sont coupés
 * immédiatement ; SNOWOLF finalise (anonymisation) sans casser l'historique des ventes.
 */
export function useRequestAccountDeletion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (reason: string | null) => {
      const { data, error } = await supabase.rpc('request_account_deletion', {
        p_reason: reason ?? undefined,
      });
      if (error) throw error;
      return data;
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['account-deletion'] }),
        queryClient.invalidateQueries({ queryKey: ['my-context'] }),
      ]),
  });
}
