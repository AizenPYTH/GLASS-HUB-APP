/**
 * Design tokens GlassHub — source unique des couleurs, espacements, rayons et typographies.
 * Direction artistique : noir profond, bleu électrique, blanc, gris anthracite.
 * Thème sombre uniquement en v1 (cf. docs/decisions/0004-design-system.md).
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
  electric: '#2F6BFF',
  electricPressed: '#2558D6',
  electricLight: '#7BA3FF',
  emerald: '#22C38E',
  amber: '#F5A524',
  crimson: '#FF4D5E',
} as const;

export const colors = {
  background: palette.black,
  surface: palette.ink800,
  surfaceRaised: palette.ink700,
  surfacePressed: palette.ink600,
  border: palette.ink500,
  borderStrong: palette.ink400,
  text: palette.white,
  textSecondary: palette.silver,
  textTertiary: palette.graphite,
  textOnAccent: palette.white,
  accent: palette.electric,
  accentPressed: palette.electricPressed,
  accentText: palette.electricLight,
  accentSoft: 'rgba(47, 107, 255, 0.14)',
  accentBorder: 'rgba(47, 107, 255, 0.45)',
  accentSurface: '#0F1524',
  success: palette.emerald,
  successSoft: 'rgba(34, 195, 142, 0.14)',
  successBorder: 'rgba(34, 195, 142, 0.42)',
  warning: palette.amber,
  warningSoft: 'rgba(245, 165, 36, 0.14)',
  warningBorder: 'rgba(245, 165, 36, 0.42)',
  danger: palette.crimson,
  dangerSoft: 'rgba(255, 77, 94, 0.14)',
  dangerBorder: 'rgba(255, 77, 94, 0.42)',
  overlay: 'rgba(7, 8, 10, 0.72)',
  tabBar: '#0A0B0E',
} as const;

export type ColorToken = keyof typeof colors;

/**
 * Tons fonctionnels — signification constante dans toute l'application :
 * vert = stock disponible / succès, orange = stock faible / attention,
 * rouge = rupture / problème, bleu = action principale / information.
 */
export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export const tones: Record<
  Tone,
  { foreground: ColorToken; soft: string; border: string; solid: string }
> = {
  neutral: {
    foreground: 'textSecondary',
    soft: colors.surfacePressed,
    border: colors.borderStrong,
    solid: colors.textTertiary,
  },
  accent: {
    foreground: 'accentText',
    soft: colors.accentSoft,
    border: colors.accentBorder,
    solid: colors.accent,
  },
  success: {
    foreground: 'success',
    soft: colors.successSoft,
    border: colors.successBorder,
    solid: colors.success,
  },
  warning: {
    foreground: 'warning',
    soft: colors.warningSoft,
    border: colors.warningBorder,
    solid: colors.warning,
  },
  danger: {
    foreground: 'danger',
    soft: colors.dangerSoft,
    border: colors.dangerBorder,
    solid: colors.danger,
  },
};

/** Ombres discrètes (iOS) : uniquement pour les éléments flottants (toasts, barre d'action). */
export const shadows = {
  floating: {
    shadowColor: '#000000',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
} as const;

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
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  mono: 'JetBrainsMono_600SemiBold',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export const typography = {
  display: { fontFamily: fontFamily.bold, fontSize: 32, lineHeight: 38, letterSpacing: -0.6 },
  title1: { fontFamily: fontFamily.semibold, fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  title2: { fontFamily: fontFamily.semibold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  title3: { fontFamily: fontFamily.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.1 },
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
  code: { fontFamily: fontFamily.monoBold, fontSize: 15, lineHeight: 20, letterSpacing: 0.2 },
  codeLarge: { fontFamily: fontFamily.monoBold, fontSize: 34, lineHeight: 40, letterSpacing: -0.5 },
} as const;

export type TypographyVariant = keyof typeof typography;

export const motion = {
  fast: 140,
  normal: 220,
  slow: 320,
  /** Durée d'affichage d'un message de confirmation (toast). */
  toast: 3200,
} as const;

/** Taille minimale d'une zone tactile (recommandation Apple : 44 pt). */
export const hitSlop = 44;
