import { Redirect, useLocalSearchParams } from 'expo-router';

import { useSession } from '@/features/auth/session-provider';

/**
 * Cible du QR commun (glasshub://connexion) et du lien d'invitation : ouvre la connexion,
 * identifiant prérempli s'il est fourni. Déjà connecté : retour à l'espace de la boutique.
 */
export default function ConnectionLink() {
  const { login } = useLocalSearchParams<{ login?: string }>();
  const { status } = useSession();
  if (status === 'signedIn') return <Redirect href="/" />;
  const safeLogin = login && /^[a-z0-9][a-z0-9-]{2,39}$/i.test(login) ? login.toLowerCase() : undefined;
  return <Redirect href={{ pathname: '/sign-in', params: safeLogin ? { login: safeLogin } : {} }} />;
}
