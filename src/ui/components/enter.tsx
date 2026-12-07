import { useEffect } from 'react';
import type { ViewProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '../theme/motion';

/** Au-delà, les éléments d'une longue liste apparaissent ensemble (pas d'attente perceptible). */
const MAX_STAGGERED = 10;

export type EnterProps = ViewProps & {
  /** Rang dans une liste en cascade (décalage de 30 ms par rang). */
  index?: number;
  /** Durée de l'entrée (220 ms par défaut ; 280 ms pour les résultats de recherche). */
  duration?: number;
  /** Rang au-delà duquel les éléments apparaissent ensemble (10 par défaut). */
  maxStagger?: number;
};

/**
 * Entrée d'un bloc d'écran : fondu + montée de 8 pt en 220 ms (courbe « posée »), décalée de 30 ms
 * par rang pour les listes en cascade ; aucune animation si « Réduire les animations » est activé.
 *
 * Implémentée par un style animé (et non par les animations de mise en page `entering`) : le bloc
 * reste dans le flux de mise en page pendant l'animation, de façon identique sur iPhone et sur le
 * web.
 */
export function Enter({
  index = 0,
  duration = motion.normal,
  maxStagger = MAX_STAGGERED,
  style,
  children,
  ...rest
}: EnterProps) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) return;
    progress.set(
      withDelay(
        Math.min(index, maxStagger) * motion.stagger,
        withTiming(1, { duration, easing: motion.settle }),
      ),
    );
  }, [progress, index, maxStagger, duration, reduceMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 8 }],
  }));

  return (
    <Animated.View {...rest} style={[style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}
