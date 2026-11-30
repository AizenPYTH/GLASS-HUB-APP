import { useLocalSearchParams } from 'expo-router';
import { History } from 'lucide-react-native';
import { View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { MovementHistory } from '@/features/stock/movement-history';
import { EmptyState, NavBar, Screen, ScreenHeader } from '@/ui';

/** Historique complet des mouvements du présentoir actif, ou d'une seule référence. */
export default function HistoryScreen() {
  const { productId, code } = useLocalSearchParams<{ productId?: string; code?: string }>();
  const { display } = useSession();

  if (!display) {
    return (
      <Screen>
        <NavBar />
        <EmptyState
          icon={History}
          title="Aucun présentoir"
          message="Associez un présentoir pour consulter son historique."
        />
      </Screen>
    );
  }

  return (
    <Screen scroll={false} padded={false}>
      <MovementHistory
        displayId={display.id}
        productId={productId}
        header={
          <View>
            <NavBar />
            <ScreenHeader
              title="Historique"
              subtitle={
                code
                  ? `Référence ${code} · présentoir ${display.code}`
                  : `Présentoir ${display.code}`
              }
            />
          </View>
        }
      />
    </Screen>
  );
}
