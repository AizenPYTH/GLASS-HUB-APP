import { Minus, Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '../theme/tokens';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type StepperProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  label: string;
};

/** Sélecteur de quantité (boutons ±, zones tactiles de 44 pt). */
export function Stepper({ value, onChange, min = 0, max = 999, label }: StepperProps) {
  return (
    <View style={styles.row} accessibilityLabel={`${label} : ${value}`}>
      <PressableScale
        onPress={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        accessibilityLabel={`Diminuer ${label}`}
        style={styles.button}>
        <Minus size={20} color={colors.text} />
      </PressableScale>
      <Text variant="title1" style={styles.value} accessibilityLiveRegion="polite">
        {value}
      </Text>
      <PressableScale
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        accessibilityLabel={`Augmenter ${label}`}
        style={styles.button}>
        <Plus size={20} color={colors.text} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  button: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfacePressed,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { minWidth: 64, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
