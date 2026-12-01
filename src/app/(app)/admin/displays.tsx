import { router } from 'expo-router';
import { LayoutGrid, Plus } from 'lucide-react-native';
import { useState } from 'react';

import { AdminHeader } from '@/features/admin/admin-header';
import { displayStatusLabels, useAdminDisplays, useCreateDisplay } from '@/features/admin/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import {
  Badge,
  Button,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  Screen,
  SkeletonList,
  Text,
  useToast,
} from '@/ui';

/** Parc de présentoirs GlassHub 76 : création, puis détail (QR, attribution, stock initial). */
export default function AdminDisplaysScreen() {
  const { isPlatformAdmin } = useSession();
  const displays = useAdminDisplays();
  const createDisplay = useCreateDisplay();
  const toast = useToast();
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    try {
      const display = await createDisplay.mutateAsync(undefined);
      setConfirmCreate(false);
      toast({
        tone: 'success',
        title: `Présentoir ${display.code} créé`,
        message: 'Son QR code unique a été généré.',
      });
      router.push({ pathname: '/admin/display/[displayId]', params: { displayId: display.id } });
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <Screen refreshing={displays.isRefetching} onRefresh={() => void displays.refetch()}>
      <AdminHeader title="Présentoirs" subtitle="GlassHub 76 · 76 cases" />
      {isPlatformAdmin ? <ConfirmCreateButton onPress={() => setConfirmCreate(true)} /> : null}
      {displays.error ? (
        <ErrorState
          message={toUserMessage(displays.error)}
          onRetry={() => void displays.refetch()}
        />
      ) : displays.isLoading ? (
        <SkeletonList rows={4} />
      ) : (displays.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          title="Aucun présentoir"
          message="Créez un présentoir : son code GH-xxx et son QR code sont générés automatiquement."
        />
      ) : (
        <ListGroup>
          {(displays.data ?? []).map((d) => (
            <ListRow
              key={d.id}
              icon={LayoutGrid}
              tone="admin"
              title={d.code}
              subtitle={d.shops?.name ?? 'Non attribué'}
              onPress={() =>
                router.push({ pathname: '/admin/display/[displayId]', params: { displayId: d.id } })
              }
              trailing={
                <Badge
                  label={displayStatusLabels[d.status] ?? d.status}
                  tone={
                    d.status === 'in_stock'
                      ? 'admin'
                      : d.status === 'retired'
                        ? 'neutral'
                        : 'success'
                  }
                />
              }
              testID={`admin-display-${d.code}`}
            />
          ))}
        </ListGroup>
      )}
      <Text variant="footnote" color="textTertiary">
        Touchez un présentoir pour afficher son QR code, l’attribuer, le libérer ou saisir son stock
        initial.
      </Text>

      <ConfirmSheet
        visible={confirmCreate}
        onClose={() => setConfirmCreate(false)}
        title="Créer un présentoir ?"
        message="Un code GH-xxx et un QR code unique seront générés. Le présentoir sera « disponible » jusqu’à son attribution."
        icon={Plus}
        confirmLabel="Créer"
        loading={createDisplay.isPending}
        error={error}
        onConfirm={() => void create()}
      />
    </Screen>
  );
}

function ConfirmCreateButton({ onPress }: { onPress: () => void }) {
  return (
    <Button
      label="Créer un présentoir"
      variant="admin"
      icon={Plus}
      onPress={onPress}
      accessibilityHint="Code et QR code générés par le serveur"
      testID="admin-create-display"
    />
  );
}
