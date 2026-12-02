import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { useSession } from '@/features/auth/session-provider';
import { isDemoPayload, isDemoToken } from '@/features/demo/demo-display';
import { useDemoControls } from '@/features/demo/use-demo';
import { toUserMessage } from '@/lib/errors';

import { resolveDisplayToken } from './api';
import { extractDisplayToken, resolutionMessages } from './qr';

type LinkState =
  | { status: 'idle' | 'resolving' }
  | { status: 'message'; tone: 'info' | 'warning' | 'danger'; message: string };

/**
 * Traite un jeton de présentoir (QR scanné ou lien universel) :
 * le serveur décide ; l'application ne fait qu'orienter l'utilisateur.
 */
export function useDisplayLink() {
  const { status: authStatus, selectDisplay, refreshContext } = useSession();
  const demo = useDemoControls();
  const [state, setState] = useState<LinkState>({ status: 'idle' });

  const handle = useCallback(
    async (rawOrToken: string, { isToken = false } = {}) => {
      const token = isToken ? rawOrToken : extractDisplayToken(rawOrToken);
      if (!token) {
        setState({ status: 'message', tone: 'warning', message: resolutionMessages.invalid });
        return;
      }
      // Présentoir de démonstration : reconnu uniquement sur son QR exact (ou son lien direct),
      // puis ouvert comme un présentoir réel — même écran d'arrivée, mêmes écrans ensuite.
      if (isDemoToken(token)) {
        if (!isToken && !isDemoPayload(rawOrToken)) {
          setState({ status: 'message', tone: 'warning', message: resolutionMessages.invalid });
          return;
        }
        if (authStatus !== 'signedIn') {
          router.replace({
            pathname: '/sign-in',
            params: { notice: resolutionMessages.demo_login_required },
          });
          return;
        }
        demo.start();
        router.replace('/');
        return;
      }
      setState({ status: 'resolving' });
      try {
        const result = await resolveDisplayToken(token);
        if (result.status === 'ok') {
          selectDisplay(result.display_id);
          await refreshContext();
          router.replace('/');
          return;
        }
        if (result.status === 'login_required' && authStatus !== 'signedIn') {
          router.replace({
            pathname: '/sign-in',
            params: { notice: resolutionMessages.login_required },
          });
          return;
        }
        setState({
          status: 'message',
          tone: result.status === 'forbidden' || result.status === 'retired' ? 'danger' : 'warning',
          message: resolutionMessages[result.status],
        });
      } catch (error) {
        setState({ status: 'message', tone: 'danger', message: toUserMessage(error) });
      }
    },
    [authStatus, selectDisplay, refreshContext, demo],
  );

  const reset = useCallback(() => setState({ status: 'idle' }), []);

  return { state, handle, reset };
}
