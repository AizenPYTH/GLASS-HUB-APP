import { Store, UserX } from 'lucide-react-native';

import { useMyDeletionRequest } from '@/features/account/api';

import { useSession } from '@/features/auth/session-provider';
import { useMyInvitations } from '@/features/invitations/api';
import { InvitationList } from '@/features/invitations/invitation-list';
import { toUserMessage } from '@/lib/errors';
import { Button, EmptyState, Halo, LoadingState, Notice, Screen, ScreenHeader } from '@/ui';

/**
 * Utilisateur connecté sans boutique active : invitations à accepter explicitement,
 * ou explication (invitation non reçue, accès désactivé…).
 */
export default function PendingScreen() {
  const { contextLoading, contextError, refreshContext, signOut, context } = useSession();
  const invitations = useMyInvitations(!!context);
  const deletion = useMyDeletionRequest(!!context);
  const hasInvitations = (invitations.data?.length ?? 0) > 0;

  if ((contextLoading && !context) || invitations.isLoading) {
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
      ) : hasInvitations ? (
        <>
          <ScreenHeader
            title="Bienvenue"
            subtitle="Vous avez été invité à rejoindre une boutique GlassHub. Vous n’y aurez accès qu’après avoir accepté."
          />
          <InvitationList />
        </>
      ) : (
        <EmptyState
          icon={Store}
          title="Aucune boutique active"
          message="Votre compte n’est rattaché à aucune boutique pour le moment. Si vous venez d’être invité, ouvrez le lien reçu par e-mail. Sinon, contactez l’administrateur de votre boutique ou SNOWOLF."
          action={
            <Button
              label="Actualiser"
              variant="secondary"
              onPress={() => {
                void refreshContext();
                void invitations.refetch();
              }}
            />
          }
        />
      )}
      <Button label="Se déconnecter" variant="ghost" onPress={() => void signOut()} />
    </Screen>
  );
}
