import { KeyRound, UserPlus, UserRound, UserX, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { roleLabels } from '@/features/auth/permissions';
import { useSession } from '@/features/auth/session-provider';
import {
  useInviteColleague,
  useRenewCode,
  useSetMemberStatus,
  useTeam,
  type NewCredentials,
  type TeamMember,
} from '@/features/team/api';
import { CredentialsSheet } from '@/features/team/credentials-sheet';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  NavBar,
  Screen,
  ScreenHeader,
  SkeletonList,
  TextField,
  spacing,
  useToast,
} from '@/ui';

/**
 * Équipe : inviter un collègue (identifiant + code à partager), voir qui travaille dans la
 * boutique. Le propriétaire peut désactiver un accès ou donner un nouveau code.
 */
export default function TeamScreen() {
  const { shop, context, can } = useSession();
  const team = useTeam(shop?.shop_id);
  const invite = useInviteColleague();
  const renew = useRenewCode();
  const setStatus = useSetMemberStatus();
  const toast = useToast();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<NewCredentials | null>(null);
  const [member, setMember] = useState<TeamMember | null>(null);
  const [confirmDisable, setConfirmDisable] = useState(false);
  const canInvite = can('team.invite');
  const canManage = can('team.manage');

  if (!shop) {
    return (
      <Screen>
        <NavBar />
        <EmptyState icon={Users} title="Aucune boutique" message="Rien à afficher." />
      </Screen>
    );
  }

  async function createInvite() {
    if (name.trim().length < 2) {
      setError('Saisissez le prénom de votre collègue.');
      return;
    }
    setError(null);
    try {
      const result = await invite.mutateAsync({ shopId: shop!.shop_id, name });
      setInviteOpen(false);
      setName('');
      setCredentials(result);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  async function renewCode(target: TeamMember) {
    setError(null);
    try {
      const result = await renew.mutateAsync(target.id);
      setMember(null);
      setCredentials(result);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  async function toggleStatus(target: TeamMember) {
    setError(null);
    const next = target.status === 'active' ? 'disabled' : 'active';
    try {
      await setStatus.mutateAsync({ memberId: target.id, status: next });
      setConfirmDisable(false);
      setMember(null);
      toast({
        tone: 'success',
        title: next === 'disabled' ? 'Accès désactivé' : 'Accès réactivé',
        message: target.name ?? target.loginId ?? undefined,
      });
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  const isSelf = member?.userId === context?.user_id;
  const canRenew =
    !!member?.loginId &&
    !isSelf &&
    ((member.pending && canInvite) || (canManage && !member.isOwner));
  const canToggle = !!member && canManage && !member.isOwner && !isSelf;

  return (
    <Screen refreshing={team.isRefetching} onRefresh={() => void team.refetch()}>
      <NavBar />
      <ScreenHeader title="Équipe" subtitle={shop.shop_name} />
      {canInvite ? (
        <Button
          label="Inviter un collègue"
          icon={UserPlus}
          onPress={() => {
            setError(null);
            setInviteOpen(true);
          }}
          testID="team-invite"
        />
      ) : null}

      {team.error ? (
        <ErrorState message={toUserMessage(team.error)} onRetry={() => void team.refetch()} />
      ) : team.isLoading ? (
        <SkeletonList rows={3} />
      ) : (
        <ListGroup>
          {(team.data ?? []).map((m) => (
            <ListRow
              key={m.id}
              icon={UserRound}
              title={m.name ?? m.loginId ?? m.email ?? 'Membre'}
              subtitle={[m.isOwner ? 'Propriétaire' : roleLabels[m.role], m.loginId]
                .filter(Boolean)
                .join(' · ')}
              trailing={
                m.status === 'disabled' ? (
                  <Badge label="Désactivé" tone="neutral" />
                ) : m.pending ? (
                  <Badge label="En attente" tone="warning" />
                ) : null
              }
              onPress={canInvite || canManage ? () => setMember(m) : undefined}
              testID={`member-${m.loginId ?? m.id}`}
            />
          ))}
        </ListGroup>
      )}

      <ConfirmSheet
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Inviter un collègue"
        message="Il aura son propre identifiant et verra le même présentoir."
        confirmLabel="Créer l’invitation"
        icon={UserPlus}
        onConfirm={() => void createInvite()}
        loading={invite.isPending}
        error={error}
        testID="invite-sheet">
        <TextField
          label="Prénom"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={() => void createInvite()}
          testID="invite-name"
        />
      </ConfirmSheet>

      <ConfirmSheet
        visible={!!member && !confirmDisable}
        onClose={() => setMember(null)}
        title={member?.name ?? member?.loginId ?? 'Membre'}
        message={
          member?.pending
            ? 'Invitation pas encore utilisée.'
            : member?.loginId
              ? `Identifiant : ${member.loginId}`
              : undefined
        }
        confirmLabel="Fermer"
        tone="primary"
        onConfirm={() => setMember(null)}
        error={error}>
        <View style={styles.actions}>
          {canRenew && member ? (
            <Button
              label="Nouveau code"
              variant="secondary"
              icon={KeyRound}
              loading={renew.isPending}
              onPress={() => void renewCode(member)}
              testID="member-renew"
            />
          ) : null}
          {canToggle && member ? (
            <Button
              label={member.status === 'active' ? 'Désactiver l’accès' : 'Réactiver l’accès'}
              variant={member.status === 'active' ? 'danger' : 'secondary'}
              icon={UserX}
              onPress={() =>
                member.status === 'active' ? setConfirmDisable(true) : void toggleStatus(member)
              }
              testID="member-toggle"
            />
          ) : null}
        </View>
      </ConfirmSheet>

      <ConfirmSheet
        visible={!!member && confirmDisable}
        onClose={() => setConfirmDisable(false)}
        title="Désactiver l’accès ?"
        message={`${member?.name ?? member?.loginId ?? 'Ce membre'} ne pourra plus se connecter à la boutique.`}
        confirmLabel="Désactiver"
        tone="danger"
        icon={UserX}
        loading={setStatus.isPending}
        error={error}
        onConfirm={() => member && void toggleStatus(member)}
      />

      <CredentialsSheet
        credentials={credentials}
        shopName={shop.shop_name}
        onClose={() => setCredentials(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { gap: spacing.sm } });
