import {
  Lock,
  Mail,
  MailX,
  ShieldCheck,
  UserCog,
  UserPlus,
  UserRound,
  UserX,
} from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { roleDescriptions, roleLabels, type ShopRole } from '@/features/auth/permissions';
import { useSession } from '@/features/auth/session-provider';
import {
  useInviteMember,
  useRevokeInvitation,
  useSetMemberRole,
  useSetMemberStatus,
  useShopInvitations,
  useTeam,
  type TeamMember,
} from '@/features/team/api';
import { toUserMessage } from '@/lib/errors';
import { formatDate, plural } from '@/lib/format';
import {
  Badge,
  Button,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  NavBar,
  Notice,
  Screen,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  SkeletonList,
  Text,
  TextField,
  spacing,
  useToast,
} from '@/ui';

const roleOptions = [
  { value: 'employee', label: 'Employé' },
  { value: 'manager', label: 'Responsable' },
  { value: 'admin', label: 'Admin.' },
] as const;

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Équipe de la boutique : membres, rôles, invitations (Administrateur de la boutique). */
export default function TeamScreen() {
  const { shop, context, can } = useSession();
  const manage = can('team.manage');
  const team = useTeam(shop?.shop_id);
  const invitations = useShopInvitations(shop?.shop_id, manage);
  const invite = useInviteMember();
  const revoke = useRevokeInvitation();
  const setRole = useSetMemberRole();
  const setStatus = useSetMemberStatus();
  const toast = useToast();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [role, setRoleChoice] = useState<ShopRole>('employee');
  const [member, setMember] = useState<TeamMember | null>(null);
  const [memberRole, setMemberRole] = useState<ShopRole>('employee');
  const [confirmStatus, setConfirmStatus] = useState(false);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!shop) {
    return (
      <Screen>
        <NavBar />
        <EmptyState
          icon={UserRound}
          title="Aucune boutique"
          message="Rejoignez une boutique pour voir son équipe."
        />
      </Screen>
    );
  }

  const active = (team.data ?? []).filter((m) => m.status === 'active');
  const disabled = (team.data ?? []).filter((m) => m.status === 'disabled');
  const isSelf = (m: TeamMember) => m.userId === context?.user_id;
  const editable = (m: TeamMember) => manage && !m.isOwner && !isSelf(m);

  function openMember(m: TeamMember) {
    setError(null);
    setMember(m);
    setMemberRole(m.role);
  }

  async function sendInvite() {
    if (!shop) return;
    if (!EMAIL.test(email.trim())) {
      setError('Adresse e-mail invalide.');
      return;
    }
    setError(null);
    try {
      await invite.mutateAsync({ shopId: shop.shop_id, email, role });
      toast({
        tone: 'success',
        title: 'Invitation enregistrée',
        message: `${email.trim().toLowerCase()} · ${roleLabels[role]}`,
      });
      setInviteOpen(false);
      setEmail('');
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  async function saveRole() {
    if (!member) return;
    setError(null);
    try {
      await setRole.mutateAsync({ memberId: member.id, role: memberRole });
      toast({
        tone: 'success',
        title: 'Rôle modifié',
        message: `${member.name ?? member.email ?? 'Membre'} · ${roleLabels[memberRole]}`,
      });
      setMember(null);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  async function toggleStatus() {
    if (!member) return;
    setError(null);
    const next = member.status === 'active' ? 'disabled' : 'active';
    try {
      await setStatus.mutateAsync({ memberId: member.id, status: next });
      toast({
        tone: 'success',
        title: next === 'disabled' ? 'Accès désactivé' : 'Accès réactivé',
        message: member.name ?? member.email ?? undefined,
      });
      setConfirmStatus(false);
      setMember(null);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  const renderMember = (m: TeamMember) => (
    <ListRow
      key={m.id}
      icon={m.isOwner ? ShieldCheck : m.status === 'disabled' ? UserX : UserRound}
      title={`${m.name ?? m.email ?? (m.status === 'disabled' ? 'Compte supprimé' : 'Membre')}${isSelf(m) ? ' (vous)' : ''}`}
      subtitle={m.email && m.name ? m.email : roleDescriptions[m.role]}
      trailing={
        <Badge
          label={
            m.status === 'disabled' ? 'Désactivé' : m.isOwner ? 'Propriétaire' : roleLabels[m.role]
          }
          tone={m.status === 'disabled' ? 'neutral' : m.isOwner ? 'success' : 'accent'}
        />
      }
      onPress={editable(m) ? () => openMember(m) : undefined}
      testID={`member-${m.email ?? m.id}`}
    />
  );

  return (
    <Screen refreshing={team.isRefetching} onRefresh={() => void team.refetch()}>
      <NavBar />
      <ScreenHeader
        title="Équipe"
        subtitle={`${shop.shop_name} · ${plural(active.length, 'membre actif', 'membres actifs')}`}
      />

      {manage ? (
        <Button
          label="Inviter une personne"
          icon={UserPlus}
          onPress={() => {
            setError(null);
            setInviteOpen(true);
          }}
          testID="team-invite"
        />
      ) : (
        <Notice
          tone="info"
          message="Seuls les administrateurs de la boutique peuvent inviter ou modifier les membres."
        />
      )}

      {team.error ? (
        <ErrorState message={toUserMessage(team.error)} onRetry={() => void team.refetch()} />
      ) : team.isLoading ? (
        <SkeletonList rows={3} />
      ) : (
        <>
          <SectionHeader title="Membres actifs" count={active.length} />
          <ListGroup>{active.map(renderMember)}</ListGroup>
          {disabled.length > 0 ? (
            <>
              <SectionHeader title="Accès désactivés" count={disabled.length} />
              <ListGroup>{disabled.map(renderMember)}</ListGroup>
            </>
          ) : null}
        </>
      )}

      {manage && (invitations.data?.length ?? 0) > 0 ? (
        <>
          <SectionHeader title="Invitations en attente" count={invitations.data?.length} />
          <ListGroup>
            {(invitations.data ?? []).map((inv) => (
              <ListRow
                key={inv.id}
                icon={Mail}
                title={inv.email}
                subtitle={`${roleLabels[inv.role]} · expire le ${formatDate(inv.expires_at)}`}
                trailing={<Badge label="En attente" tone="warning" dot />}
                onPress={inv.is_owner ? undefined : () => setRevokeId(inv.id)}
              />
            ))}
          </ListGroup>
        </>
      ) : null}

      {manage ? (
        <Notice
          tone="warning"
          title="E-mails d’invitation"
          message="L’invitation est enregistrée et sécurisée côté serveur. L’envoi automatique de l’e-mail d’activation n’est pas encore branché (service d’e-mails à configurer) : en attendant, SNOWOLF transmet le lien d’activation."
        />
      ) : null}

      <ConfirmSheet
        visible={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Inviter une personne"
        message="Elle rejoindra la boutique uniquement après avoir accepté l’invitation."
        icon={UserPlus}
        confirmLabel="Enregistrer l’invitation"
        onConfirm={() => void sendInvite()}
        loading={invite.isPending}
        error={error}
        testID="invite-confirm">
        <TextField
          label="Adresse e-mail"
          icon={Mail}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          placeholder="prenom@boutique.fr"
          testID="invite-email"
        />
        <SegmentedControl
          options={roleOptions}
          value={role}
          onChange={setRoleChoice}
          accessibilityLabel="Rôle"
        />
        <Text variant="footnote" color="textSecondary">
          {roleDescriptions[role]}
        </Text>
      </ConfirmSheet>

      <ConfirmSheet
        visible={!!member && !confirmStatus}
        onClose={() => setMember(null)}
        title={member?.name ?? member?.email ?? 'Membre'}
        message={member?.email ?? undefined}
        icon={UserCog}
        confirmLabel="Enregistrer le rôle"
        onConfirm={() => void saveRole()}
        confirmDisabled={!member || memberRole === member.role}
        loading={setRole.isPending}
        error={error}>
        <SegmentedControl
          options={roleOptions}
          value={memberRole}
          onChange={setMemberRole}
          accessibilityLabel="Rôle"
        />
        <Text variant="footnote" color="textSecondary">
          {roleDescriptions[memberRole]}
        </Text>
        <View style={styles.statusAction}>
          <Button
            label={member?.status === 'active' ? 'Désactiver l’accès' : 'Réactiver l’accès'}
            icon={member?.status === 'active' ? UserX : UserRound}
            variant={member?.status === 'active' ? 'danger' : 'secondary'}
            size="md"
            onPress={() => {
              setError(null);
              setConfirmStatus(true);
            }}
          />
        </View>
      </ConfirmSheet>

      <ConfirmSheet
        visible={!!member && confirmStatus}
        onClose={() => setConfirmStatus(false)}
        title={member?.status === 'active' ? 'Désactiver l’accès ?' : 'Réactiver l’accès ?'}
        message={
          member?.status === 'active'
            ? 'La personne ne pourra plus consulter le stock ni déclarer de ventes pour cette boutique. Son historique est conservé.'
            : 'La personne retrouvera l’accès avec son rôle actuel.'
        }
        icon={member?.status === 'active' ? Lock : UserRound}
        tone={member?.status === 'active' ? 'danger' : 'primary'}
        confirmLabel={member?.status === 'active' ? 'Désactiver' : 'Réactiver'}
        onConfirm={() => void toggleStatus()}
        loading={setStatus.isPending}
        error={error}
      />

      <ConfirmSheet
        visible={!!revokeId}
        onClose={() => setRevokeId(null)}
        title="Annuler l’invitation ?"
        message="Le lien d’invitation ne fonctionnera plus. Vous pourrez inviter de nouveau cette adresse."
        icon={MailX}
        tone="danger"
        confirmLabel="Annuler l’invitation"
        cancelLabel="Garder"
        loading={revoke.isPending}
        error={error}
        onConfirm={() =>
          void (async () => {
            try {
              if (revokeId) await revoke.mutateAsync(revokeId);
              toast({ tone: 'success', title: 'Invitation annulée' });
              setRevokeId(null);
            } catch (e) {
              setError(toUserMessage(e));
            }
          })()
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusAction: { marginTop: spacing.xs },
});
