/**
 * Connexion : le QR commun à tous les présentoirs ouvre l'application ; le réparateur saisit le
 * code de sa boutique, la boutique est reconnue, puis il active son compte (code d'activation remis
 * avec la livraison ou envoyé par un collègue) ou se connecte (identifiant + mot de passe).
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
  return /^[A-Za-z0-9]{8}$/.test(compact) && input.trim().length <= 9
    ? compact.toUpperCase()
    : input;
}

/** Affichage lisible d'un code : « 7KQ2 9XMB ». */
export function formatCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}

/**
 * Code boutique saisi librement (« k7p4 m2qx », « K7P4M2QX ») → « K7P4-M2QX » ; null si le format
 * est faux. Il identifie la boutique, jamais une personne : il n'ouvre rien à lui seul.
 */
export function normalizeShopCode(input: string): string | null {
  const compact = input.replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z0-9]{8}$/.test(compact) ? `${compact.slice(0, 4)}-${compact.slice(4)}` : null;
}

/** Message prêt à partager pour un collègue invité. */
export function invitationMessage(input: {
  shopName: string;
  shopCode: string | null;
  loginId: string;
  code: string;
}) {
  return [
    `Rejoins ${input.shopName} sur GlassHub Pro.`,
    '1. Installe l’application GlassHub Pro.',
    '2. Scanne le QR code du présentoir (ou « Saisir le code boutique »).',
    ...(input.shopCode ? [`3. Code boutique : ${input.shopCode}`] : []),
    `${input.shopCode ? '4' : '3'}. Code d’activation : ${formatCode(input.code)} (valable 7 jours, à usage unique).`,
    `${input.shopCode ? '5' : '4'}. Choisis ton mot de passe.`,
    `Ton identifiant pour te reconnecter : ${input.loginId}`,
  ].join('\n');
}
