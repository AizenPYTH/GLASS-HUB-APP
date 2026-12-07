import { useEffect, useId, useState } from 'react';
import {
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { makeStyles, useTheme } from '../theme/theme';
import { radius as radii, spacing } from '../theme/tokens';

export type SkeletonProps = {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Bloc de chargement à la forme du contenu attendu. Atelier : un reflet le balaie de gauche à droite
 * (1,2 s, en boucle) ; bloc fixe si « Réduire les animations » est activé.
 */
export function Skeleton({ width = '100%', height = 16, radius = radii.sm, style }: SkeletonProps) {
  const { colors, isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [blockWidth, setBlockWidth] = useState(0);
  const progress = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion || blockWidth === 0) return;
    progress.set(0);
    progress.set(
      withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }), -1, false),
    );
  }, [progress, reduceMotion, blockWidth]);
  const band = Math.max(60, blockWidth * 0.6);
  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -band + progress.get() * (blockWidth + band) }],
  }));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event) => {
        const next = Math.round(event.nativeEvent.layout.width);
        if (next !== blockWidth) setBlockWidth(next);
      }}
      style={[
        {
          width,
          height,
          borderRadius: radius,
          overflow: 'hidden',
          backgroundColor: isDark ? colors.surfacePressed : colors.surfaceRaised,
        },
        style,
      ]}>
      {reduceMotion || blockWidth === 0 ? null : (
        <Animated.View
          pointerEvents="none"
          style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: band }, shimmerStyle]}>
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={colors.shimmer} stopOpacity="0" />
                <Stop offset="0.5" stopColor={colors.shimmer} stopOpacity="1" />
                <Stop offset="1" stopColor={colors.shimmer} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
          </Svg>
        </Animated.View>
      )}
    </View>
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
    ...shadows.card,
  },
}));
