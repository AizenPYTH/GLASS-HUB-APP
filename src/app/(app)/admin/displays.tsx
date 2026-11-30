import { LayoutGrid, Plus, Store } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AdminHeader } from '@/features/admin/admin-header';
import {
  displayStatusLabels,
  useAdminDisplays,
  useAdminShops,
  useAssignDisplay,
  useCreateDisplay,
} from '@/features/admin/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { Badge, Button, Chip, EmptyState, ListGroup, ListRow, LoadingState, Notice, Screen, Sheet, Text, spacing } from '@/ui';

export default function AdminDisplaysScreen() {
  const { isPlatformAdmin } = useSession();
  const displays = useAdminDisplays();
  const shops = useAdminShops();
  const createDisplay = useCreateDisplay();
  const assign = useAssignDisplay();
  const [assigning, setAssigning] = useState<{ id: string; code: string } | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: 'info' | 'danger'; text: string } | null>(null);

  async function create() {
    setMessage(null);
    try {
      const display = await createDisplay.mutateAsync(undefined);
      setMessage({ tone: 'info', text: `Présentoir ${display.code} créé. Son QR code unique est généré côté serveur.` });
    } catch (e) {
      setMessage({ tone: 'danger', text: toUserMessage(e) });
    }
  }

  async function confirmAssign() {
    if (!assigning || !shopId) return;
    try {
      await assign.mutateAsync({ displayId: assigning.id, shopId });
      setMessage({ tone: 'info', text: `Présentoir ${assigning.code} attribué. Son stock est initialisé à zéro.` });
      setAssigning(null);
      setShopId(null);
    } catch (e) {
      setMessage({ tone: 'danger', text: toUserMessage(e) });
    }
  }

  return (
    <Screen refreshing={displays.isRefetching} onRefresh={() => void displays.refetch()}>
      <AdminHeader title="Présentoirs" subtitle="GlassHub 76 · 76 cases" />
      {message ? <Notice tone={message.tone} message={message.text} /> : null}
      {isPlatformAdmin ? (
        <Button label="Créer un présentoir" icon={Plus} onPress={create} loading={createDisplay.isPending} />
      ) : null}
      {displays.isLoading ? <LoadingState /> : null}
      {displays.error ? <Notice tone="danger" message={toUserMessage(displays.error)} /> : null}
      {displays.data && displays.data.length === 0 ? (
        <EmptyState icon={LayoutGrid} title="Aucun présentoir" message="Créez un présentoir : son code GH-xxx et son QR code sont générés automatiquement." />
      ) : null}
      {displays.data && displays.data.length > 0 ? (
        <ListGroup>
          {displays.data.map((d) => (
            <ListRow
              key={d.id}
              icon={LayoutGrid}
              title={d.code}
              subtitle={d.shops?.name ?? 'Non attribué'}
              onPress={isPlatformAdmin && d.status === 'in_stock' ? () => setAssigning({ id: d.id, code: d.code }) : undefined}
              trailing={<Badge label={displayStatusLabels[d.status] ?? d.status} tone={d.status === 'in_stock' ? 'accent' : 'success'} />}
            />
          ))}
        </ListGroup>
      ) : null}
      <Text variant="footnote" color="textTertiary">
        L’impression des étiquettes QR (PDF) sera ajoutée avec le nom de domaine définitif des liens universels.
      </Text>

      <Sheet
        visible={!!assigning}
        onClose={() => setAssigning(null)}
        title={`Attribuer ${assigning?.code ?? ''}`}
        subtitle="Choisissez la boutique qui reçoit ce présentoir.">
        <View style={styles.chips}>
          {(shops.data ?? []).map((shop) => (
            <Chip key={shop.id} label={shop.name} selected={shopId === shop.id} onPress={() => setShopId(shop.id)} />
          ))}
        </View>
        {(shops.data ?? []).length === 0 ? (
          <EmptyState icon={Store} title="Aucune boutique" message="Préparez d’abord une boutique." />
        ) : null}
        <Button label="Attribuer" onPress={confirmAssign} disabled={!shopId} loading={assign.isPending} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
