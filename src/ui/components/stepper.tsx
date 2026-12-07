import { Minus, Plus } from 'lucide-react-native';
import { View } from 'react-native';

import { makeStyles, useTheme } from '../theme/theme';
import { fontFamily, radius, spacing } from '../theme/tokens';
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
  /** Variante compacte (panier) : boutons 38 pt, valeur mono 17 pt. */
  compact?: boolean;
};

/**
 * Sélecteur de quantité (Atelier) : boutons ± de 42 pt (38 en compact) sur fond surface, zones
 * tactiles étendues à 50 pt, chiffre mono tabulaire 20 pt (17 en compact). Seule animation : la
 * pression.
 */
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
        hitSlop={compact ? 6 : 4}
        style={[styles.button, compact ? styles.buttonCompact : null]}>
        <Minus size={compact ? 17 : 19} color={colors.text} strokeWidth={2.2} />
      </PressableScale>
      <Text
        variant="stat"
        maxFontSizeMultiplier={1.2}
        style={[styles.value, compact ? styles.valueCompact : null]}
        accessibilityLiveRegion="polite">
        {value}
      </Text>
      <PressableScale
        onPress={() => onChange(Math.min(max, value + 1))}
        disabled={disabled || value >= max}
        accessibilityLabel={`Augmenter ${label}`}
        hitSlop={compact ? 6 : 4}
        style={[styles.button, compact ? styles.buttonCompact : null]}>
        <Plus size={compact ? 17 : 19} color={colors.text} strokeWidth={2.2} />
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  button: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: isDark ? colors.surfacePressed : colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: isDark
      ? `inset 0px 0px 0px 1px ${colors.borderStrong}`
      : `inset 0px 0px 0px 1px ${colors.borderStrong}, ${shadows.card.boxShadow}`,
  },
  rowCompact: { gap: spacing.xs + 2 },
  buttonCompact: {
    width: 38,
    height: 38,
    borderRadius: radius.md - 1,
    boxShadow: `inset 0px 0px 0px 1px ${colors.borderStrong}`,
  },
  value: {
    minWidth: 48,
    textAlign: 'center',
    fontFamily: fontFamily.monoBold,
    fontSize: 20,
    lineHeight: 26,
    fontVariant: ['tabular-nums'],
  },
  valueCompact: { minWidth: 32, fontSize: 17, lineHeight: 22 },
}));
