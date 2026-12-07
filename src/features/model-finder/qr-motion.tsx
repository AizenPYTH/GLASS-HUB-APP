import { useIsFocused } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { GlintPass, makeStyles, motion, radius } from '@/ui';

/**
 * Mouvement de l'écran « Modèle du client » (Atelier), uniquement transform et opacity :
 *   - en attente du scan : anneau qui pulse autour du QR et point clignotant (boucles arrêtées hors
 *     écran) ;
 *   - téléphone détecté : balayage bleu de haut en bas du QR (900 ms) ;
 *   - modèle trouvé : la carte résultat grandit (0,88 → 1) et un reflet la traverse une fois.
 * Animations réduites : rien ne bouge, les textes disent l'état (« En attente du scan », etc.).
 */
export function QrHalo({
  waiting,
  detectedKey,
  size,
  children,
}: {
  /** QR affiché, pas encore scanné : l'anneau pulse. */
  waiting: boolean;
  /** Change quand le téléphone du client est détecté : balayage unique. */
  detectedKey: string | null;
  size: number;
  children: ReactNode;
}) {
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const focused = useIsFocused();
  const ring = useSharedValue(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (!waiting || reduceMotion || !focused) {
      cancelAnimation(ring);
      ring.set(0);
      return;
    }
    ring.set(0);
    ring.set(
      withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false),
    );
    return () => cancelAnimation(ring);
  }, [waiting, reduceMotion, focused, ring]);

  useEffect(() => {
    if (!detectedKey || reduceMotion) return;
    sweep.set(0);
    sweep.set(withTiming(1, { duration: 900, easing: motion.settle }));
  }, [detectedKey, reduceMotion, sweep]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.get() === 0 ? 0 : 0.55 * (1 - ring.get()),
    transform: [{ scale: 1 + ring.get() * 0.1 }],
  }));
  const sweepStyle = useAnimatedStyle(() => {
    const t = sweep.get();
    return {
      opacity: t <= 0 || t >= 1 ? 0 : t < 0.1 ? t * 10 : t > 0.8 ? (1 - t) * 5 : 1,
      transform: [{ translateY: -24 + t * (size + 24) }],
    };
  });

  return (
    <View>
      <Animated.View pointerEvents="none" style={[styles.ring, ringStyle]} />
      {children}
      <View pointerEvents="none" style={styles.sweepClip}>
        <Animated.View style={[styles.sweep, sweepStyle]} />
      </View>
    </View>
  );
}

/** Point « en attente » : s'estompe et revient (1,2 s) tant que le QR attend le scan. */
export function WaitingDot() {
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const focused = useIsFocused();
  const fade = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion || !focused) {
      cancelAnimation(fade);
      fade.set(1);
      return;
    }
    fade.set(
      withRepeat(
        withSequence(
          withTiming(0.25, { duration: 600, easing: Easing.inOut(Easing.quad) }),
          withTiming(1, { duration: 600, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        false,
      ),
    );
    return () => cancelAnimation(fade);
  }, [reduceMotion, focused, fade]);
  const style = useAnimatedStyle(() => ({ opacity: fade.get() }));
  return <Animated.View style={[styles.dot, style]} />;
}

/** Carte résultat : apparition par agrandissement (0,88 → 1, 320 ms) puis un reflet unique. */
export function ResultPop({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(reduceMotion ? 1 : 0.88);
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  const [glint, setGlint] = useState(false);
  useEffect(() => {
    if (reduceMotion) return;
    scale.set(withTiming(1, { duration: motion.slow - 40, easing: motion.settle }));
    opacity.set(withTiming(1, { duration: motion.fast }));
    const timer = setTimeout(() => setGlint(true), motion.normal);
    return () => clearTimeout(timer);
  }, [reduceMotion, scale, opacity]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ scale: scale.get() }],
  }));
  return (
    <Animated.View style={style}>
      {children}
      {glint ? <GlintPass radius={radius.card} /> : null}
    </Animated.View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  ring: {
    position: 'absolute',
    top: -10,
    left: -10,
    right: -10,
    bottom: -10,
    borderRadius: radius.lg + 4,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  sweepClip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  sweep: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 24,
    backgroundColor: colors.focusHalo,
    borderBottomWidth: 2,
    borderBottomColor: colors.accent,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
}));
