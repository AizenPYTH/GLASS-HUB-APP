import { History } from 'lucide-react-native';
import { useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { toUserMessage } from '@/lib/errors';
import {
  Button,
  EmptyState,
  Enter,
  ErrorState,
  SegmentedControl,
  SkeletonList,
  makeStyles,
  radius,
  screenPadding,
  spacing,
  useFloatingBarInset,
  useTheme,
} from '@/ui';

import { useStockMovements, type MovementType } from './api';
import { MovementRow } from './movement-row';

type Filter = 'all' | 'sales' | 'in' | 'out';

const filterTypes: Record<Filter, readonly MovementType[] | undefined> = {
  all: undefined,
  sales: ['sale'],
  in: ['manual_in', 'order_receipt', 'initial'],
  out: ['manual_out', 'adjustment'],
};

const filterOptions = [
  { value: 'all', label: 'Tout' },
  { value: 'sales', label: 'Ventes' },
  { value: 'in', label: 'Entrées' },
  { value: 'out', label: 'Sorties' },
] as const;

const PAGE = 50;

/**
 * Historique du registre de stock (immuable) : filtres par type, chargement progressif,
 * actualisation par glissement. Chaque correction apparaît comme un mouvement tracé.
 */
export function MovementHistory({
  displayId,
  productId,
  header,
}: {
  displayId: string;
  productId?: string;
  header?: ReactElement;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const barInset = useFloatingBarInset();
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(PAGE);
  const movements = useStockMovements(displayId, { productId, types: filterTypes[filter], limit });
  const data = movements.data ?? [];

  const listHeader = (
    <View style={styles.header}>
      {header}
      <SegmentedControl
        options={filterOptions}
        value={filter}
        onChange={(next) => {
          setFilter(next);
          setLimit(PAGE);
        }}
        accessibilityLabel="Filtrer l’historique"
      />
    </View>
  );

  return (
    <FlatList
      data={data}
      keyExtractor={(movement) => String(movement.id)}
      ListHeaderComponent={listHeader}
      contentContainerStyle={[styles.list, { paddingBottom: Math.max(spacing.huge, barInset) }]}
      scrollIndicatorInsets={{ bottom: barInset }}
      refreshControl={
        <RefreshControl
          refreshing={movements.isRefetching}
          onRefresh={() => void movements.refetch()}
          tintColor={colors.textSecondary}
        />
      }
      renderItem={({ item, index }) => (
        <Enter
          index={index}
          style={[
            styles.item,
            index === 0 ? styles.first : styles.separator,
            index === data.length - 1 ? styles.last : null,
          ]}>
          <MovementRow movement={item} showProduct={!productId} />
        </Enter>
      )}
      ListEmptyComponent={
        movements.error ? (
          <ErrorState
            message={toUserMessage(movements.error)}
            onRetry={() => void movements.refetch()}
          />
        ) : movements.isLoading ? (
          <SkeletonList rows={6} />
        ) : (
          <EmptyState
            icon={History}
            title="Aucun mouvement"
            message="Les ventes, entrées, sorties, inventaires et réceptions apparaîtront ici."
          />
        )
      }
      ListFooterComponent={
        data.length >= limit ? (
          <View style={styles.more}>
            <Button
              label="Afficher plus"
              variant="secondary"
              size="md"
              loading={movements.isFetching}
              onPress={() => setLimit(limit + PAGE)}
            />
          </View>
        ) : undefined
      }
    />
  );
}

const useStyles = makeStyles(({ colors, isDark }) => ({
  list: { paddingHorizontal: screenPadding },
  header: { gap: spacing.lg, marginBottom: spacing.lg },
  item: {
    backgroundColor: colors.surface,
    borderLeftWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderRightWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
  },
  first: {
    borderTopWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  last: {
    borderBottomWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  more: { marginTop: spacing.lg },
}));
