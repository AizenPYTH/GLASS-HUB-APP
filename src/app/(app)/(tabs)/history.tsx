import { router, useLocalSearchParams } from 'expo-router';
import { History } from 'lucide-react-native';
import { View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { MovementHistory } from '@/features/stock/movement-history';
import { Chip, EmptyState, Screen, ScreenHeader, spacing } from '@/ui';

/** Historique : toutes les ventes et tous les mouvements du présentoir (ou d'une seule case). */
export default function HistoryScreen() {
  const { productId, code } = useLocalSearchParams<{ productId?: string; code?: string }>();
  const { display } = useSession();

  if (!display) {
    return (
      <Screen maxWidth={900}>
        <ScreenHeader title="Historique" />
        <EmptyState
          icon={History}
          title="Aucun présentoir"
          message="Rien à afficher pour l’instant."
        />
      </Screen>
    );
  }

  return (
    <Screen maxWidth={900} scroll={false} padded={false}>
      <MovementHistory
        displayId={display.id}
        productId={productId}
        header={
          <View style={{ gap: spacing.md }}>
            <ScreenHeader title="Historique" subtitle="Ventes et mouvements" />
            {productId ? (
              <View style={{ flexDirection: 'row' }}>
                <Chip
                  label={`${code ?? 'Une case'} · tout afficher ✕`}
                  selected
                  onPress={() => router.setParams({ productId: undefined, code: undefined })}
                />
              </View>
            ) : null}
          </View>
        }
      />
    </Screen>
  );
}
