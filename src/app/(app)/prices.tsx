import { Euro, Tags } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  usePriceList,
  useSetShopPricesBulk,
  useShopPrices,
  type BulkPriceMode,
} from '@/features/catalog/api';
import { compactSearchKey } from '@/features/catalog/search-key';
import { slotTitle } from '@/features/stock/physical-layout';
import { PriceSheet } from '@/features/catalog/price-sheet';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { formatPrice, parsePriceInput, plural } from '@/lib/format';
import {
  Button,
  Card,
  Chip,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  NavBar,
  PriceText,
  Screen,
  ScreenHeader,
  SearchField,
  SectionHeader,
  SegmentedControl,
  SkeletonList,
  Text,
  TextField,
  spacing,
  useToast,
} from '@/ui';

/** Montants proposés en un geste (centimes). */
const QUICK_PRICES = [500, 800, 1000, 1200, 1500, 2000];
/** Ajustements de tous les prix déjà fixés (centimes). */
const ADJUSTMENTS = [-100, -50, 50, 100];

type Pending = { mode: BulkPriceMode; cents: number };

/**
 * Prix de vente de la boutique : même prix pour toutes les vitres en un geste (8 €, 10 €…),
 * ou seulement pour celles sans prix ; hausse ou baisse de tous les prix ; prix vitre par
 * vitre. Modification réservée au propriétaire et aux administrateurs (vérifié par le serveur) ;
 * le reste de l'équipe voit les prix.
 */
export default function PricesScreen() {
  const { shop, can } = useSession();
  const canEdit = !!shop && can('price.manage');
  const list = usePriceList();
  const prices = useShopPrices(shop?.shop_id);
  const bulk = useSetShopPricesBulk();
  const toast = useToast();
  const [amount, setAmount] = useState('10');
  const [scope, setScope] = useState<'all' | 'missing'>('all');
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [target, setTarget] = useState<{
    productId: string;
    label: string;
    priceCents: number | null;
  } | null>(null);

  const items = useMemo(() => list.data ?? [], [list.data]);
  const priceMap = prices.data;
  const total = items.length;
  const missing = priceMap ? items.filter((item) => !priceMap.has(item.productId)).length : 0;
  const priced = total - missing;
  const cents = parsePriceInput(amount);
  const validAmount = typeof cents === 'number' && cents <= 100000;
  const count = scope === 'all' ? total : missing;

  const visible = useMemo(() => {
    const key = compactSearchKey(filter);
    if (!key) return items;
    // « Case 16 » trouve la case 16 seule ; « 16 » trouve aussi les modèles qui contiennent 16.
    const exact = items.filter(
      (item) => item.slotNumber && compactSearchKey(slotTitle(item.slotNumber)) === key,
    );
    if (exact.length) return exact;
    return items.filter((item) =>
      compactSearchKey(
        `${item.slotNumber ? slotTitle(item.slotNumber) : ''} ${item.label} ${item.model ?? ''}`,
      ).includes(key),
    );
  }, [items, filter]);

  if (!shop) {
    return (
      <Screen maxWidth={760}>
        <NavBar fallbackHref="/account" />
        <EmptyState icon={Tags} title="Aucune boutique" message="Rien à afficher." />
      </Screen>
    );
  }

  function confirmMessage(p: Pending): string {
    if (p.mode === 'adjust') {
      const verb = p.cents > 0 ? 'augmentent' : 'baissent';
      return `${plural(priced, 'prix', 'prix')} ${verb} de ${formatPrice(Math.abs(p.cents))} (jamais sous 0 €).`;
    }
    if (p.mode === 'missing') {
      return `${plural(missing, 'vitre')} sans prix ${missing >= 2 ? 'passent' : 'passe'} à ${formatPrice(p.cents)}. Les prix déjà fixés ne changent pas.`;
    }
    return `Toutes les vitres (${total}) passent à ${formatPrice(p.cents)}. Les prix actuels sont remplacés.`;
  }

  async function apply() {
    if (!pending) return;
    setError(null);
    try {
      const changed = await bulk.mutateAsync({ shopId: shop!.shop_id, ...pending });
      setPending(null);
      toast({
        tone: 'success',
        title: 'Prix mis à jour',
        message: changed > 0 ? plural(changed, 'vitre') : 'Aucun prix à changer',
      });
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  const loading = list.isLoading || prices.isLoading;
  const loadError = list.error ?? prices.error;

  return (
    <Screen
      maxWidth={760}
      refreshing={list.isRefetching || prices.isRefetching}
      onRefresh={() => {
        void list.refetch();
        void prices.refetch();
      }}>
      <NavBar fallbackHref="/account" />
      <ScreenHeader
        title="Prix de vente"
        subtitle={
          loading
            ? shop.shop_name
            : `${plural(priced, 'vitre')} avec un prix · ${missing} sans prix`
        }
      />

      {loadError ? (
        <ErrorState
          message={toUserMessage(loadError)}
          onRetry={() => {
            void list.refetch();
            void prices.refetch();
          }}
        />
      ) : loading ? (
        <SkeletonList rows={6} />
      ) : (
        <>
          {canEdit ? (
            <>
              <Card>
                <View style={styles.block}>
                  <Text variant="title3" accessibilityRole="header">
                    Même prix pour toutes les vitres
                  </Text>
                  <View style={styles.chips} testID="price-quick">
                    {QUICK_PRICES.map((value) => (
                      <Chip
                        key={value}
                        label={formatPrice(value)}
                        selected={cents === value}
                        onPress={() => setAmount(String(value / 100))}
                      />
                    ))}
                  </View>
                  <TextField
                    label="Montant TTC (€)"
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                    placeholder="10"
                    returnKeyType="done"
                    error={
                      amount.trim() && !validAmount ? 'Montant invalide (ex. 9,90).' : undefined
                    }
                    testID="price-bulk-input"
                  />
                  <SegmentedControl
                    accessibilityLabel="Vitres concernées"
                    value={scope}
                    onChange={setScope}
                    options={[
                      { value: 'all', label: 'Toutes', count: total },
                      { value: 'missing', label: 'Sans prix', count: missing },
                    ]}
                  />
                  <Button
                    label={
                      validAmount
                        ? `Mettre ${formatPrice(cents)} sur ${plural(count, 'vitre')}`
                        : 'Saisissez un montant'
                    }
                    icon={Euro}
                    disabled={!validAmount || count === 0}
                    onPress={() => {
                      if (!validAmount) return;
                      setError(null);
                      setPending({ mode: scope, cents });
                    }}
                    testID="price-bulk-apply"
                  />
                </View>
              </Card>

              <Card>
                <View style={styles.block}>
                  <Text variant="title3" accessibilityRole="header">
                    Ajuster tous les prix
                  </Text>
                  <Text variant="footnote" color="textSecondary">
                    {priced > 0
                      ? `Hausse ou baisse sur les ${plural(priced, 'vitre')} qui ont un prix.`
                      : 'Fixez d’abord un prix : l’ajustement s’applique aux prix existants.'}
                  </Text>
                  <View style={styles.adjustRow}>
                    {ADJUSTMENTS.map((delta) => (
                      <Button
                        key={delta}
                        label={`${delta > 0 ? '+' : '−'} ${formatPrice(Math.abs(delta))}`}
                        variant="secondary"
                        disabled={priced === 0}
                        style={styles.adjustButton}
                        onPress={() => {
                          setError(null);
                          setPending({ mode: 'adjust', cents: delta });
                        }}
                        testID={`price-adjust-${delta}`}
                      />
                    ))}
                  </View>
                </View>
              </Card>
            </>
          ) : (
            <Card>
              <Text variant="footnote" color="textSecondary">
                Seul le responsable de la boutique peut modifier les prix.
              </Text>
            </Card>
          )}

          <SectionHeader title="Prix par vitre" count={total} />
          <SearchField
            value={filter}
            onChangeText={setFilter}
            placeholder="Filtrer : AI-16, IP12PM, modèle…"
            accessibilityLabel="Filtrer les vitres"
            testID="price-filter"
          />
          {visible.length === 0 ? (
            <EmptyState icon={Tags} title="Aucune vitre" message="Aucune vitre ne correspond." />
          ) : (
            <ListGroup>
              {visible.map((item) => {
                const price = priceMap?.get(item.productId) ?? null;
                return (
                  <ListRow
                    key={item.productId}
                    title={item.label}
                    subtitle={item.model && item.model !== item.label ? item.model : undefined}
                    trailing={<PriceText cents={price} testID={`price-value-${item.productId}`} />}
                    onPress={
                      canEdit
                        ? () =>
                            setTarget({
                              productId: item.productId,
                              label: item.label,
                              priceCents: price,
                            })
                        : undefined
                    }
                    showChevron={canEdit}
                    accessibilityLabel={`${item.label}, ${formatPrice(price)}`}
                    testID="price-row"
                  />
                );
              })}
            </ListGroup>
          )}
        </>
      )}

      <ConfirmSheet
        visible={!!pending}
        onClose={() => {
          setPending(null);
          setError(null);
        }}
        title="Changer les prix ?"
        message={pending ? confirmMessage(pending) : undefined}
        confirmLabel="Appliquer"
        icon={Euro}
        loading={bulk.isPending}
        error={error}
        onConfirm={() => void apply()}
        testID="price-bulk-confirm"
      />
      <PriceSheet
        target={target ? { ...target, shopId: shop.shop_id } : null}
        onClose={() => setTarget(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  adjustRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  adjustButton: { flexGrow: 1, flexBasis: 120 },
});
