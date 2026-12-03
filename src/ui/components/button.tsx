import { CircleCheck, type LucideIcon } from 'lucide-react-native';
import { useEffect, useId, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { makeStyles, useTheme } from '../theme/theme';
import { radius, spacing, type ColorToken } from '../theme/tokens';
import { PressableScale } from './pressable-scale';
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

/**
 * Bouton du design system « Cristal ». Principal : dégradé bleu, ombre colorée et reflet haut ;
 * pressé : échelle 0,97 et dégradé assombri ; chargement : arc, largeur figée ; succès : vert et
 * coche ; désactivé : aplat neutre (sans opacité) ; erreur : liseré rouge, secousse, message.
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

  useEffect(() => {
    if (status !== 'error' || reduceMotion) return;
    shake.set(
      withSequence(
        withTiming(-4, { duration: 40 }),
        withTiming(4, { duration: 60 }),
        withTiming(-4, { duration: 60 }),
        withTiming(4, { duration: 50 }),
        withTiming(0, { duration: 30 }),
      ),
    );
  }, [status, reduceMotion, shake]);

  const success = status === 'success';
  const error = status === 'error';
  const isDisabled = disabled || loading || success;
  const visuallyDisabled = disabled && !loading && !success;
  const filled = (variant === 'primary' || variant === 'admin') && !visuallyDisabled && !error;
  const labelToken: ColorToken = visuallyDisabled
    ? 'textTertiary'
    : error
      ? 'danger'
      : success
        ? 'textOnAccent'
        : textColor[variant];
  const color = theme.colors[labelToken];
  const [from, to] = success
    ? ['#0E9A6C', '#077A55']
    : variant === 'admin'
      ? [theme.colors.adminGradientFrom, theme.colors.adminGradientTo]
      : pressed
        ? ['#2F6BFF', '#1F4FD0']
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
          accessibilityState={{ disabled: isDisabled, busy: loading }}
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
          {filled || success ? (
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
          {/* Le libellé reste en place pendant le chargement : la largeur ne saute pas. */}
          <View style={[styles.content, loading ? styles.hidden : null]}>
            {ShownIcon ? (
              <ShownIcon size={size === 'lg' ? 20 : 18} color={color} strokeWidth={2.1} />
            ) : null}
            <Text
              variant={size === 'lg' ? 'bodyStrong' : 'subhead'}
              color={labelToken}
              style={filled || success ? styles.filledLabel : null}
              numberOfLines={1}>
              {label}
            </Text>
          </View>
          {loading ? (
            <View style={styles.spinner} pointerEvents="none">
              <ActivityIndicator color={filled ? '#FFFFFF' : color} />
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
  filledLabel: { fontFamily: 'Inter_600SemiBold' },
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
