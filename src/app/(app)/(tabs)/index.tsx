import { router } from 'expo-router';
import {
  ArrowRight,
  ChevronRight,
  PackageCheck,
  ScanQrCode,
  Search,
  ShieldCheck,
  ShoppingCart,
  TriangleAlert,
  Truck,
} from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { slotTitle } from '@/features/stock/physical-layout';
import { useSession } from '@/features/auth/session-provider';
import { DemoBanner } from '@/features/demo/demo-banner';
import { DisplaySwitcher } from '@/features/displays/display-switcher';
import { InvitationList } from '@/features/invitations/invitation-list';
import { orderStatusLabels, useOrders } from '@/features/orders/api';
import { orderStatusTone } from '@/features/orders/status-tone';
import { useDisplayOverview, useStockLevels, useStockMovements } from '@/features/stock/api';
import { MovementRow } from '@/features/stock/movement-row';
import { getStockStatus, stockStatusLabel, stockStatusTone } from '@/features/stock/stock-status';
import { toUserMessage } from '@/lib/errors';
import { formatCount, formatRelative, plural } from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  HeroCard,
  ListGroup,
  ListRow,
  PressableScale,
  Screen,
  ScreenHeader,
  SectionHeader,
  SkeletonList,
  SkeletonTiles,
  StatTile,
  Text,
  Enter,
  makeStyles,
  radius,
  spacing,
  useTheme,
} from '@/ui';

function greeting(fullName: string | null | undefined) {
  const hour = new Date().getHours();
  const word = hour < 18 ? 'Bonjour' : 'Bonsoir';
  const firstName = fullName?.trim().split(/\s+/)[0];
  return firstName ? `${word} ${firstName}` : word;
}

const OPEN_ORDER_STATUSES = new Set(['submitted', 'confirmed', 'shipped']);

export default function HomeScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { context, shop, display, can, isPlatformStaff } = useSession();
  const canOrder = can('order.manage');
  const overview = useDisplayOverview(display?.id);
  const levels = useStockLevels(display?.id);
  const activity = useStockMovements(display?.id, { limit: 5 });
  const orders = useOrders(canOrder ? display?.id : null);

  const alerts = (levels.data ?? [])
    .filter((line) => getStockStatus(line.quantity, line.alertThreshold) !== 'ok')
    .sort((a, b) => a.quantity - b.quantity);
  const openOrders = (orders.data ?? []).filter((order) => OPEN_ORDER_STATUSES.has(order.status));
  const cart = (orders.data ?? []).find((order) => order.status === 'draft');

  const refreshing = overview.isRefetching || levels.isRefetching || activity.isRefetching;
  const onRefresh = () => {
    void overview.refetch();
    void levels.refetch();
    void activity.refetch();
    if (canOrder) void orders.refetch();
  };

  return (
    <Screen entrance={false} refreshing={refreshing} onRefresh={display ? onRefresh : undefined}>
      <Enter index={0}>
        <ScreenHeader
          eyebrow={shop?.shop_name ?? 'SNOWOLF'}
          title={greeting(context?.profile?.full_name)}
          accessory={<DisplaySwitcher />}
        />
      </Enter>

      <DemoBanner />
      <InvitationList />

      {!display ? (
        isPlatformStaff && !shop ? (
          <Enter index={1}>
            <HeroCard tone="admin">
              <View style={layout.row}>
                <View style={styles.adminIcon}>
                  <ShieldCheck size={22} color={colors.adminText} />
                </View>
                <View style={layout.flex}>
                  <Text variant="title3">Espace SNOWOLF</Text>
                  <Text variant="footnote" color="textSecondary">
                    Boutiques, présentoirs, catalogue fournisseur et commandes.
                  </Text>
                </View>
              </View>
              <Button
                label="Ouvrir l’administration"
                variant="admin"
                icon={ArrowRight}
                onPress={() => router.push('/admin')}
              />
            </HeroCard>
          </Enter>
        ) : (
          <EmptyState
            icon={ScanQrCode}
            title="Aucun présentoir associé"
            message="Scannez le QR code de votre présentoir GlassHub 76 pour l’associer à cet espace, ou contactez SNOWOLF."
            action={
              <Button
                label="Scanner mon présentoir"
                icon={ScanQrCode}
                onPress={() => router.push('/scan')}
              />
            }
          />
        )
      ) : (
        <>
          <Enter index={1}>
            <HeroCard
              onPress={() => router.navigate('/search')}
              accessibilityLabel="Trouver une protection"
              testID="home-search">
              <View style={layout.row}>
                <View style={layout.flex}>
                  <Text variant="caption" color="accentText">
                    Recherche
                  </Text>
                  <Text variant="title2">Trouver une protection</Text>
                  <Text variant="footnote" color="textSecondary">
                    Modèle du client → référence AI, case et stock
                  </Text>
                </View>
                <View style={styles.heroIcon}>
                  <Search size={24} color={colors.textOnAccent} strokeWidth={2.3} />
                </View>
              </View>
              <View style={styles.fakeSearch} pointerEvents="none">
                <Search size={17} color={colors.textTertiary} />
                <Text variant="callout" color="textTertiary" style={layout.flex} numberOfLines={1}>
                  Marque ou modèle du téléphone
                </Text>
                <ArrowRight size={17} color={colors.accentText} />
              </View>
            </HeroCard>
          </Enter>

          <Enter index={2} style={layout.actions}>
            <QuickAction
              icon={PackageCheck}
              label="Vente rapide"
              hint="Depuis le plan"
              onPress={() => router.navigate({ pathname: '/stock', params: { view: 'map' } })}
            />
            <QuickAction
              icon={ScanQrCode}
              label="Scanner"
              hint="QR présentoir"
              onPress={() => router.push('/scan')}
            />
          </Enter>

          {overview.error ? (
            <ErrorState
              message={toUserMessage(overview.error)}
              onRetry={onRefresh}
              retrying={refreshing}
            />
          ) : !overview.data ? (
            <SkeletonTiles count={4} />
          ) : (
            <Enter index={3} style={layout.tiles}>
              <View style={layout.grid}>
                <StatTile
                  label="Unités en stock"
                  value={formatCount(overview.data.units_total)}
                  caption={plural(overview.data.references_total, 'référence')}
                />
                <StatTile
                  label="Ventes du jour"
                  value={formatCount(overview.data.sales_today)}
                  tone={overview.data.sales_today ? 'success' : 'default'}
                  caption={
                    overview.data.sales_today > 1 ? 'protections vendues' : 'protection vendue'
                  }
                />
              </View>
              <View style={layout.grid}>
                <StatTile
                  label="Ruptures"
                  value={formatCount(overview.data.out_of_stock)}
                  tone={overview.data.out_of_stock ? 'danger' : 'default'}
                  caption="références à 0"
                />
                <StatTile
                  label="Stock faible"
                  value={formatCount(overview.data.low_stock)}
                  tone={overview.data.low_stock ? 'warning' : 'default'}
                  caption="sous le seuil d’alerte"
                />
              </View>
            </Enter>
          )}

          {canOrder && (openOrders.length > 0 || cart) ? (
            <Enter index={4} style={layout.section}>
              <SectionHeader
                title="Commandes en cours"
                action={{ label: 'Gérer', onPress: () => router.navigate('/orders') }}
              />
              <ListGroup>
                {cart ? (
                  <ListRow
                    icon={ShoppingCart}
                    title="Panier en préparation"
                    subtitle={plural(cart.order_items.length, 'référence')}
                    onPress={() => router.navigate('/orders')}
                  />
                ) : null}
                {openOrders.slice(0, 3).map((order) => (
                  <ListRow
                    key={order.id}
                    icon={Truck}
                    title={order.reference ?? 'Commande'}
                    subtitle={
                      order.submitted_at
                        ? `Envoyée ${formatRelative(order.submitted_at)}`
                        : undefined
                    }
                    trailing={
                      <Badge
                        label={orderStatusLabels[order.status] ?? order.status}
                        tone={orderStatusTone(order.status)}
                      />
                    }
                    onPress={() =>
                      router.push({ pathname: '/order/[orderId]', params: { orderId: order.id } })
                    }
                  />
                ))}
              </ListGroup>
            </Enter>
          ) : null}

          {alerts.length > 0 ? (
            <Enter index={5} style={layout.section}>
              <SectionHeader
                title="Alertes de stock"
                count={alerts.length}
                action={{
                  label: 'Tout voir',
                  onPress: () => router.navigate({ pathname: '/stock', params: { view: 'list' } }),
                }}
              />
              <ListGroup>
                {alerts.slice(0, 4).map((line) => {
                  const status = getStockStatus(line.quantity, line.alertThreshold);
                  return (
                    <ListRow
                      key={line.productId}
                      icon={TriangleAlert}
                      title={line.code ?? 'Référence'}
                      subtitle={
                        line.slotNumber
                          ? `${slotTitle(line.slotNumber)} · alerte à ${line.alertThreshold}`
                          : undefined
                      }
                      trailing={
                        <Badge
                          label={stockStatusLabel(status, line.quantity)}
                          tone={stockStatusTone[status]}
                        />
                      }
                      accessibilityLabel={`${line.code ?? 'Référence'}, ${stockStatusLabel(status, line.quantity)}`}
                      onPress={() =>
                        router.push({
                          pathname: '/product/[productId]',
                          params: { productId: line.productId },
                        })
                      }
                    />
                  );
                })}
              </ListGroup>
            </Enter>
          ) : null}

          <Enter index={6} style={layout.section}>
            <SectionHeader
              title="Activité récente"
              action={{ label: 'Historique', onPress: () => router.push('/history') }}
            />
            {activity.isLoading ? (
              <SkeletonList rows={3} />
            ) : (activity.data?.length ?? 0) === 0 ? (
              <Card>
                <Text variant="footnote" color="textSecondary">
                  Aucune vente ni mouvement de stock pour l’instant.
                </Text>
              </Card>
            ) : (
              <View style={styles.group}>
                {(activity.data ?? []).map((movement, index) => (
                  <View key={movement.id} style={index > 0 ? styles.separator : null}>
                    <MovementRow movement={movement} />
                  </View>
                ))}
              </View>
            )}
          </Enter>

          {isPlatformStaff ? (
            <PressableScale
              onPress={() => router.push('/admin')}
              accessibilityLabel="Administration SNOWOLF"
              style={styles.adminRow}>
              <View style={styles.adminIcon}>
                <ShieldCheck size={18} color={colors.adminText} />
              </View>
              <View style={layout.flex}>
                <Text variant="bodyStrong">Administration SNOWOLF</Text>
                <Text variant="footnote" color="textSecondary">
                  Boutiques, présentoirs, catalogue, commandes
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textTertiary} />
            </PressableScale>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function QuickAction({
  icon: Icon,
  label,
  hint,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  hint: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  // Petits écrans : pictogramme au-dessus du texte pour ne pas tronquer le libellé.
  const compact = useWindowDimensions().width < 400;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={[styles.quick, compact ? styles.quickCompact : null]}>
      <View style={styles.quickIcon}>
        <Icon size={20} color={colors.accentText} strokeWidth={2.1} />
      </View>
      <View style={layout.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {label}
        </Text>
        <Text variant="footnote" color="textTertiary" numberOfLines={1}>
          {hint}
        </Text>
      </View>
    </PressableScale>
  );
}

const layout = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  tiles: { gap: spacing.md },
  grid: { flexDirection: 'row', gap: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.md },
  section: { gap: spacing.md },
});

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.accent,
  },
  fakeSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.lg,
    backgroundColor: isDark ? colors.surfaceRaised : colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  quick: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 68,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
    ...shadows.card,
  },
  quickCompact: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.adminSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.adminBorder,
    ...shadows.card,
  },
  group: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.card,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
}));
