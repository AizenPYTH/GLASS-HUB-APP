import { useLocalSearchParams } from 'expo-router';
import { PackagePlus, Store, Undo2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { slotTitle } from '@/features/stock/physical-layout';
import { AdminHeader } from '@/features/admin/admin-header';
import {
  displayStatusLabels,
  useAdminDisplay,
  useAdminShops,
  useAssignDisplay,
  useRecordInitialStock,
  useReleaseDisplay,
} from '@/features/admin/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { formatCount, formatDate, plural } from '@/lib/format';
import { CONNECTION_QR_VALUE } from '@/features/auth/login';
import {
  Badge,
  Button,
  Card,
  Chip,
  ConfirmSheet,
  DataRow,
  ErrorState,
  Notice,
  QrCode,
  Screen,
  SectionHeader,
  Skeleton,
  Stepper,
  Text,
  HeroCard,
  makeStyles,
  radius,
  spacing,
  useToast,
} from '@/ui';

type Action = 'assign' | 'release' | 'initial' | null;

/** Détail d'un présentoir côté SNOWOLF : QR code, attribution, libération, stock initial tracé. */
export default function AdminDisplayScreen() {
  const styles = useStyles();
  const { displayId } = useLocalSearchParams<{ displayId: string }>();
  const { isPlatformAdmin } = useSession();
  const display = useAdminDisplay(displayId);
  const shops = useAdminShops();
  const assign = useAssignDisplay();
  const release = useReleaseDisplay();
  const initial = useRecordInitialStock();
  const toast = useToast();
  const [action, setAction] = useState<Action>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);

  if (display.error) {
    return (
      <Screen>
        <AdminHeader title="Présentoir" />
        <ErrorState message={toUserMessage(display.error)} onRetry={() => void display.refetch()} />
      </Screen>
    );
  }
  if (!display.data) {
    return (
      <Screen>
        <AdminHeader title="Présentoir" />
        <Skeleton height={260} radius={radius.lg} />
      </Screen>
    );
  }

  const d = display.data;
  const assigned = !!d.shop_id;
  const canInitial = isPlatformAdmin && assigned && d.movementCount === 0;
  const totalInitial = Object.values(quantities).reduce((sum, q) => sum + q, 0);

  function open(next: Action) {
    setError(null);
    if (next === 'initial') setQuantities({});
    if (next === 'assign') setShopId(null);
    setAction(next);
  }

  async function run(task: () => Promise<unknown>, title: string, message?: string) {
    setError(null);
    try {
      await task();
      setAction(null);
      toast({ tone: 'success', title, message });
      await display.refetch();
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <Screen refreshing={display.isRefetching} onRefresh={() => void display.refetch()}>
      <AdminHeader title={d.code} subtitle={d.shops?.name ?? 'Non attribué'} />
      <View style={styles.badges}>
        <Badge
          label={displayStatusLabels[d.status] ?? d.status}
          tone={assigned ? 'success' : 'admin'}
        />
        {d.display_layouts?.name ? <Badge label={d.display_layouts.name} tone="neutral" /> : null}
      </View>

      <HeroCard tone="admin" style={styles.qrCard}>
        <View style={styles.qrFrame}>
          <QrCode
            value={CONNECTION_QR_VALUE}
            size={212}
            accessibilityLabel="QR code de connexion, commun à tous les présentoirs"
          />
        </View>
        <Text variant="codeLarge" align="center">
          {d.code}
        </Text>
        <Text variant="footnote" color="textSecondary" align="center">
          QR commun à tous les présentoirs : il ouvre la connexion. Le présentoir affiché est
          celui attribué à la boutique.
        </Text>
        <Notice
          tone="warning"
          message="Lien provisoire (glasshub://). Avant l’impression définitive, il faudra un nom de domaine pour les liens universels (voir docs/roadmap.md)."
        />
      </HeroCard>

      <Card>
        <DataRow label="Boutique" value={d.shops?.name ?? 'Aucune'} />
        <DataRow label="Attribué le" value={d.assigned_at ? formatDate(d.assigned_at) : '—'} />
        <DataRow label="Unités en stock" value={formatCount(d.units)} />
        <DataRow label="Mouvements enregistrés" value={formatCount(d.movementCount)} last />
      </Card>

      {isPlatformAdmin ? (
        <>
          <SectionHeader title="Actions" />
          <View style={styles.actions}>
            {!assigned ? (
              <Button
                label="Attribuer à une boutique"
                icon={Store}
                onPress={() => open('assign')}
                testID="display-assign"
              />
            ) : null}
            {canInitial ? (
              <Button
                label="Saisir le stock initial"
                icon={PackagePlus}
                onPress={() => open('initial')}
                testID="display-initial"
              />
            ) : null}
            {assigned && d.movementCount > 0 ? (
              <Text variant="footnote" color="textTertiary">
                Le stock initial ne peut plus être saisi (des mouvements existent) : les boutiques
                utilisent les entrées de stock.
              </Text>
            ) : null}
            {assigned ? (
              <Button
                label="Libérer le présentoir"
                icon={Undo2}
                variant="danger"
                onPress={() => open('release')}
                testID="display-release"
              />
            ) : null}
          </View>
        </>
      ) : null}

      <ConfirmSheet
        visible={action === 'assign'}
        onClose={() => setAction(null)}
        title={`Attribuer ${d.code}`}
        message="Le présentoir sera visible par la boutique, avec un stock à zéro."
        icon={Store}
        confirmLabel="Attribuer"
        confirmDisabled={!shopId}
        loading={assign.isPending}
        error={error}
        scrollable
        onConfirm={() =>
          void run(
            () => assign.mutateAsync({ displayId: d.id, shopId: shopId! }),
            `${d.code} attribué`,
          )
        }>
        <View style={styles.chips}>
          {(shops.data ?? []).map((shop) => (
            <Chip
              key={shop.id}
              label={shop.name}
              selected={shopId === shop.id}
              onPress={() => setShopId(shop.id)}
            />
          ))}
        </View>
      </ConfirmSheet>

      <ConfirmSheet
        visible={action === 'release'}
        onClose={() => setAction(null)}
        title="Libérer le présentoir ?"
        message="Il redevient disponible chez SNOWOLF. Refusé s’il reste du stock ou une commande en cours ; l’historique est conservé."
        icon={Undo2}
        tone="danger"
        confirmLabel="Libérer"
        loading={release.isPending}
        error={error}
        onConfirm={() => void run(() => release.mutateAsync(d.id), `${d.code} libéré`)}
      />

      <ConfirmSheet
        visible={action === 'initial'}
        onClose={() => setAction(null)}
        title="Stock initial"
        message={`Quantités livrées avec le présentoir. Enregistré une seule fois, dans le registre (${plural(totalInitial, 'unité')}).`}
        icon={PackagePlus}
        confirmLabel="Enregistrer le stock initial"
        confirmDisabled={totalInitial === 0}
        loading={initial.isPending}
        error={error}
        scrollable
        testID="initial-confirm"
        onConfirm={() =>
          void run(
            () =>
              initial.mutateAsync({
                displayId: d.id,
                items: Object.entries(quantities)
                  .filter(([, quantity]) => quantity > 0)
                  .map(([product_id, quantity]) => ({ product_id, quantity })),
              }),
            'Stock initial enregistré',
            plural(totalInitial, 'unité'),
          )
        }>
        {d.slots.map((slot) => (
          <View key={slot.slot_number} style={styles.slotRow}>
            <View style={styles.flex}>
              <Text variant="code">{slot.products?.code ?? '—'}</Text>
              <Text variant="footnote" color="textTertiary">
                {slotTitle(slot.slot_number)}
              </Text>
            </View>
            <Stepper
              label={`Quantité ${slot.products?.code ?? ''}`}
              value={quantities[slot.product_id!] ?? 0}
              min={0}
              max={999}
              onChange={(value) => setQuantities({ ...quantities, [slot.product_id!]: value })}
            />
          </View>
        ))}
      </ConfirmSheet>
    </Screen>
  );
}

const useStyles = makeStyles(({ colors, shadows }) => ({
  flex: { flex: 1 },
  badges: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  qrCard: { alignItems: 'center', gap: spacing.md },
  qrFrame: {
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.qrBackground,
    ...shadows.card,
  },
  actions: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
}));
