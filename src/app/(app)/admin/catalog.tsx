import { CircleAlert, ClipboardList, Info, ShieldCheck, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';

import { AdminHeader } from '@/features/admin/admin-header';
import {
  useCatalogIssues,
  useFlaggedCompatibilities,
  useResolveCatalogIssue,
  useReviewCompatibility,
  type ReviewDecision,
} from '@/features/admin/api';
import { useSession } from '@/features/auth/session-provider';
import { describeFlagReasons } from '@/features/catalog/flag-reasons';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  Notice,
  Screen,
  SegmentedControl,
  SkeletonList,
  Text,
  TextField,
  useToast,
} from '@/ui';

const severityLabel = { blocking: 'Bloquant', warning: 'À vérifier', info: 'Info' } as const;

const decisions = [
  { value: 'validated', label: 'Valider' },
  { value: 'rejected', label: 'Rejeter' },
  { value: 'flagged', label: 'À vérifier' },
] as const;

const decisionHelp: Record<ReviewDecision, string> = {
  validated:
    'La compatibilité sera affichée comme confirmée par SNOWOLF dans toutes les boutiques.',
  rejected:
    'Le modèle ne sera plus proposé pour cette référence. Les données fournisseur d’origine restent conservées.',
  flagged: 'La compatibilité reste signalée « à vérifier » ; votre motif est ajouté au dossier.',
};

type CompatTarget = { id: string; title: string; subtitle: string };
type IssueTarget = { id: string; title: string };

/**
 * Catalogue fournisseur : aucune compatibilité n'est validée sans décision humaine motivée.
 * Les données d'origine du fichier ne sont jamais modifiées (décisions tracées à part).
 */
export default function AdminCatalogScreen() {
  const { isPlatformAdmin } = useSession();
  const [tab, setTab] = useState<'compat' | 'issues'>('compat');
  const flagged = useFlaggedCompatibilities();
  const issues = useCatalogIssues();
  const review = useReviewCompatibility();
  const resolve = useResolveCatalogIssue();
  const toast = useToast();
  const [compat, setCompat] = useState<CompatTarget | null>(null);
  const [issue, setIssue] = useState<IssueTarget | null>(null);
  const [decision, setDecision] = useState<ReviewDecision>('validated');
  const [issueDecision, setIssueDecision] = useState<'resolved' | 'accepted'>('resolved');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const open = (issues.data ?? []).filter((i) => i.status === 'open');
  const noteValid = note.trim().length >= 5;

  async function submitReview() {
    if (!compat) return;
    setError(null);
    try {
      await review.mutateAsync({ compatibilityId: compat.id, decision, note: note.trim() });
      toast({
        tone: 'success',
        title: 'Décision enregistrée',
        message: `${compat.title} · ${decisions.find((d) => d.value === decision)?.label}`,
      });
      setCompat(null);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  async function submitIssue() {
    if (!issue) return;
    setError(null);
    try {
      await resolve.mutateAsync({ issueId: issue.id, status: issueDecision, note: note.trim() });
      toast({
        tone: 'success',
        title: issueDecision === 'resolved' ? 'Anomalie résolue' : 'Anomalie acceptée',
      });
      setIssue(null);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  const loading = tab === 'compat' ? flagged : issues;

  return (
    <Screen
      maxWidth={900}
      refreshing={flagged.isRefetching || issues.isRefetching}
      onRefresh={() => {
        void flagged.refetch();
        void issues.refetch();
      }}>
      <AdminHeader
        title="Catalogue fournisseur"
        subtitle="Décisions humaines, motivées et tracées"
      />
      <SegmentedControl
        options={[
          { value: 'compat', label: 'Compatibilités', count: flagged.data?.length },
          { value: 'issues', label: 'Anomalies', count: open.length },
        ]}
        value={tab}
        onChange={setTab}
        accessibilityLabel="Catalogue"
      />
      {!isPlatformAdmin ? (
        <Notice tone="info" message="Accès support : consultation uniquement." />
      ) : null}

      {loading.error ? (
        <ErrorState message={toUserMessage(loading.error)} onRetry={() => void loading.refetch()} />
      ) : loading.isLoading ? (
        <SkeletonList rows={5} />
      ) : tab === 'compat' ? (
        (flagged.data?.length ?? 0) === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="Rien à vérifier"
            message="Aucune compatibilité signalée en attente de décision."
          />
        ) : (
          <ListGroup>
            {(flagged.data ?? []).map((c) => {
              const title = `${c.products?.code ?? 'Réf.'} · ${c.device_models?.display_name ?? 'Modèle'}`;
              const subtitle = [
                c.device_models?.brands?.name,
                describeFlagReasons(c.flag_reasons).join(' '),
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <ListRow
                  key={c.id}
                  icon={TriangleAlert}
                  title={title}
                  subtitle={subtitle}
                  onPress={
                    isPlatformAdmin
                      ? () => {
                          setError(null);
                          setNote('');
                          setDecision('validated');
                          setCompat({ id: c.id, title, subtitle });
                        }
                      : undefined
                  }
                  testID={`compat-${c.id}`}
                />
              );
            })}
          </ListGroup>
        )
      ) : open.length === 0 ? (
        <EmptyState
          icon={Info}
          title="Aucune anomalie ouverte"
          message="Toutes les anomalies d’import ont été traitées."
        />
      ) : (
        <ListGroup>
          {open.map((i) => (
            <ListRow
              key={i.id}
              icon={
                i.severity === 'blocking'
                  ? CircleAlert
                  : i.severity === 'warning'
                    ? TriangleAlert
                    : Info
              }
              title={i.title}
              subtitle={[
                i.product_codes.length ? i.product_codes.join(', ') : null,
                i.source_rows.length
                  ? `Lignes ${i.source_rows.slice(0, 6).join(', ')}${i.source_rows.length > 6 ? '…' : ''}`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              trailing={
                <Badge
                  label={severityLabel[i.severity as keyof typeof severityLabel] ?? i.severity}
                  tone={
                    i.severity === 'blocking'
                      ? 'danger'
                      : i.severity === 'warning'
                        ? 'warning'
                        : 'neutral'
                  }
                />
              }
              onPress={
                isPlatformAdmin
                  ? () => {
                      setError(null);
                      setNote('');
                      setIssueDecision('resolved');
                      setIssue({ id: i.id, title: i.title });
                    }
                  : undefined
              }
            />
          ))}
        </ListGroup>
      )}

      <ConfirmSheet
        visible={!!compat}
        onClose={() => setCompat(null)}
        title="Décision sur la compatibilité"
        message={compat ? `${compat.title}\n${compat.subtitle}` : undefined}
        icon={ShieldCheck}
        tone={decision === 'rejected' ? 'danger' : 'primary'}
        confirmLabel="Enregistrer la décision"
        confirmDisabled={!noteValid}
        loading={review.isPending}
        error={error}
        onConfirm={() => void submitReview()}
        testID="compat-review-confirm">
        <SegmentedControl
          options={decisions}
          value={decision}
          onChange={setDecision}
          accessibilityLabel="Décision"
        />
        <Text variant="footnote" color="textSecondary">
          {decisionHelp[decision]}
        </Text>
        <TextField
          label="Motif (obligatoire)"
          value={note}
          onChangeText={setNote}
          maxLength={500}
          placeholder="Ex. vérifié sur un téléphone réel le 01/12"
          hint="5 caractères minimum : la décision et son auteur sont tracés."
          testID="compat-review-note"
        />
      </ConfirmSheet>

      <ConfirmSheet
        visible={!!issue}
        onClose={() => setIssue(null)}
        title="Traiter l’anomalie"
        message={issue?.title}
        icon={ClipboardList}
        confirmLabel="Enregistrer"
        confirmDisabled={!noteValid}
        loading={resolve.isPending}
        error={error}
        onConfirm={() => void submitIssue()}>
        <SegmentedControl
          options={[
            { value: 'resolved', label: 'Résolue' },
            { value: 'accepted', label: 'Acceptée' },
          ]}
          value={issueDecision}
          onChange={setIssueDecision}
          accessibilityLabel="Traitement"
        />
        <Text variant="footnote" color="textSecondary">
          {issueDecision === 'resolved'
            ? 'Le problème a été corrigé ou clarifié avec le fournisseur.'
            : 'L’anomalie est connue et sans conséquence pour les boutiques.'}
        </Text>
        <TextField
          label="Motif (obligatoire)"
          value={note}
          onChangeText={setNote}
          maxLength={500}
        />
      </ConfirmSheet>
    </Screen>
  );
}
