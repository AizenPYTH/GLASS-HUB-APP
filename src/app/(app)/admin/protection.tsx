import { Fingerprint, ShieldAlert, ShieldCheck, Store } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { AdminHeader } from '@/features/admin/admin-header';
import {
  catalogAlertLabels,
  identifyTrace,
  useCatalogProtection,
  useResolveCatalogAlert,
  useSetCatalogAccess,
  type CatalogAlert,
  type CatalogShopAccess,
  type TraceMatch,
} from '@/features/admin/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import {
  Badge,
  Button,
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
  spacing,
  useToast,
} from '@/ui';

type Tab = 'alerts' | 'shops' | 'trace';

const factors = [
  { value: '1', label: 'Normal' },
  { value: '2', label: '× 2' },
  { value: '5', label: '× 5' },
] as const;

const exemptions = [
  { value: 'keep', label: 'Inchangé' },
  { value: '0', label: 'Aucune' },
  { value: '24', label: '24 h' },
  { value: '168', label: '7 jours' },
] as const;

function alertDetail(alert: CatalogAlert): string {
  const d = alert.details ?? {};
  if (typeof d.distinct_searches === 'number') return `${d.distinct_searches} recherches différentes`;
  if (typeof d.refusals === 'number') return `${d.refusals} refus`;
  if (typeof d.models === 'number') return `${d.models} modèles vus`;
  return '';
}

/**
 * Protection du catalogue de compatibilités : alertes d'extraction (blocages temporaires),
 * droits d'accès par boutique et identification de l'origine d'une capture (filigrane).
 * Lecture : équipe SNOWOLF. Modification des droits : administrateur uniquement (contrôle serveur).
 */
export default function AdminProtectionScreen() {
  const { isPlatformAdmin } = useSession();
  const protection = useCatalogProtection();
  const resolve = useResolveCatalogAlert();
  const setAccess = useSetCatalogAccess();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('alerts');
  const [alert, setAlert] = useState<CatalogAlert | null>(null);
  const [shop, setShop] = useState<CatalogShopAccess | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [searchEnabled, setSearchEnabled] = useState<'on' | 'off'>('on');
  const [fullList, setFullList] = useState<'no' | 'yes'>('no');
  const [factor, setFactor] = useState<string>('1');
  const [exempt, setExempt] = useState<string>('keep');
  const [trace, setTrace] = useState('');
  const [traceResult, setTraceResult] = useState<TraceMatch[] | null>(null);
  const [traceError, setTraceError] = useState<string | null>(null);
  const [tracing, setTracing] = useState(false);

  const data = protection.data;
  const openAlerts = (data?.alerts ?? []).filter((a) => a.open);

  function openShop(s: CatalogShopAccess) {
    setError(null);
    setNote(s.note ?? '');
    setSearchEnabled(s.search_enabled ? 'on' : 'off');
    setFullList(s.full_compatibility_list ? 'yes' : 'no');
    setFactor(String(Number(s.limit_factor)));
    setExempt('keep');
    setShop(s);
  }

  async function submitAlert() {
    if (!alert) return;
    setError(null);
    try {
      await resolve.mutateAsync({ alertId: alert.id, note: note.trim() });
      toast({ tone: 'success', title: 'Alerte close', message: 'Le blocage éventuel est levé.' });
      setAlert(null);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  async function submitShop() {
    if (!shop) return;
    setError(null);
    try {
      await setAccess.mutateAsync({
        shopId: shop.shop_id,
        searchEnabled: searchEnabled === 'on',
        fullCompatibilityList: fullList === 'yes',
        limitFactor: Number(factor),
        exemptHours: exempt === 'keep' ? null : Number(exempt),
        note: note.trim() || null,
      });
      toast({ tone: 'success', title: 'Droits enregistrés', message: shop.name });
      setShop(null);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  async function runTrace() {
    setTraceError(null);
    setTraceResult(null);
    setTracing(true);
    try {
      setTraceResult(await identifyTrace(trace));
    } catch (e) {
      setTraceError(toUserMessage(e));
    } finally {
      setTracing(false);
    }
  }

  return (
    <Screen
      maxWidth={900}
      refreshing={protection.isRefetching}
      onRefresh={() => void protection.refetch()}>
      <AdminHeader
        title="Protection du catalogue"
        subtitle="Alertes d’extraction, droits par boutique, filigranes"
      />
      <SegmentedControl
        options={[
          { value: 'alerts', label: 'Alertes', count: openAlerts.length },
          { value: 'shops', label: 'Boutiques' },
          { value: 'trace', label: 'Filigrane' },
        ]}
        value={tab}
        onChange={setTab}
        accessibilityLabel="Protection du catalogue"
      />
      {!isPlatformAdmin ? (
        <Notice
          tone="info"
          message="Accès support : vous pouvez clore une alerte, pas modifier les droits."
        />
      ) : null}

      {tab === 'trace' ? (
        <View style={{ gap: spacing.md }}>
          <Text variant="footnote" color="textSecondary">
            Les résultats de recherche affichent en filigrane « xxxx·yyyy » : la boutique puis le
            compte. Saisissez ce que vous lisez sur la capture.
          </Text>
          <TextField
            label="Filigrane relevé"
            value={trace}
            onChangeText={setTrace}
            autoCapitalize="none"
            placeholder="ex. 0d00·a1b2"
            maxLength={20}
            testID="trace-input"
          />
          <Button
            label="Identifier"
            icon={Fingerprint}
            onPress={() => void runTrace()}
            loading={tracing}
            disabled={trace.replace(/[^0-9a-f]/gi, '').length < 4}
            testID="trace-submit"
          />
          {traceError ? <Notice tone="danger" message={traceError} /> : null}
          {traceResult ? (
            traceResult.length === 0 ? (
              <EmptyState icon={Fingerprint} title="Aucune boutique ne correspond" />
            ) : (
              <ListGroup>
                {traceResult.flatMap((match) =>
                  match.members.length === 0
                    ? [
                        <ListRow
                          key={match.shop_id}
                          icon={Store}
                          tone="admin"
                          title={match.shop_name}
                          subtitle="Boutique reconnue · compte non trouvé"
                        />,
                      ]
                    : match.members.map((member) => (
                        <ListRow
                          key={`${match.shop_id}:${member.user_id}`}
                          icon={Store}
                          tone="admin"
                          title={member.name ?? 'Compte sans nom'}
                          subtitle={`${match.shop_name} · ${member.role} · ${member.status}`}
                        />
                      )),
                )}
              </ListGroup>
            )
          ) : null}
        </View>
      ) : protection.error ? (
        <ErrorState
          message={toUserMessage(protection.error)}
          onRetry={() => void protection.refetch()}
        />
      ) : protection.isLoading ? (
        <SkeletonList rows={5} />
      ) : tab === 'alerts' ? (
        (data?.alerts.length ?? 0) === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="Aucune alerte"
            message="Aucun comportement inhabituel n’a été repéré."
          />
        ) : (
          <ListGroup>
            {(data?.alerts ?? []).map((a) => (
              <ListRow
                key={a.id}
                icon={ShieldAlert}
                tone="admin"
                title={catalogAlertLabels[a.reason] ?? a.reason}
                subtitle={[
                  a.shop_name ?? 'Sans boutique',
                  a.user_name,
                  alertDetail(a),
                  formatDateTime(a.updated_at),
                  a.blocked && a.blocked_until
                    ? `bloqué jusqu’au ${formatDateTime(a.blocked_until)}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                trailing={
                  <Badge
                    label={!a.open ? 'Traitée' : a.blocked ? 'Bloqué' : 'Ouverte'}
                    tone={!a.open ? 'neutral' : a.blocked ? 'danger' : 'warning'}
                  />
                }
                onPress={
                  a.open
                    ? () => {
                        setError(null);
                        setNote('');
                        setAlert(a);
                      }
                    : undefined
                }
                testID={`catalog-alert-${a.id}`}
              />
            ))}
          </ListGroup>
        )
      ) : (
        <ListGroup>
          {(data?.shops ?? []).map((s) => (
            <ListRow
              key={s.shop_id}
              icon={Store}
              tone="admin"
              title={s.name}
              subtitle={`${s.searches_7d} recherches (7 j) · ${s.models_7d} modèles vus (7 j) · ${s.models_30d} / ${data?.models_total ?? '?'} (30 j)`}
              trailing={
                !s.search_enabled ? (
                  <Badge label="Suspendue" tone="danger" />
                ) : s.full_compatibility_list ? (
                  <Badge label="Liste complète" tone="warning" />
                ) : s.alerts_open > 0 ? (
                  <Badge label={`${s.alerts_open} alerte${s.alerts_open > 1 ? 's' : ''}`} tone="warning" />
                ) : undefined
              }
              onPress={isPlatformAdmin ? () => openShop(s) : undefined}
              testID={`catalog-shop-${s.shop_id}`}
            />
          ))}
        </ListGroup>
      )}

      <ConfirmSheet
        visible={!!alert}
        onClose={() => setAlert(null)}
        title="Clore l’alerte"
        message={
          alert
            ? `${catalogAlertLabels[alert.reason] ?? alert.reason}\n${alert.shop_name ?? ''}${alert.user_name ? ` · ${alert.user_name}` : ''}\nClore l’alerte lève le blocage temporaire. Si le volume reste au-dessus des seuils, une nouvelle alerte sera créée : augmentez les limites de la boutique si l’usage est légitime.`
            : undefined
        }
        icon={ShieldCheck}
        confirmLabel="Clore et débloquer"
        loading={resolve.isPending}
        error={error}
        onConfirm={() => void submitAlert()}
        testID="catalog-alert-confirm">
        <TextField
          label="Note (facultative)"
          value={note}
          onChangeText={setNote}
          maxLength={500}
          placeholder="Ex. appel au gérant, usage normal confirmé"
        />
      </ConfirmSheet>

      <ConfirmSheet
        visible={!!shop}
        onClose={() => setShop(null)}
        title={shop ? `Droits · ${shop.name}` : 'Droits'}
        message="Réglages appliqués immédiatement par le serveur. Aucune coupure automatique liée aux achats."
        icon={ShieldCheck}
        confirmLabel="Enregistrer"
        loading={setAccess.isPending}
        error={error}
        scrollable
        onConfirm={() => void submitShop()}
        testID="catalog-shop-confirm">
        <Text variant="subhead">Recherche de compatibilités</Text>
        <SegmentedControl
          options={[
            { value: 'on', label: 'Activée' },
            { value: 'off', label: 'Suspendue' },
          ]}
          value={searchEnabled}
          onChange={setSearchEnabled}
          accessibilityLabel="Recherche de compatibilités"
        />
        <Text variant="subhead">Liste complète sur la fiche d’une case</Text>
        <SegmentedControl
          options={[
            { value: 'no', label: 'Non' },
            { value: 'yes', label: 'Oui' },
          ]}
          value={fullList}
          onChange={setFullList}
          accessibilityLabel="Liste complète des modèles compatibles"
        />
        <Text variant="subhead">Limites de fréquence et de volume</Text>
        <SegmentedControl
          options={factors}
          value={factor}
          onChange={setFactor}
          accessibilityLabel="Limites"
        />
        <Text variant="subhead">Exemption de blocage automatique</Text>
        <SegmentedControl
          options={exemptions}
          value={exempt}
          onChange={setExempt}
          accessibilityLabel="Exemption"
        />
        <TextField
          label="Note interne"
          value={note}
          onChangeText={setNote}
          maxLength={500}
          placeholder="Ex. grosse boutique, volume élevé normal"
        />
      </ConfirmSheet>
    </Screen>
  );
}
