import type { LucideIcon } from 'lucide-react-native';
import { useId } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { makeStyles, useTheme } from '../theme/theme';
import { radius, spacing, type ColorToken } from '../theme/tokens';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'admin';
type Size = 'md' | 'lg';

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
};

const textColor: Record<Variant, ColorToken> = {
  primary: 'textOnAccent',
  secondary: 'text',
  ghost: 'accentText',
  danger: 'danger',
  admin: 'textOnAccent',
};

/**
 * Bouton du design system. Le bouton principal porte un dégradé bleu électrique et une ombre
 * colorée ; le contraste du libellé blanc reste ≥ 4,5:1 sur toute la hauteur du dégradé.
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
}: ButtonProps) {
  const theme = useTheme();
  const styles = useStyles();
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const isDisabled = disabled || loading;
  const color = theme.colors[textColor[variant]];
  const filled = variant === 'primary' || variant === 'admin';

  return (
    <PressableScale
      testID={testID}
      haptic={filled}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        styles.base,
        size === 'lg' ? styles.lg : styles.md,
        styles[variant],
        fullWidth ? styles.fullWidth : null,
        style,
      ]}>
      {filled ? (
        <View style={styles.fill} pointerEvents="none">
          <Svg width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <Stop
                  offset="0"
                  stopColor={
                    variant === 'admin' ? theme.colors.adminGradientFrom : theme.colors.gradientFrom
                  }
                />
                <Stop
                  offset="1"
                  stopColor={
                    variant === 'admin' ? theme.colors.adminGradientTo : theme.colors.gradientTo
                  }
                />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
          </Svg>
        </View>
      ) : null}
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <View style={styles.content}>
          {Icon ? <Icon size={size === 'lg' ? 20 : 18} color={color} strokeWidth={2.1} /> : null}
          <Text
            variant={size === 'lg' ? 'bodyStrong' : 'subhead'}
            color={textColor[variant]}
            style={filled ? styles.filledLabel : null}
            numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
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
  filledLabel: { fontFamily: 'Inter_600SemiBold' },
  primary: { backgroundColor: colors.accent, ...shadows.accent },
  admin: { backgroundColor: colors.adminSolid, ...shadows.admin },
  secondary: {
    backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 1,
    borderColor: colors.borderStrong,
    ...shadows.card,
  },
  ghost: { backgroundColor: 'transparent' },
  danger: {
    backgroundColor: colors.dangerSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.dangerBorder,
  },
}));
