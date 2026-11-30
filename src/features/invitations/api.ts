import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase/client';

export type Invitation = {
  id: string;
  shopName: string;
  shopCity: string | null;
  role: 'admin' | 'manager' | 'employee';
  isOwner: boolean;
  invitedByName: string | null;
  expiresAt: string;
};

/** Invitations en attente adressées à l'utilisateur connecté (e-mail vérifié requis côté serveur). */
export function useMyInvitations(enabled = true) {
  return useQuery({
    queryKey: ['my-invitations'],
    enabled,
    queryFn: async (): Promise<Invitation[]> => {
      const { data, error } = await supabase.rpc('get_my_invitations');
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id,
        shopName: row.shop_name,
        shopCity: row.shop_city ?? null,
        role: row.role,
        isOwner: row.is_owner,
        invitedByName: row.invited_by_name ?? null,
        expiresAt: row.expires_at,
      }));
    },
  });
}

function useRefreshAfterDecision() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['my-invitations'] }),
      queryClient.invalidateQueries({ queryKey: ['my-context'] }),
    ]);
}

/** Acceptation explicite d'UNE invitation : seul moment où l'utilisateur rejoint une boutique. */
export function useAcceptInvitation() {
  const refresh = useRefreshAfterDecision();
  return useMutation({
    mutationFn: async (invitationId: string) => {
      const { error } = await supabase.rpc('accept_invitation', { p_invitation_id: invitationId });
      if (error) throw error;
    },
    onSettled: refresh,
  });
}

export function useDeclineInvitation() {
  const refresh = useRefreshAfterDecision();
  return useMutation({
    mutationFn: async (invitationId: string) => {
      const { error } = await supabase.rpc('decline_invitation', { p_invitation_id: invitationId });
      if (error) throw error;
    },
    onSettled: refresh,
  });
}
