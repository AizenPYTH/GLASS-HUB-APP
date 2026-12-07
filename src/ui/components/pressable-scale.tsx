import * as Haptics from 'expo-haptics';
import {
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '../theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Retour haptique léger au toucher (iOS/Android). */
  haptic?: boolean;
  /** Échelle appliquée pendant l'appui (0,97 par défaut). */
  pressedScale?: number;
  /** Atténuer (opacité 0,45) à l'état désactivé ; le bouton Cristal a son propre style. */
  dimWhenDisabled?: boolean;
};

/** Retour haptique léger (sans effet sur le web). */
export function lightHaptic() {
  if (Platform.OS !== 'web') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

/** Retour haptique de sélection (onglet, case du présentoir). */
/** Vibration de réussite (vente enregistrée…). */
export function successHaptic() {
  if (Platform.OS !== 'web')
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

export function selectionHaptic() {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
}

/** Vibration d'échec (vente refusée…). */
export function errorHaptic() {
  if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}

/**
 * Zone pressable avec une légère réduction d'échelle (0,97 ; 0,94 pour les petites cibles) :
 * appui en 90 ms, relâchement sur ressort « Atelier » (raideur 420, amortissement 32) — animation
 * discrète et cohérente dans toute l'application, supprimée si « Réduire les animations » est activé.
 */
export function PressableScale({
  style,
  haptic = false,
  pressedScale = 0.97,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  dimWhenDisabled = true,
  ...rest
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      disabled={disabled}
      {...rest}
      onPressIn={(event) => {
        if (!reduceMotion) scale.set(withTiming(pressedScale, { duration: motion.instant }));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scale.set(reduceMotion ? 1 : withSpring(1, motion.spring));
        onPressOut?.(event);
      }}
      onPress={(event) => {
        if (haptic) lightHaptic();
        onPress?.(event);
      }}
      style={[style, animatedStyle, disabled && dimWhenDisabled ? { opacity: 0.45 } : null]}
    />
  );
}
