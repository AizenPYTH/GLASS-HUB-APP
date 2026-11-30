import { router } from 'expo-router';
import { ClipboardList, Euro, History, LayoutGrid, Store, Truck, UserX } from 'lucide-react-native';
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
  Screen,
  SectionHeader,
  SkeletonTiles,
  StatTile,
  spacing,
} from '@/ui';

/** Tableau de bord SNOWOLF : jamais accessible aux boutiques (contrôle serveur + navigation protégée). */
export default function AdminHomeScreen() {
  const { isPlatformAdmin } = useSession();
  const overview = useAdminOverview();
  const o = overview.data;

  return (
    <Screen refreshing={overview.isRefetching} onRefresh={() => void overview.refetch()}>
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
        <SkeletonTiles count={6} />
      ) : (
        <>
          <View style={styles.grid}>
            <StatTile
              label="À traiter"
              value={formatCount(o.orders_submitted)}
              tone={o.orders_submitted ? 'warning' : 'default'}
              caption={`${o.orders_confirmed} confirmée(s), ${o.orders_shipped} en route`}
            />
            <StatTile
              label="Ventes 7 jours"
              value={formatCount(o.sales_7d)}
              caption="toutes boutiques"
            />
          </View>
          <View style={styles.grid}>
            <StatTile
              label="Boutiques"
              value={formatCount(o.shops_active)}
              caption={`${o.shops_pending} en attente, ${plural(o.users_total, 'compte')}`}
            />
            <StatTile
              label="Présentoirs"
              value={formatCount(o.displays_total)}
              caption={`${o.displays_available} disponible(s)`}
            />
          </View>
          <View style={styles.grid}>
            <StatTile
              label="Alertes stock"
              value={formatCount(o.stock_alerts)}
              tone={o.stock_alerts ? 'warning' : 'default'}
              caption={`${formatCount(o.stock_units)} unités en boutiques`}
            />
            <StatTile
              label="Prix manquants"
              value={formatCount(o.products_unpriced)}
              tone={o.products_unpriced ? 'warning' : 'default'}
              caption={`sur ${o.catalog_products} références`}
            />
          </View>
          {o.catalog_flagged > 0 || o.catalog_issues_open > 0 ? (
            <Notice
              tone="warning"
              title="Catalogue fournisseur à vérifier"
              message={`${plural(o.catalog_issues_open, 'anomalie ouverte', 'anomalies ouvertes')} et ${plural(
                o.catalog_flagged,
                'compatibilité signalée',
                'compatibilités signalées',
              )}. Aucune n’est validée automatiquement.`}
            />
          ) : null}
        </>
      )}

      <SectionHeader title="Traitement" />
      <ListGroup>
        <ListRow
          icon={Truck}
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
          title="Boutiques"
          subtitle="Préparer une boutique et inviter son propriétaire"
          onPress={() => router.push('/admin/shops')}
        />
        <ListRow
          icon={LayoutGrid}
          title="Présentoirs"
          subtitle="Créer, attribuer, QR codes, stock initial"
          onPress={() => router.push('/admin/displays')}
        />
        <ListRow
          icon={UserX}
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
  grid: { flexDirection: 'row', gap: spacing.md },
});
