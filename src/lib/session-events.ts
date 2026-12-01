/**
 * Session révoquée côté serveur (déconnexion de tous les appareils depuis un autre iPhone,
 * suppression du compte) : le serveur répond « GH_SESSION_REVOKED ». Le cache de requêtes le
 * signale ici ; l'interface déconnecte alors l'appareil et l'explique à l'utilisateur.
 */
type Listener = () => void;
const listeners = new Set<Listener>();

export function isSessionRevokedError(error: unknown): boolean {
  const e = error as { message?: string; code?: string } | null;
  return (
    !!e &&
    (e.message === 'GH_SESSION_REVOKED' ||
      (e.code === 'PT401' && /GH_SESSION_REVOKED/.test(e.message ?? '')))
  );
}

export function reportIfSessionRevoked(error: unknown) {
  if (isSessionRevokedError(error)) listeners.forEach((listener) => listener());
}

export function onSessionRevoked(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
