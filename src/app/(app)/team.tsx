import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ArrowLeft, User } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { roleDescriptions, roleLabels, type ShopRole } from '@/features/auth/permissions';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { supabase } from '@/lib/supabase/client';
import { Badge, ListGroup, ListRow, LoadingState, Notice, PressableScale, Screen, ScreenHeader, colors, spacing } from '@/ui';

/** Équipe de la boutique (lecture). Invitations et changements de rôle : phase « Équipe ». */
export default function TeamScreen() {
  const { shop } = useSession();
  const members = useQuery({
    queryKey: ['team', shop?.shop_id],
    enabled: !!shop,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('shop_members')
        .select('id, user_id, role, is_owner, status, joined_at')
        .eq('shop_id', shop!.shop_id)
        .order('joined_at');
      if (error) throw error;
      const ids = (data ?? []).map((m) => m.user_id);
      const profiles = ids.length
        ? await supabase.from('profiles').select('id, full_name, email').in('id', ids)
        : { data: [], error: null };
      if (profiles.error) throw profiles.error;
      const byId = new Map((profiles.data ?? []).map((p) => [p.id, p]));
      return (data ?? []).map((m) => ({ ...m, profile: byId.get(m.user_id) }));
    },
  });

  return (
    <Screen>
      <PressableScale onPress={() => router.back()} accessibilityLabel="Retour" style={styles.back}>
        <ArrowLeft size={22} color={colors.text} />
      </PressableScale>
      <ScreenHeader title="Équipe" subtitle={shop?.shop_name} />
      {members.isLoading ? <LoadingState /> : null}
      {members.error ? <Notice tone="danger" message={toUserMessage(members.error)} /> : null}
      <ListGroup title="Membres">
        {(members.data ?? []).map((m) => (
          <ListRow
            key={m.id}
            icon={User}
            title={m.profile?.full_name ?? m.profile?.email ?? 'Membre'}
            subtitle={roleDescriptions[m.role as ShopRole]}
            trailing={
              <Badge
                label={m.status === 'disabled' ? 'Désactivé' : m.is_owner ? 'Propriétaire' : roleLabels[m.role as ShopRole]}
                tone={m.status === 'disabled' ? 'neutral' : 'accent'}
              />
            }
          />
        ))}
      </ListGroup>
      <Notice
        tone="info"
        message="Les invitations d’employés et les changements de rôle arrivent dans la prochaine étape (envoi des e-mails d’invitation)."
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { width: 44, height: 44, justifyContent: 'center', marginTop: spacing.sm },
});
