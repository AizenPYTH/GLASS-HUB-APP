import * as Updates from 'expo-updates';

/**
 * Version affichée en bas de « Compte » : numéro de version de l'app et, si l'app tourne sur une
 * mise à jour à distance, sa date. Permet de vérifier d'un coup d'œil qu'une mise à jour est arrivée.
 */
export function appVersionLabel(): string | null {
  const version = Updates.runtimeVersion;
  if (!version) return null;
  if (Updates.isEmbeddedLaunch || !Updates.createdAt) return `Version ${version}`;
  const date = Updates.createdAt.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const time = Updates.createdAt.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `Version ${version} · mise à jour du ${date} à ${time}`;
}
