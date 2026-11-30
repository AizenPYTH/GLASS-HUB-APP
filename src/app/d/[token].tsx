import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { useDisplayLink } from '@/features/displays/use-display-link';
import { Button, LoadingState, Notice, Screen, Text } from '@/ui';

/** Ouverture via le lien universel d'un QR de présentoir : https://<domaine>/d/<jeton>. */
export default function DisplayLinkScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { state, handle } = useDisplayLink();

  useEffect(() => {
    if (token) void handle(token, { isToken: true });
  }, [token, handle]);

  return (
    <Screen edges={['top', 'bottom']}>
      <Text variant="title1">Présentoir GlassHub</Text>
      {state.status === 'message' ? (
        <>
          <Notice tone={state.tone} message={state.message} />
          <Button label="Continuer" onPress={() => router.replace('/')} />
        </>
      ) : (
        <LoadingState label="Vérification du présentoir…" />
      )}
    </Screen>
  );
}
