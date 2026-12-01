import { useEffect } from 'react';
import {
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme } from '../theme/theme';
import { radius as radii, spacing } from '../theme/tokens';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

/** Bloc de chargement à la forme du contenu attendu (pulsation lente, désactivée si « Réduire les animations »). */
export function Skeleton({ width = '100%', height = 16, radius = radii.sm, style }: SkeletonProps) {
  const { colors, isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    opacity.set(withRepeat(withTiming(0.45, { duration: 850 }), -1, true));
  }, [opacity, reduceMotion]);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: isDark ? colors.surfacePressed : colors.surfaceRaised,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

/** Liste en cours de chargement : n lignes dans une carte, annoncée « Chargement » à VoiceOver. */
export function SkeletonList({
  rows = 4,
  label = 'Chargement…',
}: {
  rows?: number;
  label?: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.card} accessible accessibilityLabel={label} accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={[styles.row, index > 0 ? styles.separator : null]}>
          <Skeleton width={36} height={36} radius={radii.md - 1} />
          <View style={styles.texts}>
            <Skeleton width="45%" height={14} />
            <Skeleton width="70%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Grille d'indicateurs en cours de chargement. */
export function SkeletonTiles({ count = 4 }: { count?: number }) {
  const styles = useStyles();
  return (
    <View
      style={styles.tiles}
      accessible
      accessibilityLabel="Chargement des indicateurs"
      accessibilityRole="progressbar">
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.tile}>
          <Skeleton width="55%" height={10} />
          <Skeleton width="35%" height={28} radius={6} />
          <Skeleton width="70%" height={12} />
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadows.card,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    minHeight: 58,
  },
  separator: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  texts: { flex: 1, gap: spacing.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.card,
    backgroundColor: colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
    ...shadows.card,
  },
}));
