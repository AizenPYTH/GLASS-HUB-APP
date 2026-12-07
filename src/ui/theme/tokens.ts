/**
 * Design tokens GlassHub « Atelier » (sur la base « Porcelain ») — source unique des couleurs, espacements, rayons et
 * typographies.
 *
 * Deux thèmes aux clés identiques :
 *   - clair (par défaut) : surfaces porcelaine, cartes blanches à ombre douce, bleu électrique ;
 *   - sombre : noir profond et anthracite (reprend `palette`).
 * Le thème actif est fourni par `ThemeProvider` / `useTheme()` (voir theme.tsx) : aucun composant
 * n'importe de couleur statique.
 *
 * Accessibilité : chaque couleur de texte atteint un contraste ≥ 4,5:1 sur les fonds du même thème
 * (vérifié par src/ui/theme/__tests__/contrast.test.ts). Les teintes du handoff qui n'y parvenaient
 * pas en clair (texte tertiaire, vert, orange, rouge, violet) ont été légèrement foncées.
 */

export const palette = {
  black: '#07080A',
  ink900: '#0C0E12',
  ink800: '#111318',
  ink700: '#171A20',
  ink600: '#1E222A',
  ink500: '#262B35',
  ink400: '#333A46',
  graphite: '#7C8492',
  silver: '#A3A9B5',
  mist: '#D5D9E0',
  white: '#FFFFFF',
  porcelain: '#F5F6F9',
  porcelain2: '#ECEEF3',
  porcelain3: '#E3E6EC',
  electric: '#2F6BFF',
  electricPressed: '#2558D6',
  electricLight: '#7BA3FF',
  electricDeep: '#2257E0',
  emerald: '#22C38E',
  amber: '#F5A524',
  crimson: '#FF4D5E',
  violet: '#6A5CF5',
  violetLight: '#9A90FF',
} as const;

export type ColorScheme = 'light' | 'dark';

const darkColors = {
  background: palette.black,
  surface: palette.ink800,
  surfaceRaised: palette.ink700,
  surfacePressed: palette.ink600,
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.14)',
  text: '#F4F6FA',
  textSecondary: palette.silver,
  textTertiary: palette.graphite,
  textOnAccent: palette.white,
  accent: palette.electric,
  /** Fond bleu portant du texte blanc (puces, compteurs) : contraste ≥ 4,5:1. */
  accentSolid: '#2A63F5',
  accentPressed: palette.electricPressed,
  accentText: palette.electricLight,
  accentSoft: 'rgba(47, 107, 255, 0.14)',
  accentBorder: 'rgba(47, 107, 255, 0.45)',
  /** Halo de focus des champs (5 pt à 15 %). */
  focusHalo: 'rgba(47, 107, 255, 0.15)',
  /** Reflet qui balaie les blocs de chargement. */
  shimmer: 'rgba(255, 255, 255, 0.06)',
  accentSurface: '#0F1524',
  gradientFrom: '#3B74FF',
  gradientTo: '#2457E6',
  /** Bouton à l'état « succès » (vente enregistrée). */
  successGradientFrom: '#0E9A6C',
  successGradientTo: '#077A55',
  adminGradientFrom: '#7B6EFF',
  adminGradientTo: '#5546E0',
  success: palette.emerald,
  successSoft: 'rgba(34, 195, 142, 0.14)',
  successBorder: 'rgba(34, 195, 142, 0.42)',
  warning: palette.amber,
  warningSoft: 'rgba(245, 165, 36, 0.14)',
  warningBorder: 'rgba(245, 165, 36, 0.42)',
  danger: palette.crimson,
  dangerSoft: 'rgba(255, 77, 94, 0.14)',
  dangerBorder: 'rgba(255, 77, 94, 0.42)',
  /** Accent violet de l'espace SNOWOLF (pictogrammes, bordures, indicateurs). */
  adminAccent: palette.violetLight,
  adminText: palette.violetLight,
  adminSolid: palette.violet,
  adminSoft: 'rgba(154, 144, 255, 0.16)',
  adminBorder: 'rgba(154, 144, 255, 0.45)',
  overlay: 'rgba(3, 4, 6, 0.72)',
  tabBar: 'rgba(17, 19, 24, 0.80)',
  tabBarBorder: 'rgba(255, 255, 255, 0.10)',
  shadow: '#000000',
  /** Fond du QR code : toujours blanc (lisibilité des lecteurs). */
  qrBackground: palette.white,
  /** Pied de carte (prix). */
  surfaceMuted: 'rgba(255, 255, 255, 0.025)',
  /** Séparateurs fins. */
  hairline: 'rgba(255, 255, 255, 0.08)',
  /** Cristal — Ardoise : hero sombre, identique en clair et en sombre. */
  slate: '#0C0E13',
  slateRaised: '#1A2033',
  slateAdminFrom: '#211C4A',
  slateAdminTo: '#0E0D1C',
  onSlate: '#FFFFFF',
  onSlateMuted: 'rgba(255, 255, 255, 0.76)',
  onSlateFaint: 'rgba(255, 255, 255, 0.55)',
  onSlateChipText: 'rgba(255, 255, 255, 0.9)',
  onSlateDotDanger: '#FF6B7B',
  onSlateDotWarning: '#F5A524',
  onSlateChip: 'rgba(255, 255, 255, 0.10)',
  onSlateChipBorder: 'rgba(255, 255, 255, 0.10)',
  onSlateAccent: '#9DBBFF',
  onSlateAdmin: '#C3BCFF',
  onSlateDanger: '#FF9AA5',
  onSlateWarning: '#FFC66B',
  /** Reflet (bande diagonale reprise du logo). */
  glint: 'rgba(255, 255, 255, 0.10)',
  /** Bande d'étiquette du présentoir. */
  labelStrip: '#F7D84A',
  labelStripText: '#3B2F00',
  /** Aplats des cases (identiques en clair et en sombre, texte blanc ≥ 4,5:1). */
  stockOk: '#077A55',
  stockLow: '#975800',
  stockOut: '#C42638',
  stockNone: '#2C3039',
} as const;

export type ColorToken = keyof typeof darkColors;
export type ThemeColors = Record<ColorToken, string>;

export const themeColors: Record<ColorScheme, ThemeColors> = {
  dark: darkColors,
  light: {
    // Atelier : porcelaine mate un peu plus soutenue (cartes blanches mieux détachées).
    background: '#F3F4F7',
    surface: palette.white,
    surfaceRaised: '#E9EBF0',
    surfacePressed: palette.porcelain3,
    border: 'rgba(14, 20, 36, 0.09)',
    borderStrong: 'rgba(14, 20, 36, 0.16)',
    text: '#0B0D12',
    textSecondary: '#545C6B',
    textTertiary: '#656C7B',
    textOnAccent: palette.white,
    accent: palette.electric,
    accentSolid: '#2A63F5',
    accentPressed: palette.electricPressed,
    accentText: palette.electricDeep,
    accentSoft: 'rgba(47, 107, 255, 0.10)',
    accentBorder: 'rgba(47, 107, 255, 0.32)',
    focusHalo: 'rgba(47, 107, 255, 0.15)',
    shimmer: 'rgba(255, 255, 255, 0.65)',
    accentSurface: '#EEF3FF',
    gradientFrom: '#3B74FF',
    gradientTo: '#2457E6',
    successGradientFrom: '#0E9A6C',
    successGradientTo: '#077A55',
    adminGradientFrom: '#7B6EFF',
    adminGradientTo: '#5546E0',
    success: '#077A55',
    successSoft: 'rgba(7, 122, 85, 0.10)',
    successBorder: 'rgba(7, 122, 85, 0.30)',
    warning: '#975800',
    warningSoft: 'rgba(168, 99, 0, 0.10)',
    warningBorder: 'rgba(168, 99, 0, 0.30)',
    danger: '#C42638',
    dangerSoft: 'rgba(196, 38, 56, 0.08)',
    dangerBorder: 'rgba(196, 38, 56, 0.30)',
    adminAccent: palette.violet,
    adminText: '#5546E0',
    adminSolid: palette.violet,
    adminSoft: 'rgba(106, 92, 245, 0.10)',
    adminBorder: 'rgba(106, 92, 245, 0.32)',
    overlay: 'rgba(11, 13, 18, 0.36)',
    tabBar: 'rgba(255, 255, 255, 0.78)',
    tabBarBorder: 'rgba(14, 20, 36, 0.08)',
    shadow: '#0E1424',
    qrBackground: palette.white,
    surfaceMuted: 'rgba(236, 238, 243, 0.55)',
    hairline: 'rgba(14, 20, 36, 0.07)',
    /** Cristal — Ardoise : hero sombre, identique en clair et en sombre. */
    slate: '#0C0E13',
    slateRaised: '#1A2033',
    slateAdminFrom: '#211C4A',
    slateAdminTo: '#0E0D1C',
    onSlate: '#FFFFFF',
    onSlateMuted: 'rgba(255, 255, 255, 0.76)',
    onSlateFaint: 'rgba(255, 255, 255, 0.55)',
    onSlateChipText: 'rgba(255, 255, 255, 0.9)',
    onSlateDotDanger: '#FF6B7B',
    onSlateDotWarning: '#F5A524',
    onSlateChip: 'rgba(255, 255, 255, 0.10)',
    onSlateChipBorder: 'rgba(255, 255, 255, 0.10)',
    onSlateAccent: '#9DBBFF',
    onSlateAdmin: '#C3BCFF',
    onSlateDanger: '#FF9AA5',
    onSlateWarning: '#FFC66B',
    /** Reflet (bande diagonale reprise du logo). */
    glint: 'rgba(255, 255, 255, 0.10)',
    /** Bande d'étiquette du présentoir. */
    labelStrip: '#F7D84A',
    labelStripText: '#3B2F00',
    /** Aplats des cases (identiques en clair et en sombre, texte blanc ≥ 4,5:1). */
    stockOk: '#077A55',
    stockLow: '#975800',
    stockOut: '#C42638',
    stockNone: '#2C3039',
  },
};

/**
 * Tons fonctionnels — signification constante dans toute l'application :
 * vert = stock disponible / succès, orange = stock faible / attention,
 * rouge = rupture / problème, bleu = action principale / information, violet = SNOWOLF.
 */
export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'admin';

export type ToneColors = { foreground: ColorToken; soft: string; border: string; solid: string };

export function buildTones(c: ThemeColors): Record<Tone, ToneColors> {
  return {
    neutral: {
      foreground: 'textSecondary',
      soft: c.surfaceRaised,
      border: c.borderStrong,
      solid: c.textTertiary,
    },
    accent: {
      foreground: 'accentText',
      soft: c.accentSoft,
      border: c.accentBorder,
      solid: c.accent,
    },
    success: {
      foreground: 'success',
      soft: c.successSoft,
      border: c.successBorder,
      solid: c.success,
    },
    warning: {
      foreground: 'warning',
      soft: c.warningSoft,
      border: c.warningBorder,
      solid: c.warning,
    },
    danger: { foreground: 'danger', soft: c.dangerSoft, border: c.dangerBorder, solid: c.danger },
    admin: {
      foreground: 'adminText',
      soft: c.adminSoft,
      border: c.adminBorder,
      solid: c.adminSolid,
    },
  };
}

/** Ombre au format CSS `boxShadow` (pris en charge par React Native 0.88 et le web). */
export type ShadowStyle = { boxShadow?: string };

export type ThemeShadows = {
  /** Cartes posées sur le fond. */
  card: ShadowStyle;
  /** Éléments flottants : toasts, barre d'onglets, panneau de case. */
  floating: ShadowStyle;
  /** Bouton principal (ombre colorée). */
  accent: ShadowStyle;
  /** Bouton d'administration SNOWOLF. */
  admin: ShadowStyle;
};

/**
 * Ombres : douces en clair (cartes posées sur la porcelaine) ; en sombre, les cartes se détachent
 * par une bordure fine et seules les surfaces flottantes portent une ombre.
 */
export function buildShadows(scheme: ColorScheme): ThemeShadows {
  // Cristal : posé (liseré 1 px + ombres douces), flottant, bouton (ombre colorée + reflet haut).
  if (scheme === 'light') {
    return {
      card: {
        boxShadow:
          '0px 0px 0px 1px rgba(14, 20, 36, 0.05), 0px 1px 2px rgba(14, 20, 36, 0.04), 0px 8px 20px rgba(14, 20, 36, 0.06)',
      },
      floating: {
        boxShadow: '0px 0px 0px 1px rgba(14, 20, 36, 0.06), 0px 14px 36px rgba(14, 20, 36, 0.16)',
      },
      accent: {
        boxShadow:
          '0px 8px 18px rgba(47, 107, 255, 0.30), inset 0px 1px 0px rgba(255, 255, 255, 0.28)',
      },
      admin: {
        boxShadow:
          '0px 8px 18px rgba(106, 92, 245, 0.28), inset 0px 1px 0px rgba(255, 255, 255, 0.28)',
      },
    };
  }
  return {
    card: {
      boxShadow:
        '0px 0px 0px 1px rgba(255, 255, 255, 0.08), inset 0px 1px 0px rgba(255, 255, 255, 0.04)',
    },
    floating: {
      boxShadow: '0px 0px 0px 1px rgba(255, 255, 255, 0.10), 0px 16px 40px rgba(0, 0, 0, 0.6)',
    },
    accent: {
      boxShadow:
        '0px 8px 20px rgba(47, 107, 255, 0.35), inset 0px 1px 0px rgba(255, 255, 255, 0.28)',
    },
    admin: {
      boxShadow:
        '0px 8px 20px rgba(106, 92, 245, 0.35), inset 0px 1px 0px rgba(255, 255, 255, 0.28)',
    },
  };
}

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

/** Marge latérale standard des écrans iPhone. */
export const screenPadding = spacing.xl;

export const radius = {
  /** Cases du plan en vue « Tout ». */
  cell: 4,
  sm: 8,
  md: 12,
  lg: 16,
  /** Boutons principaux. */
  button: 16,
  /** Groupes de lignes, champs de recherche. */
  card: 20,
  xl: 22,
  /** Panneaux flottants (case sélectionnée du présentoir). */
  panel: 28,
  /** Cartes héros, barre d'onglets, feuilles modales. */
  xxl: 28,
  pill: 999,
} as const;

/** Barre d'onglets flottante (verre givré). */
export const tabBarMetrics = {
  height: 66,
  sideMargin: 16,
  /** Espace laissé sous le contenu défilant pour qu'il ne passe jamais sous la barre. */
  contentInset: 110,
} as const;

/** Atelier : Schibsted Grotesk (texte) et JetBrains Mono (chiffres, codes). */
export const fontFamily = {
  regular: 'SchibstedGrotesk_400Regular',
  medium: 'SchibstedGrotesk_500Medium',
  semibold: 'SchibstedGrotesk_600SemiBold',
  bold: 'SchibstedGrotesk_700Bold',
  mono: 'JetBrainsMono_600SemiBold',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const typography = {
  /** Titre de l'écran de connexion. */
  hero: { fontFamily: fontFamily.bold, fontSize: 38, lineHeight: 44, letterSpacing: -1 },
  display: { fontFamily: fontFamily.bold, fontSize: 34, lineHeight: 40, letterSpacing: -0.8 },
  title1: { fontFamily: fontFamily.semibold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  title2: { fontFamily: fontFamily.semibold, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  title3: { fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fontFamily.regular, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fontFamily.medium, fontSize: 16, lineHeight: 22 },
  callout: { fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 20 },
  subhead: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 19 },
  footnote: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
  caption: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase' as const,
  },
  code: {
    fontFamily: fontFamily.monoBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.2,
    fontVariant: ['tabular-nums' as const],
  },
  /** Valeurs des indicateurs (StatTile). */
  stat: {
    fontFamily: fontFamily.monoBold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums' as const],
  },
  codeLarge: {
    fontFamily: fontFamily.monoBold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums' as const],
  },
  /** Prix (cartes, lignes de données). */
  price: {
    fontFamily: fontFamily.monoBold,
    fontSize: 17,
    lineHeight: 22,
    fontVariant: ['tabular-nums' as const],
  },
  /** Prix mis en avant (fiche, panier). */
  priceLarge: {
    fontFamily: fontFamily.monoBold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums' as const],
  },
  /** Chiffre du hero Ardoise. */
  statHero: {
    fontFamily: fontFamily.monoBold,
    fontSize: 46,
    lineHeight: 46,
    letterSpacing: -2.3,
    fontVariant: ['tabular-nums' as const],
  },
} as const;

export type TypographyVariant = keyof typeof typography;

/**
 * Mouvement « Atelier » (valeurs) : uniquement transform et opacity, toujours remplacé par un fondu
 * bref ou rien quand « Réduire les animations » est activé (voir `useReducedMotion`). Les composants
 * utilisent `motion` (theme/motion.ts), qui ajoute la courbe Reanimated `settle`.
 */
export const motionTokens = {
  instant: 90,
  fast: 140,
  normal: 220,
  slow: 360,
  /** Décalage entre deux éléments d'une liste animée en cascade. */
  stagger: 30,
  /** Durée d'affichage d'un message de confirmation (toast). */
  toast: 3200,
  /** Courbe « posée » : départ vif, arrivée douce (cubic-bezier). */
  settleBezier: [0.2, 0.8, 0.2, 1] as const,
  /** Ressort de pression des boutons. */
  spring: { stiffness: 420, damping: 32, mass: 1 },
} as const;

/**
 * Couleurs du plan du présentoir, comme le meuble : cadre sombre, cases pleines (chiffres blancs,
 * contraste ≥ 4,5), bande jaune des étiquettes. Identiques en thème clair et sombre.
 */
export const planColors = {
  frame: '#16181D',
  frameBorder: '#2A2E37',
  rowLabel: '#9AA0AB',
  ok: '#077A55',
  low: '#975800',
  out: '#C42638',
  neutral: '#2C3039',
  emptyBorder: '#3A3F4A',
  strip: '#F7D84A',
  stripMuted: 'rgba(247, 216, 74, 0.35)',
  stripText: '#3B2F00',
  onFill: '#FFFFFF',
  onFillSoft: 'rgba(255, 255, 255, 0.78)',
  /** Règle des colonnes et bande de la rangée choisie. */
  ruler: '#9AA0AB',
  rulerActive: '#FFFFFF',
  rowBand: 'rgba(47, 107, 255, 0.16)',
  selectedRing: '#FFFFFF',
} as const;

export type PlanColors = typeof planColors;

/** Relief des cases (StockTile, plan) : reflet haut et ombre basse internes. */
export const cellRelief =
  'inset 0px 1px 0px rgba(255, 255, 255, 0.22), inset 0px -2px 0px rgba(0, 0, 0, 0.18)';

/** Taille minimale d'une zone tactile (recommandation Apple : 44 pt). */
export const hitSlop = 44;
