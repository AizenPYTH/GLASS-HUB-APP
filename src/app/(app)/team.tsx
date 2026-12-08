import { KeyRound, Share2, UserPlus, UserRound, UserX, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { roleLabels } from '@/features/auth/permissions';
import { useSession } from '@/features/auth/session-provider';
import {
  useInviteColleague,
  useRenewCode,
  useSetMemberStatus,
  useShopCode,
  useTeam,
  type NewCredentials,
  type TeamMember,
} from '@/features/team/api';
import { CredentialsView } from '@/features/team/credentials-view';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  NavBar,
  Notice,
  Screen,
  ScreenHeader,
  Sheet,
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
  const shopCode = useShopCode(shop?.shop_id);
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
      <Screen maxWidth={900}>
        <NavBar />
        <EmptyState icon={Users} title="Aucune boutique" message="Rien à afficher." />
      </Screen>
    );
  }

  function closeInvite() {
    setInviteOpen(false);
    setCredentials(null);
    setName('');
    setError(null);
  }

  function closeMember() {
    setMember(null);
    setConfirmDisable(false);
    setCredentials(null);
    setError(null);
  }

  async function createInvite() {
    if (name.trim().length < 2) {
      setError('Saisissez le prénom de votre collègue.');
      return;
    }
    setError(null);
    try {
      const result = await invite.mutateAsync({ shopId: shop!.shop_id, name });
      setCredentials(result);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  async function renewCode(target: TeamMember) {
    setError(null);
    try {
      const result = await renew.mutateAsync(target.id);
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
      closeMember();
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
  const hasActions = (m: TeamMember) =>
    m.userId !== context?.user_id &&
    ((!!m.loginId && ((m.pending && canInvite) || (canManage && !m.isOwner))) ||
      (canManage && !m.isOwner));

  return (
    <Screen maxWidth={900} refreshing={team.isRefetching} onRefresh={() => void team.refetch()}>
      <NavBar />
      <ScreenHeader title="Équipe" subtitle={shop.shop_name} />
      {canInvite ? (
        <Button
          label="Inviter un collègue"
          icon={UserPlus}
          onPress={() => {
            setError(null);
            setCredentials(null);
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
              onPress={hasActions(m) ? () => setMember(m) : undefined}
              testID={`member-${m.loginId ?? m.id}`}
            />
          ))}
        </ListGroup>
      )}

      {/* Une seule feuille par action : le contenu change d'étape (iOS n'enchaîne pas deux feuilles). */}
      <Sheet
        visible={inviteOpen}
        onClose={closeInvite}
        title={credentials ? 'Invitation prête' : 'Inviter un collègue'}
        subtitle={
          credentials ? undefined : 'Il aura son propre identifiant et verra le même présentoir.'
        }
        icon={credentials ? Share2 : UserPlus}>
        {credentials ? (
          <CredentialsView
            credentials={credentials}
            shopName={shop.shop_name}
            shopCode={shopCode.data}
            onDone={closeInvite}
          />
        ) : (
          <View style={styles.actions}>
            <TextField
              label="Prénom"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={() => void createInvite()}
              testID="invite-name"
            />
            {error ? <Notice tone="danger" message={error} /> : null}
            <Button
              label="Créer l’invitation"
              icon={UserPlus}
              loading={invite.isPending}
              onPress={() => void createInvite()}
              testID="invite-sheet"
            />
            <Button label="Annuler" variant="ghost" onPress={closeInvite} />
          </View>
        )}
      </Sheet>

      <Sheet
        visible={!!member}
        onClose={closeMember}
        title={
          credentials
            ? 'Nouveau code prêt'
            : confirmDisable
              ? 'Désactiver l’accès ?'
              : (member?.name ?? member?.loginId ?? 'Membre')
        }
        subtitle={
          credentials
            ? undefined
            : confirmDisable
              ? `${member?.name ?? member?.loginId ?? 'Ce membre'} ne pourra plus se connecter à la boutique.`
              : member?.pending
                ? 'Invitation pas encore utilisée.'
                : member?.loginId
                  ? `Identifiant : ${member.loginId}`
                  : undefined
        }
        icon={credentials ? Share2 : confirmDisable ? UserX : UserRound}
        tone={confirmDisable && !credentials ? 'danger' : 'accent'}>
        {credentials ? (
          <CredentialsView
            credentials={credentials}
            shopName={shop.shop_name}
            shopCode={shopCode.data}
            onDone={closeMember}
          />
        ) : (
          <View style={styles.actions}>
            {error ? <Notice tone="danger" message={error} /> : null}
            {confirmDisable && member ? (
              <Button
                label="Désactiver"
                variant="danger"
                icon={UserX}
                loading={setStatus.isPending}
                onPress={() => void toggleStatus(member)}
                testID="member-confirm-disable"
              />
            ) : (
              <>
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
                    loading={setStatus.isPending}
                    onPress={() =>
                      member.status === 'active'
                        ? setConfirmDisable(true)
                        : void toggleStatus(member)
                    }
                    testID="member-toggle"
                  />
                ) : null}
              </>
            )}
            <Button
              label={confirmDisable ? 'Annuler' : 'Fermer'}
              variant="ghost"
              onPress={confirmDisable ? () => setConfirmDisable(false) : closeMember}
              testID="member-close"
            />
          </View>
        )}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { gap: spacing.sm } });
