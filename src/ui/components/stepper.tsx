import { Minus, Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { makeStyles, useTheme } from '../theme/theme';
import { radius, spacing } from '../theme/tokens';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type StepperProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label: string;
  /** Désactivé pendant un enregistrement (évite les envois concurrents). */
  disabled?: boolean;
};

/** Sélecteur de quantité (boutons ±, zones tactiles de 44 pt). */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  label,
  disabled = false,
}: StepperProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min, max, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + 1));
        if (event.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - 1));
      }}>
      <PressableScale
        onPress={() => onChange(Math.max(min, value - 1))}
        disabled={disabled || value <= min}
        accessibilityLabel={`Diminuer ${label}`}
        style={styles.button}>
        <Minus size={20} color={colors.text} />
      </PressableScale>
      <Text variant="stat" style={styles.value} accessibilityLiveRegion="polite">
        {value}
      </Text>
      <PressableScale
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        accessibilityLabel={`Augmenter ${label}`}
        style={styles.button}>
        <Plus size={20} color={colors.text} />
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  button: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: isDark ? colors.surfacePressed : colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.card,
  },
  value: { minWidth: 72, textAlign: 'center', fontVariant: ['tabular-nums'] },
}));
