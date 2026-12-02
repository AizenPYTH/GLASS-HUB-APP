import { StyleSheet, View } from 'react-native';

import { makeStyles } from '../theme/theme';
import { radius, spacing } from '../theme/tokens';
import { PressableScale, selectionHaptic } from './pressable-scale';
import { Text } from './text';

export type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Pastille de couleur (ex. couleur de la marque), toujours accompagnée du libellé. */
  dotColor?: string | null;
};

/** Puce de filtre (ex. sélection d'une marque). */
export function Chip({ label, selected = false, onPress, dotColor }: ChipProps) {
  const styles = useStyles();
  return (
    <PressableScale
      onPress={() => {
        selectionHaptic();
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[styles.chip, selected ? styles.selected : null]}>
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      <Text variant="subhead" color={selected ? 'textOnAccent' : 'textSecondary'}>
        {label}
      </Text>
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
  },
  chip: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 1,
    borderColor: colors.border,
  },
  selected: {
    backgroundColor: colors.accentSolid,
    borderColor: colors.accentSolid,
    ...shadows.accent,
  },
}));
