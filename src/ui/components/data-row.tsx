import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { makeStyles } from '../theme/theme';
import { spacing, type ColorToken } from '../theme/tokens';
import { Text } from './text';

export type DataRowProps = {
  label: string;
  value: ReactNode;
  /** Précision sous le libellé (« HT », « saisi le … »). */
  hint?: string;
  valueColor?: ColorToken;
  mono?: boolean;
  last?: boolean;
};

/** Ligne libellé / valeur (prix, quantités, récapitulatifs). */
export function DataRow({
  label,
  value,
  hint,
  valueColor = 'text',
  mono = false,
  last = false,
}: DataRowProps) {
  const styles = useStyles();
  return (
    <View
      style={[styles.row, last ? null : styles.separator]}
      accessible
      accessibilityLabel={typeof value === 'string' ? `${label} : ${value}` : label}>
      <View style={styles.label}>
        <Text variant="callout" color="textSecondary">
          {label}
        </Text>
        {hint ? (
          <Text variant="footnote" color="textTertiary">
            {hint}
          </Text>
        ) : null}
      </View>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text variant={mono ? 'code' : 'bodyStrong'} color={valueColor} style={styles.value}>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  separator: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  label: { flex: 1, gap: 2 },
  value: { fontVariant: ['tabular-nums'], textAlign: 'right' },
}));
