import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing, type ColorToken } from '../theme/tokens';
import { Text } from './text';

export type StatTileProps = {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
  caption?: string;
};

const toneColor: Record<NonNullable<StatTileProps['tone']>, ColorToken> = {
  default: 'text',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
};

/** Indicateur chiffré (stock, ruptures, ventes…). */
export function StatTile({ label, value, tone = 'default', caption }: StatTileProps) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label} : ${value}`}>
      <Text variant="caption" color="textTertiary" numberOfLines={1}>
        {label}
      </Text>
      <Text variant="title1" color={toneColor[tone]} style={styles.value}>
        {value}
      </Text>
      {caption ? (
        <Text variant="footnote" color="textSecondary" numberOfLines={2}>
          {caption}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 140,
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  value: { fontVariant: ['tabular-nums'] },
});
