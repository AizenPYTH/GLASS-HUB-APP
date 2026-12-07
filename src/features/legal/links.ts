import { Linking } from 'react-native';

import { MODEL_PAGE_URL } from '@/features/model-finder/api';

/**
 * Pages publiques exigées par l'App Store (politique de confidentialité, assistance), publiées
 * avec la page « Votre modèle » (npm run site:modele, docs/app-store.md).
 */
export const legalLinks = {
  privacy: `${MODEL_PAGE_URL}/confidentialite.html`,
  support: `${MODEL_PAGE_URL}/support.html`,
} as const;

export function openLegalPage(page: keyof typeof legalLinks) {
  void Linking.openURL(legalLinks[page]).catch(() => undefined);
}
