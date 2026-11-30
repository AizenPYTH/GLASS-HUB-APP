import { Store } from 'lucide-react-native';

import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { Button, EmptyState, LoadingState, Notice, Screen } from '@/ui';

/** Utilisateur connecté mais sans boutique active (invitation non finalisée, accès désactivé…). */
export default function PendingScreen() {
  const { contextLoading, contextError, refreshContext, signOut, context } = useSession();

  if (contextLoading && !context) {
    return (
      <Screen edges={['top', 'bottom']}>
        <LoadingState label="Ouverture de votre espace…" />
      </Screen>
    );
  }

  return (
    <Screen edges={['top', 'bottom']}>
      {contextError ? <Notice tone="danger" message={toUserMessage(contextError)} /> : null}
      <EmptyState
        icon={Store}
        title="Aucune boutique active"
        message="Votre compte n’est rattaché à aucune boutique pour le moment. Si vous venez d’être invité, ouvrez le lien reçu par e-mail. Sinon, contactez l’administrateur de votre boutique ou SNOWOLF."
        action={<Button label="Actualiser" variant="secondary" onPress={() => void refreshContext()} />}
      />
      <Button label="Se déconnecter" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
