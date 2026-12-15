import { router, usePathname } from 'expo-router';
import {
  ArrowRight,
  Boxes,
  ChevronRight,
  ShieldCheck,
  ShoppingCart,
  TriangleAlert,
  Truck,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { slotLabel, slotTitle } from '@/features/stock/physical-layout';
import { useSession } from '@/features/auth/session-provider';
import { DisplaySwitcher } from '@/features/displays/display-switcher';
import { orderStatusLabels, useOrders } from '@/features/orders/api';
import { orderStatusTone } from '@/features/orders/status-tone';
import { useShopPrices } from '@/features/catalog/api';
import {
  restockBadge,
  restockDetail,
  restockFilledMessage,
  useFillRestockCart,
  useRestockSuggestions,
} from '@/features/orders/restock';
import {
  useDisplayOverview,
  useRecentSales,
  useStockLevels,
  useStockMovements,
} from '@/features/stock/api';
import { cellIdentity } from '@/features/stock/cell-identity';
import { SalesChart } from '@/features/stock/sales-chart';
import { summarizeSales } from '@/features/stock/sales-summary';
import { MovementRow } from '@/features/stock/movement-row';
import { toUserMessage } from '@/lib/errors';
import { formatCount, formatPrice, formatRelative, plural } from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  HeroCard,
  SlateCard,
  SlateChip,
  ListGroup,
  ListRow,
  PressableScale,
  Screen,
  ScreenHeader,
  SectionHeader,
  DesktopColumns,
  useWebLayout,
  SkeletonList,
  SkeletonTiles,
  Text,
  Enter,
  makeStyles,
  radius,
  spacing,
  successHaptic,
  useTheme,
  useToast,
} from '@/ui';

function greeting(fullName: string | null | undefined) {
  const hour = new Date().getHours();
  const word = hour < 18 ? 'Bonjour' : 'Bonsoir';
  const firstName = fullName?.trim().split(/\s+/)[0];
  return firstName ? `${word} ${firstName}` : word;
}

const OPEN_ORDER_STATUSES = new Set(['submitted', 'confirmed', 'shipped']);

/** « 358,20 € » → [« 358 », « ,20 € »] : les décimales en plus petit (tient sur iPhone SE). */
function revenueParts(cents: number): [string, string] {
  const formatted = formatPrice(cents);
  const index = formatted.indexOf(',');
  return index < 0 ? [formatted, ''] : [formatted.slice(0, index), formatted.slice(index)];
}

/** Puce posée sur l'ardoise (texte blanc, liseré 10 %), pastille de couleur facultative. */
/** Textes et puces de l'Ardoise (identiques en clair et en sombre, contraste ≥ 4,5:1). */
const useSlateStyles = makeStyles(({ colors }) => ({
  caption: { color: colors.onSlateAccent },
  value: { color: colors.onSlate },
  decimals: { fontSize: 26, color: colors.onSlateFaint },
  muted: { color: colors.onSlateMuted },
}));

/**
 * Compte SNOWOLF sans boutique : l'administration (commandes en direct, clients) s'ouvre
 * d'elle-même quand il arrive sur l'accueil, une fois par connexion. Un lien direct (commande,
 * présentoir…) n'est jamais détourné, et l'accueil reste accessible en revenant en arrière.
 */
const adminLanded = new Set<string>();
function usePureAdminLanding(userId: string | undefined, pureAdmin: boolean) {
  const onHome = usePathname() === '/';
  useEffect(() => {
    if (!userId || !pureAdmin || adminLanded.has(userId)) return;
    if (!onHome) {
      adminLanded.add(userId);
      return;
    }
    // Marqué au moment de naviguer (le double montage du mode strict annule le premier minuteur).
    const timer = setTimeout(() => {
      adminLanded.add(userId);
      router.push('/admin');
    }, 0);
    return () => clearTimeout(timer);
  }, [userId, pureAdmin, onHome]);
}

export default function HomeScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const slate = useSlateStyles();
  const { context, shop, display, can, isPlatformStaff, session } = useSession();
  const canOrder = can('order.manage');
  usePureAdminLanding(
    session?.user.id,
    isPlatformStaff && (context?.memberships.length ?? 0) === 0,
  );
  const overview = useDisplayOverview(display?.id);
  const levels = useStockLevels(display?.id);
  const activity = useStockMovements(display?.id, { limit: 5 });
  const recentSales = useRecentSales(display?.id);
  const prices = useShopPrices(shop?.shop_id);
  const restock = useRestockSuggestions(display?.id);
  const fill = useFillRestockCart();
  const toast = useToast();
  const [chartWidth, setChartWidth] = useState(0);
  const summary = summarizeSales(recentSales.data ?? [], prices.data ?? new Map());
  const lineByProduct = new Map((levels.data ?? []).map((line) => [line.productId, line]));
  const orders = useOrders(canOrder ? display?.id : null);

  // À recommander : calcul du serveur (seuils, commandes en route, rythme des ventes).
  const alerts = restock.data ?? [];
  const openOrders = (orders.data ?? []).filter((order) => OPEN_ORDER_STATUSES.has(order.status));
  const cart = (orders.data ?? []).find((order) => order.status === 'draft');

  const refreshing = overview.isRefetching || levels.isRefetching || activity.isRefetching;
  const onRefresh = () => {
    void overview.refetch();
    void levels.refetch();
    void activity.refetch();
    void recentSales.refetch();
    if (canOrder) void orders.refetch();
  };

  /** « Recommander ce qui manque » : toutes les cases à recommander au panier, en un geste. */
  async function orderAll() {
    if (!display) return;
    try {
      const result = await fill.mutateAsync(display.id);
      successHaptic();
      toast({
        tone: 'success',
        title: 'Panier complété',
        message: restockFilledMessage(result),
        action: { label: 'Voir', onPress: () => router.navigate('/orders') },
      });
    } catch (e) {
      toast({ tone: 'error', title: 'Panier non modifié', message: toUserMessage(e) });
    }
  }

  // Site (> 860 px) : Ardoise + graphique, puis « À recommander » + « Activité récente », puis
  // « Les plus vendues » + « Commandes en cours », sur deux colonnes.
  const { desktop } = useWebLayout();
  const renderToday = (data: NonNullable<typeof overview.data>) => (
    <Enter index={1}>
      <SlateCard testID="home-today">
        <Text variant="caption" style={slate.caption}>
          Aujourd’hui
        </Text>
        <View style={layout.heroRow}>
          <View style={layout.heroStat}>
            <Text
              variant="statHero"
              style={[slate.value, desktop ? layout.desktopHero : null]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              testID="home-sales-today">
              {formatCount(summary.today)}
            </Text>
            <Text variant="footnote" style={slate.muted}>
              {summary.today > 1 ? 'vitres vendues' : 'vitre vendue'}
            </Text>
          </View>
          <View style={[layout.heroStat, layout.heroRevenue]}>
            <Text
              variant="statHero"
              style={[slate.value, desktop ? layout.desktopHero : null]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              testID="home-revenue">
              {summary.todayRevenueCents > 0 || summary.todayMissingPrice === 0 ? (
                <>
                  {revenueParts(summary.todayRevenueCents)[0]}
                  <Text variant="statHero" style={slate.decimals}>
                    {revenueParts(summary.todayRevenueCents)[1]}
                  </Text>
                </>
              ) : (
                '—'
              )}
            </Text>
            <Text variant="footnote" style={slate.muted}>
              {summary.todayMissingPrice > 0
                ? 'chiffre d’affaires (prix à fixer)'
                : 'chiffre d’affaires'}
            </Text>
          </View>
        </View>
        <View style={layout.heroFooter}>
          <SlateChip label={`${formatCount(data.units_total)} en stock`} />
          {data.out_of_stock ? (
            <SlateChip label={`${data.out_of_stock} vides`} dot={colors.onSlateDotDanger} />
          ) : null}
          {data.low_stock ? (
            <SlateChip label={`${data.low_stock} presque vides`} dot={colors.onSlateDotWarning} />
          ) : null}
        </View>
      </SlateCard>
    </Enter>
  );
  const chart = (
    <Enter index={2}>
      <View onLayout={(event) => setChartWidth(event.nativeEvent.layout.width - spacing.lg * 2)}>
        <Card>
          <Text variant="subhead">Ventes · 7 derniers jours</Text>
          {chartWidth > 0 ? <SalesChart days={summary.days} width={chartWidth} /> : null}
          {can('activity.read') ? (
            <Button
              label="Statistiques et export comptable"
              variant="ghost"
              onPress={() => router.push('/stats')}
              testID="home-stats"
            />
          ) : null}
        </Card>
      </View>
    </Enter>
  );
  const top =
    summary.top.length > 0 ? (
      <Enter index={3} style={layout.section}>
        <SectionHeader title="Les plus vendues · 7 jours" />
        <ListGroup>
          {summary.top.map((entry, rank) => {
            const line = lineByProduct.get(entry.productId);
            const identity = cellIdentity(line?.mainModel, {
              iphoneRow: (line?.slotNumber ?? 99) <= 15,
            });
            // Le modèle cherché puis vendu en premier ; la case est rappelée à côté.
            const fallback = [identity.brand, identity.name].filter(Boolean).join(' ');
            const caseCode = line?.code ?? null;
            return (
              <ListRow
                key={`${entry.productId}|${entry.model ?? ''}`}
                leading={
                  <View style={styles.rank}>
                    <Text variant="code" color="textSecondary">
                      {rank + 1}
                    </Text>
                  </View>
                }
                title={entry.model ?? (fallback || caseCode || 'Case')}
                subtitle={caseCode ? `Case ${caseCode}` : undefined}
                trailing={
                  <Badge
                    label={`${entry.count} vendue${entry.count > 1 ? 's' : ''}`}
                    tone="neutral"
                  />
                }
                onPress={() =>
                  line?.slotNumber
                    ? router.navigate({
                        pathname: '/stock',
                        params: { focus: String(line.slotNumber), t: String(Date.now()) },
                      })
                    : undefined
                }
              />
            );
          })}
        </ListGroup>
      </Enter>
    ) : null;
  const ordersBlock =
    canOrder && (openOrders.length > 0 || cart) ? (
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
                order.submitted_at ? `Envoyée ${formatRelative(order.submitted_at)}` : undefined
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
    ) : null;
  const alertsBlock =
    alerts.length > 0 ? (
      <Enter index={5} style={layout.section}>
        <SectionHeader
          title="À recommander"
          count={alerts.length}
          action={{
            label: 'Voir le présentoir',
            onPress: () => router.navigate('/stock'),
          }}
        />
        {canOrder ? (
          <Button
            label="Recommander ce qui manque"
            icon={ShoppingCart}
            variant="secondary"
            loading={fill.isPending}
            onPress={() => void orderAll()}
            testID="home-order-all"
          />
        ) : null}
        <ListGroup>
          {alerts.slice(0, 4).map((line) => {
            const badge = restockBadge(line);
            const code = slotLabel(line.slot_number);
            return (
              <ListRow
                key={line.product_id}
                icon={TriangleAlert}
                title={code}
                subtitle={`${slotTitle(line.slot_number)} · ${restockDetail(line)}`}
                trailing={<Badge label={badge.label} tone={badge.tone} />}
                accessibilityLabel={`${code}, ${badge.label}, ${restockDetail(line)}`}
                onPress={() =>
                  router.push({
                    pathname: '/product/[productId]',
                    params: { productId: line.product_id },
                  })
                }
              />
            );
          })}
        </ListGroup>
      </Enter>
    ) : null;
  const activityBlock = (
    <Enter index={6} style={layout.section}>
      <SectionHeader
        title="Activité récente"
        action={{ label: 'Tout voir', onPress: () => router.navigate('/history') }}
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
  );

  return (
    <Screen entrance={false} refreshing={refreshing} onRefresh={display ? onRefresh : undefined}>
      <Enter index={0}>
        <ScreenHeader
          eyebrow={shop?.shop_name ?? 'SNOWOLF'}
          title={greeting(context?.profile?.full_name)}
          accessory={<DisplaySwitcher />}
        />
      </Enter>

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
            icon={Boxes}
            title="Aucun présentoir"
            message="SNOWOLF n’a pas encore relié de présentoir à votre boutique."
          />
        )
      ) : (
        <>
          {overview.error ? (
            <ErrorState
              message={toUserMessage(overview.error)}
              onRetry={onRefresh}
              retrying={refreshing}
            />
          ) : !overview.data ? (
            <SkeletonTiles count={2} />
          ) : desktop ? (
            <DesktopColumns>
              {renderToday(overview.data)}
              {chart}
            </DesktopColumns>
          ) : (
            <>
              {renderToday(overview.data)}
              {chart}
              {top}
            </>
          )}

          {desktop ? (
            <>
              <DesktopColumns>
                {alertsBlock}
                {activityBlock}
              </DesktopColumns>
              <DesktopColumns>
                {overview.data ? top : null}
                {ordersBlock}
              </DesktopColumns>
            </>
          ) : (
            <>
              {ordersBlock}
              {alertsBlock}
              {activityBlock}
            </>
          )}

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

const layout = StyleSheet.create({
  heroRow: { flexDirection: 'row', gap: spacing.lg },
  desktopHero: { fontSize: 64, lineHeight: 66, letterSpacing: -3.2 },
  heroStat: { flex: 1, gap: 2 },
  heroRevenue: { flex: 1.3 },
  heroFooter: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  flex: { flex: 1, gap: 2 },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  tiles: { gap: spacing.md },
  grid: { flexDirection: 'row', gap: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.md },
  section: { gap: spacing.md },
});

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  rank: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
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
    overflow: 'hidden',
    ...shadows.card,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
}));
