import { router } from 'expo-router';
import { Truck } from 'lucide-react-native';
import { useState } from 'react';

import { AdminHeader } from '@/features/admin/admin-header';
import { useAdminOrders } from '@/features/admin/api';
import { orderStatusLabels } from '@/features/orders/api';
import { toUserMessage } from '@/lib/errors';
import { formatPrice, formatRelative, plural } from '@/lib/format';
import {
  Badge,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  Screen,
  SegmentedControl,
  SkeletonList,
} from '@/ui';

const tabs = {
  submitted: ['submitted'],
  confirmed: ['confirmed'],
  shipped: ['shipped'],
  done: ['received', 'cancelled'],
} as const;

/** Commandes de toutes les boutiques, de la plus ancienne à traiter à la plus récente. */
export default function AdminOrdersScreen() {
  const [tab, setTab] = useState<keyof typeof tabs>('submitted');
  const orders = useAdminOrders(tabs[tab]);

  return (
    <Screen maxWidth={900} refreshing={orders.isRefetching} onRefresh={() => void orders.refetch()}>
      <AdminHeader title="Commandes" subtitle="Confirmer, expédier, suivre" />
      <SegmentedControl
        options={[
          { value: 'submitted', label: 'À traiter' },
          { value: 'confirmed', label: 'Confirmées' },
          { value: 'shipped', label: 'Expédiées' },
          { value: 'done', label: 'Closes' },
        ]}
        value={tab}
        onChange={setTab}
        accessibilityLabel="Statut des commandes"
      />
      {orders.error ? (
        <ErrorState message={toUserMessage(orders.error)} onRetry={() => void orders.refetch()} />
      ) : orders.isLoading ? (
        <SkeletonList rows={4} />
      ) : (orders.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={Truck}
          title="Aucune commande"
          message="Aucune commande dans cette catégorie."
        />
      ) : (
        <ListGroup>
          {(orders.data ?? []).map((order) => (
            <ListRow
              key={order.id}
              icon={Truck}
              title={`${order.reference ?? 'Commande'} · ${order.shops?.name ?? 'Boutique'}`}
              subtitle={[
                order.displays?.code,
                plural(order.order_items.length, 'référence'),
                order.has_unpriced_items
                  ? 'prix à confirmer'
                  : order.total_cents !== null
                    ? formatPrice(order.total_cents)
                    : null,
                order.submitted_at ? formatRelative(order.submitted_at) : null,
              ]
                .filter(Boolean)
                .join(' · ')}
              trailing={
                <Badge
                  label={orderStatusLabels[order.status] ?? order.status}
                  tone={order.status === 'submitted' ? 'warning' : 'accent'}
                />
              }
              onPress={() =>
                router.push({ pathname: '/order/[orderId]', params: { orderId: order.id } })
              }
              testID={`admin-order-${order.reference}`}
            />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}
