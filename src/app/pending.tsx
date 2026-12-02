import { Store, UserX } from 'lucide-react-native';

import { useMyDeletionRequest } from '@/features/account/api';

import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { Button, EmptyState, Halo, LoadingState, Notice, Screen } from '@/ui';

/**
 * Utilisateur connecté sans boutique active : invitations à accepter explicitement,
 * ou explication (invitation non reçue, accès désactivé…).
 */
export default function PendingScreen() {
  const { contextLoading, contextError, refreshContext, signOut, context } = useSession();
  const deletion = useMyDeletionRequest(!!context);

  if (contextLoading && !context) {
    return (
      <Screen edges={['top', 'bottom']}>
        <LoadingState label="Ouverture de votre espace…" />
      </Screen>
    );
  }

  return (
    <Screen edges={['top', 'bottom']} backdrop={<Halo height={360} />}>
      {contextError ? <Notice tone="danger" message={toUserMessage(contextError)} /> : null}
      {deletion.data ? (
        <EmptyState
          icon={UserX}
          title="Suppression du compte demandée"
          message="Vos accès aux boutiques sont désactivés. SNOWOLF supprime définitivement votre compte et vos données personnelles sous 30 jours. Vous pouvez vous déconnecter."
        />
      ) : (
        <EmptyState
          icon={Store}
          title="Aucune boutique active"
          message="Votre compte n’est relié à aucune boutique. Contactez le propriétaire de la boutique ou SNOWOLF."
          action={
            <Button label="Actualiser" variant="secondary" onPress={() => void refreshContext()} />
          }
        />
      )}
      <Button label="Se déconnecter" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
