import { BlurView } from 'expo-blur';
import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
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
 * Barre d'onglets flottante « Cristal » (hauteur 66, rayon 28, verre givré) : l'onglet actif
 * s'élargit (icône + libellé 12 pt, pastille et liseré), les autres n'affichent que leur icône —
 * lisible à six onglets, même sur iPhone SE. Chaque onglet garde son libellé VoiceOver et son
 * état sélectionné.
 */
export function GlassTabBar({ items, tone = 'accent', accessibilityLabel }: GlassTabBarProps) {
  const theme = useTheme();
  const styles = useStyles();
  const bottom = useGlassTabBarBottom();

  return (
    <View style={[styles.wrapper, { bottom }]} pointerEvents="box-none">
      <View style={styles.bar} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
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
        {items.map((item) => (
          <TabItem key={item.key} item={item} tone={tone} />
        ))}
      </View>
    </View>
  );
}

/** Onglet : la largeur s'anime (220 ms) quand il devient actif ; aucune animation si réduites. */
function TabItem({ item, tone }: { item: GlassTabItem; tone: 'accent' | 'admin' }) {
  const theme = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const grow = useSharedValue(item.focused ? 2.7 : 1);
  useEffect(() => {
    const target = item.focused ? 2.7 : 1;
    grow.set(reduceMotion ? target : withTiming(target, { duration: motion.normal }));
  }, [item.focused, reduceMotion, grow]);
  const growStyle = useAnimatedStyle(() => ({ flexGrow: grow.get() }));
  const Icon = item.icon;
  const activeColor = tone === 'admin' ? theme.colors.adminText : theme.colors.accentText;

  return (
    <Animated.View style={[styles.itemWrap, growStyle]}>
      <PressableScale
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
        style={[
          styles.item,
          item.focused ? (tone === 'admin' ? styles.activeAdmin : styles.activeAccent) : null,
        ]}>
        <Icon
          size={22}
          color={item.focused ? activeColor : theme.colors.textTertiary}
          strokeWidth={item.focused ? 2.3 : 2}
        />
        {item.focused ? (
          <Text
            variant="footnote"
            color={tone === 'admin' ? 'adminText' : 'accentText'}
            style={styles.label}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}>
            {item.label}
          </Text>
        ) : null}
      </PressableScale>
    </Animated.View>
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
    gap: 2,
    borderRadius: radius.xxl,
    ...shadows.floating,
  },
  glass: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.xxl,
    overflow: 'hidden',
  },
  tint: { backgroundColor: colors.tabBar },
  itemWrap: { flexBasis: 0, minWidth: 42 },
  item: {
    height: tabBarMetrics.height - INNER_PADDING * 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.xs,
  },
  activeAccent: {
    backgroundColor: colors.accentSoft,
    boxShadow: `inset 0px 0px 0px 1px ${colors.accentBorder}`,
  },
  activeAdmin: {
    backgroundColor: colors.adminSoft,
    boxShadow: `inset 0px 0px 0px 1px ${colors.adminBorder}`,
  },
  label: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter_600SemiBold' },
}));
