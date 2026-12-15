/**
 * Traduction des erreurs techniques en messages clairs pour l'utilisateur.
 * Les fonctions serveur lèvent des codes `GH_*` (cf. supabase/migrations) ;
 * l'application ne montre jamais un message technique brut.
 */
const messages: Record<string, string> = {
  GH_STOCK_INSUFFICIENT:
    'Stock insuffisant : la vente est bloquée. Faites une entrée de stock si nécessaire.',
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
  GH_REVIEW_REQUIRES_REVIEWER:
    'Une compatibilité ne peut être validée ou rejetée que par une personne identifiée.',
  GH_INVITATION_NOT_FOUND: 'Invitation introuvable.',
  GH_INVITATION_EXPIRED:
    'Cette invitation n’est plus valable (déjà utilisée, refusée, révoquée ou expirée).',
  GH_EMAIL_NOT_CONFIRMED: 'Confirmez d’abord votre adresse e-mail via le lien reçu.',
  GH_REQUEST_ID_CONFLICT: 'Cette action a déjà été utilisée pour une autre opération. Réessayez.',
  GH_DISPLAY_HAS_STOCK:
    'Ce présentoir contient encore du stock : videz-le avant de le changer de boutique.',
  GH_DISPLAY_HAS_OPEN_ORDERS:
    'Une commande est en cours pour ce présentoir : terminez-la ou annulez-la d’abord.',
  GH_STOCK_SHOP_MISMATCH: 'Incohérence entre le stock et la boutique du présentoir.',
  GH_INVALID_EXPORT: 'Export impossible pour ce mois.',
  GH_TOO_MANY_EXPORTS: 'Trop d’exports en une heure : réessayez un peu plus tard.',
  GH_RECEIVED_EXCEEDS_ORDERED: 'La quantité reçue ne peut pas dépasser la quantité commandée.',
  GH_INVALID_RECEPTION:
    'Réception incomplète ou invalide : indiquez la quantité reçue pour chaque référence.',
  GH_INVALID_PRICE: 'Prix invalide : saisissez un montant entre 0 et 1 000 € (ou laissez vide).',
  GH_INVALID_DECISION: 'Décision invalide : choisissez « Valider », « Rejeter » ou « À vérifier ».',
  GH_REVIEW_NOTE_REQUIRED: 'Indiquez un motif (au moins 5 caractères) pour tracer la décision.',
  GH_SESSION_REVOKED: 'Votre session a été fermée. Reconnectez-vous.',
  GH_CONFIRMATION_REQUIRED: 'Confirmation manquante : saisissez SUPPRIMER pour confirmer.',
  GH_ACCOUNT_PROTECTED:
    'Ce compte ne peut pas être supprimé ici (compte SNOWOLF ou votre propre compte).',
  GH_ACCOUNT_STILL_ACTIVE:
    'Ce compte a encore un accès actif à une boutique : clôturez d’abord la demande.',
  GH_DELETION_INVALID_STATUS:
    'Suppression impossible à cette étape : anonymisez d’abord le profil (la suppression ne se fait qu’une fois).',
  GH_INITIAL_STOCK_NOT_ALLOWED:
    'Le stock initial ne peut être saisi qu’une fois, sur un présentoir sans aucun mouvement. Utilisez une entrée de stock.',
  GH_INVALID_LOGIN: 'Identifiant invalide : il figure sur votre fiche (ex. julien-4821).',
  GH_INVALID_INPUT: 'Vérifiez les informations saisies.',
  GH_LOGIN_ID_UNAVAILABLE: 'Création impossible pour le moment. Réessayez.',
  GH_TOO_MANY_PENDING_INVITES:
    'Trop d’invitations en attente : attendez que vos collègues se connectent.',
  GH_NO_LOGIN_ACCOUNT: 'Ce compte n’utilise pas de code provisoire.',
  GH_NOT_REQUIRED: 'Votre compte est déjà activé.',
  GH_CODE_EXPIRED: 'Ce code a expiré. Demandez un nouveau code.',
  GH_ACTIVATION_CODE_INVALID:
    'Code d’activation incorrect ou déjà utilisé. Si votre compte est déjà activé, appuyez sur « J’ai déjà un compte ».',
  GH_TOO_MANY_ATTEMPTS: 'Trop d’essais. Réessayez dans 15 minutes.',
  GH_SHOP_CODE_IMMUTABLE: 'Le code boutique ne peut pas être modifié.',
  GH_PASSWORD_NOT_CHANGED: 'Choisissez un nouveau mot de passe, différent du code reçu.',
  GH_LOOKUP_EXPIRED: 'Ce QR code a expiré : affichez-en un nouveau.',
  GH_LOOKUP_DONE: 'Le modèle a déjà été envoyé pour ce QR code.',
  GH_RATE_LIMITED:
    'Trop de recherches en peu de temps. Patientez un instant avant de relancer une recherche.',
  GH_CATALOG_BLOCKED:
    'La recherche de compatibilités est momentanément suspendue pour ce compte. Le présentoir et les ventes restent disponibles. Contactez SNOWOLF si besoin.',
  GH_CATALOG_DISABLED:
    'La recherche de compatibilités n’est pas activée pour cette boutique. Contactez SNOWOLF.',
  GH_PRODUCT_NOT_FOUND: 'Référence introuvable.',
  GH_ALERT_NOT_FOUND: 'Alerte introuvable ou déjà traitée.',
  GH_INVALID_LIMIT: 'Valeur de limite invalide.',
  GH_INVALID_TRACE: 'Saisissez au moins les 4 premiers caractères du filigrane.',
};

const authMessages: Record<string, string> = {
  invalid_credentials: 'Identifiant ou mot de passe incorrect.',
  email_not_confirmed: "Votre adresse e-mail n'est pas encore confirmée.",
  user_banned: 'Ce compte est désactivé.',
  over_request_rate_limit: 'Trop de tentatives. Patientez quelques minutes.',
  over_email_send_rate_limit: "Trop d'e-mails envoyés. Patientez quelques minutes.",
  weak_password:
    'Mot de passe trop faible : 10 caractères minimum, avec majuscules, minuscules et chiffres.',
  same_password: 'Le nouveau mot de passe doit être différent de l’ancien.',
  signup_disabled: 'Les comptes sont créés par SNOWOLF ou par un collègue.',
  current_password_invalid: 'Mot de passe actuel incorrect.',
  reauthentication_needed: 'Par sécurité, saisissez de nouveau votre mot de passe actuel.',
};

type ErrorLike = { message?: string; code?: string; name?: string; status?: number };

export function toUserMessage(
  error: unknown,
  fallback = 'Une erreur est survenue. Réessayez.',
): string {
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
