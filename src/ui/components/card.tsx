import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '../theme/tokens';
import { PressableScale } from './pressable-scale';

export type CardProps = {
  children: ReactNode;
  onPress?: () => void;
  /** Mise en avant (bordure bleu électrique). */
  highlighted?: boolean;
  padded?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

export function Card({
  children,
  onPress,
  highlighted,
  padded = true,
  accessibilityLabel,
  style,
}: CardProps) {
  const cardStyle = [
    styles.card,
    padded ? styles.padded : null,
    highlighted ? styles.highlighted : null,
    style,
  ];
  if (onPress) {
    return (
      <PressableScale onPress={onPress} accessibilityLabel={accessibilityLabel} style={cardStyle}>
        {children}
      </PressableScale>
    );
  }
  return <View style={cardStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  padded: { padding: spacing.lg },
  highlighted: { borderColor: colors.accentBorder, backgroundColor: colors.accentSurface },
});
