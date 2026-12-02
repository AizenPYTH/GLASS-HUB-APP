import type { DisplaySummary } from '@/features/auth/context-schema';

/**
 * Présentoir de démonstration GH-001.
 *
 * Son QR code utilise exactement le format des étiquettes réelles (`glasshub://d/<jeton>`) et passe
 * par le même scanner et la même résolution que les vrais présentoirs (use-display-link).
 *
 * Le jeton de démonstration fait 30 caractères : les jetons réels en font toujours 24 (18 octets
 * aléatoires encodés, cf. private.generate_token), il ne peut donc jamais désigner un présentoir
 * réel. Il n'est pas secret : il ne donne accès qu'à des données simulées sur l'appareil.
 */
export const DEMO_DISPLAY_TOKEN = 'GH001-DEMO-glasshub-presentoir';

/** Contenu exact du QR code de démonstration (seule forme acceptée). */
export const DEMO_DISPLAY_QR = `glasshub://d/${DEMO_DISPLAY_TOKEN}`;

/**
 * Identifiant interne du présentoir de démonstration. Volontairement différent d'un UUID : si une
 * requête serveur le recevait par erreur, elle échouerait au lieu de toucher une donnée réelle.
 */
export const DEMO_DISPLAY_ID = 'demo-gh-001';

/** Plan physique du présentoir GlassHub 76, lu en lecture seule pour la démonstration. */
export const DEMO_LAYOUT_CODE = 'GH76-V1';

export const demoDisplaySummary: DisplaySummary = {
  id: DEMO_DISPLAY_ID,
  code: 'GH-001',
  name: 'Présentoir de démonstration',
  status: 'active',
};

export function isDemoDisplay(displayId: string | null | undefined): boolean {
  return displayId === DEMO_DISPLAY_ID;
}

/** Jeton reçu par lien direct (`glasshub://d/<jeton>`, route d/[token]). */
export function isDemoToken(token: string | null | undefined): boolean {
  return token === DEMO_DISPLAY_TOKEN;
}

/** Contenu scanné : seule la forme exacte du QR de démonstration est reconnue. */
export function isDemoPayload(raw: string | null | undefined): boolean {
  return (raw ?? '').trim() === DEMO_DISPLAY_QR;
}
