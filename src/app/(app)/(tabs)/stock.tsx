import { router } from 'expo-router';
import { Boxes, ChevronRight, PackageCheck, X } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { DisplaySwitcher } from '@/features/displays/display-switcher';
import { useDisplayPlan, useStockLevels, type StockLine } from '@/features/stock/api';
import { cellIdentity } from '@/features/stock/cell-identity';
import { DisplayMap, selectionKey, type MapSelection } from '@/features/stock/display-map';
import { slotPosition } from '@/features/stock/physical-layout';
import { SaleSheet, type SaleTarget } from '@/features/stock/sale-sheet';
import { getStockStatus, stockStatusLabel, stockStatusTone } from '@/features/stock/stock-status';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  PressableScale,
  Screen,
  ScreenHeader,
  Skeleton,
  Text,
  Enter,
  makeStyles,
  radius,
  screenPadding,
  spacing,
  useFloatingBarInset,
  useTheme,
} from '@/ui';

function countByStatus(lines: readonly StockLine[]) {
  const counts = { out: 0, low: 0, ok: 0 };
  for (const line of lines) {
    const status = getStockStatus(line.quantity, line.alertThreshold);
    if (status !== 'unknown') counts[status] += 1;
  }
  return counts;
}

/**
 * Présentoir : le plan réel 17 × 5. Touchez une case : quantité, « Vendu », fiche de la référence.
 * Les quantités se mettent à jour d'elles-mêmes quand un collègue vend (temps réel).
 */
export default function DisplayScreen() {
  const { display, can } = useSession();
  const [selected, setSelected] = useState<MapSelection | null>(null);
  const selectedSlot = selected?.kind === 'slot' ? selected.slot : null;
  const [saleTarget, setSaleTarget] = useState<SaleTarget | null>(null);
  const levels = useStockLevels(display?.id);
  const plan = useDisplayPlan(display?.id);
  const { colors } = useTheme();
  const styles = useStyles();
  const barInset = useFloatingBarInset();

  if (!display) {
    return (
      <Screen>
        <ScreenHeader title="Présentoir" />
        <EmptyState
          icon={Boxes}
          title="Aucun présentoir"
          message="SNOWOLF n’a pas encore relié de présentoir à votre boutique."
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
  const openProduct = (productId: string) =>
    router.push({ pathname: '/product/[productId]', params: { productId } });
  const refresh = () => {
    void levels.refetch();
    void plan.refetch();
  };

  const header = (
    <ScreenHeader title="Présentoir" accessory={<DisplaySwitcher />} />
  );

  const loadError = levels.error ?? plan.error;
  if (loadError) {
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

  return (
    <Screen
      scroll={false}
      padded={false}
      footer={
        selected ? (
          <SlotPanel
            selection={selected}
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
          { paddingBottom: Math.max(spacing.huge, barInset) + (selected ? 200 : 0) },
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
          <Badge label={`Vide · ${counts.out}`} tone="danger" />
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
              <Skeleton key={index} width="22%" height={80} radius={radius.md} />
            ))}
          </View>
        )}
        <Text variant="footnote" color="textTertiary">
          Touchez une case pour vendre ou voir le détail.
        </Text>
      </ScrollView>
      <SaleSheet target={saleTarget} onClose={() => setSaleTarget(null)} />
    </Screen>
  );
}

/** Case sélectionnée : nom, quantité, « Vendu » et accès à la fiche. */
function SlotPanel({
  selection,
  line,
  canSell,
  bottomOffset,
  onClose,
  onOpen,
  onSell,
}: {
  selection: MapSelection;
  line: StockLine | undefined;
  canSell: boolean;
  /** Espace occupé en bas par la barre d'onglets flottante. */
  bottomOffset: number;
  onClose: () => void;
  onOpen: () => void;
  onSell: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const status = getStockStatus(line?.quantity, line?.alertThreshold);
  const slotNumber = selection.kind === 'slot' ? selection.slot.slot_number : null;
  const position = slotPosition(slotNumber);
  const label = selection.kind === 'slot' ? (position?.label ?? `Case ${slotNumber}`) : selection.label;
  const identity =
    selection.kind === 'slot'
      ? cellIdentity(line?.mainModel, { iphoneRow: position?.row === 1 })
      : { brand: 'Apple', name: null };
  const subtitle = [identity.brand, identity.name].filter(Boolean).join(' · ');
  const canOpen = selection.kind === 'slot' && !!line;
  return (
    <Enter
      style={[styles.panel, { bottom: Math.max(spacing.md, bottomOffset - spacing.sm) }]}
      testID="slot-panel">
      <View style={styles.panelTop}>
        <PressableScale
          onPress={onOpen}
          disabled={!canOpen}
          style={styles.panelInfo}
          accessibilityLabel={canOpen ? `Ouvrir la fiche ${label}` : label}>
          <View style={styles.panelCode}>
            <Text variant="code" style={styles.panelCodeText}>
              {label}
            </Text>
            {canOpen ? <ChevronRight size={18} color={colors.textTertiary} /> : null}
          </View>
          {subtitle ? (
            <Text variant="footnote" color="textSecondary">
              {subtitle}
            </Text>
          ) : null}
        </PressableScale>
        {line ? (
          <Badge label={stockStatusLabel(status, line.quantity)} tone={stockStatusTone[status]} />
        ) : null}
        <IconButton icon={X} variant="plain" accessibilityLabel="Fermer" onPress={onClose} />
      </View>
      {selection.kind === 'slot' && line ? (
        canSell ? (
          <Button
            label={line.quantity > 0 ? 'Vendu' : 'Case vide'}
            icon={PackageCheck}
            onPress={onSell}
            disabled={line.quantity <= 0}
            testID="slot-sale"
          />
        ) : null
      ) : (
        <Text variant="footnote" color="textSecondary">
          {selection.kind === 'unnumbered'
            ? 'Stock pas encore suivi : SNOWOLF doit d’abord valider cette case.'
            : selection.kind === 'unlisted'
              ? 'Pas encore au catalogue : à confirmer avec SNOWOLF.'
              : 'Aucun produit dans cette case.'}
        </Text>
      )}
    </Enter>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  list: { paddingHorizontal: screenPadding, gap: spacing.lg },
  legend: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  mapSkeleton: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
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
