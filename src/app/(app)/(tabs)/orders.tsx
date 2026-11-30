import { PackageCheck, Plus, Send, ShoppingCart, Truck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { DisplaySwitcher } from '@/features/displays/display-switcher';
import {
  formatPrice,
  orderStatusLabels,
  useOrders,
  useReceiveOrder,
  useSetCartItem,
  useSubmitOrder,
} from '@/features/orders/api';
import { useStockLevels } from '@/features/stock/api';
import { getStockStatus } from '@/features/stock/stock-status';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ListGroup,
  ListRow,
  LoadingState,
  Notice,
  PressableScale,
  Screen,
  ScreenHeader,
  Sheet,
  Stepper,
  Text,
  colors,
  spacing,
  type BadgeTone,
} from '@/ui';

const statusTone: Record<string, BadgeTone> = {
  submitted: 'accent',
  confirmed: 'accent',
  shipped: 'warning',
  received: 'success',
  cancelled: 'neutral',
};
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' });

/** Quantité suggérée : remonter à la quantité cible, sinon au double du seuil d'alerte (minimum 1). */
function suggestedQuantity(quantity: number, threshold: number, target: number | null) {
  const goal = target ?? Math.max(threshold * 2, threshold + 1);
  return Math.max(goal - quantity, 1);
}

export default function OrdersScreen() {
  const { display, can } = useSession();
  const orders = useOrders(display?.id);
  const levels = useStockLevels(display?.id);
  const setItem = useSetCartItem();
  const submit = useSubmitOrder();
  const receive = useReceiveOrder();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [receiveId, setReceiveId] = useState<string | null>(null);

  const cart = orders.data?.find((o) => o.status === 'draft') ?? null;
  const history = (orders.data ?? []).filter((o) => o.status !== 'draft');
  const cartProductIds = new Set(cart?.order_items.map((i) => i.product_id) ?? []);
  const suggestions = useMemo(
    () =>
      (levels.data ?? []).filter(
        (l) => getStockStatus(l.quantity, l.alertThreshold) !== 'ok' && !cartProductIds.has(l.productId),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [levels.data, cart],
  );
  const cartTotal = cart?.order_items.reduce(
    (sum, item) => sum + (item.products?.unit_price_cents ?? 0) * item.quantity,
    0,
  );
  const cartHasUnpriced = cart?.order_items.some((item) => item.products?.unit_price_cents == null);

  if (!display || !can('order.manage')) {
    return (
      <Screen>
        <ScreenHeader title="Commandes" />
        <EmptyState icon={ShoppingCart} title="Accès réservé" message="Les commandes sont gérées par les administrateurs et responsables de la boutique." />
      </Screen>
    );
  }

  async function run(action: () => Promise<unknown>, successMessage?: string) {
    setError(null);
    setSuccess(null);
    try {
      await action();
      if (successMessage) setSuccess(successMessage);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <Screen refreshing={orders.isRefetching} onRefresh={() => void orders.refetch()}>
      <ScreenHeader title="Commandes" subtitle="Réapprovisionnement auprès de SNOWOLF" accessory={<DisplaySwitcher />} />
      {error ? <Notice tone="danger" message={error} /> : null}
      {success ? <Notice tone="info" message={success} /> : null}
      {orders.isLoading ? <LoadingState /> : null}

      <Card>
        <View style={styles.cartHeader}>
          <ShoppingCart size={20} color={colors.accentText} />
          <Text variant="title3" style={styles.flex}>
            Panier
          </Text>
          {cart ? <Text variant="bodyStrong">{formatPrice(cartTotal ?? 0)}</Text> : null}
        </View>
        {!cart || cart.order_items.length === 0 ? (
          <Text variant="footnote" color="textSecondary" style={styles.mt}>
            Votre panier est vide. Ajoutez des références depuis les suggestions ci-dessous.
          </Text>
        ) : (
          <View style={styles.cartItems}>
            {cart.order_items.map((item) => (
              <View key={item.id} style={styles.cartItem}>
                <View style={styles.flex}>
                  <Text variant="code">{item.products?.code ?? 'Réf.'}</Text>
                  <Text variant="footnote" color="textSecondary">
                    {formatPrice(item.products?.unit_price_cents)} / unité
                  </Text>
                </View>
                <Stepper
                  label={`quantité ${item.products?.code ?? ''}`}
                  value={item.quantity}
                  min={0}
                  onChange={(quantity) =>
                    void run(() => setItem.mutateAsync({ displayId: display.id, productId: item.product_id, quantity }))
                  }
                />
              </View>
            ))}
            {cartHasUnpriced ? (
              <Notice tone="warning" message="Certaines références n’ont pas encore de prix : SNOWOLF le confirmera." />
            ) : null}
            <Button label="Envoyer la commande à SNOWOLF" icon={Send} onPress={() => setConfirmSubmit(true)} />
          </View>
        )}
      </Card>

      {suggestions.length > 0 ? (
        <ListGroup title="Suggestions de réassort">
          {suggestions.map((line) => {
            const quantity = suggestedQuantity(line.quantity, line.alertThreshold, line.targetQuantity);
            return (
              <ListRow
                key={line.productId}
                title={line.code ?? 'Référence'}
                subtitle={`Stock ${line.quantity} · seuil ${line.alertThreshold} · suggéré : ${quantity}`}
                showChevron={false}
                trailing={
                  <PressableScale
                    onPress={() =>
                      void run(() => setItem.mutateAsync({ displayId: display.id, productId: line.productId, quantity }))
                    }
                    accessibilityLabel={`Ajouter ${quantity} ${line.code ?? ''} au panier`}
                    style={styles.addButton}>
                    <Plus size={18} color={colors.textOnAccent} />
                  </PressableScale>
                }
              />
            );
          })}
        </ListGroup>
      ) : null}

      <ListGroup title="Historique">
        {history.length === 0 ? (
          <ListRow title="Aucune commande envoyée" subtitle="Vos commandes apparaîtront ici." />
        ) : (
          history.map((order) => (
            <View key={order.id}>
              <ListRow
                icon={order.status === 'shipped' ? Truck : PackageCheck}
                title={order.reference ?? 'Commande'}
                subtitle={`${order.submitted_at ? dateFormat.format(new Date(order.submitted_at)) : ''} · ${
                  order.order_items.length
                } référence(s) · ${formatPrice(order.total_cents)}`}
                trailing={<Badge label={orderStatusLabels[order.status] ?? order.status} tone={statusTone[order.status] ?? 'neutral'} />}
              />
              {order.status === 'confirmed' || order.status === 'shipped' ? (
                <View style={styles.receive}>
                  <Button label="Confirmer la réception" size="md" variant="secondary" onPress={() => setReceiveId(order.id)} />
                </View>
              ) : null}
            </View>
          ))
        )}
      </ListGroup>

      <Text variant="footnote" color="textTertiary">
        Le stock n’augmente qu’après confirmation de la réception. Le paiement en ligne n’est pas encore disponible.
      </Text>

      <Sheet
        visible={confirmSubmit}
        onClose={() => setConfirmSubmit(false)}
        title="Envoyer la commande ?"
        subtitle="SNOWOLF recevra votre commande et la confirmera. Les prix sont figés à l’envoi.">
        <Button
          label="Envoyer"
          loading={submit.isPending}
          onPress={() =>
            void run(async () => {
              if (!cart) return;
              const reference = await submit.mutateAsync({ orderId: cart.id });
              setConfirmSubmit(false);
              setSuccess(`Commande ${reference} envoyée à SNOWOLF.`);
            })
          }
        />
        <Button label="Annuler" variant="ghost" onPress={() => setConfirmSubmit(false)} />
      </Sheet>

      <Sheet
        visible={!!receiveId}
        onClose={() => setReceiveId(null)}
        title="Confirmer la réception ?"
        subtitle="Les quantités commandées seront ajoutées au stock du présentoir.">
        <Button
          label="J’ai reçu la commande"
          loading={receive.isPending}
          onPress={() =>
            void run(async () => {
              if (receiveId) await receive.mutateAsync(receiveId);
              setReceiveId(null);
            }, 'Réception enregistrée : le stock a été mis à jour.')
          }
        />
        <Button label="Annuler" variant="ghost" onPress={() => setReceiveId(null)} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  mt: { marginTop: spacing.md },
  cartHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  cartItems: { gap: spacing.lg, marginTop: spacing.lg },
  cartItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  addButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  receive: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
});
