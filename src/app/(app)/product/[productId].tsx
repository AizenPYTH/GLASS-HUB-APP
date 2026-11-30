import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, History, PackageCheck, SlidersHorizontal, Smartphone, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { useProduct } from '@/features/catalog/api';
import { describeFlagReasons } from '@/features/catalog/flag-reasons';
import { formatPrice } from '@/features/orders/api';
import { movementLabels, useRecordSale, useStockLevels, useStockMovements } from '@/features/stock/api';
import { MovementSheet } from '@/features/stock/movement-sheet';
import { getStockStatus, stockStatusLabel, stockStatusTone } from '@/features/stock/stock-status';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  Card,
  ListGroup,
  ListRow,
  LoadingState,
  Notice,
  PressableScale,
  Screen,
  Sheet,
  Text,
  colors,
  spacing,
} from '@/ui';

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

export default function ProductScreen() {
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const { display, can } = useSession();
  const product = useProduct(productId);
  const levels = useStockLevels(display?.id);
  const movements = useStockMovements(display?.id, productId);
  const sale = useRecordSale();
  const [confirmSale, setConfirmSale] = useState(false);
  const [movementOpen, setMovementOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'info' | 'danger'; message: string } | null>(null);

  const line = levels.data?.find((l) => l.productId === productId);
  const status = getStockStatus(line?.quantity, line?.alertThreshold);
  const data = product.data;
  const code = data?.code ?? 'Sans numéro';
  const slot = data?.display_layout_slots?.[0]?.slot_number ?? null;
  const compatibilities = [...(data?.compatibilities ?? [])]
    .filter((c) => c.status !== 'rejected')
    .sort((a, b) =>
      `${a.device_models?.brands?.name ?? ''}${a.device_models?.display_name ?? ''}`.localeCompare(
        `${b.device_models?.brands?.name ?? ''}${b.device_models?.display_name ?? ''}`,
      ),
    );
  const flaggedCount = compatibilities.filter((c) => c.status === 'flagged').length;

  async function declareSale() {
    if (!display || !productId) return;
    setFeedback(null);
    try {
      const result = await sale.mutateAsync({ displayId: display.id, productId });
      setFeedback({ tone: 'info', message: `Vente enregistrée. Stock restant : ${result.quantity}.` });
    } catch (e) {
      setFeedback({ tone: 'danger', message: toUserMessage(e) });
    } finally {
      setConfirmSale(false);
    }
  }

  return (
    <Screen edges={['top']}>
      <PressableScale onPress={() => router.back()} accessibilityLabel="Retour" style={styles.back}>
        <ArrowLeft size={22} color={colors.text} />
      </PressableScale>

      {product.isLoading ? <LoadingState /> : null}
      {product.error ? <Notice tone="danger" message={toUserMessage(product.error)} /> : null}

      {data ? (
        <>
          <View style={styles.hero}>
            <Text variant="caption" color="accentText">
              Référence GlassHub
            </Text>
            <Text variant="codeLarge">{code}</Text>
            <View style={styles.heroBadges}>
              <Badge label={slot ? `Case ${slot}` : 'Case à confirmer'} tone="accent" />
              <Badge label={stockStatusLabel(status, line?.quantity)} tone={stockStatusTone[status]} dot />
              {data.status === 'cancelled' ? <Badge label="Annulée par le fournisseur" tone="danger" /> : null}
            </View>
          </View>

          {feedback ? <Notice tone={feedback.tone} message={feedback.message} /> : null}

          <Card>
            <View style={styles.stockRow}>
              <View style={styles.flex}>
                <Text variant="caption" color="textTertiary">
                  Stock du présentoir {display?.code ?? ''}
                </Text>
                <Text variant="display" style={styles.tabular}>
                  {line ? line.quantity : '—'}
                </Text>
                <Text variant="footnote" color="textSecondary">
                  Seuil d’alerte : {line?.alertThreshold ?? '—'}
                </Text>
              </View>
              <View style={styles.prices}>
                <Text variant="caption" color="textTertiary">
                  Prix d’achat HT
                </Text>
                <Text variant="bodyStrong">{formatPrice(data.unit_price_cents, data.currency)}</Text>
                <Text variant="caption" color="textTertiary" style={styles.mtSm}>
                  Prix public conseillé
                </Text>
                <Text variant="bodyStrong">{formatPrice(data.recommended_retail_price_cents, data.currency)}</Text>
              </View>
            </View>
            <View style={styles.actions}>
              {can('sale.declare') && line ? (
                <Button
                  label="Déclarer une vente"
                  icon={PackageCheck}
                  onPress={() => setConfirmSale(true)}
                  disabled={line.quantity <= 0}
                  accessibilityHint="Retire une protection du stock après confirmation"
                />
              ) : null}
              {line && line.quantity <= 0 && can('sale.declare') ? (
                <Text variant="footnote" color="danger" align="center">
                  Vente impossible : stock à zéro.
                </Text>
              ) : null}
              {can('stock.adjust') && line ? (
                <Button
                  label="Mouvement de stock"
                  variant="secondary"
                  icon={SlidersHorizontal}
                  onPress={() => setMovementOpen(true)}
                />
              ) : null}
            </View>
          </Card>

          {flaggedCount > 0 ? (
            <Notice
              tone="warning"
              title="Compatibilités à vérifier"
              message={`${flaggedCount} modèle(s) de cette référence présentent une ambiguïté dans le fichier fournisseur. Vérifiez avant la pose.`}
            />
          ) : null}

          <ListGroup title={`Modèles compatibles (${compatibilities.length})`}>
            {compatibilities.map((c) => (
              <ListRow
                key={c.id}
                icon={c.status === 'flagged' ? TriangleAlert : Smartphone}
                title={c.device_models?.display_name ?? 'Modèle'}
                subtitle={[
                  c.device_models?.brands?.name ?? 'Marque non renseignée',
                  c.device_models?.region_variant,
                  c.status === 'flagged' ? describeFlagReasons(c.flag_reasons).join(' ') : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
            ))}
          </ListGroup>

          {(movements.data?.length ?? 0) > 0 ? (
            <ListGroup title="Derniers mouvements">
              {(movements.data ?? []).slice(0, 10).map((m) => (
                <ListRow
                  key={m.id}
                  icon={History}
                  title={`${movementLabels[m.movement_type] ?? m.movement_type} · ${m.quantity_delta > 0 ? '+' : ''}${m.quantity_delta}`}
                  subtitle={`${dateFormat.format(new Date(m.performed_at))} · stock ${m.quantity_after}${m.reason ? ` · ${m.reason}` : ''}`}
                />
              ))}
            </ListGroup>
          ) : null}

          <Text variant="footnote" color="textTertiary">
            Données fournisseur : référence « {data.supplier_ref_label} », modèle principal «{' '}
            {data.supplier_main_model ?? '—'} ».
          </Text>
        </>
      ) : null}

      <Sheet
        visible={confirmSale}
        onClose={() => setConfirmSale(false)}
        title="Confirmer la vente"
        subtitle={`1 protection ${code}${slot ? ` · case ${slot}` : ''} sera retirée du stock du présentoir ${display?.code ?? ''}.`}>
        <Button label="Confirmer la vente" onPress={declareSale} loading={sale.isPending} />
        <Button label="Annuler" variant="ghost" onPress={() => setConfirmSale(false)} />
      </Sheet>

      {display && line && productId ? (
        <MovementSheet
          visible={movementOpen}
          onClose={() => setMovementOpen(false)}
          displayId={display.id}
          productId={productId}
          productCode={code}
          currentQuantity={line.quantity}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { width: 44, height: 44, justifyContent: 'center', marginTop: spacing.sm },
  hero: { gap: spacing.sm },
  heroBadges: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  flex: { flex: 1 },
  stockRow: { flexDirection: 'row', gap: spacing.lg },
  tabular: { fontVariant: ['tabular-nums'] },
  prices: { alignItems: 'flex-end', gap: 2 },
  mtSm: { marginTop: spacing.sm },
  actions: { gap: spacing.md, marginTop: spacing.lg },
});
