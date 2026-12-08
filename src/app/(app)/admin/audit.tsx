import { History } from 'lucide-react-native';

import { AdminHeader } from '@/features/admin/admin-header';
import { auditActionLabels, useAuditLog } from '@/features/admin/api';
import { toUserMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { EmptyState, ErrorState, ListGroup, ListRow, Screen, SkeletonList } from '@/ui';

/** Journal des actions sensibles (immuable côté serveur) : prix, revues, stock, commandes, équipe. */
export default function AdminAuditScreen() {
  const audit = useAuditLog(150);
  return (
    <Screen maxWidth={900} refreshing={audit.isRefetching} onRefresh={() => void audit.refetch()}>
      <AdminHeader title="Journal d’activité" subtitle="150 dernières actions tracées" />
      {audit.error ? (
        <ErrorState message={toUserMessage(audit.error)} onRetry={() => void audit.refetch()} />
      ) : audit.isLoading ? (
        <SkeletonList rows={6} />
      ) : (audit.data?.length ?? 0) === 0 ? (
        <EmptyState icon={History} title="Journal vide" />
      ) : (
        <ListGroup>
          {(audit.data ?? []).map((entry) => (
            <ListRow
              key={entry.id}
              icon={History}
              title={auditActionLabels[entry.action] ?? entry.action}
              subtitle={`${formatDateTime(entry.created_at)}${entry.shops?.name ? ` · ${entry.shops.name}` : ' · SNOWOLF'}`}
            />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}
