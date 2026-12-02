import { router, useLocalSearchParams } from 'expo-router';
import {
  BellRing,
  CircleCheck,
  PackageCheck,
  SlidersHorizontal,
  Smartphone,
  TriangleAlert,
  Euro,
  Plus,
} from 'lucide-react-native';
import { useState } from 'react';
import { SectionList, StyleSheet, View } from 'react-native';

import { displayCode, slotTitle } from '@/features/stock/physical-layout';
import { useSession } from '@/features/auth/session-provider';
import { PriceSheet } from '@/features/catalog/price-sheet';
import { useQuickSale } from '@/features/stock/quick-sale';
import { useProduct, useShopPrice } from '@/features/catalog/api';
import {
  buildCompatibilitySections,
  countVisible,
  type CompatibilityRow,
} from '@/features/catalog/compatibility-list';
import { describeCheckReasons, needsCheck } from '@/features/catalog/flag-reasons';
import { useStockLevels, useStockMovements } from '@/features/stock/api';
import { MovementRow } from '@/features/stock/movement-row';
import { MovementSheet, type MovementTarget } from '@/features/stock/movement-sheet';
import { SaleSheet, type SaleTarget } from '@/features/stock/sale-sheet';
import { getStockStatus, stockStatusLabel, stockStatusTone } from '@/features/stock/stock-status';
import { ThresholdSheet, type ThresholdTarget } from '@/features/stock/threshold-sheet';
import { toUserMessage } from '@/lib/errors';
import { formatDate, formatPrice } from '@/lib/format';
import {
  Badge,
  Button,
  IconButton,
  Enter,
  Card,
  DataRow,
  ErrorState,
  NavBar,
  Notice,
  Screen,
  SearchField,
  SectionHeader,
  SegmentedControl,
  Skeleton,
  SkeletonList,
  Text,
  makeStyles,
  radius,
  screenPadding,
  spacing,
  useTheme,
} from '@/ui';

export default function ProductScreen() {
  const theme = useTheme();
  const styles = useStyles();
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const { display, shop, can } = useSession();
  const product = useProduct(productId);
  const levels = useStockLevels(display?.id);
  const movements = useStockMovements(display?.id, { productId, limit: 5 });
  const [filter, setFilter] = useState('');
  const [scope, setScope] = useState<'all' | 'flagged'>('all');
  const [saleTarget, setSaleTarget] = useState<SaleTarget | null>(null);
  const [movementTarget, setMovementTarget] = useState<MovementTarget | null>(null);
  const [thresholdTarget, setThresholdTarget] = useState<ThresholdTarget | null>(null);
  const [priceOpen, setPriceOpen] = useState(false);
  const quickSale = useQuickSale();
  const shopPrice = useShopPrice(shop?.shop_id, productId);

  const data = product.data;
  const line = levels.data?.find((l) => l.productId === productId);
  const status = getStockStatus(line?.quantity, line?.alertThreshold);
  const code = displayCode(data?.code) ?? 'Sans numéro';
  const slot = data?.display_layout_slots?.[0]?.slot_number ?? null;
  const rows = (data?.compatibilities ?? []) as CompatibilityRow[];
  const counts = countVisible(rows);
  const sections = buildCompatibilitySections(rows, { filter, flaggedOnly: scope === 'flagged' });
  const statusTone = theme.tones[stockStatusTone[status]];

  if (product.error) {
    return (
      <Screen>
        <NavBar />
        <ErrorState
          message={toUserMessage(product.error)}
          onRetry={() => void product.refetch()}
          retrying={product.isRefetching}
        />
      </Screen>
    );
  }

  if (!data) {
    return (
      <Screen>
        <NavBar />
        <View style={styles.loading}>
          <Skeleton width={120} height={12} />
          <Skeleton width={180} height={40} radius={radius.md} />
          <Skeleton height={190} radius={radius.lg} />
          <SkeletonList rows={3} />
        </View>
      </Screen>
    );
  }

  const header = (
    <View style={styles.header}>
      <NavBar title={code} />
      <View style={styles.hero}>
        <Text variant="codeLarge" accessibilityRole="header">
          {code}
        </Text>
        <View style={styles.badges}>
          <Badge label={slotTitle(slot)} tone={slot ? 'accent' : 'warning'} />
          {display ? (
            <Badge
              label={stockStatusLabel(status, line?.quantity)}
              tone={stockStatusTone[status]}
              dot
            />
          ) : null}
          {data.status === 'cancelled' ? (
            <Badge label="Annulée par le fournisseur" tone="danger" />
          ) : null}
        </View>
      </View>

      {display ? (
        <Card style={[styles.stockCard, { borderColor: statusTone.border }]}>
          <View style={styles.stockTop}>
            <View style={styles.flex}>
              <Text variant="caption" color="textTertiary">
                Stock · présentoir {display.code}
              </Text>
              <Text
                variant="display"
                color={line ? statusTone.foreground : 'textTertiary'}
                style={styles.bigNumber}>
                {line ? line.quantity : '—'}
              </Text>
            </View>
            {line ? (
              <View style={styles.thresholds}>
                <Text variant="footnote" color="textSecondary">
                  Alerte à {line.alertThreshold}
                </Text>
                <Text variant="footnote" color="textTertiary">
                  {line.targetQuantity !== null ? `Cible ${line.targetQuantity}` : 'Sans cible'}
                </Text>
              </View>
            ) : null}
          </View>
          {!line ? (
            <Notice
              tone="info"
              message="Cette référence n’est pas présente dans le présentoir actif."
            />
          ) : null}
          {line && can('sale.declare') ? (
            <>
              <View style={styles.saleRow}>
                <Button
                  label="Vendu"
                  icon={PackageCheck}
                  onPress={() =>
                    void quickSale.sell({
                      displayId: display.id,
                      productId: line.productId,
                      label: code,
                    })
                  }
                  loading={quickSale.pending}
                  disabled={line.quantity <= 0}
                  style={styles.flex}
                  testID="product-sale"
                />
                <IconButton
                  icon={Plus}
                  accessibilityLabel="Vendre plusieurs vitres"
                  disabled={line.quantity <= 1}
                  onPress={() =>
                    setSaleTarget({
                      displayId: display.id,
                      displayCode: display.code,
                      productId: line.productId,
                      productCode: code,
                      slotNumber: slot,
                      available: line.quantity,
                    })
                  }
                  testID="product-sale-many"
                />
              </View>
              {line.quantity <= 0 ? (
                <Text variant="footnote" color="danger" align="center">
                  Case vide : commandez ou ajoutez du stock.
                </Text>
              ) : null}
            </>
          ) : null}
          {line && (can('stock.adjust') || can('stock.thresholds')) ? (
            <View style={styles.secondaryActions}>
              {can('stock.adjust') ? (
                <Button
                  label="Retirer / ajouter"
                  icon={SlidersHorizontal}
                  variant="secondary"
                  size="md"
                  style={styles.flex}
                  onPress={() =>
                    setMovementTarget({
                      displayId: display.id,
                      productId: line.productId,
                      productCode: code,
                      currentQuantity: line.quantity,
                    })
                  }
                  testID="product-movement"
                />
              ) : null}
              {can('stock.thresholds') ? (
                <Button
                  label="Alertes"
                  icon={BellRing}
                  variant="secondary"
                  size="md"
                  style={styles.flex}
                  onPress={() =>
                    setThresholdTarget({
                      displayId: display.id,
                      productId: line.productId,
                      productCode: code,
                      alertThreshold: line.alertThreshold,
                      targetQuantity: line.targetQuantity,
                    })
                  }
                  testID="product-thresholds"
                />
              ) : null}
            </View>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <DataRow
          label="Votre prix de vente"
          value={shopPrice.data === undefined ? '…' : formatPrice(shopPrice.data)}
          valueColor={shopPrice.data == null ? 'textTertiary' : 'text'}
        />
        {shop && can('price.manage') ? (
          <Button
            label="Modifier le prix"
            icon={Euro}
            variant="secondary"
            size="md"
            onPress={() => setPriceOpen(true)}
            testID="product-price"
          />
        ) : null}
      </Card>

      <Card>
        <DataRow
          label="Prix d’achat HT"
          hint={data.unit_price_cents === null ? 'Non communiqué par SNOWOLF' : 'Tarif SNOWOLF'}
          value={formatPrice(data.unit_price_cents)}
          valueColor={data.unit_price_cents === null ? 'textTertiary' : 'text'}
        />
        <DataRow
          label="Prix de vente conseillé"
          hint={
            data.recommended_retail_price_cents === null
              ? 'Non communiqué par SNOWOLF'
              : 'Recommandation SNOWOLF'
          }
          value={formatPrice(data.recommended_retail_price_cents)}
          valueColor={data.recommended_retail_price_cents === null ? 'textTertiary' : 'text'}
          last
        />
        {data.prices_updated_at ? (
          <Text variant="footnote" color="textTertiary">
            Prix mis à jour le {formatDate(data.prices_updated_at)}
          </Text>
        ) : null}
      </Card>

      {counts.flagged > 0 ? (
        <Notice
          tone="warning"
          title="Compatibilités à vérifier"
          message={`${counts.flagged} modèle${counts.flagged > 1 ? 's' : ''} sur ${counts.total} présente${
            counts.flagged > 1 ? 'nt' : ''
          } une ambiguïté dans le fichier fournisseur. Vérifiez avant la pose.`}
          action={
            scope === 'all'
              ? { label: 'Afficher uniquement ces modèles', onPress: () => setScope('flagged') }
              : undefined
          }
        />
      ) : null}

      {display && (movements.data?.length ?? 0) > 0 ? (
        <>
          <SectionHeader
            title="Derniers mouvements"
            action={{
              label: 'Tout voir',
              onPress: () =>
                router.navigate({ pathname: '/history', params: { productId: data.id, code } }),
            }}
          />
          <View style={styles.group}>
            {(movements.data ?? []).map((movement, index) => (
              <View key={movement.id} style={index > 0 ? styles.separatorTop : null}>
                <MovementRow movement={movement} showProduct={false} />
              </View>
            ))}
          </View>
        </>
      ) : null}

      <SectionHeader title="Modèles compatibles" count={counts.total} />
      {counts.flagged > 0 ? (
        <SegmentedControl
          options={[
            { value: 'all', label: 'Tous', count: counts.total },
            { value: 'flagged', label: 'À vérifier', count: counts.flagged },
          ]}
          value={scope}
          onChange={setScope}
          accessibilityLabel="Filtrer les modèles compatibles"
        />
      ) : null}
      {counts.total > 8 ? (
        <SearchField
          value={filter}
          onChangeText={setFilter}
          placeholder={`Filtrer les ${counts.total} modèles`}
          accessibilityLabel="Filtrer les modèles compatibles"
          testID="compat-filter"
        />
      ) : null}
    </View>
  );

  return (
    <Screen scroll={false} padded={false}>
      <SectionList
        sections={sections}
        keyExtractor={(row) => row.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled={false}
        initialNumToRender={24}
        windowSize={9}
        renderSectionHeader={({ section }) => (
          <Text variant="subhead" color="textSecondary" style={styles.brand}>
            {section.title} · {section.data.length}
          </Text>
        )}
        renderItem={({ item, index, section }) => (
          <CompatibilityItem
            row={item}
            index={index}
            first={index === 0}
            last={index === section.data.length - 1}
          />
        )}
        ListEmptyComponent={
          <Text variant="footnote" color="textSecondary" align="center" style={styles.empty}>
            {filter
              ? `Aucun modèle ne correspond à « ${filter} ».`
              : 'Aucun modèle compatible renseigné.'}
          </Text>
        }
        ListFooterComponent={
          <Text variant="footnote" color="textTertiary" style={styles.footer}>
            Liste du fournisseur : vérifiez le modèle avant la pose.
          </Text>
        }
      />

      <SaleSheet target={saleTarget} onClose={() => setSaleTarget(null)} />
      <MovementSheet target={movementTarget} onClose={() => setMovementTarget(null)} />
      <ThresholdSheet target={thresholdTarget} onClose={() => setThresholdTarget(null)} />
      <PriceSheet
        target={
          priceOpen && shop
            ? {
                shopId: shop.shop_id,
                productId,
                label: code,
                priceCents: shopPrice.data ?? null,
              }
            : null
        }
        onClose={() => setPriceOpen(false)}
      />
    </Screen>
  );
}

function CompatibilityItem({
  row,
  index,
  first,
  last,
}: {
  row: CompatibilityRow;
  /** Rang dans la liste (entrée en cascade). */
  index: number;
  first: boolean;
  last: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const model = row.device_models;
  const flagged = needsCheck(row.status, row.flag_reasons);
  const validated = row.status === 'validated';
  const supplierName =
    model?.supplier_name && model.supplier_name !== model.display_name ? model.supplier_name : null;
  return (
    <Enter
      index={index}
      style={[
        styles.item,
        first ? styles.itemFirst : styles.separatorTop,
        last ? styles.itemLast : null,
      ]}
      accessible
      accessibilityLabel={`${model?.display_name ?? 'Modèle'}${flagged ? ', compatibilité à vérifier' : ''}${
        validated ? ', validée par SNOWOLF' : ''
      }`}>
      <View style={[styles.itemIcon, flagged ? { backgroundColor: colors.warningSoft } : null]}>
        {flagged ? (
          <TriangleAlert size={16} color={colors.warning} />
        ) : validated ? (
          <CircleCheck size={16} color={colors.success} />
        ) : (
          <Smartphone size={16} color={colors.accentText} />
        )}
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {model?.display_name ?? 'Modèle'}
        </Text>
        {supplierName || model?.region_variant ? (
          <Text variant="footnote" color="textSecondary" numberOfLines={2}>
            {[model?.region_variant, supplierName ? `Fournisseur : ${supplierName}` : null]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        ) : null}
        {flagged ? (
          <Text variant="footnote" color="warning">
            {describeCheckReasons(row.flag_reasons).join(' ')}
          </Text>
        ) : null}
        {validated ? (
          <Text variant="footnote" color="success">
            Validée par SNOWOLF
          </Text>
        ) : null}
      </View>
    </Enter>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  flex: { flex: 1 },
  saleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  loading: { gap: spacing.lg, marginTop: spacing.lg },
  list: { paddingHorizontal: screenPadding, paddingBottom: spacing.huge },
  header: { gap: spacing.lg, marginBottom: spacing.sm },
  hero: { gap: spacing.sm },
  badges: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  stockCard: { gap: spacing.md },
  stockTop: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.lg },
  bigNumber: {
    fontSize: 48,
    lineHeight: 54,
    fontFamily: 'JetBrainsMono_700Bold',
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  thresholds: { alignItems: 'flex-end', gap: 2, paddingBottom: spacing.sm },
  secondaryActions: { flexDirection: 'row', gap: spacing.sm },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.card,
  },
  separatorTop: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  brand: { marginTop: spacing.lg, marginBottom: spacing.sm, paddingHorizontal: spacing.xs },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderLeftWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderRightWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
  },
  itemFirst: {
    borderTopWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  itemLast: {
    borderBottomWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
  },
  itemIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.md - 2,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: { paddingVertical: spacing.xl },
  footer: { marginTop: spacing.xl },
}));
