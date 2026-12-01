import type { BadgeTone } from '@/ui';

/**
 * Couleur des badges de statut de commande, identique partout (boutique et SNOWOLF) :
 * Envoyée / Confirmée = bleu, Expédiée = orange, Reçue = vert, Annulée = gris, Panier = gris.
 */
const tones: Record<string, BadgeTone> = {
  draft: 'neutral',
  submitted: 'accent',
  confirmed: 'accent',
  shipped: 'warning',
  received: 'success',
  cancelled: 'neutral',
};

export function orderStatusTone(status: string): BadgeTone {
  return tones[status] ?? 'neutral';
}
