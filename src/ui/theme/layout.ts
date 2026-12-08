import { Platform, useWindowDimensions } from 'react-native';

/**
 * Mise en page « site » (handoff Web) : uniquement dans un navigateur, l'app iPhone garde toujours
 * sa mise en page mobile.
 *   • > 860 px : barre latérale fixe (248 px) au lieu de la barre d'onglets ;
 *   • > 1240 px : Présentoir et Recherche sur deux colonnes (panneau fixe à droite).
 */
export const webBreakpoints = { sidebar: 861, split: 1241 } as const;

export const desktopMetrics = {
  sidebarWidth: 248,
  contentMaxWidth: 1500,
  gutter: 44,
  panelWidth: 360,
} as const;

export function useWebLayout() {
  const { width } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && width >= webBreakpoints.sidebar;
  return { desktop, split: desktop && width >= webBreakpoints.split, width };
}
