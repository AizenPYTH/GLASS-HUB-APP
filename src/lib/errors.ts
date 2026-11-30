/**
 * Traduction des erreurs techniques en messages clairs pour l'utilisateur.
 * Les fonctions serveur lèvent des codes `GH_*` (cf. supabase/migrations) ;
 * l'application ne montre jamais un message technique brut.
 */
const messages: Record<string, string> = {
  GH_STOCK_INSUFFICIENT: 'Stock insuffisant : la vente est bloquée. Faites une entrée de stock si nécessaire.',
  GH_FORBIDDEN: "Vous n'avez pas les droits nécessaires pour cette action.",
  GH_DISPLAY_NOT_FOUND: 'Présentoir introuvable ou inactif.',
  GH_DISPLAY_NOT_AVAILABLE: 'Ce présentoir est déjà attribué.',
  GH_PRODUCT_NOT_IN_DISPLAY: "Cette référence n'est pas présente dans ce présentoir.",
  GH_INVALID_QUANTITY: 'Quantité invalide.',
  GH_INVALID_MOVEMENT_TYPE: 'Type de mouvement invalide.',
  GH_REASON_REQUIRED: 'Merci d’indiquer un motif.',
  GH_ORDER_NOT_FOUND: 'Commande introuvable.',
  GH_ORDER_INVALID_STATUS: "Cette action n'est pas possible au statut actuel de la commande.",
  GH_ORDER_EMPTY: 'Le panier est vide.',
  GH_INVALID_EMAIL: 'Adresse e-mail invalide.',
  GH_ALREADY_MEMBER: 'Cette personne fait déjà partie de la boutique.',
  GH_INVITATION_PENDING: 'Une invitation est déjà en attente pour cette adresse.',
  GH_OWNER_PROTECTED: 'Le propriétaire de la boutique ne peut pas être modifié.',
  GH_CANNOT_CHANGE_SELF: 'Vous ne pouvez pas modifier votre propre accès.',
  GH_LAYOUT_NOT_FOUND: 'Plan de présentoir introuvable.',
  GH_SHOP_NOT_FOUND: 'Boutique introuvable.',
  GH_NOT_FOUND: 'Élément introuvable.',
  GH_NOT_AUTHENTICATED: 'Votre session a expiré. Reconnectez-vous.',
  GH_IMMUTABLE_RECORD: 'Cet enregistrement ne peut pas être modifié.',
};

const authMessages: Record<string, string> = {
  invalid_credentials: 'E-mail ou mot de passe incorrect.',
  email_not_confirmed: "Votre adresse e-mail n'est pas encore confirmée.",
  user_banned: 'Ce compte est désactivé.',
  over_request_rate_limit: 'Trop de tentatives. Patientez quelques minutes.',
  over_email_send_rate_limit: "Trop d'e-mails envoyés. Patientez quelques minutes.",
  weak_password:
    'Mot de passe trop faible : 10 caractères minimum, avec majuscules, minuscules et chiffres.',
  same_password: 'Le nouveau mot de passe doit être différent de l’ancien.',
  otp_expired: 'Ce lien a expiré. Demandez un nouvel e-mail.',
  signup_disabled: 'La création de compte se fait uniquement sur invitation.',
};

type ErrorLike = { message?: string; code?: string; name?: string; status?: number };

export function toUserMessage(error: unknown, fallback = 'Une erreur est survenue. Réessayez.'): string {
  if (!error) return fallback;
  const e = error as ErrorLike;
  const raw = e.message ?? String(error);
  const ghCode = raw.match(/GH_[A-Z_]+/)?.[0];
  const ghMessage = ghCode ? messages[ghCode] : undefined;
  if (ghMessage) return ghMessage;
  const authMessage = e.code ? authMessages[e.code] : undefined;
  if (authMessage) return authMessage;
  if (e.name === 'AuthRetryableFetchError' || /network request failed|failed to fetch/i.test(raw)) {
    return 'Connexion impossible. Vérifiez votre réseau.';
  }
  if (e.code === '42501') return messages['GH_FORBIDDEN'] ?? fallback;
  return fallback;
}
