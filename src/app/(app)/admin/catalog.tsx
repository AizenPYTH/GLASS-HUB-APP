import { CircleAlert, Info, TriangleAlert } from 'lucide-react-native';

import { AdminHeader } from '@/features/admin/admin-header';
import { useCatalogIssues } from '@/features/admin/api';
import { toUserMessage } from '@/lib/errors';
import { Badge, EmptyState, ListGroup, ListRow, LoadingState, Notice, Screen } from '@/ui';

const severityLabel = { blocking: 'Bloquant', warning: 'À vérifier', info: 'Info' } as const;

export default function AdminCatalogScreen() {
  const issues = useCatalogIssues();
  const open = (issues.data ?? []).filter((i) => i.status === 'open');

  return (
    <Screen refreshing={issues.isRefetching} onRefresh={() => void issues.refetch()}>
      <AdminHeader title="Catalogue fournisseur" subtitle={`${open.length} anomalie(s) ouverte(s)`} />
      <Notice
        tone="info"
        message="Les données du fichier fournisseur sont conservées telles quelles. Les compatibilités douteuses restent signalées dans l’app tant qu’une personne de SNOWOLF ne les a pas validées ou rejetées."
      />
      {issues.isLoading ? <LoadingState /> : null}
      {issues.error ? <Notice tone="danger" message={toUserMessage(issues.error)} /> : null}
      {issues.data && issues.data.length === 0 ? (
        <EmptyState icon={Info} title="Aucun import" message="Le catalogue fournisseur n’a pas encore été importé (voir docs/catalogue.md)." />
      ) : null}
      {open.length > 0 ? (
        <ListGroup>
          {open.map((issue) => (
            <ListRow
              key={issue.id}
              icon={issue.severity === 'blocking' ? CircleAlert : issue.severity === 'warning' ? TriangleAlert : Info}
              title={issue.title}
              subtitle={[
                issue.product_codes.length ? issue.product_codes.join(', ') : null,
                issue.source_rows.length ? `Lignes ${issue.source_rows.slice(0, 6).join(', ')}${issue.source_rows.length > 6 ? '…' : ''}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              trailing={
                <Badge
                  label={severityLabel[issue.severity as keyof typeof severityLabel] ?? issue.severity}
                  tone={issue.severity === 'blocking' ? 'danger' : issue.severity === 'warning' ? 'warning' : 'neutral'}
                />
              }
            />
          ))}
        </ListGroup>
      ) : null}
    </Screen>
  );
}
