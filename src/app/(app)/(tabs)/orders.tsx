import { router } from 'expo-router';
import { PackageCheck, Plus, Send, ShoppingCart, Truck } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { slotTitle } from '@/features/stock/physical-layout';
import { useSession } from '@/features/auth/session-provider';
import { compactSearchKey } from '@/features/catalog/search-key';
import { DemoBanner } from '@/features/demo/demo-banner';
import { isDemoDisplay } from '@/features/demo/demo-display';
import { DisplaySwitcher } from '@/features/displays/display-switcher';
import {
  orderStatusLabels,
  useOrders,
  useSetCartItem,
  useSubmitOrder,
} from '@/features/orders/api';
import { orderStatusTone } from '@/features/orders/status-tone';
import { cartTotals } from '@/features/orders/totals';
import { useStockLevels, type StockLine } from '@/features/stock/api';
import { getStockStatus, stockStatusLabel, stockStatusTone } from '@/features/stock/stock-status';
import { toUserMessage } from '@/lib/errors';
import { formatPrice, formatRelative, plural } from '@/lib/format';
import {
  Badge,
  Button,
  Card,
  ConfirmSheet,
  DataRow,
  EmptyState,
  ErrorState,
  IconButton,
  ListGroup,
  ListRow,
  Screen,
  ScreenHeader,
  SearchField,
  SectionHeader,
  Sheet,
  SkeletonList,
  Stepper,
  Text,
  TextField,
  HeroCard,
  makeStyles,
  radius,
  spacing,
  useTheme,
  useToast,
} from '@/ui';

/** Quantité suggérée : remonter à la quantité cible, sinon au double du seuil d'alerte (minimum 1). */
function suggestedQuantity(line: StockLine) {
  const goal = line.targetQuantity ?? Math.max(line.alertThreshold * 2, line.alertThreshold + 1);
  return Math.max(goal - line.quantity, 1);
}

export default function OrdersScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { display, can } = useSession();
  const orders = useOrders(display?.id);
  const levels = useStockLevels(display?.id);
  const setItem = useSetCartItem();
  const submit = useSubmitOrder();
  const toast = useToast();
  const [recapOpen, setRecapOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (isDemoDisplay(display?.id)) {
    return (
      <Screen>
        <ScreenHeader title="Commandes" />
        <DemoBanner />
        <EmptyState
          icon={ShoppingCart}
          title="Commandes indisponibles en démonstration"
          message="Les commandes sont réelles et traitées par SNOWOLF : quittez la démonstration pour gérer celles de votre boutique."
        />
      </Screen>
    );
  }

  if (!display || !can('order.manage')) {
    return (
      <Screen>
        <ScreenHeader title="Commandes" />
        <EmptyState
          icon={ShoppingCart}
          title="Accès réservé"
          message="Les commandes sont gérées par les administrateurs et responsables de la boutique."
        />
      </Screen>
    );
  }

  const cart = orders.data?.find((o) => o.status === 'draft') ?? null;
  const cartItems = cart?.order_items ?? [];
  const inProgress = (orders.data ?? []).filter((o) =>
    ['submitted', 'confirmed', 'shipped'].includes(o.status),
  );
  const history = (orders.data ?? []).filter(
    (o) => o.status === 'received' || o.status === 'cancelled',
  );
  const inCart = new Set(cartItems.map((i) => i.product_id));
  const suggestions = (levels.data ?? []).filter(
    (l) => getStockStatus(l.quantity, l.alertThreshold) !== 'ok' && !inCart.has(l.productId),
  );
  const totals = cartTotals(
    cartItems.map((i) => ({ quantity: i.quantity, unitPriceCents: i.products?.unit_price_cents })),
  );

  async function setQuantity(
    productId: string,
    quantity: number,
    code: string | null,
    announce = false,
  ) {
    if (!display) return;
    try {
      await setItem.mutateAsync({ displayId: display.id, productId, quantity });
      if (announce)
        toast({
          tone: 'success',
          title: 'Ajouté au panier',
          message: `${quantity} × ${code ?? 'référence'}`,
        });
    } catch (e) {
      toast({ tone: 'error', title: 'Panier non modifié', message: toUserMessage(e) });
    }
  }

  async function addAllSuggestions() {
    for (const line of suggestions) {
      await setQuantity(line.productId, suggestedQuantity(line), line.code);
    }
    toast({
      tone: 'success',
      title: 'Suggestions ajoutées',
      message: plural(suggestions.length, 'référence'),
    });
  }

  async function sendOrder() {
    if (!cart) return;
    setSubmitError(null);
    try {
      const reference = await submit.mutateAsync({
        orderId: cart.id,
        notes: notes.trim() || undefined,
      });
      setRecapOpen(false);
      setNotes('');
      toast({
        tone: 'success',
        title: 'Commande envoyée',
        message: `${reference ?? 'Commande'} transmise à SNOWOLF.`,
      });
    } catch (e) {
      setSubmitError(toUserMessage(e));
    }
  }

  if (orders.error) {
    return (
      <Screen>
        <ScreenHeader title="Commandes" accessory={<DisplaySwitcher />} />
        <ErrorState
          message={toUserMessage(orders.error)}
          onRetry={() => void orders.refetch()}
          retrying={orders.isRefetching}
        />
      </Screen>
    );
  }

  return (
    <Screen refreshing={orders.isRefetching} onRefresh={() => void orders.refetch()}>
      <ScreenHeader
        title="Commandes"
        subtitle="Réapprovisionnement auprès de SNOWOLF"
        accessory={<DisplaySwitcher />}
      />

      {orders.isLoading ? (
        <SkeletonList rows={3} />
      ) : (
        <HeroCard style={styles.cart}>
          <View style={styles.cartHeader}>
            <View style={styles.cartIcon}>
              <ShoppingCart size={20} color={colors.textOnAccent} />
            </View>
            <View style={styles.flex}>
              <Text variant="title3">Panier</Text>
              <Text variant="footnote" color="textSecondary">
                {cartItems.length === 0
                  ? 'Vide'
                  : `${plural(cartItems.length, 'référence')} · ${plural(totals.units, 'unité')}`}
              </Text>
            </View>
          </View>

          {cartItems.map((item) => (
            <View key={item.id} style={styles.cartItem}>
              <View style={styles.flex}>
                <Text variant="code">{item.products?.code ?? 'Réf.'}</Text>
                <Text
                  variant="footnote"
                  color={item.products?.unit_price_cents == null ? 'warning' : 'textSecondary'}>
                  {item.products?.unit_price_cents == null
                    ? 'Prix à confirmer par SNOWOLF'
                    : `${formatPrice(item.products.unit_price_cents)} HT / unité`}
                </Text>
              </View>
              <Stepper
                label={`Quantité ${item.products?.code ?? ''}`}
                value={item.quantity}
                min={0}
                disabled={setItem.isPending}
                onChange={(quantity) =>
                  void setQuantity(item.product_id, quantity, item.products?.code ?? null)
                }
              />
            </View>
          ))}

          <View style={styles.cartActions}>
            <Button
              label="Ajouter une référence"
              icon={Plus}
              variant="secondary"
              size="md"
              onPress={() => setAddOpen(true)}
              testID="cart-add"
            />
          </View>

          {cartItems.length > 0 ? (
            <>
              <DataRow
                label={totals.complete ? 'Total HT' : 'Total HT partiel'}
                hint={
                  totals.complete
                    ? 'Prix figés à l’envoi'
                    : `${plural(totals.unpriced, 'référence')} sans prix : SNOWOLF confirmera le montant`
                }
                value={formatPrice(totals.total)}
                last
              />
              <Button
                label="Vérifier et envoyer"
                icon={Send}
                onPress={() => {
                  setSubmitError(null);
                  setRecapOpen(true);
                }}
                testID="cart-review"
              />
            </>
          ) : (
            <Text variant="footnote" color="textSecondary" style={styles.mt}>
              Ajoutez des références depuis les suggestions ou le catalogue du présentoir.
            </Text>
          )}
        </HeroCard>
      )}

      {suggestions.length > 0 ? (
        <>
          <SectionHeader
            title="Suggestions de réassort"
            count={suggestions.length}
            action={{ label: 'Tout ajouter', onPress: () => void addAllSuggestions() }}
          />
          <ListGroup>
            {suggestions.map((line) => {
              const quantity = suggestedQuantity(line);
              const status = getStockStatus(line.quantity, line.alertThreshold);
              return (
                <ListRow
                  key={line.productId}
                  title={line.code ?? 'Référence'}
                  subtitle={`${stockStatusLabel(status, line.quantity)} · suggéré : ${quantity}`}
                  showChevron={false}
                  trailing={
                    <IconButton
                      icon={Plus}
                      variant="accent"
                      accessibilityLabel={`Ajouter ${quantity} ${line.code ?? ''} au panier`}
                      onPress={() => void setQuantity(line.productId, quantity, line.code, true)}
                      disabled={setItem.isPending}
                    />
                  }
                />
              );
            })}
          </ListGroup>
        </>
      ) : null}

      {inProgress.length > 0 ? (
        <>
          <SectionHeader title="En cours" count={inProgress.length} />
          <ListGroup>
            {inProgress.map((order) => (
              <ListRow
                key={order.id}
                icon={Truck}
                title={order.reference ?? 'Commande'}
                subtitle={`${order.submitted_at ? `Envoyée ${formatRelative(order.submitted_at)} · ` : ''}${plural(
                  order.order_items.length,
                  'référence',
                )}`}
                trailing={
                  <Badge
                    label={orderStatusLabels[order.status] ?? order.status}
                    tone={orderStatusTone(order.status)}
                  />
                }
                onPress={() =>
                  router.push({ pathname: '/order/[orderId]', params: { orderId: order.id } })
                }
              />
            ))}
          </ListGroup>
        </>
      ) : null}

      <SectionHeader title="Historique" />
      {history.length === 0 ? (
        <Card>
          <Text variant="footnote" color="textSecondary">
            Les commandes reçues ou annulées apparaîtront ici.
          </Text>
        </Card>
      ) : (
        <ListGroup>
          {history.map((order) => (
            <ListRow
              key={order.id}
              icon={PackageCheck}
              title={order.reference ?? 'Commande'}
              subtitle={`${order.submitted_at ? formatRelative(order.submitted_at) : ''}${
                order.has_shortage ? ' · réception partielle' : ''
              }`}
              trailing={
                <Badge
                  label={orderStatusLabels[order.status] ?? order.status}
                  tone={orderStatusTone(order.status)}
                />
              }
              onPress={() =>
                router.push({ pathname: '/order/[orderId]', params: { orderId: order.id } })
              }
            />
          ))}
        </ListGroup>
      )}

      <Text variant="footnote" color="textTertiary">
        Le stock n’augmente qu’après confirmation de la réception. Le paiement en ligne n’est pas
        encore disponible.
      </Text>

      <ConfirmSheet
        visible={recapOpen}
        onClose={() => setRecapOpen(false)}
        title="Envoyer la commande ?"
        message={`Présentoir ${display.code} · SNOWOLF confirmera puis expédiera.`}
        icon={Send}
        confirmLabel="Envoyer à SNOWOLF"
        onConfirm={() => void sendOrder()}
        loading={submit.isPending}
        error={submitError}
        scrollable
        testID="order-submit">
        <View style={styles.recap}>
          {cartItems.map((item, index) => (
            <DataRow
              key={item.id}
              label={`${item.products?.code ?? 'Réf.'} × ${item.quantity}`}
              value={
                item.products?.unit_price_cents == null
                  ? 'Prix à confirmer'
                  : formatPrice(item.products.unit_price_cents * item.quantity)
              }
              valueColor={item.products?.unit_price_cents == null ? 'warning' : 'text'}
              last={index === cartItems.length - 1}
            />
          ))}
        </View>
        <DataRow
          label={totals.complete ? 'Total HT' : 'Total HT partiel'}
          value={formatPrice(totals.total)}
          last
        />
        <TextField
          label="Message pour SNOWOLF (facultatif)"
          value={notes}
          onChangeText={setNotes}
          maxLength={1000}
          multiline
        />
      </ConfirmSheet>

      <AddReferenceSheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        lines={(levels.data ?? []).filter((l) => !inCart.has(l.productId))}
        onAdd={(line) => {
          setAddOpen(false);
          void setQuantity(line.productId, suggestedQuantity(line), line.code, true);
        }}
      />
    </Screen>
  );
}

/** Ajout d'une référence du présentoir au panier (recherche par code ou n° de case). */
function AddReferenceSheet({
  visible,
  onClose,
  lines,
  onAdd,
}: {
  visible: boolean;
  onClose: () => void;
  lines: StockLine[];
  onAdd: (line: StockLine) => void;
}) {
  const [query, setQuery] = useState('');
  const key = compactSearchKey(query);
  const filtered = lines
    .filter(
      (line) =>
        !key || compactSearchKey(line.code).includes(key) || String(line.slotNumber ?? '') === key,
    )
    .slice(0, 40);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Ajouter une référence"
      subtitle="Références de ce présentoir"
      icon={Plus}
      scrollable>
      <SearchField
        value={query}
        onChangeText={setQuery}
        placeholder="AI-16 ou n° de case"
        autoCapitalize="characters"
        accessibilityLabel="Rechercher une référence"
      />
      <ListGroup>
        {filtered.length === 0 ? (
          <ListRow
            title="Aucune référence"
            subtitle="Toutes les références correspondantes sont déjà au panier."
          />
        ) : (
          filtered.map((line) => {
            const status = getStockStatus(line.quantity, line.alertThreshold);
            return (
              <ListRow
                key={line.productId}
                title={line.code ?? 'Référence'}
                subtitle={`${slotTitle(line.slotNumber)} · suggéré : ${suggestedQuantity(line)}`}
                trailing={
                  <Badge
                    label={stockStatusLabel(status, line.quantity)}
                    tone={stockStatusTone[status]}
                  />
                }
                onPress={() => onAdd(line)}
              />
            );
          })
        )}
      </ListGroup>
    </Sheet>
  );
}

const useStyles = makeStyles(({ colors, isDark }) => ({
  flex: { flex: 1 },
  mt: { marginTop: spacing.md },
  cart: { gap: 0 },
  cartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  cartIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md + 2,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  cartActions: { marginVertical: spacing.md },
  recap: {
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: isDark ? colors.surface : colors.background,
  },
}));
