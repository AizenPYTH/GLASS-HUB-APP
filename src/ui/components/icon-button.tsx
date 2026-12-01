import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { makeStyles, useTheme } from '../theme/theme';
import { hitSlop, radius } from '../theme/tokens';
import { PressableScale } from './pressable-scale';

export type IconButtonProps = {
  icon: LucideIcon;
  /** Obligatoire : décrit l'action pour VoiceOver. */
  accessibilityLabel: string;
  onPress: () => void;
  variant?: 'plain' | 'filled' | 'accent';
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

/** Bouton pictogramme rond, zone tactile de 44 pt minimum. */
export function IconButton({
  icon: Icon,
  accessibilityLabel,
  onPress,
  variant = 'filled',
  disabled,
  testID,
  style,
}: IconButtonProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      pressedScale={0.92}
      style={[styles.base, styles[variant], style]}>
      <Icon
        size={20}
        color={variant === 'accent' ? colors.textOnAccent : colors.text}
        strokeWidth={2.1}
      />
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  base: {
    width: hitSlop,
    height: hitSlop,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plain: { backgroundColor: 'transparent' },
  filled: {
    backgroundColor: colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.border,
    ...shadows.card,
  },
  accent: { backgroundColor: colors.accent, ...shadows.accent },
}));
