import { ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react-native';
import { useState } from 'react';

import { AdminHeader } from '@/features/admin/admin-header';
import {
  useCompleteAccountDeletion,
  useDeleteAuthAccount,
  useDeletionRequests,
} from '@/features/admin/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { formatDateTime, formatRelative } from '@/lib/format';
import {
  Badge,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  Notice,
  Screen,
  SectionHeader,
  SkeletonList,
  TextField,
  useToast,
} from '@/ui';

type Target = {
  id: string;
  email: string | null;
  requestedAt: string;
  reason: string | null;
  step: 'anonymize' | 'delete';
};

const CONFIRM_WORD = 'SUPPRIMER';

/**
 * Demandes de suppression de compte, traitées en deux temps par SNOWOLF :
 *   1. anonymisation du profil (nom, e-mail, téléphone) — les accès sont déjà coupés ;
 *   2. suppression effective du compte de connexion (sessions fermées immédiatement), confirmée
 *      par la saisie de « SUPPRIMER ». L'historique des ventes et du stock est conservé, anonyme.
 */
export default function AdminAccountsScreen() {
  const { isPlatformAdmin } = useSession();
  const requests = useDeletionRequests();
  const complete = useCompleteAccountDeletion();
  const remove = useDeleteAuthAccount();
  const toast = useToast();
  const [target, setTarget] = useState<Target | null>(null);
  const [note, setNote] = useState('');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);

  const all = requests.data ?? [];
  const pending = all.filter((r) => r.status === 'pending');
  const toDelete = all.filter((r) => r.status === 'completed' && !r.auth_deleted_at);
  const done = all.filter(
    (r) => r.status !== 'pending' && (r.auth_deleted_at || r.status === 'cancelled'),
  );

  function open(r: (typeof all)[number], step: Target['step']) {
    if (!isPlatformAdmin) return;
    setError(null);
    setNote('');
    setTyped('');
    setTarget({ id: r.id, email: r.email, requestedAt: r.requested_at, reason: r.reason, step });
  }

  async function run() {
    if (!target) return;
    setError(null);
    try {
      if (target.step === 'anonymize') {
        await complete.mutateAsync({ requestId: target.id, note: note.trim() || undefined });
        toast({
          tone: 'success',
          title: 'Profil anonymisé',
          message: 'Étape suivante : suppression du compte de connexion.',
        });
      } else {
        await remove.mutateAsync({
          requestId: target.id,
          confirmation: typed.trim().toUpperCase(),
        });
        toast({
          tone: 'success',
          title: 'Compte supprimé définitivement',
          message: 'Sessions fermées, historique anonymisé.',
        });
      }
      setTarget(null);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <Screen
      maxWidth={900}
      refreshing={requests.isRefetching}
      onRefresh={() => void requests.refetch()}
      keyboardAware>
      <AdminHeader title="Suppressions de compte" subtitle="Demandes faites depuis l’application" />
      <Notice
        tone="info"
        message="Deux étapes : anonymisation du profil, puis suppression définitive du compte de connexion (toutes ses sessions sont fermées immédiatement). Les ventes et mouvements de stock sont conservés sans nom."
      />
      {requests.error ? (
        <ErrorState
          message={toUserMessage(requests.error)}
          onRetry={() => void requests.refetch()}
        />
      ) : requests.isLoading ? (
        <SkeletonList rows={3} />
      ) : (
        <>
          <SectionHeader title="1 · À anonymiser" count={pending.length} />
          {pending.length === 0 ? (
            <EmptyState icon={UserCheck} title="Aucune demande en attente" />
          ) : (
            <ListGroup>
              {pending.map((r) => (
                <ListRow
                  key={r.id}
                  icon={UserX}
                  title={r.email ?? 'Compte'}
                  subtitle={`Demandée ${formatRelative(r.requested_at)}${r.reason ? ` · « ${r.reason} »` : ''}`}
                  trailing={<Badge label="En attente" tone="danger" dot />}
                  onPress={isPlatformAdmin ? () => open(r, 'anonymize') : undefined}
                  testID={`deletion-anonymize-${r.email ?? r.id}`}
                />
              ))}
            </ListGroup>
          )}

          {toDelete.length > 0 ? (
            <>
              <SectionHeader title="2 · À supprimer définitivement" count={toDelete.length} />
              <ListGroup>
                {toDelete.map((r) => (
                  <ListRow
                    key={r.id}
                    icon={Trash2}
                    title={r.email ?? 'Compte anonymisé'}
                    subtitle={
                      r.processed_at
                        ? `Profil anonymisé le ${formatDateTime(r.processed_at)}`
                        : 'Profil anonymisé'
                    }
                    trailing={<Badge label="Étape 2" tone="warning" dot />}
                    onPress={isPlatformAdmin ? () => open(r, 'delete') : undefined}
                    testID={`deletion-delete-${r.email ?? r.id}`}
                  />
                ))}
              </ListGroup>
            </>
          ) : null}

          {done.length > 0 ? (
            <>
              <SectionHeader title="Terminées" count={done.length} />
              <ListGroup>
                {done.map((r) => (
                  <ListRow
                    key={r.id}
                    icon={ShieldCheck}
                    title={`Demande ${r.id.slice(0, 8)}`}
                    subtitle={
                      r.auth_deleted_at
                        ? `Compte supprimé le ${formatDateTime(r.auth_deleted_at)}`
                        : 'Demande annulée'
                    }
                  />
                ))}
              </ListGroup>
            </>
          ) : null}
        </>
      )}

      <ConfirmSheet
        visible={target?.step === 'anonymize'}
        onClose={() => setTarget(null)}
        title="Anonymiser le profil ?"
        message={
          target
            ? `${target.email ?? 'Compte'} · demandée le ${formatDateTime(target.requestedAt)}`
            : undefined
        }
        icon={UserX}
        tone="danger"
        confirmLabel="Anonymiser le profil"
        loading={complete.isPending}
        error={error}
        onConfirm={() => void run()}>
        <TextField
          label="Note interne (facultatif)"
          value={note}
          onChangeText={setNote}
          maxLength={500}
        />
      </ConfirmSheet>

      <ConfirmSheet
        visible={target?.step === 'delete'}
        onClose={() => setTarget(null)}
        title="Supprimer définitivement le compte ?"
        message={`Action irréversible : le compte de connexion est supprimé et toutes ses sessions sont fermées. Saisissez ${CONFIRM_WORD} pour confirmer.`}
        icon={Trash2}
        tone="danger"
        confirmLabel="Supprimer définitivement"
        cancelLabel="Annuler"
        confirmDisabled={typed.trim().toUpperCase() !== CONFIRM_WORD}
        loading={remove.isPending}
        error={error}
        onConfirm={() => void run()}
        testID="deletion-delete-confirm">
        <TextField
          label={`Saisissez ${CONFIRM_WORD}`}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
          testID="deletion-delete-word"
        />
      </ConfirmSheet>
    </Screen>
  );
}
