import { StyleSheet } from 'react-native';

import { makeStyles } from '../theme/theme';
import { radius, spacing } from '../theme/tokens';
import { PressableScale, selectionHaptic } from './pressable-scale';
import { Text } from './text';

export type ChipProps = { label: string; selected?: boolean; onPress?: () => void };

/** Puce de filtre (ex. sélection d'une marque). */
export function Chip({ label, selected = false, onPress }: ChipProps) {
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
      <Text variant="subhead" color={selected ? 'textOnAccent' : 'textSecondary'}>
        {label}
      </Text>
    </PressableScale>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  chip: {
    minHeight: 38,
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
