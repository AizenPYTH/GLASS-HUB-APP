import { BlurView } from 'expo-blur';
import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '../theme/theme';
import { motion, radius, spacing, tabBarMetrics } from '../theme/tokens';
import { PressableScale, selectionHaptic } from './pressable-scale';
import { Text } from './text';

export type GlassTabItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  focused: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  testID?: string;
};

export type GlassTabBarProps = {
  items: GlassTabItem[];
  /** Bleu électrique (boutique) ou violet (espace SNOWOLF). */
  tone?: 'accent' | 'admin';
  accessibilityLabel?: string;
};

const INNER_PADDING = 6;

/** Distance entre le bas de l'écran et la barre (au-dessus de l'indicateur d'accueil). */
export function useGlassTabBarBottom() {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom - 6, spacing.md);
}

/** Espace à réserver sous le contenu des écrans placés sous la barre flottante. */
export function useGlassTabBarInset() {
  return tabBarMetrics.height + useGlassTabBarBottom() + spacing.lg;
}

/**
 * Barre d'onglets flottante en verre givré (hauteur 66, rayon 28, marges 16) : le contenu défile
 * dessous, flouté ; une pastille glisse sous l'onglet actif. Chaque onglet est annoncé comme tel à
 * VoiceOver, avec son état sélectionné.
 */
export function GlassTabBar({ items, tone = 'accent', accessibilityLabel }: GlassTabBarProps) {
  const theme = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const bottom = useGlassTabBarBottom();
  const [width, setWidth] = useState(0);
  const focusedIndex = Math.max(
    0,
    items.findIndex((item) => item.focused),
  );
  const itemWidth = width > 0 && items.length > 0 ? (width - INNER_PADDING * 2) / items.length : 0;
  const offset = useSharedValue(0);

  useEffect(() => {
    const target = focusedIndex * itemWidth;
    offset.set(reduceMotion ? target : withTiming(target, { duration: motion.normal }));
  }, [focusedIndex, itemWidth, reduceMotion, offset]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.get() }] }));
  const activeColor = tone === 'admin' ? theme.colors.adminText : theme.colors.accentText;

  return (
    <View style={[styles.wrapper, { bottom }]} pointerEvents="box-none">
      <View
        style={styles.bar}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessibilityRole="tablist"
        accessibilityLabel={accessibilityLabel}>
        <View style={styles.glass} pointerEvents="none">
          {Platform.OS === 'android' ? null : (
            <BlurView
              intensity={60}
              tint={theme.isDark ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />
          )}
          <View style={[StyleSheet.absoluteFill, styles.tint]} />
        </View>
        {itemWidth > 0 && items.some((item) => item.focused) ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pill,
              tone === 'admin' ? styles.pillAdmin : styles.pillAccent,
              { width: itemWidth },
              pillStyle,
            ]}
          />
        ) : null}
        {items.map((item) => {
          const Icon = item.icon;
          const color = item.focused ? activeColor : theme.colors.textTertiary;
          return (
            <PressableScale
              key={item.key}
              onPress={() => {
                if (!item.focused) selectionHaptic();
                item.onPress();
              }}
              onLongPress={item.onLongPress}
              pressedScale={0.92}
              accessibilityRole="tab"
              accessibilityState={{ selected: item.focused }}
              accessibilityLabel={item.label}
              testID={item.testID}
              style={styles.item}>
              <Icon size={22} color={color} strokeWidth={item.focused ? 2.3 : 2} />
              <Text
                variant="footnote"
                color={
                  item.focused ? (tone === 'admin' ? 'adminText' : 'accentText') : 'textTertiary'
                }
                style={[
                  styles.label,
                  item.focused ? styles.labelFocused : null,
                  itemWidth > 0 && itemWidth < 76 ? styles.labelCompact : null,
                  itemWidth > 0 && itemWidth < 64 ? styles.labelTight : null,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                maxFontSizeMultiplier={1.2}>
                {item.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows }) => ({
  wrapper: {
    position: 'absolute',
    left: tabBarMetrics.sideMargin,
    right: tabBarMetrics.sideMargin,
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: 520,
    height: tabBarMetrics.height,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: INNER_PADDING,
    borderRadius: radius.xxl,
    ...shadows.floating,
  },
  glass: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.xxl,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.tabBarBorder,
  },
  tint: { backgroundColor: colors.tabBar },
  pill: {
    position: 'absolute',
    left: INNER_PADDING,
    top: INNER_PADDING,
    bottom: INNER_PADDING,
    borderRadius: radius.xl,
  },
  pillAccent: { backgroundColor: colors.accentSoft },
  pillAdmin: { backgroundColor: colors.adminSoft },
  item: {
    flex: 1,
    height: tabBarMetrics.height - INNER_PADDING * 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: radius.xl,
  },
  label: { fontSize: 11, lineHeight: 13, fontFamily: 'Inter_500Medium' },
  labelFocused: { fontFamily: 'Inter_600SemiBold' },
  /** Petits écrans (iPhone SE) : 5 onglets de moins de 76 pt. */
  labelCompact: { fontSize: 10, letterSpacing: -0.2 },
  // Six onglets sur un petit iPhone : « Commandes » reste lisible en entier.
  labelTight: { fontSize: 9, letterSpacing: -0.35 },
}));
