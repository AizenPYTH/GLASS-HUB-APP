import { Platform, Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '../theme/theme';
import { typography, type ColorToken, type TypographyVariant } from '../theme/tokens';

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  color?: ColorToken;
  align?: 'left' | 'center' | 'right';
};

/** Chiffres (police à chasse fixe) : non sélectionnables sur le site, comme dans l'app. */
const NUMERIC: ReadonlySet<TypographyVariant> = new Set([
  'code',
  'stat',
  'codeLarge',
  'price',
  'priceLarge',
  'statHero',
]);

/** Texte du design system. La taille suit les réglages d'accessibilité iOS (plafonnée à ×1,4). */
export function Text({ variant = 'body', color = 'text', align, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={1.4}
      selectable={Platform.OS === 'web' && NUMERIC.has(variant) ? false : undefined}
      {...rest}
      style={[
        typography[variant],
        { color: colors[color] },
        align ? { textAlign: align } : null,
        style,
      ]}
    />
  );
}
