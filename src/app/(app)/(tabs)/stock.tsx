import { router, useLocalSearchParams } from 'expo-router';
import { Boxes, FileText, MapPin, PackageCheck, Plus, ShoppingCart, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  View,
  useWindowDimensions,
  type ViewInstance,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { useSession } from '@/features/auth/session-provider';
import { DisplaySwitcher } from '@/features/displays/display-switcher';
import { useOrders } from '@/features/orders/api';
import { CartSheet, type CartTarget } from '@/features/orders/cart-sheet';
import { useDisplayPlan, useStockLevels, type StockLine } from '@/features/stock/api';
import { CASE_CAPACITY } from '@/features/stock/capacity';
import { cellIdentity } from '@/features/stock/cell-identity';
import {
  DisplayMap,
  selectionKey,
  type MapSelection,
  type MapZoom,
} from '@/features/stock/display-map';
import { AIR_SLOT, slotPosition } from '@/features/stock/physical-layout';
import { useQuickSale } from '@/features/stock/quick-sale';
import { SaleSheet, type SaleTarget } from '@/features/stock/sale-sheet';
import { getStockStatus, stockStatusLabel, stockStatusTone } from '@/features/stock/stock-status';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  PressableScale,
  StockTile,
  type ButtonStatus,
  EmptyState,
  ErrorState,
  IconButton,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  Text,
  Enter,
  flyToTab,
  makeStyles,
  motion,
  radius,
  screenPadding,
  spacing,
  useFloatingBarInset,
  useTheme,
  useWebLayout,
  desktopMetrics,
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
const zoomOptions = [
  { value: 'fit', label: 'Tout' },
  { value: 'medium', label: 'Zoom' },
  { value: 'large', label: 'Détail' },
] as const;

/** Position lisible d'une case : « Rangée 2 · 3e case en partant de la gauche ». */
function locationText(selection: MapSelection) {
  if (selection.kind !== 'slot') return 'Rangée du haut (iPhone) · à droite';
  const position = slotPosition(selection.slot.slot_number);
  if (!position) return 'Hors présentoir';
  const row = position.row === 1 ? 'Rangée du haut (iPhone)' : `Rangée ${position.row}`;
  return `${row} · ${position.column}${position.column === 1 ? 're' : 'e'} case en partant de la gauche`;
}

export default function DisplayScreen() {
  const { display, can } = useSession();
  const params = useLocalSearchParams<{
    focus?: string;
    model?: string;
    mid?: string;
    t?: string;
  }>();
  const [selected, setSelected] = useState<MapSelection | null>(null);
  const [zoom, setZoom] = useState<MapZoom>('fit');
  const [forModel, setForModel] = useState<string | null>(null);
  // Modèle cherché : rattaché à la vente tant que « Pour {modèle} » est affiché.
  const [forModelId, setForModelId] = useState<string | null>(null);
  const [appliedFocus, setAppliedFocus] = useState<string | null>(null);
  const selectedSlot = selected?.kind === 'slot' ? selected.slot : null;
  const [saleTarget, setSaleTarget] = useState<SaleTarget | null>(null);
  const quickSale = useQuickSale();
  const [cartTarget, setCartTarget] = useState<CartTarget | null>(null);
  const canOrder = can('order.manage');
  const orders = useOrders(canOrder ? display?.id : null);
  const [saleStatus, setSaleStatus] = useState<ButtonStatus>('idle');
  const levels = useStockLevels(display?.id);
  const plan = useDisplayPlan(display?.id);
  const { colors } = useTheme();
  const styles = useStyles();
  const barInset = useFloatingBarInset();
  // Site : panneau fixe à droite (> 1240 px) ou sous le plan (861–1240 px).
  const { desktop, split } = useWebLayout();
  const [planWidth, setPlanWidth] = useState(0);
  const deselect = useCallback(() => {
    setSelected(null);
    setForModel(null);
  }, []);

  // Case demandée par la Recherche : sélectionnée et mise en évidence, panneau « Vendu » ouvert
  // (mise à jour pendant le rendu, une seule fois par demande).
  const planSlots = plan.data?.slots;
  if (params.t && params.focus && planSlots && appliedFocus !== params.t) {
    setAppliedFocus(params.t);
    // « 17AIR » : ancien lien, la case est désormais la case AIR_SLOT du plan.
    const focusSlot = params.focus === '17AIR' ? AIR_SLOT : Number(params.focus);
    const slot = planSlots.find((item) => item.slot_number === focusSlot);
    setSelected(slot ? { kind: 'slot', slot } : null);
    setForModel(params.model ?? null);
    setForModelId(params.mid && /^[0-9a-f-]{36}$/i.test(params.mid) ? params.mid : null);
  }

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
  const cartItems = orders.data?.find((order) => order.status === 'draft')?.order_items ?? [];
  const inCart = selectedLine
    ? (cartItems.find((item) => item.product_id === selectedLine.productId)?.quantity ?? 0)
    : 0;
  const openProduct = (productId: string) =>
    router.push({ pathname: '/product/[productId]', params: { productId } });
  const refresh = () => {
    void levels.refetch();
    void plan.refetch();
  };

  const header = <ScreenHeader title="Présentoir" accessory={<DisplaySwitcher />} />;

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

  const panel = selected ? (
    <SlotPanel
      selection={selected}
      forModel={forModel}
      line={selectedLine}
      canSell={can('sale.declare')}
      bottomOffset={barInset}
      inline={desktop}
      onClose={deselect}
      onOpen={() => selectedLine && openProduct(selectedLine.productId)}
      selling={quickSale.pending}
      saleStatus={saleStatus}
      onSell={() => {
        if (!selectedLine) return;
        void quickSale
          .sell({
            displayId: display.id,
            productId: selectedLine.productId,
            label: slotPosition(selectedSlot?.slot_number)?.label ?? selectedLine.code ?? 'Case',
            deviceModelId: forModel ? forModelId : null,
          })
          .then((ok) => {
            // Cristal : le bouton confirme lui-même la vente (vert + coche), puis revient.
            setSaleStatus(ok ? 'success' : 'error');
            setTimeout(() => setSaleStatus('idle'), ok ? 900 : 1600);
          });
      }}
      canOrder={canOrder}
      inCart={inCart}
      onAddToCart={() =>
        selectedLine &&
        setCartTarget({
          displayId: display.id,
          productId: selectedLine.productId,
          label: slotPosition(selectedSlot?.slot_number)?.label ?? selectedLine.code ?? 'Case',
          stock: selectedLine.quantity,
          inCart,
        })
      }
      onSellMany={() =>
        selectedLine &&
        setSaleTarget({
          displayId: display.id,
          displayCode: display.code,
          productId: selectedLine.productId,
          productCode: selectedLine.code ?? 'Référence',
          slotNumber: selectedSlot?.slot_number ?? null,
          available: selectedLine.quantity,
          deviceModelId: forModel ? forModelId : null,
        })
      }
    />
  ) : null;

  const body = (
    <>
      {header}
      <View style={styles.legend}>
        <Badge label={`En stock · ${counts.ok}`} tone="success" />
        <Badge label={`Faible · ${counts.low}`} tone="warning" />
        <Badge label={`Vide · ${counts.out}`} tone="danger" />
      </View>
      <SegmentedControl
        options={zoomOptions}
        value={zoom}
        onChange={setZoom}
        accessibilityLabel="Taille du plan"
      />
      {plan.data && levels.data && (!desktop || planWidth > 0) ? (
        <DisplayMap
          layoutCode={plan.data.layoutCode}
          slots={plan.data.slots}
          lines={levels.data}
          columns={plan.data.columns}
          selectedKey={selectionKey(selected)}
          locateToken={appliedFocus}
          availableWidth={desktop ? planWidth : undefined}
          zoom={zoom}
          onZoomStep={(direction) => {
            const levels: MapZoom[] = ['fit', 'medium', 'large'];
            const next = levels[levels.indexOf(zoom) + direction];
            if (next) setZoom(next);
          }}
          onSelect={(next) => {
            setForModel(null);
            setSelected(selectionKey(selected) === selectionKey(next) ? null : next);
          }}
          onDeselect={deselect}
        />
      ) : (
        <View style={styles.mapSkeleton}>
          {Array.from({ length: 12 }, (_, index) => (
            <Skeleton key={index} width="22%" height={80} radius={radius.md} />
          ))}
        </View>
      )}
      <Text variant="footnote" color="textTertiary">
        {desktop
          ? 'Cliquez sur une case pour vendre. Au clavier : flèches pour changer de case, Échap pour fermer.'
          : 'Touchez une case pour vendre. Écartez deux doigts pour zoomer.'}
      </Text>
    </>
  );

  if (desktop) {
    return (
      <Screen scroll={false} padded={false}>
        <View style={[styles.desktopRow, split ? styles.desktopRowSplit : null]}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.desktopList}
            onLayout={(event) => setPlanWidth(Math.floor(event.nativeEvent.layout.width))}>
            {body}
            {split ? null : panel}
          </ScrollView>
          {split ? (
            <View style={styles.sidePanel}>
              {panel ?? (
                <View style={styles.emptyPanel} testID="slot-panel-empty">
                  <Text variant="bodyStrong">Aucune case choisie</Text>
                  <Text variant="footnote" color="textSecondary">
                    Touchez une case pour vendre.
                  </Text>
                </View>
              )}
            </View>
          ) : null}
        </View>
        <SaleSheet target={saleTarget} onClose={() => setSaleTarget(null)} />
        <CartSheet target={cartTarget} onClose={() => setCartTarget(null)} />
      </Screen>
    );
  }

  return (
    <Screen scroll={false} padded={false} footer={panel}>
      <ScrollView
        contentContainerStyle={[
          styles.list,
          { paddingBottom: Math.max(spacing.huge, barInset) + (selected ? 230 : 0) },
        ]}
        scrollIndicatorInsets={{ bottom: barInset }}
        refreshControl={
          <RefreshControl
            refreshing={levels.isRefetching}
            onRefresh={refresh}
            tintColor={colors.textSecondary}
          />
        }>
        {body}
      </ScrollView>
      <SaleSheet target={saleTarget} onClose={() => setSaleTarget(null)} />
      <CartSheet target={cartTarget} onClose={() => setCartTarget(null)} />
    </Screen>
  );
}

/** Case sélectionnée : où elle se trouve, ce qu'elle contient, « Vendu » et la fiche. */
function SlotPanel({
  selection,
  forModel,
  line,
  canSell,
  bottomOffset,
  onClose,
  onOpen,
  onSell,
  onSellMany,
  selling,
  saleStatus,
  canOrder,
  inCart,
  onAddToCart,
  inline = false,
}: {
  selection: MapSelection;
  /** Modèle recherché, si l'on arrive depuis la Recherche (confirmation pour le réparateur). */
  forModel: string | null;
  line: StockLine | undefined;
  canSell: boolean;
  /** Espace occupé en bas par la barre d'onglets flottante. */
  bottomOffset: number;
  onClose: () => void;
  onOpen: () => void;
  onSell: () => void;
  /** Vendre plusieurs vitres d'un coup (fenêtre de quantité). */
  onSellMany: () => void;
  selling: boolean;
  saleStatus: ButtonStatus;
  /** Droit de commander (order.manage) : bouton « Ajouter au panier ». */
  canOrder: boolean;
  /** Quantité déjà au panier pour cette case. */
  inCart: number;
  onAddToCart: () => void;
  /** Site : panneau posé dans la page (colonne de droite ou sous le plan), sans vol de mini-case. */
  inline?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const window = useWindowDimensions();
  const compact = window.width < 400;
  // Petit écran (iPhone SE) : marges de 10 pt et titre 22 pt, la localisation reste affichée.
  const short = window.height < 700;
  const reduceMotion = useReducedMotion();
  const status = getStockStatus(line?.quantity, line?.alertThreshold);
  const slotNumber = selection.kind === 'slot' ? selection.slot.slot_number : null;
  const position = slotPosition(slotNumber);
  const label =
    selection.kind === 'slot' ? (position?.label ?? `Case ${slotNumber}`) : selection.label;
  const identity =
    selection.kind === 'slot'
      ? cellIdentity(line?.mainModel, { iphoneRow: position?.row === 1 })
      : { brand: 'Apple', name: null };
  const subtitle = forModel
    ? `Pour ${forModel}`
    : [identity.brand, identity.name].filter(Boolean).join(' · ');
  // Ajout au panier : la mini-case part vers l'onglet Commandes (pas si animations réduites).
  const tileRef = useRef<ViewInstance>(null);
  const lastCart = useRef<{ productId: string | null; inCart: number }>({
    productId: line?.productId ?? null,
    inCart,
  });
  useEffect(() => {
    const productId = line?.productId ?? null;
    const previous = lastCart.current;
    lastCart.current = { productId, inCart };
    if (reduceMotion || inline || !productId || previous.productId !== productId) return;
    if (inCart <= previous.inCart) return;
    tileRef.current?.measureInWindow((x, y, width, height) =>
      flyToTab(
        'orders',
        { x, y, width, height },
        {
          code: label,
          quantity: line ? line.quantity : '–',
          status: line ? status : 'unknown',
        },
      ),
    );
  }, [inCart, line, label, status, reduceMotion, inline]);
  return (
    <Enter
      duration={motion.slow - 40}
      style={
        inline
          ? [styles.panel, styles.panelInline]
          : [
              styles.panel,
              short ? styles.panelShort : null,
              { bottom: Math.max(spacing.md, bottomOffset - spacing.sm) },
            ]
      }
      testID="slot-panel">
      <View style={styles.panelTop}>
        <View ref={tileRef} collapsable={false}>
          <StockTile
            size="mini"
            code={label}
            quantity={line ? line.quantity : '–'}
            status={line ? status : 'unknown'}
          />
        </View>
        <View style={styles.panelInfo}>
          <Text
            variant="code"
            style={[styles.panelCodeText, short ? styles.panelCodeShort : null]}
            testID="slot-panel-label">
            {label}
          </Text>
          {subtitle ? (
            <Text variant="footnote" color="textSecondary" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={styles.panelSide}>
          {line ? (
            <Badge
              label={stockStatusLabel(status, line.quantity)}
              tone={stockStatusTone[status]}
              dot
            />
          ) : null}
          <IconButton icon={X} variant="plain" accessibilityLabel="Fermer" onPress={onClose} />
        </View>
      </View>
      <View style={styles.location}>
        <MapPin size={15} color={colors.accentText} />
        <Text variant="subhead" style={styles.flex} testID="slot-location">
          {locationText(selection)}
        </Text>
      </View>
      {selection.kind === 'slot' && line ? (
        <View style={styles.panelActions}>
          {canSell ? (
            <>
              <Button
                label={line.quantity > 0 || saleStatus === 'success' ? 'Vendu' : 'Case vide'}
                icon={PackageCheck}
                onPress={onSell}
                loading={selling}
                status={saleStatus}
                disabled={line.quantity <= 0}
                style={styles.flex}
                testID="slot-sale"
              />
              <PressableScale
                onPress={onSellMany}
                disabled={line.quantity <= 1}
                accessibilityLabel="Vendre plusieurs vitres"
                testID="slot-sale-many"
                style={styles.many}>
                <Plus size={22} color={colors.text} />
              </PressableScale>
            </>
          ) : null}
          <Button
            label="Fiche"
            icon={FileText}
            variant="secondary"
            onPress={onOpen}
            style={canSell ? { width: compact ? 84 : 104 } : styles.flex}
            testID="slot-open"
          />
        </View>
      ) : null}
      {selection.kind === 'slot' && line ? (
        canOrder && (line.quantity < CASE_CAPACITY || inCart > 0) ? (
          // Case à recompléter (10 vitres par case) : commande en deux gestes.
          <Button
            label={inCart > 0 ? `Au panier : ${inCart} · modifier` : 'Ajouter au panier'}
            icon={ShoppingCart}
            variant={status === 'ok' ? 'ghost' : 'secondary'}
            size="md"
            onPress={onAddToCart}
            testID="slot-cart"
          />
        ) : null
      ) : (
        <Text variant="footnote" color="textSecondary">
          {selection.kind === 'unnumbered'
            ? 'iPhone 17 Air : stock non suivi dans l’application.'
            : selection.kind === 'unlisted'
              ? 'Case sans référence au catalogue.'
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
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderRadius: radius.panel,
    backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
    ...shadows.floating,
  },
  panelShort: { gap: 10, paddingTop: 10, paddingBottom: 10 },
  panelInline: { position: 'relative', left: 0, right: 0, ...shadows.card },
  desktopRow: {
    flex: 1,
    width: '100%',
    maxWidth: desktopMetrics.contentMaxWidth + 2 * desktopMetrics.gutter,
    alignSelf: 'center',
    flexDirection: 'row',
    paddingHorizontal: desktopMetrics.gutter,
  },
  desktopRowSplit: { gap: spacing.xxl },
  desktopList: { gap: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.huge },
  sidePanel: { width: desktopMetrics.panelWidth, paddingTop: spacing.xl + 64 },
  emptyPanel: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.panel,
    backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
    boxShadow: `inset 0px 0px 0px 1px ${colors.border}`,
  },
  panelTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  panelInfo: { flex: 1, minWidth: 0, gap: 2 },
  panelSide: { alignItems: 'flex-end', gap: spacing.xs },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 9,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.accentSurface,
    boxShadow: `inset 0px 0px 0px 1px ${colors.accentBorder}`,
  },
  panelActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  many: {
    width: 56,
    height: 56,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
    boxShadow: isDark
      ? `inset 0px 0px 0px 1px ${colors.borderStrong}`
      : `inset 0px 0px 0px 1px ${colors.borderStrong}, ${shadows.card.boxShadow}`,
  },
  flex: { flex: 1 },
  panelCodeText: { fontSize: 24, lineHeight: 30, color: colors.text },
  panelCodeShort: { fontSize: 22, lineHeight: 28 },
}));
