import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme } from '../theme/theme';
import { radius, spacing } from '../theme/tokens';
import { motion } from '../theme/motion';
import { PressableScale, selectionHaptic } from './pressable-scale';
import { Text } from './text';

export type SegmentOption<T extends string> = {
  value: T;
  label: string;
  icon?: LucideIcon;
  count?: number;
};

export type SegmentedControlProps<T extends string> = {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
};

const TRACK_PADDING = 3;
const GAP = 3;

/**
 * Sélecteur à segments (vue Plan/Liste, filtres de statut…), à la manière d'iOS : piste teintée
 * et pastille claire qui glisse vers le segment choisi.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const [trackWidth, setTrackWidth] = useState(0);
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const segmentWidth =
    trackWidth > 0
      ? (trackWidth - TRACK_PADDING * 2 - GAP * (options.length - 1)) / options.length
      : 0;
  const offset = useSharedValue(0);

  useEffect(() => {
    const target = selectedIndex * (segmentWidth + GAP);
    offset.set(reduceMotion ? target : withTiming(target, { duration: motion.normal }));
  }, [selectedIndex, segmentWidth, reduceMotion, offset]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }));

  return (
    <View
      style={styles.track}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}>
      {segmentWidth > 0 ? (
        <Animated.View style={[styles.pill, { width: segmentWidth }, pillStyle]} />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        const Icon = option.icon;
        return (
          <PressableScale
            key={option.value}
            onPress={() => {
              if (!selected) selectionHaptic();
              onChange(option.value);
            }}
            pressedScale={0.97}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={
              option.count === undefined ? option.label : `${option.label}, ${option.count}`
            }
            testID={`segment-${option.value}`}
            style={[
              styles.segment,
              selected && segmentWidth === 0 ? styles.selectedFallback : null,
            ]}>
            {Icon ? <Icon size={16} color={selected ? colors.text : colors.textTertiary} /> : null}
            <Text variant="subhead" color={selected ? 'text' : 'textSecondary'} numberOfLines={1}>
              {option.label}
            </Text>
            {option.count !== undefined ? (
              <View style={[styles.count, selected ? styles.countSelected : null]}>
                <Text
                  variant="footnote"
                  color={selected ? 'textOnAccent' : 'textTertiary'}
                  style={styles.countText}>
                  {option.count}
                </Text>
              </View>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  track: {
    flexDirection: 'row',
    padding: TRACK_PADDING,
    gap: GAP,
    borderRadius: radius.lg - 2,
    backgroundColor: isDark ? colors.surface : colors.surfaceRaised,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
  },
  pill: {
    position: 'absolute',
    top: TRACK_PADDING,
    bottom: TRACK_PADDING,
    left: TRACK_PADDING,
    borderRadius: radius.md - 1,
    backgroundColor: isDark ? colors.surfacePressed : colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.borderStrong,
    ...(isDark ? {} : shadows.card),
  },
  segment: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md - 1,
  },
  selectedFallback: { backgroundColor: isDark ? colors.surfacePressed : colors.surface },
  count: {
    minWidth: 20,
    paddingHorizontal: 5,
    borderRadius: radius.pill,
    backgroundColor: isDark ? colors.surfaceRaised : colors.surfacePressed,
    alignItems: 'center',
  },
  countSelected: { backgroundColor: colors.accentSolid },
  countText: { fontSize: 11, lineHeight: 16, fontVariant: ['tabular-nums'] },
}));
