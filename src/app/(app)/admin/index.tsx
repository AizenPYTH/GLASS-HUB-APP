import { router } from 'expo-router';
import { ClipboardList, LayoutGrid, Store } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AdminHeader } from '@/features/admin/admin-header';
import { useAdminOverview } from '@/features/admin/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { ListGroup, ListRow, Notice, Screen, StatTile, spacing } from '@/ui';

export default function AdminHomeScreen() {
  const { isPlatformAdmin } = useSession();
  const overview = useAdminOverview();
  const o = overview.data;

  return (
    <Screen refreshing={overview.isRefetching} onRefresh={() => void overview.refetch()}>
      <AdminHeader title="Tableau de bord" subtitle={isPlatformAdmin ? 'Accès administrateur' : 'Accès support (lecture seule)'} />
      {overview.error ? <Notice tone="danger" message={toUserMessage(overview.error)} /> : null}

      <View style={styles.grid}>
        <StatTile label="Boutiques actives" value={o ? String(o.shops_active) : '—'} caption={o ? `${o.shops_pending} en attente` : undefined} />
        <StatTile label="Présentoirs" value={o ? String(o.displays_total) : '—'} caption={o ? `${o.displays_available} disponibles` : undefined} />
      </View>
      <View style={styles.grid}>
        <StatTile
          label="À traiter"
          value={o ? String(o.orders_to_process) : '—'}
          tone={o?.orders_to_process ? 'warning' : 'default'}
          caption="commandes"
        />
        <StatTile
          label="Catalogue"
          value={o ? String(o.catalog_products) : '—'}
          caption={o ? `${o.catalog_models} modèles` : undefined}
        />
      </View>
      {o && (o.catalog_flagged > 0 || o.catalog_issues_open > 0) ? (
        <Notice
          tone="warning"
          title="Catalogue fournisseur à vérifier"
          message={`${o.catalog_issues_open} anomalie(s) ouverte(s) et ${o.catalog_flagged} compatibilité(s) signalée(s). Aucune n’est validée automatiquement.`}
        />
      ) : null}

      <ListGroup title="Gestion">
        <ListRow icon={Store} title="Boutiques" subtitle="Préparer une boutique et inviter son propriétaire" onPress={() => router.push('/admin/shops')} />
        <ListRow icon={LayoutGrid} title="Présentoirs" subtitle="Créer, attribuer, QR codes" onPress={() => router.push('/admin/displays')} />
        <ListRow icon={ClipboardList} title="Catalogue fournisseur" subtitle="Anomalies et compatibilités à vérifier" onPress={() => router.push('/admin/catalog')} />
      </ListGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: spacing.md },
});
