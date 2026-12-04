import { Platform } from 'react-native';

/**
 * Envoi direct d'une invitation : l'application choisie s'ouvre sur l'iPhone avec le message déjà
 * rempli. Aucun service tiers ni envoi automatique : la personne choisit le destinataire et envoie.
 */
export type InviteChannel = 'whatsapp' | 'sms' | 'email';

export function inviteLink(channel: InviteChannel, message: string, os: string = Platform.OS): string {
  const text = encodeURIComponent(message);
  switch (channel) {
    case 'whatsapp':
      return `https://wa.me/?text=${text}`;
    case 'sms':
      return os === 'ios' ? `sms:&body=${text}` : `sms:?body=${text}`;
    case 'email':
      return `mailto:?subject=${encodeURIComponent('Invitation GlassHub Pro')}&body=${text}`;
  }
}
