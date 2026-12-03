import { Minus, Plus } from 'lucide-react-native';
import { View } from 'react-native';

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
  /** Variante compacte (panier) : boutons 40 pt, valeur mono 20 pt. */
  compact?: boolean;
};

/** Sélecteur de quantité (boutons ±, zones tactiles de 44 pt). */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  label,
  disabled = false,
  compact = false,
}: StepperProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View
      style={[styles.row, compact ? styles.rowCompact : null]}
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
        hitSlop={compact ? 4 : undefined}
        style={[styles.button, compact ? styles.buttonCompact : null]}>
        <Minus size={compact ? 17 : 20} color={colors.text} />
      </PressableScale>
      <Text
        variant="stat"
        style={[styles.value, compact ? styles.valueCompact : null]}
        accessibilityLiveRegion="polite">
        {value}
      </Text>
      <PressableScale
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        accessibilityLabel={`Augmenter ${label}`}
        hitSlop={compact ? 4 : undefined}
        style={[styles.button, compact ? styles.buttonCompact : null]}>
        <Plus size={compact ? 17 : 20} color={colors.text} />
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
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: isDark
      ? `inset 0px 0px 0px 1px ${colors.borderStrong}`
      : `inset 0px 0px 0px 1px ${colors.borderStrong}, ${shadows.card.boxShadow}`,
  },
  rowCompact: { gap: spacing.xs + 2 },
  buttonCompact: { width: 40, height: 40, borderRadius: 13, boxShadow: `inset 0px 0px 0px 1px ${colors.borderStrong}` },
  value: { minWidth: 72, textAlign: 'center', fontSize: 34, lineHeight: 40, fontVariant: ['tabular-nums'] },
  valueCompact: { minWidth: 34, fontSize: 20, lineHeight: 26 },
}));
