import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useTheme } from '../theme/theme';

/**
 * Site : reporte le thème actif (Système / Clair / Sombre) sur la page — `data-theme` pour les
 * styles de survol et de focus (public/index.html) et `theme-color` = fond du thème actif.
 * Rien sur iPhone.
 */
export function WebDocumentTheme() {
  const { isDark, colors } = useTheme();
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dataset.theme = isDark ? 'dark' : 'light';
    root.style.colorScheme = isDark ? 'dark' : 'light';
    document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
      meta.removeAttribute('media');
      meta.setAttribute('content', colors.background);
    });
  }, [isDark, colors.background]);
  return null;
}
