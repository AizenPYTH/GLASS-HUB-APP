/**
 * Connexion par identifiant : le QR commun à tous les présentoirs ouvre la connexion ; le
 * réparateur saisit l'identifiant et le code provisoire remis avec la livraison (ou envoyés par
 * un collègue), puis choisit son mot de passe à la première connexion.
 */

/** Contenu du QR collé sur TOUS les présentoirs : il n'identifie aucun présentoir. */
export const CONNECTION_QR_VALUE = 'glasshub://connexion';

/** Domaine technique réservé (jamais d'e-mail envoyé) : identique côté serveur. */
const LOGIN_DOMAIN = 'id.glasshub.invalid';
const LOGIN_ID = /^[a-z0-9][a-z0-9-]{2,39}$/;

/** Vrai seulement pour le QR commun GlassHub : tout autre contenu est refusé, jamais ouvert. */
export function isConnectionQr(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return /^glasshub:\/\/\/?connexion\/?(?:\?[^#\s]*)?$/i.test(raw.trim());
}

/** Identifiant (« julien-4821 ») → adresse de connexion ; une adresse e-mail est gardée telle quelle. */
export function loginEmailFor(input: string): string | null {
  const value = input.trim().toLowerCase();
  if (value.includes('@')) return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) ? value : null;
  return LOGIN_ID.test(value) ? `${value}@${LOGIN_DOMAIN}` : null;
}

/**
 * Code provisoire (8 caractères, souvent recopié « 7KQ2 9XMB » ou en minuscules) : remis en forme.
 * Un vrai mot de passe fait au moins 10 caractères : il n'est jamais modifié.
 */
export function normalizePassword(input: string): string {
  const compact = input.replace(/[\s-]/g, '');
  return /^[A-Za-z0-9]{8}$/.test(compact) && input.trim().length <= 9 ? compact.toUpperCase() : input;
}

/** Affichage lisible d'un code : « 7KQ2 9XMB ». */
export function formatCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}

/** Message prêt à partager pour un collègue invité. */
export function invitationMessage(input: { shopName: string; loginId: string; code: string }) {
  return [
    `Rejoins ${input.shopName} sur GlassHub Pro.`,
    '1. Installe l’application GlassHub Pro.',
    '2. Appuie sur « J’ai mes identifiants ».',
    `3. Identifiant : ${input.loginId}`,
    `   Code : ${formatCode(input.code)} (valable 7 jours, à usage unique)`,
    '4. Choisis ton mot de passe.',
  ].join('\n');
}
