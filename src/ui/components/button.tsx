import { CircleCheck, type LucideIcon } from 'lucide-react-native';
import { useEffect, useId, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { makeStyles, useTheme } from '../theme/theme';
import { fontFamily, radius, spacing, type ColorToken } from '../theme/tokens';
import { motion } from '../theme/motion';
import { GlintPass } from './glint';
import { errorHaptic, PressableScale } from './pressable-scale';
import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'admin';
type Size = 'md' | 'lg';
/** Cristal : retour d'état du bouton après une action (succès vert + coche, erreur + secousse). */
export type ButtonStatus = 'idle' | 'success' | 'error';

export type ButtonProps = {
  label: string;
  onPress?: () => void;
  /** « admin » : action d'écriture de l'espace SNOWOLF (violet). */
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** État de retour : « success » (fond vert, coche) ou « error » (liseré rouge, secousse). */
  status?: ButtonStatus;
  /** Message affiché sous le bouton à l'état « error ». */
  errorMessage?: string | null;
};

const textColor: Record<Variant, ColorToken> = {
  primary: 'textOnAccent',
  secondary: 'text',
  ghost: 'accentText',
  danger: 'danger',
  admin: 'textOnAccent',
};

/** Durée minimale visible du chargement : un succès trop rapide resterait imperceptible. */
const MIN_LOADING_MS = 420;

/**
 * Bouton du design system (« Atelier »). Principal : dégradé bleu, ombre colorée et reflet haut ;
 * pressé : échelle 0,97 sur ressort et dégradé assombri ; chargement : arc, largeur figée, visible
 * 420 ms au moins ; succès : vert en fondu (220 ms), coche et reflet unique ; désactivé : aplat
 * neutre (sans opacité) ; erreur : liseré rouge, secousse ±5 pt (260 ms), vibration, message.
 */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon: Icon,
  loading = false,
  disabled = false,
  fullWidth = true,
  accessibilityHint,
  testID,
  style,
  status = 'idle',
  errorMessage,
}: ButtonProps) {
  const theme = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [pressed, setPressed] = useState(false);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));
  const successFill = useSharedValue(status === 'success' ? 1 : 0);
  const successStyle = useAnimatedStyle(() => ({ opacity: successFill.get() }));

  // Chargement visible au moins 420 ms (mis à jour pendant le rendu, puis minuterie).
  const loadingStarted = useRef(0);
  const [previousLoading, setPreviousLoading] = useState(loading);
  const [holding, setHolding] = useState(false);
  if (loading !== previousLoading) {
    setPreviousLoading(loading);
    if (!loading) setHolding(true);
  }
  useEffect(() => {
    if (loading) loadingStarted.current = Date.now();
  }, [loading]);
  useEffect(() => {
    if (!holding) return;
    const remaining = MIN_LOADING_MS - (Date.now() - loadingStarted.current);
    const timer = setTimeout(() => setHolding(false), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [holding]);
  const showLoading = loading || holding;

  useEffect(() => {
    if (status !== 'error' || showLoading) return;
    errorHaptic();
    if (reduceMotion) return;
    shake.set(
      withSequence(
        withTiming(-5, { duration: 40 }),
        withTiming(5, { duration: 60 }),
        withTiming(-5, { duration: 60 }),
        withTiming(5, { duration: 60 }),
        withTiming(0, { duration: 40 }),
      ),
    );
  }, [status, showLoading, reduceMotion, shake]);

  const success = status === 'success' && !showLoading;
  useEffect(() => {
    successFill.set(
      withTiming(success ? 1 : 0, {
        duration: reduceMotion ? motion.instant : motion.normal,
        easing: motion.settle,
      }),
    );
  }, [success, reduceMotion, successFill]);

  const error = status === 'error' && !showLoading;
  const isDisabled = disabled || showLoading || success;
  const visuallyDisabled = disabled && !showLoading && !success;
  const filled = (variant === 'primary' || variant === 'admin') && !visuallyDisabled && !error;
  const labelToken: ColorToken = visuallyDisabled
    ? 'textTertiary'
    : error
      ? 'danger'
      : success
        ? 'textOnAccent'
        : textColor[variant];
  const color = theme.colors[labelToken];
  const [from, to] =
    variant === 'admin'
      ? [theme.colors.adminGradientFrom, theme.colors.adminGradientTo]
      : pressed
        ? [theme.colors.accent, theme.colors.gradientTo]
        : [theme.colors.gradientFrom, theme.colors.gradientTo];
  const ShownIcon = success ? CircleCheck : Icon;

  return (
    <View style={[fullWidth ? styles.fullWidth : null, styles.wrap, style]}>
      <Animated.View style={shakeStyle}>
        <PressableScale
          testID={testID}
          haptic={filled}
          onPress={onPress}
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
          disabled={isDisabled}
          dimWhenDisabled={false}
          accessibilityLabel={label}
          accessibilityHint={accessibilityHint}
          accessibilityState={{ disabled: isDisabled, busy: showLoading }}
          style={[
            styles.base,
            size === 'lg' ? styles.lg : styles.md,
            visuallyDisabled
              ? styles.disabled
              : error
                ? styles.error
                : success
                  ? styles.success
                  : styles[variant],
            pressed && filled ? styles.pressedShadow : null,
          ]}>
          {filled ? (
            <View style={styles.fill} pointerEvents="none">
              <Svg width="100%" height="100%" preserveAspectRatio="none">
                <Defs>
                  <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={from} />
                    <Stop offset="1" stopColor={to} />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
              </Svg>
            </View>
          ) : null}
          {/* Succès : dégradé vert en fondu par-dessus, puis un reflet unique. */}
          <Animated.View style={[styles.fill, successStyle]} pointerEvents="none">
            <Svg width="100%" height="100%" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id={`${gradientId}-ok`} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={theme.colors.successGradientFrom} />
                  <Stop offset="1" stopColor={theme.colors.successGradientTo} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId}-ok)`} />
            </Svg>
            {success ? <GlintPass radius={radius.button} /> : null}
          </Animated.View>
          {/* Le libellé reste en place pendant le chargement : la largeur ne saute pas. */}
          <View style={[styles.content, showLoading ? styles.hidden : null]}>
            {ShownIcon ? (
              <Animated.View
                key={success ? 'ok' : 'icon'}
                entering={
                  success
                    ? reduceMotion
                      ? FadeIn.duration(motion.instant)
                      : ZoomIn.duration(motion.normal)
                    : undefined
                }>
                <ShownIcon size={size === 'lg' ? 20 : 18} color={color} strokeWidth={2.1} />
              </Animated.View>
            ) : null}
            <Text
              variant={size === 'lg' ? 'bodyStrong' : 'subhead'}
              color={labelToken}
              style={filled || success ? styles.filledLabel : null}
              numberOfLines={1}>
              {label}
            </Text>
          </View>
          {showLoading ? (
            <View style={styles.spinner} pointerEvents="none">
              <ActivityIndicator color={filled ? theme.colors.textOnAccent : color} />
            </View>
          ) : null}
        </PressableScale>
      </Animated.View>
      {error && errorMessage ? (
        <Text variant="footnote" color="danger" align="center" accessibilityLiveRegion="polite">
          {errorMessage}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  wrap: { gap: spacing.xs + 2 },
  base: {
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  lg: { minHeight: 56 },
  md: { minHeight: 50, paddingHorizontal: spacing.lg },
  fullWidth: { alignSelf: 'stretch' },
  fill: { ...StyleSheet.absoluteFill, borderRadius: radius.button, overflow: 'hidden' },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hidden: { opacity: 0 },
  spinner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  filledLabel: { fontFamily: fontFamily.semibold },
  primary: { backgroundColor: colors.accent, ...shadows.accent },
  admin: { backgroundColor: colors.adminSolid, ...shadows.admin },
  pressedShadow: {
    boxShadow: '0px 3px 8px rgba(47, 107, 255, 0.30), inset 0px 1px 0px rgba(255, 255, 255, 0.15)',
  },
  success: {
    backgroundColor: colors.stockOk,
    boxShadow: '0px 8px 18px rgba(7, 122, 85, 0.30), inset 0px 1px 0px rgba(255, 255, 255, 0.28)',
  },
  secondary: {
    backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
    boxShadow: isDark
      ? `inset 0px 0px 0px 1px ${colors.borderStrong}`
      : `inset 0px 0px 0px 1px ${colors.borderStrong}, ${shadows.card.boxShadow}`,
  },
  ghost: { backgroundColor: 'transparent' },
  danger: {
    backgroundColor: colors.dangerSoft,
    boxShadow: `inset 0px 0px 0px 1px ${colors.dangerBorder}`,
  },
  disabled: {
    backgroundColor: colors.surfaceRaised,
    boxShadow: `inset 0px 0px 0px 1px ${colors.hairline}`,
  },
  error: {
    backgroundColor: colors.dangerSoft,
    boxShadow: `inset 0px 0px 0px 1.5px ${colors.danger}`,
  },
}));
