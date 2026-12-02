import { router, useLocalSearchParams } from 'expo-router';
import { ScanQrCode } from 'lucide-react-native';
import { useEffect, useRef } from 'react';

import { useDisplayLink } from '@/features/displays/use-display-link';
import { Button, LoadingState, Notice, Screen, Text } from '@/ui';

/**
 * Ouverture d'un QR de présentoir par lien direct (glasshub://d/<jeton>, appareil photo de
 * l'iPhone) ou lien universel : même traitement que le scanner intégré.
 */
export default function DisplayLinkScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { state, handle } = useDisplayLink();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!token || handled.current === token) return;
    handled.current = token;
    void handle(token, { isToken: true });
  }, [token, handle]);

  return (
    <Screen edges={['top', 'bottom']}>
      <Text variant="title1">Présentoir GlassHub</Text>
      {state.status === 'message' ? (
        <>
          <Notice tone={state.tone} message={state.message} />
          <Button
            label="Scanner à nouveau"
            icon={ScanQrCode}
            onPress={() => router.replace('/scan')}
            testID="link-rescan"
          />
          <Button label="Continuer" variant="ghost" onPress={() => router.replace('/')} />
        </>
      ) : (
        <LoadingState label="Vérification du présentoir…" />
      )}
    </Screen>
  );
}
