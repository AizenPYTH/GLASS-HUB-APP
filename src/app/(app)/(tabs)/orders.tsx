import { router } from 'expo-router';
import { PackageCheck, Plus, Send, ShoppingCart, Sparkles, Truck } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { referenceLabel, slotLabel, slotTitle } from '@/features/stock/physical-layout';
import { useSession } from '@/features/auth/session-provider';
import { compactSearchKey } from '@/features/catalog/search-key';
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
import { suggestedQuantity } from '@/features/orders/suggest';
import {
  restockDetail,
  restockFilledMessage,
  useFillRestockCart,
  useRestockSuggestions,
} from '@/features/orders/restock';
import { toUserMessage } from '@/lib/errors';
import { formatPrice, formatRelative, plural } from '@/lib/format';
import {
  Badge,
  Button,
  PriceText,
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
  DesktopColumns,
  useWebLayout,
  Sheet,
  SkeletonList,
  Stepper,
  Text,
  TextField,
  makeStyles,
  radius,
  spacing,
  useTheme,
  useToast,
} from '@/ui';

/** Quantité suggérée : remonter à la quantité cible, sinon au double du seuil d'alerte (minimum 1). */
export default function OrdersScreen() {
  const { desktop } = useWebLayout();
  const { colors } = useTheme();
  const styles = useStyles();
  const { display, can } = useSession();
  const orders = useOrders(display?.id);
  const levels = useStockLevels(display?.id);
  const setItem = useSetCartItem();
  const submit = useSubmitOrder();
  const restock = useRestockSuggestions(display?.id);
  const fill = useFillRestockCart();
  const toast = useToast();
  const [recapOpen, setRecapOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [notes, setNotes] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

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
  // Réassort calculé par le serveur : seuils, commandes en route et rythme des ventes.
  const suggestions = (restock.data ?? []).filter((line) => !inCart.has(line.product_id));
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

  /** « Recommander ce qui manque » : tout le réassort proposé mis au panier, en une opération. */
  async function addAllSuggestions() {
    if (!display) return;
    try {
      const result = await fill.mutateAsync(display.id);
      toast({ tone: 'success', title: 'Panier complété', message: restockFilledMessage(result) });
    } catch (e) {
      toast({ tone: 'error', title: 'Panier non modifié', message: toUserMessage(e) });
    }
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

  // Site (> 860 px) : panier et suggestions à gauche, commandes envoyées à droite.
  const cartBlock = orders.isLoading ? (
    <SkeletonList rows={3} />
  ) : (
    <Card style={styles.cart}>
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
            <Text variant="code">{referenceLabel(item.products) ?? 'Réf.'}</Text>
            <Text
              variant="footnote"
              color={
                item.products?.unit_price_cents == null && !totals.none
                  ? 'warning'
                  : 'textSecondary'
              }>
              {item.products?.unit_price_cents == null
                ? 'Prix communiqué par SNOWOLF'
                : `${formatPrice(item.products.unit_price_cents)} HT / unité`}
            </Text>
          </View>
          <Stepper
            compact
            label={`Quantité ${referenceLabel(item.products) ?? ''}`}
            value={item.quantity}
            min={0}
            disabled={setItem.isPending}
            onChange={(quantity) =>
              void setQuantity(item.product_id, quantity, referenceLabel(item.products) ?? null)
            }
          />
        </View>
      ))}

      <View style={styles.cartActions}>
        {suggestions.length > 0 ? (
          <Button
            label="Recommander ce qui manque"
            icon={Sparkles}
            size="md"
            loading={fill.isPending}
            onPress={() => void addAllSuggestions()}
            testID="cart-restock"
          />
        ) : null}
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
          {totals.none ? (
            <DataRow
              label="Montant HT"
              hint="SNOWOLF vous communique le montant à la confirmation"
              value="À confirmer"
              last
            />
          ) : (
            <DataRow
              label={totals.complete ? 'Total HT' : 'Total HT partiel'}
              hint={
                totals.complete
                  ? 'Prix figés à l’envoi'
                  : `${plural(totals.unpriced, 'référence')} sans prix : SNOWOLF confirmera le montant`
              }
              value={<PriceText cents={totals.total} variant="priceLarge" />}
              last
            />
          )}
          <Button
            label="Voir et envoyer"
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
    </Card>
  );
  const suggestionsBlock =
    suggestions.length > 0 ? (
      <>
        <SectionHeader
          title="Suggestions de réassort"
          count={suggestions.length}
          action={{ label: 'Tout ajouter', onPress: () => void addAllSuggestions() }}
        />
        <ListGroup>
          {suggestions.map((line) => {
            const code = slotLabel(line.slot_number);
            return (
              <ListRow
                key={line.product_id}
                title={code}
                subtitle={`${restockDetail(line)} · suggéré : ${line.suggested}`}
                showChevron={false}
                trailing={
                  <IconButton
                    icon={Plus}
                    variant="accent"
                    accessibilityLabel={`Ajouter ${line.suggested} ${code} au panier`}
                    onPress={() => void setQuantity(line.product_id, line.suggested, code, true)}
                    disabled={setItem.isPending || fill.isPending}
                  />
                }
              />
            );
          })}
        </ListGroup>
      </>
    ) : null;
  const inProgressBlock =
    inProgress.length > 0 ? (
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
              testID="order-row"
            />
          ))}
        </ListGroup>
      </>
    ) : null;
  const historyBlock = (
    <>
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
              testID="order-row"
            />
          ))}
        </ListGroup>
      )}
    </>
  );

  return (
    <Screen refreshing={orders.isRefetching} onRefresh={() => void orders.refetch()}>
      <ScreenHeader
        title="Commandes"
        subtitle="Réapprovisionnement auprès de SNOWOLF"
        accessory={<DisplaySwitcher />}
      />

      {desktop ? (
        <DesktopColumns>
          <>
            {cartBlock}
            {suggestionsBlock}
          </>
          <>
            {inProgressBlock}
            {historyBlock}
          </>
        </DesktopColumns>
      ) : (
        <>
          {cartBlock}
          {suggestionsBlock}
          {inProgressBlock}
          {historyBlock}
        </>
      )}

      <Text variant="footnote" color="textTertiary">
        Le stock n’augmente qu’après confirmation de la réception. Aucun paiement dans l’app :
        SNOWOLF vous adresse la facture.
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
              label={`${referenceLabel(item.products) ?? 'Réf.'} × ${item.quantity}`}
              value={
                item.products?.unit_price_cents == null ? (
                  'Prix SNOWOLF'
                ) : (
                  <PriceText cents={item.products.unit_price_cents * item.quantity} />
                )
              }
              valueColor={
                item.products?.unit_price_cents == null && !totals.none ? 'warning' : 'text'
              }
              last={index === cartItems.length - 1}
            />
          ))}
        </View>
        {totals.none ? (
          <DataRow label="Montant HT" value="À confirmer par SNOWOLF" last />
        ) : (
          <DataRow
            label={totals.complete ? 'Total HT' : 'Total HT partiel'}
            value={<PriceText cents={totals.total} variant="priceLarge" />}
            last
          />
        )}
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
    backgroundColor: colors.gradientTo,
    experimental_backgroundImage: `linear-gradient(180deg, ${colors.gradientFrom}, ${colors.gradientTo})`,
    boxShadow: '0px 8px 18px rgba(47, 107, 255, 0.30)',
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
  cartActions: { marginVertical: spacing.md, gap: spacing.sm },
  recap: {
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: isDark ? colors.surface : colors.background,
  },
}));
