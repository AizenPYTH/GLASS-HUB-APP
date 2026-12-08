import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles, useTheme } from '../theme/theme';
import { desktopMetrics } from '../theme/layout';
import { motion } from '../theme/motion';
import { fontFamily, radius, spacing } from '../theme/tokens';
import type { GlassTabItem } from './glass-tab-bar';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type SideBarProps = {
  items: GlassTabItem[];
  tone?: 'accent' | 'admin';
  accessibilityLabel?: string;
  /** En-tête (logo + boutique). */
  header?: ReactNode;
  /** Bas de barre (carte utilisateur). */
  footer?: ReactNode;
};

/**
 * Barre latérale fixe du site (> 860 px) : mêmes entrées, même ordre et mêmes `testID` que la barre
 * d'onglets mobile. Entrée active : fond `accentSoft`, liseré et texte bleu. Pastille de compte qui
 * rebondit (×1,4, 400 ms) quand elle augmente ; aucune échelle avec « Réduire les animations ».
 */
export function SideBar({
  items,
  tone = 'accent',
  accessibilityLabel,
  header,
  footer,
}: SideBarProps) {
  const styles = useStyles();
  return (
    <View style={styles.bar}>
      {header}
      <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} style={styles.nav}>
        {items.map((item) => (
          <SideBarEntry key={item.key} item={item} tone={tone} />
        ))}
      </View>
      <View style={styles.spacer} />
      {footer}
    </View>
  );
}

function SideBarEntry({ item, tone }: { item: GlassTabItem; tone: 'accent' | 'admin' }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const badge = item.badge ?? 0;
  const previous = useRef(badge);
  const bounce = useSharedValue(1);
  useEffect(() => {
    const before = previous.current;
    previous.current = badge;
    if (badge > before && before >= 0 && !reduceMotion) {
      bounce.set(
        withSequence(
          withTiming(1.4, { duration: 160, easing: motion.settle }),
          withTiming(1, { duration: 240, easing: motion.settle }),
        ),
      );
    }
  }, [badge, reduceMotion, bounce]);
  const badgeStyle = useAnimatedStyle(() => ({ transform: [{ scale: bounce.get() }] }));
  const Icon = item.icon;
  const activeColor = tone === 'admin' ? colors.adminText : colors.accentText;
  return (
    <PressableScale
      onPress={item.onPress}
      onLongPress={item.onLongPress}
      pressedScale={0.98}
      accessibilityRole="tab"
      accessibilityState={{ selected: item.focused }}
      accessibilityLabel={badge > 0 ? `${item.label}, ${badge} au panier` : item.label}
      testID={item.testID}
      style={[
        styles.entry,
        item.focused ? (tone === 'admin' ? styles.activeAdmin : styles.activeAccent) : null,
      ]}>
      <Icon
        size={20}
        color={item.focused ? activeColor : colors.textSecondary}
        strokeWidth={item.focused ? 2.3 : 2}
      />
      <Text
        variant="bodyStrong"
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        style={[styles.label, item.focused ? { color: activeColor } : null]}>
        {item.label}
      </Text>
      {badge > 0 ? (
        <Animated.View style={[styles.badge, badgeStyle]}>
          <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>
            {badge > 99 ? '99+' : badge}
          </Text>
        </Animated.View>
      ) : null}
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  bar: {
    width: desktopMetrics.sidebarWidth,
    flexShrink: 0,
    alignSelf: 'stretch',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    gap: spacing.xl,
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  nav: { gap: 2 },
  spacer: { flex: 1 },
  entry: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  activeAccent: {
    backgroundColor: colors.accentSoft,
    boxShadow: `inset 0px 0px 0px 1px ${colors.accentBorder}`,
  },
  activeAdmin: {
    backgroundColor: colors.adminSoft,
    boxShadow: `inset 0px 0px 0px 1px ${colors.adminBorder}`,
  },
  label: { flex: 1, fontFamily: fontFamily.semibold, fontSize: 15 },
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    // Bleu foncé du dégradé : chiffre blanc ≥ 4,5:1 (contrast.test.ts).
    backgroundColor: colors.gradientTo,
  },
  badgeText: {
    fontFamily: fontFamily.monoBold,
    fontSize: 11,
    lineHeight: 14,
    color: colors.textOnAccent,
    fontVariant: ['tabular-nums'],
  },
}));
