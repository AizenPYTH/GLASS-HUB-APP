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
  /** Identifiant de connexion (comptes créés par SNOWOLF ou par un collègue). */
  loginId: string | null;
  /** Invitation pas encore utilisée : le collègue ne s'est pas encore connecté. */
  pending: boolean;
};

export type NewCredentials = {
  loginId: string;
  code: string;
  expiresAt: string;
  /** Code boutique (même pour toute l'équipe), à saisir après le scan du QR commun. */
  shopCode: string | null;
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
      const [profiles, logins] = ids.length
        ? await Promise.all([
            supabase.from('profiles').select('id, full_name, email').in('id', ids),
            supabase
              .from('account_logins')
              .select('user_id, login_id, must_change_password')
              .in('user_id', ids),
          ])
        : [
            { data: [], error: null },
            { data: [], error: null },
          ];
      if (profiles.error) throw profiles.error;
      if (logins.error) throw logins.error;
      const byId = new Map((profiles.data ?? []).map((p) => [p.id, p]));
      const loginById = new Map((logins.data ?? []).map((l) => [l.user_id, l]));
      return (data ?? []).map((m) => ({
        id: m.id,
        userId: m.user_id,
        role: m.role,
        isOwner: m.is_owner,
        status: m.status,
        joinedAt: m.joined_at,
        name: byId.get(m.user_id)?.full_name ?? null,
        email: byId.get(m.user_id)?.email ?? null,
        loginId: loginById.get(m.user_id)?.login_id ?? null,
        pending: loginById.get(m.user_id)?.must_change_password ?? false,
      }));
    },
  });
}

function useInvalidateTeam() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['team'] });
}

function toCredentials(data: unknown): NewCredentials {
  const value = data as { login_id: string; code: string; expires_at: string; shop_code?: string };
  return {
    loginId: value.login_id,
    code: value.code,
    expiresAt: value.expires_at,
    shopCode: value.shop_code ?? null,
  };
}

/** Invite un collègue : son compte (identifiant + code provisoire) rejoint la boutique. */
export function useInviteColleague() {
  const invalidate = useInvalidateTeam();
  return useMutation({
    mutationFn: async (input: { shopId: string; name: string }) => {
      const { data, error } = await supabase.rpc('invite_colleague', {
        p_shop_id: input.shopId,
        p_full_name: input.name.trim(),
      });
      if (error) throw error;
      return toCredentials(data);
    },
    onSettled: invalidate,
  });
}

/** Nouveau code provisoire (code perdu, expiré ou mot de passe oublié). */
export function useRenewCode() {
  const invalidate = useInvalidateTeam();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { data, error } = await supabase.rpc('renew_member_code', { p_member_id: memberId });
      if (error) throw error;
      return toCredentials(data);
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

/** Code boutique (même pour toute l'équipe), lu selon les règles RLS du serveur. */
export function useShopCode(shopId: string | undefined) {
  return useQuery({
    queryKey: ['shop-code', shopId],
    enabled: !!shopId,
    staleTime: Infinity,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase
        .from('shops')
        .select('shop_code')
        .eq('id', shopId!)
        .maybeSingle();
      if (error) throw error;
      return data?.shop_code ?? null;
    },
  });
}
