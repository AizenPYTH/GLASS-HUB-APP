import { UserCheck, UserX } from 'lucide-react-native';
import { useState } from 'react';

import { AdminHeader } from '@/features/admin/admin-header';
import { useCompleteAccountDeletion, useDeletionRequests } from '@/features/admin/api';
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

type Target = { id: string; email: string | null; requestedAt: string; reason: string | null };

/**
 * Demandes de suppression de compte : les accès sont déjà coupés ; la clôture anonymise le profil
 * (nom, e-mail, téléphone). Aucune donnée de vente ou de stock n'est supprimée.
 */
export default function AdminAccountsScreen() {
  const { isPlatformAdmin } = useSession();
  const requests = useDeletionRequests();
  const complete = useCompleteAccountDeletion();
  const toast = useToast();
  const [target, setTarget] = useState<Target | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const pending = (requests.data ?? []).filter((r) => r.status === 'pending');
  const done = (requests.data ?? []).filter((r) => r.status !== 'pending');

  return (
    <Screen refreshing={requests.isRefetching} onRefresh={() => void requests.refetch()}>
      <AdminHeader title="Suppressions de compte" subtitle="Demandes faites depuis l’application" />
      <Notice
        tone="info"
        message="La clôture anonymise le profil (nom, e-mail, téléphone). Le compte de connexion est ensuite à supprimer depuis la console d’authentification, opération irréversible non automatisée ici."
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
          <SectionHeader title="À traiter" count={pending.length} />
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
                  onPress={
                    isPlatformAdmin
                      ? () => {
                          setError(null);
                          setNote('');
                          setTarget({
                            id: r.id,
                            email: r.email,
                            requestedAt: r.requested_at,
                            reason: r.reason,
                          });
                        }
                      : undefined
                  }
                />
              ))}
            </ListGroup>
          )}
          {done.length > 0 ? (
            <>
              <SectionHeader title="Traitées" count={done.length} />
              <ListGroup>
                {done.map((r) => (
                  <ListRow
                    key={r.id}
                    icon={UserCheck}
                    title={r.email ?? 'Compte anonymisé'}
                    subtitle={
                      r.processed_at ? `Clôturée le ${formatDateTime(r.processed_at)}` : r.status
                    }
                  />
                ))}
              </ListGroup>
            </>
          ) : null}
        </>
      )}

      <ConfirmSheet
        visible={!!target}
        onClose={() => setTarget(null)}
        title="Clôturer la demande ?"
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
        onConfirm={() =>
          void (async () => {
            if (!target) return;
            try {
              await complete.mutateAsync({ requestId: target.id, note: note.trim() || undefined });
              toast({ tone: 'success', title: 'Profil anonymisé' });
              setTarget(null);
            } catch (e) {
              setError(toUserMessage(e));
            }
          })()
        }>
        <TextField
          label="Note interne (facultatif)"
          value={note}
          onChangeText={setNote}
          maxLength={500}
        />
      </ConfirmSheet>
    </Screen>
  );
}
