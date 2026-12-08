import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '../theme/theme';
import { motion } from '../theme/motion';

/**
 * Reflet « Atelier » : bande diagonale (−18°, blanc à 10 %) reprise du logo, qui traverse son parent.
 *   - `GlintPass` : un passage unique (600 ms) — vente réussie, case localisée, modèle QR trouvé ;
 *   - `GlintLoop` : passage lent répété (5 s) — Ardoise de l'Accueil, en pause hors écran.
 * Purement décoratif (aucune information), uniquement translateX ; rien si « Réduire les
 * animations » est activé. Le parent doit avoir `overflow: 'hidden'` pour rogner la bande.
 */
export function GlintPass({ radius = 0, duration = 600 }: { radius?: number; duration?: number }) {
  return <GlintBand radius={radius} duration={duration} repeat={false} paused={false} />;
}

export function GlintLoop({ paused = false, radius = 0 }: { paused?: boolean; radius?: number }) {
  return <GlintBand radius={radius} duration={5000} repeat paused={paused} />;
}

/** Site : faux quand l'onglet du navigateur est masqué (le reflet en boucle se met en pause). */
function usePageVisible() {
  const [visible, setVisible] = useState(
    () => Platform.OS !== 'web' || typeof document === 'undefined' || !document.hidden,
  );
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return visible;
}

function GlintBand({
  radius,
  duration,
  repeat,
  paused,
}: {
  radius: number;
  duration: number;
  repeat: boolean;
  paused: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const pageVisible = usePageVisible();
  const { colors } = useTheme();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const progress = useSharedValue(0);
  const band = Math.max(14, box.width * 0.3);

  useEffect(() => {
    if (reduceMotion || paused || (repeat && !pageVisible) || box.width === 0) {
      cancelAnimation(progress);
      return;
    }
    progress.set(0);
    // Passage lent : 2,6 s de traversée puis repos, pour un cycle de 5 s.
    progress.set(
      repeat
        ? withRepeat(
            withDelay(
              duration * 0.48,
              withTiming(1, { duration: duration * 0.52, easing: Easing.inOut(Easing.quad) }),
            ),
            -1,
            false,
          )
        : withTiming(1, { duration, easing: motion.settle }),
    );
    return () => cancelAnimation(progress);
  }, [reduceMotion, paused, pageVisible, box.width, duration, repeat, progress]);

  const bandStyle = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      // −130 % → 330 % de la largeur de la bande.
      opacity: t <= 0 || t >= 1 ? 0 : 1,
      transform: [{ translateX: band * (-1.3 + 4.6 * t) }, { rotate: '-18deg' }],
    };
  });

  if (reduceMotion) return null;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: radius }]}
      onLayout={(event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        if (width !== box.width || height !== box.height) setBox({ width, height });
      }}>
      {box.width > 0 ? (
        <Animated.View
          style={[
            styles.band,
            {
              width: band,
              top: -box.height * 0.3,
              height: box.height * 1.6,
              backgroundColor: colors.glint,
            },
            bandStyle,
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  band: { position: 'absolute', left: 0 },
});
