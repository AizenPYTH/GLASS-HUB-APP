import type { StyleProp, TextStyle } from 'react-native';

import { formatPrice } from '@/lib/format';

import type { ColorToken, TypographyVariant } from '../theme/tokens';
import { Text } from './text';

/**
 * Montant en chiffres mono (Cristal) : le symbole « € » est rendu à 70 % et plus clair que le
 * montant. Sans prix : libellé neutre (« Non fixé » par défaut).
 */
export function PriceText({
  cents,
  variant = 'price',
  color = 'text',
  missingLabel = 'Non fixé',
  style,
  testID,
}: {
  cents: number | null | undefined;
  variant?: Extract<TypographyVariant, 'price' | 'priceLarge' | 'statHero' | 'code'>;
  color?: ColorToken;
  missingLabel?: string;
  style?: StyleProp<TextStyle>;
  testID?: string;
}) {
  if (cents === null || cents === undefined) {
    return (
      <Text variant="subhead" color="textTertiary" style={style} testID={testID}>
        {missingLabel}
      </Text>
    );
  }
  const formatted = formatPrice(cents);
  const match = formatted.match(/^(.*?)([\s  ]?€)$/);
  const amount = match ? match[1] : formatted;
  const currency = match ? match[2] : '';
  return (
    <Text
      variant={variant}
      color={color}
      style={style}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.7}
      testID={testID}>
      {amount}
      {currency ? (
        <Text variant={variant} color="textTertiary" style={currencyStyle(variant)}>
          {currency}
        </Text>
      ) : null}
    </Text>
  );
}

const SIZES: Record<string, number> = { price: 17, priceLarge: 24, statHero: 40, code: 15 };

function currencyStyle(variant: string): TextStyle {
  return { fontSize: Math.round((SIZES[variant] ?? 17) * 0.7) };
}
