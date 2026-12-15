import { router } from 'expo-router';
import { Download, FileSpreadsheet, Lock } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { useExportMonth, useShopStats, type ExportKind } from '@/features/stats/api';
import {
  bucketLabel,
  bucketTitle,
  evolution,
  evolutionLabel,
  exportMonths,
  marginOf,
  type Period,
} from '@/features/stats/compute';
import { StatsChart } from '@/features/stats/stats-chart';
import { prettyModelName } from '@/features/stock/cell-identity';
import { slotTitle } from '@/features/stock/physical-layout';
import { toUserMessage } from '@/lib/errors';
import { formatPrice, plural } from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  Chip,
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
  StatTile,
  Text,
  spacing,
  useToast,
} from '@/ui';

type Metric = 'units' | 'revenue';

/**
 * Statistiques de la boutique : vitres vendues et chiffre d'affaires par semaine ou par mois,
 * modèles et cases les plus vendus, marge dès que SNOWOLF a fixé ses prix d'achat, et export
 * comptable (CSV) des ventes et des commandes du mois. Réservé au propriétaire et aux
 * administrateurs de la boutique (vérifié par le serveur).
 */
export default function StatsScreen() {
  const { shop, can } = useSession();
  const allowed = !!shop && can('activity.read');
  const stats = useShopStats(allowed ? shop.shop_id : null);
  const exportMonth = useExportMonth();
  const toast = useToast();
  const [period, setPeriod] = useState<Period>('weeks');
  const [metric, setMetric] = useState<Metric>('units');
  const [chartWidth, setChartWidth] = useState(0);
  const months = useMemo(() => exportMonths(new Date(), 6), []);
  const [month, setMonth] = useState(months[0]!.value);
  const [exporting, setExporting] = useState<ExportKind | null>(null);

  if (!allowed) {
    return (
      <Screen maxWidth={760}>
        <NavBar fallbackHref="/" />
        <EmptyState
          icon={Lock}
          title="Réservé au responsable"
          message="Les statistiques et l’export comptable sont visibles par le propriétaire de la boutique."
        />
      </Screen>
    );
  }

  const data = stats.data;
  const buckets = data ? data[period] : [];
  const current = buckets[buckets.length - 1];
  const previous = buckets[buckets.length - 2];
  const showRevenue = metric === 'revenue';
  const margin = current ? marginOf(current) : null;

  const chartItems = buckets.map((bucket) => ({
    key: bucket.start,
    label: bucketLabel(bucket.start, period),
    value: showRevenue ? bucket.revenue_cents : bucket.units,
    valueLabel: showRevenue ? formatPrice(bucket.revenue_cents) : plural(bucket.units, 'vitre'),
    title: bucketTitle(bucket.start, period),
  }));

  async function runExport(kind: ExportKind) {
    if (!shop) return;
    setExporting(kind);
    try {
      await exportMonth.mutateAsync({ shopId: shop.shop_id, kind, month });
    } catch (error) {
      toast({ tone: 'error', title: 'Export impossible', message: toUserMessage(error) });
    } finally {
      setExporting(null);
    }
  }

  const periodWord = period === 'weeks' ? 'Cette semaine' : 'Ce mois-ci';
  const unitsEvolution = current && previous ? evolution(current.units, previous.units) : null;
  const revenueEvolution =
    current && previous ? evolution(current.revenue_cents, previous.revenue_cents) : null;

  return (
    <Screen maxWidth={760} refreshing={stats.isRefetching} onRefresh={() => void stats.refetch()}>
      <NavBar fallbackHref="/" />
      <ScreenHeader title="Statistiques" subtitle={shop.shop_name} />

      {stats.error ? (
        <ErrorState message={toUserMessage(stats.error)} onRetry={() => void stats.refetch()} />
      ) : !data ? (
        <SkeletonList rows={6} />
      ) : (
        <>
          <SegmentedControl
            accessibilityLabel="Période"
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'weeks', label: 'Semaines' },
              { value: 'months', label: 'Mois' },
            ]}
          />

          <SectionHeader title={periodWord} />
          <View style={styles.tiles} testID="stats-tiles">
            <StatTile
              label="Vitres vendues"
              value={String(current?.units ?? 0)}
              caption={
                unitsEvolution === null
                  ? undefined
                  : `${evolutionLabel(unitsEvolution)} vs ${period === 'weeks' ? 'semaine' : 'mois'} précédent`
              }
            />
            <StatTile
              label="Ventes TTC"
              value={formatPrice(current?.revenue_cents ?? 0)}
              caption={
                current && current.unpriced_units > 0
                  ? `${plural(current.unpriced_units, 'vitre')} sans prix non comptée${current.unpriced_units >= 2 ? 's' : ''}`
                  : revenueEvolution === null
                    ? undefined
                    : `${evolutionLabel(revenueEvolution)} vs ${period === 'weeks' ? 'semaine' : 'mois'} précédent`
              }
            />
            {margin !== null ? (
              <StatTile
                label="Marge"
                value={formatPrice(margin)}
                tone={margin >= 0 ? 'success' : 'danger'}
                caption="Prix de vente moins prix d’achat SNOWOLF"
              />
            ) : null}
          </View>

          {!data.has_shop_prices ? (
            <Notice
              tone="warning"
              title="Chiffre d’affaires à 0 €"
              message="Fixez vos prix de vente pour voir le chiffre d’affaires et la marge."
              action={{ label: 'Fixer mes prix', onPress: () => router.push('/prices') }}
              testID="stats-no-prices"
            />
          ) : !data.has_purchase_prices ? (
            <Notice
              title="Marge bientôt disponible"
              message="La marge par vitre s’affichera dès que SNOWOLF aura renseigné ses prix d’achat."
            />
          ) : null}

          <View
            onLayout={(event) => setChartWidth(event.nativeEvent.layout.width - spacing.lg * 2)}>
            <Card>
              <View style={styles.chartHead}>
                <Text variant="subhead">
                  {period === 'weeks' ? '12 dernières semaines' : '12 derniers mois'}
                </Text>
              </View>
              <SegmentedControl
                accessibilityLabel="Valeur affichée"
                value={metric}
                onChange={setMetric}
                options={[
                  { value: 'units', label: 'Vitres' },
                  { value: 'revenue', label: 'Chiffre d’affaires' },
                ]}
              />
              {chartWidth > 0 ? (
                <StatsChart
                  key={`${period}-${metric}`}
                  items={chartItems}
                  width={chartWidth}
                  accessibilityLabel={
                    showRevenue ? 'Chiffre d’affaires par période' : 'Vitres vendues par période'
                  }
                />
              ) : null}
            </Card>
          </View>

          <View style={styles.section}>
            <SectionHeader title="Modèles les plus vendus · 30 jours" />
            {data.top_models.length ? (
              <ListGroup>
                {data.top_models.map((entry, rank) => (
                  <ListRow
                    key={`${entry.brand ?? ''}-${entry.display_name}`}
                    leading={<Rank value={rank + 1} />}
                    title={prettyModelName(entry.display_name, entry.brand)}
                    trailing={<Badge label={plural(entry.units, 'vitre')} tone="neutral" />}
                  />
                ))}
              </ListGroup>
            ) : (
              <Text variant="footnote" color="textSecondary" style={styles.empty}>
                Le modèle s’affiche ici quand il est cherché avant la vente.
              </Text>
            )}
          </View>

          <View style={styles.section}>
            <SectionHeader title="Cases les plus vendues · 30 jours" />
            {data.top_references.length ? (
              <ListGroup>
                {data.top_references.map((entry, rank) => (
                  <ListRow
                    key={entry.product_id}
                    leading={<Rank value={rank + 1} />}
                    title={slotTitle(entry.slot_number)}
                    subtitle={entry.main_model ?? undefined}
                    trailing={<Badge label={plural(entry.units, 'vitre')} tone="neutral" />}
                    onPress={() => router.push(`/product/${entry.product_id}`)}
                  />
                ))}
              </ListGroup>
            ) : (
              <Text variant="footnote" color="textSecondary" style={styles.empty}>
                Aucune vente sur les 30 derniers jours.
              </Text>
            )}
          </View>

          <View style={styles.section} testID="stats-export">
            <SectionHeader title="Export comptable" />
            <Card>
              <View style={styles.exportBlock}>
                <View style={styles.exportHead}>
                  <FileSpreadsheet size={20} strokeWidth={2} />
                  <Text variant="footnote" color="textSecondary" style={styles.flex}>
                    Fichier CSV (Excel, Numbers…) à envoyer à votre comptable. Montants TTC pour les
                    ventes, HT pour les commandes SNOWOLF.
                  </Text>
                </View>
                <View style={styles.chips}>
                  {months.map((option) => (
                    <Chip
                      key={option.value}
                      label={option.label}
                      selected={month === option.value}
                      onPress={() => setMonth(option.value)}
                    />
                  ))}
                </View>
                <Button
                  label="Ventes du mois (CSV)"
                  icon={Download}
                  onPress={() => void runExport('sales')}
                  loading={exporting === 'sales'}
                  disabled={exporting !== null}
                  testID="stats-export-sales"
                />
                <Button
                  label="Commandes du mois (CSV)"
                  variant="secondary"
                  icon={Download}
                  onPress={() => void runExport('orders')}
                  loading={exporting === 'orders'}
                  disabled={exporting !== null}
                  testID="stats-export-orders"
                />
              </View>
            </Card>
          </View>
        </>
      )}
    </Screen>
  );
}

function Rank({ value }: { value: number }) {
  return (
    <View style={styles.rank}>
      <Text variant="subhead" color="textSecondary">
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  chartHead: { marginBottom: spacing.sm },
  section: { gap: spacing.sm },
  empty: { paddingHorizontal: spacing.xs },
  exportBlock: { gap: spacing.md },
  exportHead: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  rank: { width: 28, alignItems: 'center' },
});
