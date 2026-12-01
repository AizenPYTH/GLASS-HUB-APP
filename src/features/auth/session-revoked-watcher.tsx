import { useEffect, useRef } from 'react';

import { onSessionRevoked } from '@/lib/session-events';
import { useToast } from '@/ui';

import { useSession } from './session-provider';

/**
 * Quand le serveur refuse une requête parce que la session a été fermée ailleurs (déconnexion de
 * tous les appareils, compte supprimé), cet appareil est déconnecté et l'utilisateur en est informé.
 */
export function SessionRevokedWatcher() {
  const { signOut } = useSession();
  const toast = useToast();
  const handling = useRef(false);

  useEffect(
    () =>
      onSessionRevoked(() => {
        if (handling.current) return;
        handling.current = true;
        void signOut().finally(() => {
          handling.current = false;
          toast({
            tone: 'warning',
            title: 'Session fermée',
            message:
              'Cet appareil a été déconnecté depuis un autre appareil ou par SNOWOLF. Reconnectez-vous.',
            duration: 6000,
          });
        });
      }),
    [signOut, toast],
  );

  return null;
}
