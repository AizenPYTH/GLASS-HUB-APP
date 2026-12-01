import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { makeStyles, useTheme } from '../theme/theme';
import { radius, spacing } from '../theme/tokens';
import { PressableScale } from './pressable-scale';

export type HeroCardProps = {
  children: ReactNode;
  onPress?: () => void;
  /** Bleu électrique (boutique) ou violet (espace SNOWOLF). */
  tone?: 'accent' | 'admin';
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** Carte héros (rayon 28) : fond en dégradé teinté vers la surface, ombre douce. */
export function HeroCard({
  children,
  onPress,
  tone = 'accent',
  accessibilityLabel,
  testID,
  style,
}: HeroCardProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const tint = tone === 'admin' ? colors.adminSolid : colors.accent;
  const content = (
    <>
      <View style={styles.background} pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={tint} stopOpacity={0.16} />
              <Stop offset="0.65" stopColor={tint} stopOpacity={0.04} />
              <Stop offset="1" stopColor={colors.surface} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={colors.surface} />
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
        </Svg>
      </View>
      {children}
    </>
  );
  const cardStyle = [
    styles.card,
    tone === 'admin' ? styles.adminBorder : styles.accentBorder,
    style,
  ];
  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        pressedScale={0.985}
        style={cardStyle}>
        {content}
      </PressableScale>
    );
  }
  return (
    <View style={cardStyle} testID={testID}>
      {content}
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows }) => ({
  card: {
    borderRadius: radius.xxl,
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    ...shadows.card,
  },
  accentBorder: { borderColor: colors.accentBorder },
  adminBorder: { borderColor: colors.adminBorder },
  background: { ...StyleSheet.absoluteFill, borderRadius: radius.xxl, overflow: 'hidden' },
}));
