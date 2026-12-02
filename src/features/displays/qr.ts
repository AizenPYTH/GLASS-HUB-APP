/**
 * Lecture du contenu d'un QR code de présentoir.
 * Formats acceptés :
 *   - https://<domaine>/d/<jeton>   (lien universel imprimé sur le présentoir)
 *   - glasshub://d/<jeton>           (lien direct vers l'application)
 * Le jeton est un identifiant aléatoire ; il ne donne accès à rien sans connexion.
 */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export function extractDisplayToken(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.trim();
  const match = value.match(
    /^(?:https:\/\/[^/\s]+|glasshub:\/\/)\/?d\/([^/?#\s]+)\/?(?:[?#].*)?$/i,
  );
  const token = match?.[1] ?? null;
  return token && TOKEN_PATTERN.test(token) ? token : null;
}

export type DisplayResolution =
  | { status: 'ok'; display_id: string; display_code: string; shop_id: string }
  | { status: 'login_required' | 'not_activated' | 'forbidden' | 'retired' | 'invalid' };

export const resolutionMessages: Record<
  Exclude<DisplayResolution['status'], 'ok'> | 'demo_login_required',
  string
> = {
  login_required: 'Présentoir reconnu. Connectez-vous pour accéder à votre boutique.',
  not_activated:
    "Ce présentoir n'est pas encore activé. Utilisez le lien d'activation reçu par e-mail ou contactez SNOWOLF.",
  forbidden: "Ce présentoir n'appartient pas à votre boutique.",
  retired: 'Ce présentoir a été désactivé. Contactez SNOWOLF.',
  invalid:
    "Ce QR code ne correspond à aucun présentoir GlassHub connu. Vérifiez que vous scannez l'étiquette du présentoir (ou le QR de démonstration), puis réessayez.",
  demo_login_required:
    'Présentoir de démonstration GH-001 reconnu. Connectez-vous, puis scannez-le à nouveau.',
};
