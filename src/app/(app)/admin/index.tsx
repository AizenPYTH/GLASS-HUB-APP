import { router } from 'expo-router';
import {
  ArrowRight,
  Boxes,
  ClipboardList,
  MoonStar,
  PackageOpen,
  Euro,
  History,
  LayoutGrid,
  ShieldAlert,
  Store,
  TrendingUp,
  Truck,
  UserX,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AdminHeader } from '@/features/admin/admin-header';
import { useAdminOverview } from '@/features/admin/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { formatCount, plural } from '@/lib/format';
import {
  Badge,
  ErrorState,
  ListGroup,
  ListRow,
  Notice,
  PressableScale,
  Screen,
  SectionHeader,
  Skeleton,
  SkeletonTiles,
  SlateCard,
  StatTile,
  Text,
  Enter,
  fontFamily,
  radius,
  spacing,
  useTheme,
} from '@/ui';

/** Tableau de bord SNOWOLF : jamais accessible aux boutiques (contrôle serveur + navigation protégée). */
export default function AdminHomeScreen() {
  const { isPlatformAdmin } = useSession();
  const { colors } = useTheme();
  const overview = useAdminOverview();
  const o = overview.data;

  return (
    <Screen
      maxWidth={900}
      entrance={false}
      refreshing={overview.isRefetching}
      onRefresh={() => void overview.refetch()}>
      <AdminHeader
        title="Tableau de bord"
        subtitle={isPlatformAdmin ? 'Accès administrateur' : 'Accès support (lecture seule)'}
      />

      {overview.error ? (
        <ErrorState
          message={toUserMessage(overview.error)}
          onRetry={() => void overview.refetch()}
        />
      ) : !o ? (
        <>
          <Skeleton height={150} radius={radius.xxl} />
          <SkeletonTiles count={6} />
        </>
      ) : (
        <>
          <Enter index={0}>
            <SlateCard tone="admin" testID="admin-todo">
              <View style={styles.heroTop}>
                <View style={styles.flex}>
                  <Text variant="caption" style={{ color: colors.onSlateAdmin }}>
                    À traiter
                  </Text>
                  <Text
                    variant="statHero"
                    style={{
                      color: o.orders_submitted ? colors.onSlateWarning : colors.onSlate,
                    }}
                    accessibilityLabel={`${o.orders_submitted} commande(s) à traiter`}>
                    {formatCount(o.orders_submitted)}
                  </Text>
                  <Text variant="footnote" style={{ color: colors.onSlateMuted }}>
                    {`${plural(o.orders_submitted, 'commande envoyée', 'commandes envoyées')} · ${o.orders_confirmed} confirmée(s), ${o.orders_shipped} en route`}
                  </Text>
                </View>
                <View style={[styles.heroIcon, styles.heroIconAdmin]}>
                  <Truck size={26} color={colors.onSlate} />
                </View>
              </View>
              <PressableScale
                onPress={() => router.push('/admin/orders')}
                accessibilityLabel="Traiter les commandes"
                style={styles.slateButton}>
                <Text
                  variant="bodyStrong"
                  style={{ color: colors.onSlate, fontFamily: fontFamily.semibold }}>
                  Traiter les commandes
                </Text>
                <ArrowRight size={18} color={colors.onSlate} />
              </PressableScale>
            </SlateCard>
          </Enter>

          <Enter index={1} style={styles.tiles}>
            <View style={styles.grid}>
              <StatTile
                label="Ventes 7 jours"
                value={formatCount(o.sales_7d)}
                caption="toutes boutiques"
              />
              <StatTile
                label="Boutiques"
                value={formatCount(o.shops_active)}
                caption={`${o.shops_pending} en attente, ${plural(o.users_total, 'compte')}`}
              />
            </View>
            <View style={styles.grid}>
              <StatTile
                label="Présentoirs"
                value={formatCount(o.displays_total - o.displays_available)}
                caption={`vendus · ${o.displays_available} en stock`}
              />
              <StatTile
                label="Stock total"
                value={formatCount(o.stock_units)}
                caption="unités dans les boutiques"
              />
            </View>
            <View style={styles.grid}>
              <StatTile
                label="Alertes stock"
                value={formatCount(o.stock_alerts)}
                tone={o.stock_alerts ? 'warning' : 'default'}
                caption="références sous le seuil"
              />
              <StatTile
                label="Prix manquants"
                value={formatCount(o.products_unpriced)}
                tone={o.products_unpriced ? 'warning' : 'default'}
                caption={`sur ${o.catalog_products} références`}
              />
            </View>
          </Enter>
        </>
      )}

      <SectionHeader title="Traitement" />
      <ListGroup>
        <ListRow
          icon={Truck}
          tone="admin"
          title="Commandes"
          subtitle="Confirmer, expédier, suivre"
          trailing={
            o?.orders_submitted ? (
              <Badge label={`${o.orders_submitted} à traiter`} tone="warning" />
            ) : undefined
          }
          onPress={() => router.push('/admin/orders')}
          testID="admin-orders"
        />
        <ListRow
          icon={ClipboardList}
          tone="admin"
          title="Catalogue fournisseur"
          subtitle="Catalogue et compatibilités"
          onPress={() => router.push('/admin/catalog')}
        />
        <ListRow
          icon={Euro}
          tone="admin"
          title="Prix"
          subtitle="Prix d’achat HT et prix conseillés"
          trailing={
            o?.products_unpriced ? (
              <Badge label={`${o.products_unpriced} sans prix`} tone="warning" />
            ) : undefined
          }
          onPress={() => router.push('/admin/prices')}
          testID="admin-prices"
        />
        <ListRow
          icon={ShieldAlert}
          tone="admin"
          title="Protection du catalogue"
          subtitle="Alertes d’extraction, droits par boutique, filigranes"
          trailing={
            o?.catalog_blocks_active ? (
              <Badge
                label={`${o.catalog_blocks_active} bloqué${o.catalog_blocks_active > 1 ? 's' : ''}`}
                tone="danger"
              />
            ) : o?.catalog_alerts_open ? (
              <Badge
                label={`${o.catalog_alerts_open} alerte${o.catalog_alerts_open > 1 ? 's' : ''}`}
                tone="warning"
              />
            ) : undefined
          }
          onPress={() => router.push('/admin/protection')}
          testID="admin-protection"
        />
      </ListGroup>

      <SectionHeader title="Pilotage" />
      <ListGroup>
        <ListRow
          icon={PackageOpen}
          tone="admin"
          title="Préparation des commandes"
          subtitle="Quoi mettre dans chaque carton, total à sortir du stock"
          trailing={
            o?.orders_submitted ? (
              <Badge label={plural(o.orders_submitted, 'carton')} tone="warning" />
            ) : undefined
          }
          onPress={() => router.push('/admin/preparation')}
          testID="admin-preparation"
        />
        <ListRow
          icon={Boxes}
          tone="admin"
          title="Réassort prioritaire"
          subtitle="Présentoirs avec des cases vides ou sous le seuil"
          trailing={
            o?.stock_alerts ? (
              <Badge label={`${o.stock_alerts} alertes`} tone="warning" />
            ) : undefined
          }
          onPress={() => router.push('/admin/reassort')}
          testID="admin-reassort"
        />
        <ListRow
          icon={MoonStar}
          tone="admin"
          title="Sans vente récente"
          subtitle="Boutiques à relancer : rien vendu depuis 7, 14 ou 30 jours"
          onPress={() => router.push({ pathname: '/admin/clients', params: { inactif: '14' } })}
          testID="admin-inactive"
        />
      </ListGroup>

      <SectionHeader title="Gestion" />
      <ListGroup>
        <ListRow
          icon={TrendingUp}
          tone="admin"
          title="Clients et ventes"
          subtitle="Présentoirs vendus, à qui, ventes de chaque boutique"
          onPress={() => router.push('/admin/clients')}
          testID="admin-clients"
        />
        <ListRow
          icon={Store}
          tone="admin"
          title="Boutiques"
          subtitle="Préparer une boutique et inviter son propriétaire"
          onPress={() => router.push('/admin/shops')}
        />
        <ListRow
          icon={LayoutGrid}
          tone="admin"
          title="Présentoirs"
          subtitle="Créer, attribuer, stock initial"
          onPress={() => router.push('/admin/displays')}
        />
        <ListRow
          icon={UserX}
          tone="admin"
          title="Demandes de suppression"
          subtitle="Comptes à anonymiser"
          trailing={
            o?.deletion_requests_pending ? (
              <Badge label={String(o.deletion_requests_pending)} tone="danger" />
            ) : undefined
          }
          onPress={() => router.push('/admin/accounts')}
        />
        <ListRow
          icon={History}
          tone="admin"
          title="Journal d’activité"
          subtitle="Toutes les actions sensibles tracées"
          onPress={() => router.push('/admin/audit')}
        />
      </ListGroup>

      {!isPlatformAdmin ? (
        <Notice
          tone="info"
          message="Accès support : consultation uniquement, aucune modification possible."
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  tiles: { gap: spacing.md },
  grid: { flexDirection: 'row', gap: spacing.md },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.lg + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroIconAdmin: {
    experimental_backgroundImage: 'linear-gradient(180deg, #7B6EFF, #5546E0)',
    boxShadow: '0px 8px 20px rgba(85, 70, 224, 0.45), inset 0px 1px 0px rgba(255, 255, 255, 0.28)',
  },
  slateButton: {
    height: 50,
    borderRadius: radius.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    boxShadow: 'inset 0px 0px 0px 1px rgba(255, 255, 255, 0.2)',
  },
});
