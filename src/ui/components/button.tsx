import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing, type ColorToken } from '../theme/tokens';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'lg';

export type ButtonProps = {
  label: string;
  onPress?: () => void;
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

const variantStyles: Record<Variant, { background: string; border: string; text: ColorToken }> = {
  primary: { background: colors.accent, border: colors.accent, text: 'textOnAccent' },
  secondary: { background: colors.surfaceRaised, border: colors.borderStrong, text: 'text' },
  ghost: { background: 'transparent', border: 'transparent', text: 'accentText' },
  danger: { background: colors.dangerSoft, border: colors.dangerBorder, text: 'danger' },
};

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
  const palette = variantStyles[variant];
  const isDisabled = disabled || loading;

  return (
    <PressableScale
      testID={testID}
      haptic={variant === 'primary'}
      onPress={onPress}
      disabled={isDisabled}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        styles.base,
        size === 'lg' ? styles.lg : styles.md,
        { backgroundColor: palette.background, borderColor: palette.border },
        fullWidth ? styles.fullWidth : null,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={colors[palette.text]} />
      ) : (
        <View style={styles.content}>
          {Icon ? (
            <Icon size={size === 'lg' ? 20 : 18} color={colors[palette.text]} strokeWidth={2} />
          ) : null}
          <Text variant={size === 'lg' ? 'bodyStrong' : 'subhead'} color={palette.text}>
            {label}
          </Text>
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  lg: { minHeight: 52 },
  md: { minHeight: 44 },
  fullWidth: { alignSelf: 'stretch' },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
