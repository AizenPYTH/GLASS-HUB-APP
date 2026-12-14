import { useLocalSearchParams } from 'expo-router';
import { Ban, CircleCheck, PackageCheck, PackageOpen, Send, Truck } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import {
  orderStatusLabels,
  useAdminUpdateOrderStatus,
  useCancelOrder,
  useOrder,
  useReceiveOrder,
  type OrderStatus,
} from '@/features/orders/api';
import { orderStatusTone } from '@/features/orders/status-tone';
import { referenceLabel } from '@/features/stock/physical-layout';
import { toUserMessage } from '@/lib/errors';
import { formatDateTime, formatPrice } from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  ConfirmSheet,
  DataRow,
  ErrorState,
  NavBar,
  Notice,
  Screen,
  SectionHeader,
  Skeleton,
  Stepper,
  PriceText,
  Text,
  TextField,
  makeStyles,
  radius,
  spacing,
  useTheme,
  useToast,
} from '@/ui';

const steps: {
  status: OrderStatus;
  label: string;
  field: 'submitted_at' | 'confirmed_at' | 'shipped_at' | 'received_at';
}[] = [
  { status: 'submitted', label: 'Envoyée', field: 'submitted_at' },
  { status: 'confirmed', label: 'Confirmée par SNOWOLF', field: 'confirmed_at' },
  { status: 'shipped', label: 'Expédiée', field: 'shipped_at' },
  { status: 'received', label: 'Reçue en boutique', field: 'received_at' },
];

type Action = 'receive_all' | 'receive_partial' | 'cancel' | 'confirm' | 'ship' | null;

export default function OrderScreen() {
  const theme = useTheme();
  const { colors } = theme;
  const styles = useStyles();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const { context, isPlatformAdmin } = useSession();
  const order = useOrder(orderId);
  const receive = useReceiveOrder();
  const cancel = useCancelOrder();
  const adminStatus = useAdminUpdateOrderStatus();
  const toast = useToast();
  const [action, setAction] = useState<Action>(null);
  const [note, setNote] = useState('');
  const [received, setReceived] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  if (order.error) {
    return (
      <Screen maxWidth={900}>
        <NavBar />
        <ErrorState message={toUserMessage(order.error)} onRetry={() => void order.refetch()} />
      </Screen>
    );
  }
  if (!order.data) {
    return (
      <Screen maxWidth={900}>
        <NavBar />
        <View style={styles.loading}>
          <Skeleton width={160} height={30} />
          <Skeleton height={180} radius={radius.lg} />
          <Skeleton height={140} radius={radius.lg} />
        </View>
      </Screen>
    );
  }

  const data = order.data;
  const status = data.status as OrderStatus;
  // Réception et annulation « boutique » : réservées aux membres de CETTE boutique ayant le droit commandes.
  const membership = context?.memberships.find((m) => m.shop_id === data.shop_id);
  const shopCanManage = !!membership?.permissions.includes('order.manage');
  const canReceive = shopCanManage && (status === 'confirmed' || status === 'shipped');
  const canCancelAsShop = shopCanManage && status === 'submitted';
  const canCancelAsAdmin =
    isPlatformAdmin && ['submitted', 'confirmed', 'shipped'].includes(status);
  const reached = (field: (typeof steps)[number]['field']) => !!data[field];

  function open(next: Action) {
    setError(null);
    setNote('');
    if (next === 'receive_partial') {
      setReceived(
        Object.fromEntries(data.order_items.map((item) => [item.product_id, item.quantity])),
      );
    }
    setAction(next);
  }

  async function run(task: () => Promise<unknown>, title: string, message?: string) {
    setError(null);
    try {
      await task();
      setAction(null);
      toast({ tone: 'success', title, message });
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  const shortage = data.order_items.some(
    (item) => (received[item.product_id] ?? item.quantity) < item.quantity,
  );

  return (
    <Screen maxWidth={900} refreshing={order.isRefetching} onRefresh={() => void order.refetch()}>
      <NavBar title={data.reference ?? 'Commande'} fallbackHref="/orders" />
      <View style={styles.hero}>
        <Text variant="caption" color="accentText">
          Commande {data.shops?.name ? `· ${data.shops.name}` : ''}
        </Text>
        <Text variant="codeLarge" style={styles.reference} accessibilityRole="header">
          {data.reference ?? 'Brouillon'}
        </Text>
        <View style={styles.badges}>
          <Badge label={orderStatusLabels[status] ?? status} tone={orderStatusTone(status)} dot />
          {data.displays?.code ? (
            <Badge label={`Présentoir ${data.displays.code}`} tone="neutral" />
          ) : null}
          {data.has_shortage ? <Badge label="Réception partielle" tone="warning" /> : null}
        </View>
      </View>

      {status === 'cancelled' ? (
        <Notice
          tone="danger"
          title="Commande annulée"
          message={data.cancelled_at ? `Le ${formatDateTime(data.cancelled_at)}.` : 'Annulée.'}
        />
      ) : (
        <Card>
          {steps.map((step, index) => {
            const done = reached(step.field);
            const tone = theme.tones[done ? 'success' : 'neutral'];
            return (
              <View
                key={step.status}
                style={styles.step}
                accessible
                accessibilityLabel={`${step.label} : ${done ? 'fait' : 'à venir'}`}>
                <View style={styles.stepRail}>
                  <View
                    style={[
                      styles.stepDot,
                      {
                        backgroundColor: done ? tone.solid : colors.surfacePressed,
                        borderColor: tone.border,
                      },
                    ]}>
                    {done ? (
                      <CircleCheck size={14} color={colors.textOnAccent} strokeWidth={2.6} />
                    ) : null}
                  </View>
                  {index < steps.length - 1 ? (
                    <View
                      style={[
                        styles.stepLine,
                        { backgroundColor: done ? colors.successBorder : colors.border },
                      ]}
                    />
                  ) : null}
                </View>
                <View style={styles.stepTexts}>
                  <Text variant="bodyStrong" color={done ? 'text' : 'textTertiary'}>
                    {step.label}
                  </Text>
                  <Text variant="footnote" color="textSecondary">
                    {data[step.field] ? formatDateTime(data[step.field]!) : 'À venir'}
                  </Text>
                </View>
              </View>
            );
          })}
        </Card>
      )}

      <SectionHeader title="Références" count={data.order_items.length} />
      <Card>
        {data.order_items.map((item, index) => {
          const short = item.quantity_received !== null && item.quantity_received < item.quantity;
          return (
            <DataRow
              key={item.id}
              label={`${referenceLabel(item.products) ?? 'Réf.'} × ${item.quantity}`}
              hint={
                item.quantity_received !== null
                  ? `${item.quantity_received} reçue(s)${short ? ' · manquant' : ''}`
                  : item.unit_price_cents === null
                    ? 'Prix communiqué par SNOWOLF'
                    : `${formatPrice(item.unit_price_cents)} HT / unité`
              }
              value={
                item.unit_price_cents === null ? (
                  <Text variant="footnote" color="textTertiary">
                    Prix SNOWOLF
                  </Text>
                ) : (
                  <PriceText
                    cents={item.unit_price_cents * item.quantity}
                    color={short ? 'warning' : 'text'}
                  />
                )
              }
              valueColor={short ? 'warning' : 'text'}
              last={index === data.order_items.length - 1}
            />
          );
        })}
      </Card>
      <Card>
        {data.total_cents === null || (data.has_unpriced_items && data.total_cents === 0) ? (
          // Aucun prix d'achat à l'envoi : SNOWOLF communique le montant, pas de total à 0 €.
          <DataRow label="Montant HT" hint="Communiqué par SNOWOLF" value="À confirmer" last />
        ) : (
          <DataRow
            label={data.has_unpriced_items ? 'Total HT partiel' : 'Total HT'}
            hint={
              data.has_unpriced_items
                ? 'Des références n’avaient pas de prix à l’envoi'
                : 'Prix figés à l’envoi'
            }
            value={<PriceText cents={data.total_cents} variant="priceLarge" />}
            last
          />
        )}
      </Card>

      {data.notes ? <Notice tone="info" title="Message joint" message={data.notes} /> : null}

      {data.order_events.length > 0 ? (
        <>
          <SectionHeader title="Journal" />
          <Card>
            {data.order_events.map((event, index) => (
              <DataRow
                key={event.id}
                label={orderStatusLabels[event.to_status] ?? event.to_status}
                hint={event.note ?? undefined}
                value={
                  <Text variant="footnote" color="textSecondary">
                    {formatDateTime(event.created_at)}
                  </Text>
                }
                last={index === data.order_events.length - 1}
              />
            ))}
          </Card>
        </>
      ) : null}

      <View style={styles.actions}>
        {canReceive ? (
          <>
            <Button
              label="Tout est reçu"
              icon={PackageCheck}
              onPress={() => open('receive_all')}
              testID="order-receive-all"
            />
            <Button
              label="Réception partielle"
              icon={PackageOpen}
              variant="secondary"
              onPress={() => open('receive_partial')}
              testID="order-receive-partial"
            />
          </>
        ) : null}
        {isPlatformAdmin && status === 'submitted' ? (
          <Button
            label="Confirmer la commande"
            icon={Send}
            onPress={() => open('confirm')}
            testID="order-confirm"
          />
        ) : null}
        {isPlatformAdmin && status === 'confirmed' ? (
          <Button
            label="Marquer comme expédiée"
            icon={Truck}
            onPress={() => open('ship')}
            testID="order-ship"
          />
        ) : null}
        {canCancelAsShop || canCancelAsAdmin ? (
          <Button
            label="Annuler la commande"
            icon={Ban}
            variant="danger"
            onPress={() => open('cancel')}
            testID="order-cancel"
          />
        ) : null}
      </View>

      <ConfirmSheet
        visible={action === 'receive_all'}
        onClose={() => setAction(null)}
        title="Confirmer la réception ?"
        message="Toutes les quantités commandées seront ajoutées au stock du présentoir. Cette action est définitive."
        icon={PackageCheck}
        confirmLabel="J’ai tout reçu"
        loading={receive.isPending}
        error={error}
        onConfirm={() =>
          void run(
            () => receive.mutateAsync({ orderId: data.id }),
            'Réception enregistrée',
            'Le stock a été mis à jour.',
          )
        }
      />

      <ConfirmSheet
        visible={action === 'receive_partial'}
        onClose={() => setAction(null)}
        title="Réception partielle"
        message="Indiquez la quantité réellement reçue pour chaque référence. Seules ces quantités entrent en stock."
        icon={PackageOpen}
        confirmLabel="Enregistrer la réception"
        loading={receive.isPending}
        error={error}
        scrollable
        onConfirm={() =>
          void run(
            () =>
              receive.mutateAsync({
                orderId: data.id,
                received: data.order_items.map((item) => ({
                  product_id: item.product_id,
                  quantity: received[item.product_id] ?? item.quantity,
                })),
              }),
            'Réception enregistrée',
            shortage
              ? 'Les manquants sont signalés sur la commande.'
              : 'Le stock a été mis à jour.',
          )
        }>
        {data.order_items.map((item) => (
          <View key={item.id} style={styles.receiveRow}>
            <View style={styles.flex}>
              <Text variant="code">{referenceLabel(item.products) ?? 'Réf.'}</Text>
              <Text variant="footnote" color="textSecondary">
                Commandé : {item.quantity}
              </Text>
            </View>
            <Stepper
              label={`Reçu ${referenceLabel(item.products) ?? ''}`}
              value={received[item.product_id] ?? item.quantity}
              min={0}
              max={item.quantity}
              onChange={(value) => setReceived({ ...received, [item.product_id]: value })}
            />
          </View>
        ))}
        {shortage ? (
          <Notice
            tone="warning"
            message="Des quantités manquent : la commande sera marquée « réception partielle »."
          />
        ) : null}
      </ConfirmSheet>

      <ConfirmSheet
        visible={action === 'confirm' || action === 'ship'}
        onClose={() => setAction(null)}
        title={action === 'ship' ? 'Marquer comme expédiée ?' : 'Confirmer la commande ?'}
        message={
          action === 'ship'
            ? 'La boutique verra la commande « Expédiée » et pourra confirmer la réception.'
            : 'La boutique sera informée que SNOWOLF prépare la commande.'
        }
        icon={action === 'ship' ? Truck : Send}
        confirmLabel={action === 'ship' ? 'Marquer expédiée' : 'Confirmer'}
        loading={adminStatus.isPending}
        error={error}
        onConfirm={() =>
          void run(
            () =>
              adminStatus.mutateAsync({
                orderId: data.id,
                status: action === 'ship' ? 'shipped' : 'confirmed',
                note: note.trim() || undefined,
              }),
            action === 'ship' ? 'Commande expédiée' : 'Commande confirmée',
          )
        }>
        <TextField
          label="Note (facultatif)"
          value={note}
          onChangeText={setNote}
          maxLength={500}
          placeholder="Ex. n° de suivi Colissimo"
        />
      </ConfirmSheet>

      <ConfirmSheet
        visible={action === 'cancel'}
        onClose={() => setAction(null)}
        title="Annuler la commande ?"
        message="La commande ne sera ni préparée ni expédiée. Le stock n’est pas modifié."
        icon={Ban}
        tone="danger"
        confirmLabel="Annuler la commande"
        cancelLabel="Garder la commande"
        loading={cancel.isPending}
        error={error}
        onConfirm={() =>
          void run(
            () => cancel.mutateAsync({ orderId: data.id, note: note.trim() || undefined }),
            'Commande annulée',
          )
        }>
        <TextField label="Motif (facultatif)" value={note} onChangeText={setNote} maxLength={500} />
      </ConfirmSheet>
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, isDark }) => ({
  flex: { flex: 1 },
  loading: { gap: spacing.lg, marginTop: spacing.lg },
  hero: { gap: spacing.sm },
  reference: { fontSize: 30, lineHeight: 36 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  step: { flexDirection: 'row', gap: spacing.md },
  stepRail: { alignItems: 'center', width: 22 },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: { width: 2, flex: 1, minHeight: 18, marginVertical: 2 },
  stepTexts: { flex: 1, paddingBottom: spacing.md, gap: 2 },
  actions: { gap: spacing.sm },
  receiveRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
}));
