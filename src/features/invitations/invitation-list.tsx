import { Mail } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { roleLabels } from '@/features/auth/permissions';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  Card,
  Notice,
  Sheet,
  Text,
  makeStyles,
  radius,
  spacing,
  useTheme,
} from '@/ui';

import {
  useAcceptInvitation,
  useDeclineInvitation,
  useMyInvitations,
  type Invitation,
} from './api';

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });

/**
 * Invitations en attente. L'utilisateur rejoint une boutique UNIQUEMENT en appuyant sur « Accepter ».
 * N'affiche rien s'il n'y a aucune invitation.
 */
export function InvitationList() {
  const { colors } = useTheme();
  const styles = useStyles();
  const invitations = useMyInvitations();
  const accept = useAcceptInvitation();
  const decline = useDeclineInvitation();
  const [declining, setDeclining] = useState<Invitation | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!invitations.data || invitations.data.length === 0) {
    return invitations.error ? (
      <Notice tone="danger" message={toUserMessage(invitations.error)} />
    ) : null;
  }

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <View style={styles.list}>
      <Text variant="caption" color="textTertiary">
        Invitations en attente
      </Text>
      {error ? <Notice tone="danger" message={error} /> : null}
      {invitations.data.map((invitation) => (
        <Card key={invitation.id} highlighted>
          <View style={styles.header}>
            <View style={styles.icon}>
              <Mail size={20} color={colors.accentText} />
            </View>
            <View style={styles.texts}>
              <Text variant="title3">{invitation.shopName}</Text>
              <Text variant="footnote" color="textSecondary">
                {[
                  invitation.shopCity,
                  invitation.invitedByName ? `invité par ${invitation.invitedByName}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Invitation à rejoindre la boutique'}
              </Text>
            </View>
          </View>
          <View style={styles.badges}>
            <Badge
              label={invitation.isOwner ? 'Propriétaire' : roleLabels[invitation.role]}
              tone="accent"
            />
            <Badge
              label={`Valable jusqu’au ${dateFormat.format(new Date(invitation.expiresAt))}`}
            />
          </View>
          <View style={styles.actions}>
            <Button
              label="Accepter et rejoindre"
              loading={accept.isPending && accept.variables === invitation.id}
              onPress={() => void run(() => accept.mutateAsync(invitation.id))}
              testID={`accept-invitation-${invitation.id}`}
            />
            <Button label="Refuser" variant="ghost" onPress={() => setDeclining(invitation)} />
          </View>
        </Card>
      ))}

      <Sheet
        visible={!!declining}
        onClose={() => setDeclining(null)}
        title="Refuser l’invitation ?"
        subtitle={
          declining
            ? `Vous ne rejoindrez pas « ${declining.shopName} ». La boutique devra vous inviter à nouveau.`
            : undefined
        }>
        <Button
          label="Refuser l’invitation"
          variant="danger"
          loading={decline.isPending}
          onPress={() =>
            void run(async () => {
              if (declining) await decline.mutateAsync(declining.id);
              setDeclining(null);
            })
          }
        />
        <Button label="Annuler" variant="ghost" onPress={() => setDeclining(null)} />
      </Sheet>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  list: { gap: spacing.md },
  header: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: spacing.xxs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  actions: { gap: spacing.xs, marginTop: spacing.lg },
}));
