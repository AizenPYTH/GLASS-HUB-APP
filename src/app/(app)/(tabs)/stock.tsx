import { router } from 'expo-router';
import { Boxes, LayoutGrid, ListChecks, ScanQrCode } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { DisplaySwitcher } from '@/features/displays/display-switcher';
import { useDisplayPlan, useStockLevels } from '@/features/stock/api';
import { DisplayMap } from '@/features/stock/display-map';
import { getStockStatus, stockStatusLabel, stockStatusTone, type StockStatus } from '@/features/stock/stock-status';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  Chip,
  EmptyState,
  ListGroup,
  ListRow,
  LoadingState,
  Notice,
  Screen,
  ScreenHeader,
  Text,
  spacing,
} from '@/ui';

type Filter = 'all' | Exclude<StockStatus, 'unknown'>;
const filters: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Tout' },
  { key: 'out', label: 'Ruptures' },
  { key: 'low', label: 'Stock faible' },
  { key: 'ok', label: 'En stock' },
];

export default function StockScreen() {
  const { display } = useSession();
  const [view, setView] = useState<'map' | 'list'>('map');
  const [filter, setFilter] = useState<Filter>('all');
  const levels = useStockLevels(display?.id);
  const plan = useDisplayPlan(display?.id);

  const filtered = useMemo(
    () =>
      (levels.data ?? []).filter(
        (line) => filter === 'all' || getStockStatus(line.quantity, line.alertThreshold) === filter,
      ),
    [levels.data, filter],
  );

  const openProduct = (productId: string) =>
    router.push({ pathname: '/product/[productId]', params: { productId } });

  if (!display) {
    return (
      <Screen>
        <ScreenHeader title="Stock" />
        <EmptyState
          icon={Boxes}
          title="Aucun présentoir"
          message="Associez un présentoir pour suivre son stock."
          action={<Button label="Scanner mon présentoir" icon={ScanQrCode} onPress={() => router.push('/scan')} />}
        />
      </Screen>
    );
  }

  return (
    <Screen
      refreshing={levels.isRefetching}
      onRefresh={() => {
        void levels.refetch();
        void plan.refetch();
      }}>
      <ScreenHeader title="Stock" subtitle={plan.data?.name ?? 'GlassHub 76'} accessory={<DisplaySwitcher />} />

      <View style={styles.toggle}>
        <Button
          label="Plan"
          icon={LayoutGrid}
          size="md"
          variant={view === 'map' ? 'primary' : 'secondary'}
          fullWidth={false}
          style={styles.toggleButton}
          onPress={() => setView('map')}
        />
        <Button
          label="Liste"
          icon={ListChecks}
          size="md"
          variant={view === 'list' ? 'primary' : 'secondary'}
          fullWidth={false}
          style={styles.toggleButton}
          onPress={() => setView('list')}
        />
      </View>

      {levels.error ? <Notice tone="danger" message={toUserMessage(levels.error)} /> : null}
      {levels.isLoading || plan.isLoading ? <LoadingState /> : null}

      {view === 'map' && plan.data && levels.data ? (
        <>
          <View style={styles.legend}>
            <Badge label="En stock" tone="success" dot />
            <Badge label="Faible" tone="warning" dot />
            <Badge label="Rupture" tone="danger" dot />
          </View>
          <DisplayMap slots={plan.data.slots} lines={levels.data} onSelect={openProduct} />
          <Text variant="footnote" color="textTertiary">
            Touchez une case pour voir sa référence, ses modèles compatibles et son historique.
          </Text>
        </>
      ) : null}

      {view === 'list' && levels.data ? (
        <>
          <View style={styles.filters}>
            {filters.map((f) => (
              <Chip key={f.key} label={f.label} selected={filter === f.key} onPress={() => setFilter(f.key)} />
            ))}
          </View>
          {filtered.length === 0 ? (
            <EmptyState icon={Boxes} title="Aucune référence" message="Aucune référence ne correspond à ce filtre." />
          ) : (
            <ListGroup>
              {filtered.map((line) => {
                const status = getStockStatus(line.quantity, line.alertThreshold);
                return (
                  <ListRow
                    key={line.productId}
                    title={line.code ?? 'Référence'}
                    subtitle={`${line.slotNumber ? `Case ${line.slotNumber}` : 'Case à confirmer'} · seuil ${line.alertThreshold}`}
                    trailing={<Badge label={stockStatusLabel(status, line.quantity)} tone={stockStatusTone[status]} dot />}
                    onPress={() => openProduct(line.productId)}
                  />
                );
              })}
            </ListGroup>
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', gap: spacing.sm },
  toggleButton: { flex: 1 },
  legend: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  filters: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});
