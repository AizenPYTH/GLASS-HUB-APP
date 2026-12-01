import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '../theme/theme';
import { typography, type ColorToken, type TypographyVariant } from '../theme/tokens';

export type TextProps = RNTextProps & {
  variant?: TypographyVariant;
  color?: ColorToken;
  align?: 'left' | 'center' | 'right';
};

/** Texte du design system. La taille suit les réglages d'accessibilité iOS (plafonnée à ×1,4). */
export function Text({ variant = 'body', color = 'text', align, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      maxFontSizeMultiplier={1.4}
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
