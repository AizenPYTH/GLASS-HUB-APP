import { router } from 'expo-router';
import {
  ArrowRight,
  ClipboardList,
  Euro,
  History,
  LayoutGrid,
  Store,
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
  Button,
  ErrorState,
  HeroCard,
  ListGroup,
  ListRow,
  Notice,
  Screen,
  SectionHeader,
  Skeleton,
  SkeletonTiles,
  StatTile,
  Text,
  Enter,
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
            <HeroCard tone="admin">
              <View style={styles.heroTop}>
                <View style={styles.flex}>
                  <Text variant="caption" color="adminText">
                    À traiter
                  </Text>
                  <Text
                    variant="codeLarge"
                    color={o.orders_submitted ? 'warning' : 'text'}
                    accessibilityLabel={`${o.orders_submitted} commande(s) à traiter`}>
                    {formatCount(o.orders_submitted)}
                  </Text>
                  <Text variant="footnote" color="textSecondary">
                    {`${plural(o.orders_submitted, 'commande envoyée', 'commandes envoyées')} · ${o.orders_confirmed} confirmée(s), ${o.orders_shipped} en route`}
                  </Text>
                </View>
                <View style={[styles.heroIcon, { backgroundColor: colors.adminSolid }]}>
                  <Truck size={26} color={colors.textOnAccent} />
                </View>
              </View>
              <Button
                label="Traiter les commandes"
                variant="admin"
                size="md"
                icon={ArrowRight}
                onPress={() => router.push('/admin/orders')}
              />
            </HeroCard>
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
                value={formatCount(o.displays_total)}
                caption={`${o.displays_available} disponible(s)`}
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

          {o.catalog_flagged > 0 || o.catalog_issues_open > 0 ? (
            <Enter index={2}>
              <Notice
                tone="warning"
                title="Catalogue fournisseur à vérifier"
                message={`${plural(o.catalog_issues_open, 'anomalie ouverte', 'anomalies ouvertes')} et ${plural(
                  o.catalog_flagged,
                  'compatibilité signalée',
                  'compatibilités signalées',
                )}. Aucune n’est validée automatiquement.`}
                action={{ label: 'Ouvrir la revue', onPress: () => router.push('/admin/catalog') }}
              />
            </Enter>
          ) : null}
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
          subtitle="Compatibilités à vérifier, anomalies"
          trailing={
            o?.catalog_flagged ? (
              <Badge label={String(o.catalog_flagged)} tone="warning" />
            ) : undefined
          }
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
      </ListGroup>

      <SectionHeader title="Gestion" />
      <ListGroup>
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
          subtitle="Créer, attribuer, QR codes, stock initial"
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
});
