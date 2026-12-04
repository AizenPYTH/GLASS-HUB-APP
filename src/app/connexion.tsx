import { Redirect, useLocalSearchParams } from 'expo-router';

import { useSession } from '@/features/auth/session-provider';

/**
 * Ancien lien de connexion (glasshub://connexion, QR des premières étiquettes) : ouvre la saisie du
 * code boutique. Un ancien lien
 * d'invitation avec identifiant ouvre la connexion, identifiant prérempli. Déjà connecté : retour
 * à l'espace de la boutique.
 */
export default function ConnectionLink() {
  const { login } = useLocalSearchParams<{ login?: string }>();
  const { status } = useSession();
  if (status === 'signedIn') return <Redirect href="/" />;
  const safeLogin =
    login && /^[a-z0-9][a-z0-9-]{2,39}$/i.test(login) ? login.toLowerCase() : undefined;
  if (safeLogin) return <Redirect href={{ pathname: '/sign-in', params: { login: safeLogin } }} />;
  return <Redirect href="/boutique" />;
}
