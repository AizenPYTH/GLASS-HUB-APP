import { BlurView } from 'expo-blur';
import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type ViewInstance } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { makeStyles, useTheme } from '../theme/theme';
import { fontFamily, radius, spacing, tabBarMetrics } from '../theme/tokens';
import { motion } from '../theme/motion';
import {
  FLIGHT_DURATION,
  msUntilLanding,
  onTabFlight,
  type TabFlight,
  type WindowRect,
} from './fly-to-tab';
import { PressableScale, selectionHaptic } from './pressable-scale';
import { StockTile } from './stock-tile';
import { Text } from './text';

export type GlassTabItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  focused: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  testID?: string;
  /** Nom stable de l'onglet (ex. « orders ») : cible des mini-cases envoyées par `flyToTab`. */
  name?: string;
  /** Pastille de compte (ex. références au panier) ; rien si absent ou 0. */
  badge?: number;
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
 * Barre d'onglets flottante « Atelier » (hauteur 66, rayon 28, verre givré) : l'onglet actif
 * s'élargit en 260 ms (icône + libellé 12 pt en fondu, pastille et liseré), les autres n'affichent
 * que leur icône — lisible à six onglets, même sur iPhone SE. Pastille de compte (panier) qui
 * rebondit quand elle augmente ; mini-case en vol vers l'onglet (`flyToTab`). Chaque onglet garde
 * son libellé VoiceOver et son état sélectionné. Animations réduites : aucune échelle ni vol.
 */
export function GlassTabBar({ items, tone = 'accent', accessibilityLabel }: GlassTabBarProps) {
  const theme = useTheme();
  const styles = useStyles();
  const bottom = useGlassTabBarBottom();
  const reduceMotion = useReducedMotion();
  const wrapperRef = useRef<ViewInstance>(null);
  const targets = useRef(new Map<string, WindowRect>());
  const [flights, setFlights] = useState<(TabFlight & { origin: WindowRect; to: WindowRect })[]>(
    [],
  );

  useEffect(() => {
    if (reduceMotion) return;
    return onTabFlight((flight) => {
      const to = targets.current.get(flight.tab);
      if (!to || !wrapperRef.current) return;
      wrapperRef.current.measureInWindow((x, y, width, height) => {
        setFlights((current) => [
          ...current.slice(-2),
          { ...flight, to, origin: { x, y, width, height } },
        ]);
      });
    });
  }, [reduceMotion]);

  return (
    <View ref={wrapperRef} style={[styles.wrapper, { bottom }]} pointerEvents="box-none">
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
          <TabItem
            key={item.key}
            item={item}
            tone={tone}
            onIconLayout={(rect) => {
              if (item.name) targets.current.set(item.name, rect);
            }}
          />
        ))}
      </View>
      {flights.map((flight) => (
        <Flight
          key={flight.id}
          flight={flight}
          onDone={() => setFlights((current) => current.filter((f) => f.id !== flight.id))}
        />
      ))}
    </View>
  );
}

/** Mini-case (46×62) qui rejoint l'onglet en 600 ms : trajectoire en arc, échelle → 0,35, fondu final. */
function Flight({
  flight,
  onDone,
}: {
  flight: TabFlight & { origin: WindowRect; to: WindowRect };
  onDone: () => void;
}) {
  const styles = useStyles();
  const progress = useSharedValue(0);
  const left = flight.from.x - flight.origin.x;
  const top = flight.from.y - flight.origin.y;
  const dx = flight.to.x + flight.to.width / 2 - (flight.from.x + flight.from.width / 2);
  const dy = flight.to.y + flight.to.height / 2 - (flight.from.y + flight.from.height / 2);
  useEffect(() => {
    progress.set(
      withTiming(
        1,
        { duration: FLIGHT_DURATION, easing: Easing.bezier(0.5, 0, 0.75, 0.6) },
        (done) => {
          if (done) scheduleOnRN(onDone);
        },
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- un seul vol par montage
  }, []);
  const style = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      opacity: t < 0.75 ? 1 : Math.max(0, (1 - t) / 0.25),
      transform: [
        { translateX: dx * (1 - (1 - t) * (1 - t)) },
        { translateY: dy * t * t },
        { scale: 1 - 0.65 * t },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.flight, { left, top }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <StockTile
        size="mini"
        code={flight.tile.code}
        quantity={flight.tile.quantity}
        status={flight.tile.status}
      />
    </Animated.View>
  );
}

/**
 * Onglet : la largeur s'anime (260 ms, courbe « posée ») quand il devient actif, le libellé
 * apparaît en fondu ; aucune animation si réduites.
 */
function TabItem({
  item,
  tone,
  onIconLayout,
}: {
  item: GlassTabItem;
  tone: 'accent' | 'admin';
  onIconLayout: (rect: WindowRect) => void;
}) {
  const theme = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const grow = useSharedValue(item.focused ? 2.7 : 1);
  const bounce = useSharedValue(1);
  const iconRef = useRef<ViewInstance>(null);
  const previousBadge = useRef(item.badge ?? 0);
  useEffect(() => {
    const target = item.focused ? 2.7 : 1;
    grow.set(reduceMotion ? target : withTiming(target, { duration: 260, easing: motion.settle }));
  }, [item.focused, reduceMotion, grow]);
  useEffect(() => {
    const count = item.badge ?? 0;
    const increased = count > previousBadge.current;
    previousBadge.current = count;
    if (!increased || reduceMotion) return;
    // Rebond ×1,45 (400 ms), après l'arrivée de la mini-case si elle est en vol.
    bounce.set(
      withDelay(
        msUntilLanding(item.name),
        withSequence(
          withTiming(1.45, { duration: 160, easing: motion.settle }),
          withTiming(1, { duration: 240, easing: motion.settle }),
        ),
      ),
    );
  }, [item.badge, item.name, reduceMotion, bounce]);
  const growStyle = useAnimatedStyle(() => ({ flexGrow: grow.get() }));
  const badgeStyle = useAnimatedStyle(() => ({ transform: [{ scale: bounce.get() }] }));
  const Icon = item.icon;
  const activeColor = tone === 'admin' ? theme.colors.adminText : theme.colors.accentText;
  const badge = item.badge ?? 0;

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
        accessibilityLabel={badge > 0 ? `${item.label}, ${badge} au panier` : item.label}
        testID={item.testID}
        style={[
          styles.item,
          item.focused ? (tone === 'admin' ? styles.activeAdmin : styles.activeAccent) : null,
        ]}>
        <View
          ref={iconRef}
          // Onglet actif avec pastille : le libellé s'écarte pour ne pas passer sous la pastille.
          style={badge > 0 && item.focused ? styles.iconWithBadge : null}
          onLayout={() =>
            iconRef.current?.measureInWindow((x, y, width, height) =>
              onIconLayout({ x, y, width, height }),
            )
          }>
          <Icon
            size={22}
            color={item.focused ? activeColor : theme.colors.textTertiary}
            strokeWidth={item.focused ? 2.3 : 2}
          />
          {badge > 0 ? (
            <Animated.View style={[styles.badge, badgeStyle]}>
              <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>
                {badge > 99 ? '99+' : badge}
              </Text>
            </Animated.View>
          ) : null}
        </View>
        {item.focused ? (
          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(motion.fast).delay(60)}>
            <Text
              variant="footnote"
              color={tone === 'admin' ? 'adminText' : 'accentText'}
              style={styles.label}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}>
              {item.label}
            </Text>
          </Animated.View>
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
  // 44 pt minimum : cible tactile, même à six onglets sur iPhone SE.
  itemWrap: { flexBasis: 0, minWidth: 44 },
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
  label: { fontSize: 12, lineHeight: 16, fontFamily: fontFamily.semibold },
  badge: {
    position: 'absolute',
    top: -7,
    right: -10,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    // Bleu foncé du dégradé : chiffre blanc ≥ 4,5:1 (contrast.test.ts).
    backgroundColor: colors.gradientTo,
    boxShadow: `0px 0px 0px 2px ${colors.surface}`,
  },
  badgeText: {
    fontFamily: fontFamily.monoBold,
    fontSize: 10,
    lineHeight: 13,
    color: colors.textOnAccent,
    fontVariant: ['tabular-nums'],
  },
  flight: { position: 'absolute', zIndex: 10 },
  iconWithBadge: { marginRight: 8 },
}));
