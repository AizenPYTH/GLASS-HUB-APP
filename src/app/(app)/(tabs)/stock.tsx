import { router, useLocalSearchParams } from 'expo-router';
import {
  Boxes,
  ChevronRight,
  History,
  LayoutGrid,
  ListChecks,
  PackageCheck,
  ScanQrCode,
  X,
} from 'lucide-react-native';
import { useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { DisplaySwitcher } from '@/features/displays/display-switcher';
import { DemoBanner } from '@/features/demo/demo-banner';
import { useDisplayPlan, useStockLevels, type StockLine } from '@/features/stock/api';
import { useUnnumberedProducts } from '@/features/catalog/api';
import { DisplayMap, selectionKey, type MapSelection } from '@/features/stock/display-map';
import { physicalLayoutFor, slotTitle } from '@/features/stock/physical-layout';
import { MovementHistory } from '@/features/stock/movement-history';
import { SaleSheet, type SaleTarget } from '@/features/stock/sale-sheet';
import {
  getStockStatus,
  stockStatusLabel,
  stockStatusTone,
  type StockStatus,
} from '@/features/stock/stock-status';
import { compactSearchKey } from '@/features/catalog/search-key';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  ListRow,
  PressableScale,
  Screen,
  ScreenHeader,
  SearchField,
  SegmentedControl,
  Skeleton,
  SkeletonList,
  Text,
  Enter,
  makeStyles,
  radius,
  screenPadding,
  spacing,
  useFloatingBarInset,
  useTheme,
} from '@/ui';

type View_ = 'map' | 'list' | 'history';
type Filter = 'all' | Exclude<StockStatus, 'unknown'>;

const views = [
  { value: 'map', label: 'Plan', icon: LayoutGrid },
  { value: 'list', label: 'Liste', icon: ListChecks },
  { value: 'history', label: 'Historique', icon: History },
] as const;

function countByStatus(lines: readonly StockLine[]) {
  const counts = { out: 0, low: 0, ok: 0 };
  for (const line of lines) {
    const status = getStockStatus(line.quantity, line.alertThreshold);
    if (status !== 'unknown') counts[status] += 1;
  }
  return counts;
}

export default function StockScreen() {
  const params = useLocalSearchParams<{ view?: string }>();
  const { display, can } = useSession();
  const [view, setView] = useState<View_>(
    params.view === 'list' || params.view === 'history' ? params.view : 'map',
  );
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<MapSelection | null>(null);
  const selectedSlot = selected?.kind === 'slot' ? selected.slot : null;
  const unnumbered = useUnnumberedProducts();
  const [saleTarget, setSaleTarget] = useState<SaleTarget | null>(null);
  const levels = useStockLevels(display?.id);
  const plan = useDisplayPlan(display?.id);
  const { colors } = useTheme();
  const styles = useStyles();
  const barInset = useFloatingBarInset();
  const bottomSpace = { paddingBottom: Math.max(spacing.huge, barInset) };

  if (!display) {
    return (
      <Screen>
        <ScreenHeader title="Stock" />
        <EmptyState
          icon={Boxes}
          title="Aucun présentoir"
          message="Associez un présentoir pour suivre son stock case par case."
          action={
            <Button
              label="Scanner mon présentoir"
              icon={ScanQrCode}
              onPress={() => router.push('/scan')}
            />
          }
        />
      </Screen>
    );
  }

  const lines = levels.data ?? [];
  const counts = countByStatus(lines);
  const byProduct = new Map(lines.map((line) => [line.productId, line]));
  const selectedLine = selectedSlot?.product_id
    ? byProduct.get(selectedSlot.product_id)
    : undefined;
  const key = compactSearchKey(query);
  const filtered = lines.filter((line) => {
    if (filter !== 'all' && getStockStatus(line.quantity, line.alertThreshold) !== filter)
      return false;
    if (!key) return true;
    return compactSearchKey(line.code).includes(key) || String(line.slotNumber ?? '') === key;
  });
  const openProduct = (productId: string) =>
    router.push({ pathname: '/product/[productId]', params: { productId } });
  const refresh = () => {
    void levels.refetch();
    void plan.refetch();
  };

  const header: ReactElement = (
    <View style={styles.header}>
      <ScreenHeader
        title="Stock"
        subtitle={plan.data?.name ?? 'Présentoir'}
        accessory={<DisplaySwitcher />}
      />
      <DemoBanner compact />
      <SegmentedControl
        options={views}
        value={view}
        onChange={(next) => {
          setView(next);
          setSelected(null);
        }}
        accessibilityLabel="Affichage du stock"
      />
    </View>
  );

  const loadError = levels.error ?? plan.error;
  if (loadError && view !== 'history') {
    return (
      <Screen>
        {header}
        <ErrorState
          message={toUserMessage(loadError)}
          onRetry={refresh}
          retrying={levels.isRefetching}
        />
      </Screen>
    );
  }

  if (view === 'history') {
    return (
      <Screen scroll={false} padded={false}>
        <MovementHistory displayId={display.id} header={header} />
      </Screen>
    );
  }

  if (view === 'list') {
    return (
      <Screen scroll={false} padded={false}>
        <FlatList
          data={levels.isLoading ? [] : filtered}
          keyExtractor={(line) => line.productId}
          contentContainerStyle={[styles.flatList, bottomSpace]}
          scrollIndicatorInsets={{ bottom: barInset }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={levels.isRefetching}
              onRefresh={refresh}
              tintColor={colors.textSecondary}
            />
          }
          ListHeaderComponent={
            <View style={styles.listHeader}>
              {header}
              <SegmentedControl
                options={[
                  { value: 'all', label: 'Tout', count: lines.length },
                  { value: 'out', label: 'Rupture', count: counts.out },
                  { value: 'low', label: 'Faible', count: counts.low },
                ]}
                value={filter === 'ok' ? 'all' : filter}
                onChange={setFilter}
                accessibilityLabel="Filtrer par niveau de stock"
              />
              <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder="Référence ou n° de case (ex. AI-16, 16)"
                autoCapitalize="characters"
                accessibilityLabel="Rechercher une référence du présentoir"
                testID="stock-filter"
              />
            </View>
          }
          renderItem={({ item, index }) => {
            const status = getStockStatus(item.quantity, item.alertThreshold);
            return (
              <Enter
                index={index}
                style={[
                  styles.row,
                  index === 0 ? styles.first : styles.separator,
                  index === filtered.length - 1 ? styles.last : null,
                ]}>
                <ListRow
                  title={item.code ?? 'Référence'}
                  subtitle={`${slotTitle(item.slotNumber)} · alerte à ${item.alertThreshold}`}
                  trailing={
                    <Badge
                      label={stockStatusLabel(status, item.quantity)}
                      tone={stockStatusTone[status]}
                    />
                  }
                  accessibilityLabel={`${item.code ?? 'Référence'}, ${stockStatusLabel(status, item.quantity)}, case ${
                    item.slotNumber ?? 'à confirmer'
                  }`}
                  onPress={() => openProduct(item.productId)}
                />
              </Enter>
            );
          }}
          ListEmptyComponent={
            levels.isLoading ? (
              <SkeletonList rows={8} />
            ) : (
              <EmptyState
                icon={Boxes}
                title="Aucune référence"
                message="Aucune référence ne correspond à ce filtre."
              />
            )
          }
        />
      </Screen>
    );
  }

  return (
    <Screen
      scroll={false}
      padded={false}
      footer={
        selected ? (
          <SlotPanel
            selection={selected}
            unnumberedProductId={unnumbered.data?.length === 1 ? unnumbered.data[0]!.id : null}
            onOpenProduct={openProduct}
            line={selectedLine}
            canSell={can('sale.declare')}
            bottomOffset={barInset}
            onClose={() => setSelected(null)}
            onOpen={() => selectedLine && openProduct(selectedLine.productId)}
            onSell={() =>
              selectedLine &&
              setSaleTarget({
                displayId: display.id,
                displayCode: display.code,
                productId: selectedLine.productId,
                productCode: selectedLine.code ?? 'Référence',
                slotNumber: selectedSlot?.slot_number ?? null,
                available: selectedLine.quantity,
              })
            }
          />
        ) : null
      }>
      <ScrollView
        contentContainerStyle={[
          styles.list,
          bottomSpace,
          selected ? { paddingBottom: barInset + 190 } : null,
        ]}
        scrollIndicatorInsets={{ bottom: barInset }}
        refreshControl={
          <RefreshControl
            refreshing={levels.isRefetching}
            onRefresh={refresh}
            tintColor={colors.textSecondary}
          />
        }>
        {header}
        <View style={styles.legend}>
          <Badge label={`En stock · ${counts.ok}`} tone="success" />
          <Badge label={`Faible · ${counts.low}`} tone="warning" />
          <Badge label={`Rupture · ${counts.out}`} tone="danger" />
        </View>
        {plan.data && levels.data ? (
          <DisplayMap
            layoutCode={plan.data.layoutCode}
            slots={plan.data.slots}
            lines={levels.data}
            columns={plan.data.columns}
            selectedKey={selectionKey(selected)}
            onSelect={(next) =>
              setSelected(selectionKey(selected) === selectionKey(next) ? null : next)
            }
          />
        ) : (
          <View style={styles.mapSkeleton}>
            {Array.from({ length: 12 }, (_, index) => (
              <Skeleton key={index} width="22%" height={64} radius={radius.md} />
            ))}
          </View>
        )}
        <Text variant="footnote" color="textTertiary" style={styles.note}>
          Touchez une case pour voir sa référence et déclarer une vente.
          {plan.data && !physicalLayoutFor(plan.data.layoutCode) && plan.data.notes
            ? ` ${plan.data.notes}`
            : ''}
        </Text>
      </ScrollView>
      <SaleSheet target={saleTarget} onClose={() => setSaleTarget(null)} />
    </Screen>
  );
}

/** Panneau de la case sélectionnée : référence, quantité, accès direct à la fiche et à la vente. */
function SlotPanel({
  selection,
  line,
  unnumberedProductId,
  canSell,
  bottomOffset,
  onClose,
  onOpen,
  onOpenProduct,
  onSell,
}: {
  selection: MapSelection;
  line: StockLine | undefined;
  /** Fiche de la référence sans numéro (iPhone 17 Air), si elle est identifiée dans le catalogue. */
  unnumberedProductId: string | null;
  canSell: boolean;
  /** Espace occupé en bas par la barre d'onglets flottante. */
  bottomOffset: number;
  onClose: () => void;
  onOpen: () => void;
  onOpenProduct: (productId: string) => void;
  onSell: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const status = getStockStatus(line?.quantity, line?.alertThreshold);
  const slotNumber = selection.kind === 'slot' ? selection.slot.slot_number : null;
  const title = selection.kind === 'slot' ? slotTitle(slotNumber) : `Case ${selection.label}`;
  const canOpen =
    selection.kind === 'slot' ? !!line : selection.kind === 'unnumbered' && !!unnumberedProductId;
  const open = () => {
    if (selection.kind === 'slot') onOpen();
    else if (unnumberedProductId) onOpenProduct(unnumberedProductId);
  };
  return (
    <Enter
      style={[styles.panel, { bottom: Math.max(spacing.md, bottomOffset - spacing.sm) }]}
      testID="slot-panel">
      <View style={styles.panelTop}>
        <PressableScale
          onPress={open}
          disabled={!canOpen}
          style={styles.panelInfo}
          accessibilityLabel={
            !canOpen
              ? title
              : selection.kind === 'slot'
                ? `Ouvrir la fiche ${line?.code ?? ''}`
                : 'Ouvrir la fiche iPhone 17 Air'
          }>
          <Text variant="caption" color="textTertiary">
            {title}
          </Text>
          <View style={styles.panelCode}>
            <Text variant="code" style={styles.panelCodeText}>
              {selection.kind === 'slot'
                ? (line?.code ?? 'À confirmer')
                : selection.kind === 'unnumbered'
                  ? 'Sans n° AI'
                  : 'Hors catalogue'}
            </Text>
            {canOpen ? <ChevronRight size={18} color={colors.textTertiary} /> : null}
          </View>
        </PressableScale>
        {line ? (
          <Badge label={stockStatusLabel(status, line.quantity)} tone={stockStatusTone[status]} />
        ) : null}
        <IconButton icon={X} variant="plain" accessibilityLabel="Fermer" onPress={onClose} />
      </View>
      {selection.kind === 'slot' && line ? (
        canSell ? (
          <Button
            label={line.quantity > 0 ? 'Déclarer une vente' : 'Rupture : vente impossible'}
            icon={PackageCheck}
            onPress={onSell}
            disabled={line.quantity <= 0}
            testID="slot-sale"
          />
        ) : null
      ) : (
        <Text variant="footnote" color="textSecondary">
          {selection.kind === 'unnumbered'
            ? 'iPhone 17 Air : présent sur le présentoir, sans numéro AI dans le catalogue fournisseur. Son stock sera suivi dès que son numéro aura été validé par SNOWOLF.'
            : selection.kind === 'unlisted'
              ? 'Étiquette présente sur le présentoir, sans référence dans le catalogue fournisseur actuel : à confirmer avec le fournisseur.'
              : 'Aucune référence n’est attribuée à cette case.'}
        </Text>
      )}
    </Enter>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  header: { gap: spacing.lg },
  list: { paddingHorizontal: screenPadding, gap: spacing.lg },
  flatList: { paddingHorizontal: screenPadding },
  listHeader: { gap: spacing.lg, marginBottom: spacing.lg },
  legend: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  mapSkeleton: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  note: { marginTop: -spacing.xs },
  row: {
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
  panel: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    gap: spacing.md,
    padding: spacing.lg,
    paddingTop: spacing.md,
    borderRadius: radius.panel,
    backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 1,
    borderColor: isDark ? colors.borderStrong : colors.border,
    ...shadows.floating,
  },
  panelTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  panelInfo: { flex: 1, gap: 2 },
  panelCode: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  panelCodeText: { fontSize: 24, lineHeight: 30, color: colors.text },
}));
