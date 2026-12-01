import { useWindowDimensions, View } from 'react-native';

import {
  PressableScale,
  Text,
  fontFamily,
  makeStyles,
  radius,
  screenPadding,
  selectionHaptic,
  spacing,
  useTheme,
} from '@/ui';

import type { PlanSlot, StockLine } from './api';
import { getStockStatus, stockStatusTone } from './stock-status';

/**
 * Plan visuel du présentoir : une tuile par case, colorée selon le niveau de stock
 * (vert disponible, orange faible, rouge rupture). Le nombre de colonnes vient du plan en base.
 */
export function DisplayMap({
  slots,
  lines,
  columns,
  selectedSlot,
  onSelect,
}: {
  slots: PlanSlot[];
  lines: StockLine[];
  columns: number;
  selectedSlot: number | null;
  onSelect: (slot: PlanSlot) => void;
}) {
  const theme = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const gap = columns > 6 ? spacing.xs : spacing.sm;
  const available = Math.min(width, 640) - screenPadding * 2;
  const tileWidth = Math.floor((available - gap * (columns - 1)) / columns);
  const tileHeight = Math.min(Math.round(tileWidth * 0.82), 84);
  const byProduct = new Map(lines.map((line) => [line.productId, line]));

  return (
    <View style={[styles.grid, { gap }]} accessibilityLabel="Plan du présentoir">
      {slots.map((slot) => {
        const line = slot.product_id ? byProduct.get(slot.product_id) : undefined;
        const status = line ? getStockStatus(line.quantity, line.alertThreshold) : null;
        const tone = status ? theme.tones[stockStatusTone[status]] : null;
        const selected = selectedSlot === slot.slot_number;
        const label = line
          ? `Case ${slot.slot_number}, ${line.code ?? 'référence'}, quantité ${line.quantity}`
          : `Case ${slot.slot_number}, ${slot.needs_review ? 'à confirmer' : 'vide'}`;
        return (
          <PressableScale
            key={slot.slot_number}
            onPress={() => {
              selectionHaptic();
              onSelect(slot);
            }}
            pressedScale={0.94}
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            testID={`slot-${slot.slot_number}`}
            style={[
              styles.tile,
              { width: tileWidth, height: tileHeight },
              tone ? { borderColor: tone.border, backgroundColor: tone.soft } : styles.empty,
              selected ? styles.selected : null,
            ]}>
            <Text style={styles.code} numberOfLines={1}>
              {line?.code ?? String(slot.slot_number).padStart(2, '0')}
            </Text>
            <Text
              variant="code"
              color={tone ? tone.foreground : 'textTertiary'}
              style={styles.quantity}>
              {line ? line.quantity : slot.needs_review ? '?' : '—'}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: {
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  empty: {
    borderColor: colors.borderStrong,
    borderStyle: 'dashed',
    backgroundColor: colors.surface,
  },
  selected: {
    borderColor: colors.accent,
    borderWidth: 2,
    backgroundColor: colors.accentSurface,
    boxShadow: `0px 0px 0px 3px ${colors.accentSoft}`,
  },
  code: {
    fontFamily: fontFamily.mono,
    fontSize: 11,
    lineHeight: 14,
    color: colors.textSecondary,
    letterSpacing: 0.3,
  },
  quantity: { fontSize: 20, lineHeight: 24 },
}));
