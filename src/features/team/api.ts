import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ShopRole } from '@/features/auth/permissions';
import { supabase } from '@/lib/supabase/client';

export type TeamMember = {
  id: string;
  userId: string;
  role: ShopRole;
  isOwner: boolean;
  status: 'active' | 'disabled';
  joinedAt: string;
  name: string | null;
  email: string | null;
};

/** Membres d'une boutique (lecture soumise aux règles RLS du serveur). */
export function useTeam(shopId: string | undefined) {
  return useQuery({
    queryKey: ['team', shopId],
    enabled: !!shopId,
    queryFn: async (): Promise<TeamMember[]> => {
      const { data, error } = await supabase
        .from('shop_members')
        .select('id, user_id, role, is_owner, status, joined_at')
        .eq('shop_id', shopId!)
        .order('joined_at');
      if (error) throw error;
      const ids = (data ?? []).map((m) => m.user_id);
      const profiles = ids.length
        ? await supabase.from('profiles').select('id, full_name, email').in('id', ids)
        : { data: [], error: null };
      if (profiles.error) throw profiles.error;
      const byId = new Map((profiles.data ?? []).map((p) => [p.id, p]));
      return (data ?? []).map((m) => ({
        id: m.id,
        userId: m.user_id,
        role: m.role,
        isOwner: m.is_owner,
        status: m.status,
        joinedAt: m.joined_at,
        name: byId.get(m.user_id)?.full_name ?? null,
        email: byId.get(m.user_id)?.email ?? null,
      }));
    },
  });
}

/** Invitations encore en attente (ni acceptées, ni refusées, ni révoquées, ni expirées). */
export function useShopInvitations(shopId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['team-invitations', shopId],
    enabled: !!shopId && enabled,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('shop_invitations')
        .select('id, email, role, is_owner, created_at, expires_at')
        .eq('shop_id', shopId!)
        .is('accepted_at', null)
        .is('revoked_at', null)
        .is('declined_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

function useInvalidateTeam() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['team'] }),
      queryClient.invalidateQueries({ queryKey: ['team-invitations'] }),
    ]);
}

export function useInviteMember() {
  const invalidate = useInvalidateTeam();
  return useMutation({
    mutationFn: async (input: { shopId: string; email: string; role: ShopRole }) => {
      const { data, error } = await supabase.rpc('invite_shop_member', {
        p_shop_id: input.shopId,
        p_email: input.email.trim().toLowerCase(),
        p_role: input.role,
      });
      if (error) throw error;
      return data;
    },
    onSettled: invalidate,
  });
}

export function useRevokeInvitation() {
  const invalidate = useInvalidateTeam();
  return useMutation({
    mutationFn: async (invitationId: string) => {
      const { error } = await supabase.rpc('revoke_invitation', { p_invitation_id: invitationId });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useSetMemberRole() {
  const invalidate = useInvalidateTeam();
  return useMutation({
    mutationFn: async (input: { memberId: string; role: ShopRole }) => {
      const { error } = await supabase.rpc('set_member_role', {
        p_member_id: input.memberId,
        p_role: input.role,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useSetMemberStatus() {
  const invalidate = useInvalidateTeam();
  return useMutation({
    mutationFn: async (input: { memberId: string; status: 'active' | 'disabled' }) => {
      const { error } = await supabase.rpc('set_member_status', {
        p_member_id: input.memberId,
        p_status: input.status,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}
