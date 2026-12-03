import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles } from '../theme/theme';
import { radius, spacing } from '../theme/tokens';
import { PressableScale } from './pressable-scale';

export type CardProps = {
  children: ReactNode;
  onPress?: () => void;
  /** Mise en avant (bordure et fond teintés de bleu électrique). */
  highlighted?: boolean;
  padded?: boolean;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** Carte blanche à ombre douce (clair) ou surface anthracite bordée (sombre). */
export function Card({
  children,
  onPress,
  highlighted,
  padded = true,
  accessibilityLabel,
  testID,
  style,
}: CardProps) {
  const styles = useStyles();
  const cardStyle = [
    styles.card,
    padded ? styles.padded : null,
    highlighted ? styles.highlighted : null,
    style,
  ];
  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={cardStyle}>
        {children}
      </PressableScale>
    );
  }
  return (
    <View style={cardStyle} testID={testID}>
      {children}
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    // Cristal : l'élévation « posée » porte son propre liseré (1 px), en clair comme en sombre.
    ...shadows.card,
  },
  padded: { padding: spacing.lg },
  highlighted: {
    backgroundColor: colors.accentSurface,
    boxShadow: `0px 0px 0px 1px ${colors.accentBorder}, ${shadows.card.boxShadow ?? '0px 0px 0px 0px transparent'}`,
  },
}));
