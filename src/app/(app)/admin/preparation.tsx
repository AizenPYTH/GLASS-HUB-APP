import { router } from 'expo-router';
import { Package, PackageCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { AdminHeader } from '@/features/admin/admin-header';
import { usePickingList, type PickingOrder } from '@/features/admin/api';
import { orderStatusLabels } from '@/features/orders/api';
import { slotTitle } from '@/features/stock/physical-layout';
import { toUserMessage } from '@/lib/errors';
import { formatDateTime, plural } from '@/lib/format';
import {
  Badge,
  Card,
  EmptyState,
  Enter,
  ErrorState,
  ListGroup,
  ListRow,
  Screen,
  SectionHeader,
  SkeletonList,
  Text,
  spacing,
  useTheme,
} from '@/ui';

/**
 * Liste de préparation SNOWOLF : un carton par commande envoyée ou confirmée (quoi mettre et
 * pour quelle case du présentoir), puis le total à sortir du stock. Mise à jour en direct.
 */
export default function AdminPreparationScreen() {
  const picking = usePickingList();
  const data = picking.data;
  const units = data?.orders.reduce((total, order) => total + order.units, 0) ?? 0;

  return (
    <Screen
      maxWidth={900}
      refreshing={picking.isRefetching}
      onRefresh={() => void picking.refetch()}>
      <AdminHeader
        title="Préparation"
        subtitle={
          data
            ? `${plural(data.orders.length, 'carton')} · ${plural(units, 'vitre')}`
            : 'Commandes à préparer'
        }
      />

      {picking.error ? (
        <ErrorState message={toUserMessage(picking.error)} onRetry={() => void picking.refetch()} />
      ) : !data ? (
        <SkeletonList rows={4} />
      ) : data.orders.length === 0 ? (
        <EmptyState
          icon={PackageCheck}
          title="Rien à préparer"
          message="Les commandes envoyées par les boutiques apparaissent ici."
        />
      ) : (
        <>
          <SectionHeader title="À sortir du stock" count={data.totals.length} />
          <ListGroup>
            {data.totals.map((line) => (
              <ListRow
                key={line.product_id}
                title={refTitle(line)}
                subtitle={line.main_model ?? undefined}
                trailing={
                  <View style={styles.qty}>
                    <Text variant="bodyStrong">{`× ${line.quantity}`}</Text>
                    {line.orders > 1 ? (
                      <Text variant="caption" color="textTertiary">
                        {`${line.orders} cartons`}
                      </Text>
                    ) : null}
                  </View>
                }
              />
            ))}
          </ListGroup>

          <SectionHeader title="Cartons" count={data.orders.length} />
          {data.orders.map((order, index) => (
            <Enter key={order.order_id} index={index}>
              <Carton order={order} />
            </Enter>
          ))}
        </>
      )}
    </Screen>
  );
}

function Carton({ order }: { order: PickingOrder }) {
  const { colors } = useTheme();
  return (
    <Card
      onPress={() =>
        router.push({ pathname: '/order/[orderId]', params: { orderId: order.order_id } })
      }
      accessibilityLabel={`Carton ${order.reference}, ${order.shop_name}, ${plural(order.units, 'vitre')}`}
      testID={`carton-${order.reference}`}>
      <View style={styles.body}>
        <View style={styles.top}>
          <Package size={20} color={colors.textSecondary} />
          <View style={styles.flex}>
            <Text variant="title3" numberOfLines={1}>
              {order.shop_name}
            </Text>
            <Text variant="footnote" color="textSecondary" numberOfLines={1}>
              {[
                order.reference,
                `présentoir ${order.display_code}`,
                order.city,
                order.submitted_at ? formatDateTime(order.submitted_at) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
          <Badge
            label={orderStatusLabels[order.status] ?? order.status}
            tone={order.status === 'submitted' ? 'warning' : 'accent'}
          />
        </View>
        {order.items.map((item) => (
          <View key={item.product_id} style={styles.line}>
            <Text variant="subhead" style={styles.slot} numberOfLines={1}>
              {slotTitle(item.slot_number)}
            </Text>
            <View style={styles.flex}>
              <Text variant="body" numberOfLines={1}>
                {refTitle(item)}
              </Text>
              {item.main_model ? (
                <Text variant="caption" color="textTertiary" numberOfLines={1}>
                  {item.main_model}
                </Text>
              ) : null}
            </View>
            <Text variant="bodyStrong">{`× ${item.quantity}`}</Text>
          </View>
        ))}
        <Text variant="footnote" color="textSecondary">
          {`Total : ${plural(order.units, 'vitre')}`}
        </Text>
        {order.notes ? (
          <Text variant="footnote" color="textSecondary">
            {`Note de la boutique : ${order.notes}`}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

/** Code SNOWOLF, suivi de la référence fournisseur quand elle diffère. */
function refTitle(line: { code: string; supplier_ref_label: string | null }): string {
  return line.supplier_ref_label && line.supplier_ref_label !== line.code
    ? `${line.code} · ${line.supplier_ref_label}`
    : line.code;
}

const styles = StyleSheet.create({
  body: { gap: spacing.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  slot: { width: 88 },
  qty: { alignItems: 'flex-end' },
});
