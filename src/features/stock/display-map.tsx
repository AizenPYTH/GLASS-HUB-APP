import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { PressableScale, Text, colors, radius, screenPadding, spacing } from '@/ui';

import type { StockLine } from './api';
import { getStockStatus, type StockStatus } from './stock-status';

type Slot = { slot_number: number; label: string; product_id: string | null; needs_review: boolean };

const statusStyles: Record<StockStatus | 'empty', { border: string; background: string; text: string }> = {
  ok: { border: 'rgba(34, 195, 142, 0.45)', background: 'rgba(34, 195, 142, 0.08)', text: colors.success },
  low: { border: 'rgba(245, 165, 36, 0.55)', background: 'rgba(245, 165, 36, 0.1)', text: colors.warning },
  out: { border: 'rgba(255, 77, 94, 0.55)', background: 'rgba(255, 77, 94, 0.1)', text: colors.danger },
  unknown: { border: colors.border, background: colors.surface, text: colors.textSecondary },
  empty: { border: colors.border, background: 'transparent', text: colors.textTertiary },
};

const COLUMNS = 6;

/** Plan visuel du présentoir : une tuile par case, colorée selon le niveau de stock. */
export function DisplayMap({
  slots,
  lines,
  onSelect,
}: {
  slots: Slot[];
  lines: StockLine[];
  onSelect: (productId: string) => void;
}) {
  const { width } = useWindowDimensions();
  const gap = spacing.sm;
  const tileSize = Math.floor((Math.min(width, 600) - screenPadding * 2 - gap * (COLUMNS - 1)) / COLUMNS);
  const byProduct = new Map(lines.map((line) => [line.productId, line]));

  return (
    <View style={[styles.grid, { gap }]} accessibilityLabel="Plan du présentoir">
      {slots.map((slot) => {
        const line = slot.product_id ? byProduct.get(slot.product_id) : undefined;
        const status = line ? getStockStatus(line.quantity, line.alertThreshold) : 'empty';
        const palette = statusStyles[status];
        const label = line
          ? `Case ${slot.slot_number}, ${line.code ?? ''}, quantité ${line.quantity}`
          : `Case ${slot.slot_number}, vide`;
        return (
          <PressableScale
            key={slot.slot_number}
            disabled={!line}
            onPress={() => line && onSelect(line.productId)}
            accessibilityLabel={label}
            style={[
              styles.tile,
              {
                width: tileSize,
                height: tileSize,
                borderColor: palette.border,
                backgroundColor: palette.background,
                borderStyle: line ? 'solid' : 'dashed',
              },
              !line ? styles.emptyTile : null,
            ]}>
            <Text variant="caption" color="textTertiary" style={styles.slot}>
              {String(slot.slot_number).padStart(2, '0')}
            </Text>
            <Text variant="title3" style={[styles.quantity, { color: palette.text }]}>
              {line ? line.quantity : '—'}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: {
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  emptyTile: { opacity: 0.6 },
  slot: { fontSize: 10, lineHeight: 12, letterSpacing: 0.4 },
  quantity: { fontVariant: ['tabular-nums'] },
});
