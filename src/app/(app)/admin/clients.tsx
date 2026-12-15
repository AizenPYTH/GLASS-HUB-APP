import { router, useLocalSearchParams } from 'expo-router';
import { MapPin, MonitorSmartphone, Store, UserRound } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdminHeader } from '@/features/admin/admin-header';
import { useClientsActivity, type ClientActivity } from '@/features/admin/api';
import {
  INACTIVITY_OPTIONS,
  daysSinceSale,
  inactiveClients,
  inactivityLabel,
  type InactivityDays,
} from '@/features/admin/pilotage';
import { toUserMessage } from '@/lib/errors';
import { formatCount, formatRelative, plural } from '@/lib/format';
import {
  Badge,
  Card,
  Chip,
  EmptyState,
  Enter,
  ErrorState,
  Screen,
  SectionHeader,
  SkeletonList,
  StatTile,
  Text,
  spacing,
  useTheme,
} from '@/ui';

/**
 * Suivi des clients SNOWOLF : présentoirs vendus et à qui, ventes de chaque boutique
 * (aujourd'hui, 7 jours, 30 jours, depuis le début), stock restant et commandes en cours.
 * Mis à jour en direct à chaque vente et chaque commande.
 */
export default function AdminClientsScreen() {
  const activity = useClientsActivity();
  const params = useLocalSearchParams<{ inactif?: string }>();
  const initial = INACTIVITY_OPTIONS.find((days) => String(days) === params.inactif) ?? null;
  // Filtre « sans vente depuis X jours » : repérer les boutiques à relancer.
  const [inactive, setInactive] = useState<InactivityDays | null>(initial);
  const data = activity.data;
  const clients = useMemo(() => data?.clients ?? [], [data]);
  const shown = useMemo(
    () => (inactive ? inactiveClients(clients, inactive) : clients),
    [clients, inactive],
  );
  const sum = (key: 'sold_today' | 'sold_7d' | 'sold_30d') =>
    clients.reduce((total, client) => total + client[key], 0);

  return (
    <Screen
      maxWidth={900}
      refreshing={activity.isRefetching}
      onRefresh={() => void activity.refetch()}>
      <AdminHeader title="Clients" subtitle="Présentoirs vendus et ventes de chaque boutique" />

      {activity.error ? (
        <ErrorState
          message={toUserMessage(activity.error)}
          onRetry={() => void activity.refetch()}
        />
      ) : !data ? (
        <SkeletonList rows={4} />
      ) : (
        <>
          <Enter index={0} style={styles.tiles}>
            <View style={styles.grid}>
              <StatTile
                label="Présentoirs"
                value={formatCount(data.displays_sold)}
                caption={`vendus · ${data.displays_available} en stock`}
              />
              <StatTile
                label="Ventes aujourd’hui"
                value={formatCount(sum('sold_today'))}
                caption="toutes boutiques"
              />
            </View>
            <View style={styles.grid}>
              <StatTile
                label="Ventes 7 jours"
                value={formatCount(sum('sold_7d'))}
                caption="vitres"
              />
              <StatTile
                label="Ventes 30 jours"
                value={formatCount(sum('sold_30d'))}
                caption="vitres"
              />
            </View>
          </Enter>

          <SectionHeader
            title={inactive ? `Sans vente depuis ${inactive} jours` : 'Boutiques clientes'}
            count={shown.length}
          />
          <View style={styles.chips} testID="clients-inactivity">
            <Chip label="Toutes" selected={inactive === null} onPress={() => setInactive(null)} />
            {INACTIVITY_OPTIONS.map((days) => (
              <Chip
                key={days}
                label={`Sans vente ${days} j`}
                selected={inactive === days}
                onPress={() => setInactive(days)}
              />
            ))}
          </View>
          {shown.length === 0 ? (
            <EmptyState
              icon={Store}
              title={inactive ? 'Toutes les boutiques vendent' : 'Aucune boutique'}
              message={
                inactive
                  ? `Chaque boutique a vendu au moins une vitre ces ${inactive} derniers jours.`
                  : 'Les boutiques apparaissent ici dès qu’un présentoir leur est attribué.'
              }
            />
          ) : (
            shown.map((client, index) => (
              <Enter key={client.shop_id} index={index + 1}>
                <ClientCard client={client} />
              </Enter>
            ))
          )}
        </>
      )}
    </Screen>
  );
}

function ClientCard({ client }: { client: ClientActivity }) {
  const { colors } = useTheme();
  const firstDisplay = client.displays[0];
  const codes = client.displays.map((d) => d.code).join(', ');
  return (
    <Card
      onPress={firstDisplay ? () => router.push(`/admin/display/${firstDisplay.id}`) : undefined}
      accessibilityLabel={`${client.name}, ${plural(client.sold_30d, 'vitre vendue', 'vitres vendues')} sur 30 jours`}
      testID={`client-${client.shop_id}`}>
      <View style={styles.cardBody}>
        <View style={styles.cardTop}>
          <View style={styles.flex}>
            <Text variant="title3" numberOfLines={1}>
              {client.name}
            </Text>
            <View style={styles.meta}>
              {client.city ? (
                <View style={styles.metaItem}>
                  <MapPin size={14} color={colors.textTertiary} />
                  <Text variant="footnote" color="textSecondary">
                    {client.city}
                  </Text>
                </View>
              ) : null}
              {client.owner_name ? (
                <View style={styles.metaItem}>
                  <UserRound size={14} color={colors.textTertiary} />
                  <Text variant="footnote" color="textSecondary" numberOfLines={1}>
                    {client.owner_name}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
          {client.orders_open > 0 ? (
            <Badge
              label={plural(client.orders_open, 'commande en cours', 'commandes en cours')}
              tone="warning"
            />
          ) : null}
        </View>

        <View style={styles.metaItem}>
          <MonitorSmartphone size={14} color={colors.textTertiary} />
          <Text variant="footnote" color="textSecondary">
            {client.displays.length
              ? `${plural(client.displays.length, 'présentoir')} : ${codes}`
              : 'Aucun présentoir attribué'}
          </Text>
        </View>

        <View style={styles.numbers}>
          <Figure label="Ce jour" value={client.sold_today} />
          <Figure label="7 jours" value={client.sold_7d} />
          <Figure label="30 jours" value={client.sold_30d} />
          <Figure label="Total" value={client.sold_total} />
        </View>

        <Text variant="footnote" color="textTertiary">
          {client.last_sale_at
            ? (daysSinceSale(client.last_sale_at) ?? 0) >= 7
              ? inactivityLabel(client.last_sale_at)
              : `Dernière vente ${formatRelative(client.last_sale_at)}`
            : 'Aucune vente pour l’instant'}
          {` · ${formatCount(client.stock_units)} vitres en stock`}
          {client.stock_alerts ? ` · ${plural(client.stock_alerts, 'case')} sous le seuil` : ''}
        </Text>
      </View>
    </Card>
  );
}

function Figure({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.figure}>
      <Text variant="title2" style={styles.figureValue}>
        {formatCount(value)}
      </Text>
      <Text variant="caption" color="textTertiary">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  tiles: { gap: spacing.md },
  grid: { flexDirection: 'row', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cardBody: { gap: spacing.sm },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  numbers: { flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.xs },
  figure: { flex: 1, gap: 2 },
  figureValue: { fontVariant: ['tabular-nums'] },
});
