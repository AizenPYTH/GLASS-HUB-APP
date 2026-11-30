import { router } from 'expo-router';
import { Boxes, ScanQrCode, Search, ShieldCheck, ShoppingCart, TriangleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { DisplaySwitcher } from '@/features/displays/display-switcher';
import { InvitationList } from '@/features/invitations/invitation-list';
import { useDisplayOverview, useStockLevels } from '@/features/stock/api';
import { getStockStatus, stockStatusLabel, stockStatusTone } from '@/features/stock/stock-status';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ListGroup,
  ListRow,
  Notice,
  PressableScale,
  Screen,
  ScreenHeader,
  StatTile,
  Text,
  colors,
  radius,
  spacing,
} from '@/ui';

function greeting(fullName: string | null | undefined) {
  const hour = new Date().getHours();
  const word = hour < 18 ? 'Bonjour' : 'Bonsoir';
  const firstName = fullName?.trim().split(/\s+/)[0];
  return firstName ? `${word} ${firstName}` : word;
}

export default function HomeScreen() {
  const { context, shop, display, can, isPlatformStaff } = useSession();
  const overview = useDisplayOverview(display?.id);
  const levels = useStockLevels(display?.id);

  const alerts = (levels.data ?? [])
    .filter((line) => getStockStatus(line.quantity, line.alertThreshold) !== 'ok')
    .sort((a, b) => a.quantity - b.quantity)
    .slice(0, 5);

  const refreshing = overview.isRefetching || levels.isRefetching;
  const onRefresh = () => {
    void overview.refetch();
    void levels.refetch();
  };

  return (
    <Screen refreshing={refreshing} onRefresh={display ? onRefresh : undefined}>
      <ScreenHeader
        eyebrow={shop?.shop_name ?? 'SNOWOLF'}
        title={greeting(context?.profile?.full_name)}
        accessory={<DisplaySwitcher />}
      />

      <InvitationList />

      {!display ? (
        isPlatformStaff && !shop ? (
          <Card highlighted>
            <View style={styles.adminCard}>
              <ShieldCheck size={22} color={colors.accentText} />
              <View style={styles.flex}>
                <Text variant="title3">Espace SNOWOLF</Text>
                <Text variant="footnote" color="textSecondary">
                  Boutiques, présentoirs, catalogue fournisseur et commandes.
                </Text>
              </View>
            </View>
            <Button label="Ouvrir l’administration" onPress={() => router.push('/admin')} style={styles.mt} />
          </Card>
        ) : (
          <EmptyState
            icon={ScanQrCode}
            title="Aucun présentoir associé"
            message="Scannez le QR code de votre présentoir GlassHub 76 pour l’associer à cet espace, ou contactez SNOWOLF."
            action={<Button label="Scanner mon présentoir" icon={ScanQrCode} onPress={() => router.push('/scan')} />}
          />
        )
      ) : (
        <>
          <PressableScale
            onPress={() => router.navigate('/search')}
            accessibilityLabel="Trouver une protection"
            style={styles.searchCta}>
            <View style={styles.searchIcon}>
              <Search size={20} color={colors.textOnAccent} />
            </View>
            <View style={styles.flex}>
              <Text variant="title3">Trouver une protection</Text>
              <Text variant="footnote" color="textSecondary">
                Marque, modèle → référence AI, case et stock
              </Text>
            </View>
          </PressableScale>

          {overview.error ? <Notice tone="danger" message={toUserMessage(overview.error)} /> : null}

          <View style={styles.grid}>
            <StatTile
              label="Ruptures"
              value={overview.data ? String(overview.data.out_of_stock) : '—'}
              tone={overview.data?.out_of_stock ? 'danger' : 'default'}
              caption="références à 0"
            />
            <StatTile
              label="Stock faible"
              value={overview.data ? String(overview.data.low_stock) : '—'}
              tone={overview.data?.low_stock ? 'warning' : 'default'}
              caption="sous le seuil d’alerte"
            />
          </View>
          <View style={styles.grid}>
            <StatTile
              label="Unités en stock"
              value={overview.data ? String(overview.data.units_total) : '—'}
              caption={overview.data ? `${overview.data.references_total} références` : undefined}
            />
            <StatTile
              label="Ventes du jour"
              value={overview.data ? String(overview.data.sales_today) : '—'}
              tone={overview.data?.sales_today ? 'success' : 'default'}
              caption="protections vendues"
            />
          </View>

          {alerts.length > 0 ? (
            <ListGroup title="Alertes de stock">
              {alerts.map((line) => {
                const status = getStockStatus(line.quantity, line.alertThreshold);
                return (
                  <ListRow
                    key={line.productId}
                    icon={TriangleAlert}
                    title={line.code ?? 'Référence'}
                    subtitle={line.slotNumber ? `Case ${line.slotNumber}` : undefined}
                    trailing={<Badge label={stockStatusLabel(status, line.quantity)} tone={stockStatusTone[status]} dot />}
                    onPress={() => router.push({ pathname: '/product/[productId]', params: { productId: line.productId } })}
                  />
                );
              })}
            </ListGroup>
          ) : null}

          <ListGroup title="Accès rapides">
            <ListRow icon={Boxes} title="Plan du présentoir" subtitle="Stock case par case" onPress={() => router.navigate('/stock')} />
            {can('order.manage') ? (
              <ListRow
                icon={ShoppingCart}
                title="Réapprovisionner"
                subtitle="Préparer une commande pour SNOWOLF"
                onPress={() => router.navigate('/orders')}
              />
            ) : null}
            <ListRow icon={ScanQrCode} title="Scanner un présentoir" onPress={() => router.push('/scan')} />
            {isPlatformStaff ? (
              <ListRow icon={ShieldCheck} title="Administration SNOWOLF" onPress={() => router.push('/admin')} />
            ) : null}
          </ListGroup>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  mt: { marginTop: spacing.lg },
  adminCard: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  grid: { flexDirection: 'row', gap: spacing.md },
  searchCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: '#0F1524',
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  searchIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
