import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { completeAuthLink } from '@/features/auth/api';
import { toUserMessage } from '@/lib/errors';
import { Button, LoadingState, Notice, Screen, Text } from '@/ui';

/**
 * Point d'arrivée des liens reçus par e-mail (activation du compte, invitation,
 * réinitialisation du mot de passe).
 */
export default function AuthCallbackScreen() {
  const url = Linking.useLinkingURL();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    completeAuthLink(url)
      .then((type) => {
        if (cancelled) return;
        if (type === 'invite' || type === 'recovery') {
          router.replace({ pathname: '/set-password', params: { mode: type } });
        } else {
          router.replace('/');
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(
            /GH_INVALID_LINK/.test(String(e?.message))
              ? 'Ce lien est incomplet ou a déjà été utilisé.'
              : toUserMessage(e, 'Ce lien est invalide ou a expiré. Demandez un nouvel e-mail.'),
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <Screen edges={['top', 'bottom']}>
      <Text variant="title1">Vérification du lien</Text>
      {error ? (
        <>
          <Notice tone="danger" message={error} />
          <Button label="Retour à l’accueil" onPress={() => router.replace('/')} />
        </>
      ) : (
        <LoadingState label="Validation en cours…" />
      )}
    </Screen>
  );
}
