import { ChevronsLeftRight } from 'lucide-react-native';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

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
import { cellIdentity } from './cell-identity';
import { physicalLayoutFor, type PhysicalCell } from './physical-layout';
import { getStockStatus, stockStatusTone } from './stock-status';

/** Élément choisi sur le plan : une case reliée à une référence, ou un emplacement particulier. */
export type MapSelection =
  | { kind: 'slot'; slot: PlanSlot }
  | { kind: 'unnumbered'; label: string }
  | { kind: 'unlisted'; label: string };

export function selectionKey(selection: MapSelection | null): string | null {
  if (!selection) return null;
  return selection.kind === 'slot'
    ? `slot-${selection.slot.slot_number}`
    : `${selection.kind}-${selection.label}`;
}

type DisplayMapProps = {
  /** Code du plan (ex. « GH76-V1 ») : choisit la disposition physique réelle si elle est connue. */
  layoutCode: string | null;
  slots: PlanSlot[];
  lines: StockLine[];
  /** Nombre de colonnes enregistré en base (utilisé seulement sans disposition physique). */
  columns: number;
  selectedKey: string | null;
  onSelect: (selection: MapSelection) => void;
};

const TILE_WIDTH = 80;
const TILE_HEIGHT = 118;
const GAP = 6;

/**
 * Plan visuel du présentoir, conforme au présentoir réel : 17 emplacements × 5 rangées, à faire
 * défiler horizontalement. Chaque case est colorée selon le niveau de stock (vert disponible,
 * orange faible, rouge rupture) et porte l'étiquette imprimée sur le présentoir.
 */
export function DisplayMap(props: DisplayMapProps) {
  const physical = physicalLayoutFor(props.layoutCode);
  return physical ? <PhysicalMap {...props} rows={physical.rows} /> : <SimpleGrid {...props} />;
}

function PhysicalMap({
  rows,
  slots,
  lines,
  selectedKey,
  onSelect,
}: DisplayMapProps & { rows: PhysicalCell[][] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const bySlot = new Map(slots.map((slot) => [slot.slot_number, slot]));
  const byProduct = new Map(lines.map((line) => [line.productId, line]));
  const columns = rows[0]?.length ?? 17;

  return (
    <View style={styles.wrap}>
      <View style={styles.hint}>
        <ChevronsLeftRight size={14} color={colors.textTertiary} />
        <Text variant="footnote" color="textTertiary">
          {`${columns} cases × ${rows.length} rangées · faites glisser`}
        </Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator
        contentContainerStyle={styles.scroll}
        accessibilityLabel="Plan du présentoir">
        <View style={styles.frame}>
          {rows.map((cells, rowIndex) => (
            <View
              key={rowIndex}
              style={styles.row}
              accessibilityLabel={rowIndex === 0 ? 'Rangée 1, iPhone' : `Rangée ${rowIndex + 1}`}>
              {cells.map((cell, columnIndex) => (
                <Tile
                  key={`${rowIndex}-${columnIndex}`}
                  cell={cell}
                  slot={cell.kind === 'slot' ? bySlot.get(cell.slotNumber) : undefined}
                  byProduct={byProduct}
                  iphoneRow={rowIndex === 0}
                  selectedKey={selectedKey}
                  onSelect={onSelect}
                />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function Tile({
  cell,
  slot,
  byProduct,
  iphoneRow,
  selectedKey,
  onSelect,
}: {
  cell: PhysicalCell;
  slot: PlanSlot | undefined;
  byProduct: Map<string, StockLine>;
  iphoneRow: boolean;
  selectedKey: string | null;
  onSelect: (selection: MapSelection) => void;
}) {
  const theme = useTheme();
  const styles = useStyles();

  if (cell.kind === 'empty') {
    return (
      <View
        style={[styles.tile, styles.empty]}
        accessible
        accessibilityLabel={cell.label ? `Emplacement ${cell.label}, vide` : 'Emplacement vide'}>
        <View style={styles.body}>
          <Text variant="footnote" color="textTertiary">
            vide
          </Text>
        </View>
        <View style={[styles.strip, styles.stripMuted]}>
          <Text style={styles.stripText} numberOfLines={3}>
            {cell.label ?? '—'}
          </Text>
        </View>
      </View>
    );
  }

  if (cell.kind !== 'slot') {
    const selection: MapSelection = { kind: cell.kind, label: cell.label };
    const selected = selectedKey === selectionKey(selection);
    return (
      <PressableScale
        onPress={() => {
          selectionHaptic();
          onSelect(selection);
        }}
        pressedScale={0.94}
        accessibilityLabel={`${cell.label}, Apple, stock non suivi`}
        accessibilityState={{ selected }}
        testID={`cell-${cell.label}`}
        style={[styles.tile, styles.neutral, selected ? styles.selected : null]}>
        <View style={styles.body}>
          <Text style={styles.brand} numberOfLines={1}>
            Apple
          </Text>
          <Text variant="code" color="textTertiary" style={styles.quantity}>
            —
          </Text>
          <Text style={styles.name} numberOfLines={1}>
            {cell.kind === 'unnumbered' ? 'Sans n°' : 'Hors cat.'}
          </Text>
        </View>
        <View style={styles.strip}>
          <Text style={styles.stripText} numberOfLines={3}>
            {cell.label}
          </Text>
        </View>
      </PressableScale>
    );
  }

  const line = slot?.product_id ? byProduct.get(slot.product_id) : undefined;
  const status = line ? getStockStatus(line.quantity, line.alertThreshold) : null;
  const tone = status ? theme.tones[stockStatusTone[status]] : null;
  const selected = selectedKey === `slot-${cell.slotNumber}`;
  const identity = cellIdentity(line?.mainModel, { iphoneRow });
  const label = [
    cell.label,
    identity.brand,
    identity.name,
    line ? `quantité ${line.quantity}` : 'à confirmer',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <PressableScale
      onPress={() => {
        if (!slot) return;
        selectionHaptic();
        onSelect({ kind: 'slot', slot });
      }}
      pressedScale={0.94}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      testID={`slot-${cell.slotNumber}`}
      style={[
        styles.tile,
        tone ? { borderColor: tone.border, backgroundColor: tone.soft } : styles.neutral,
        selected ? styles.selected : null,
      ]}>
      <View style={styles.body}>
        <Text style={styles.brand} numberOfLines={1}>
          {identity.brand ?? ' '}
        </Text>
        <Text
          variant="code"
          color={tone ? tone.foreground : 'textTertiary'}
          style={styles.quantity}
          testID={`qty-${cell.slotNumber}`}>
          {line ? line.quantity : '?'}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {identity.name ?? ' '}
        </Text>
      </View>
      <View style={styles.strip}>
        <Text style={styles.stripText} numberOfLines={3}>
          {cell.label}
        </Text>
      </View>
    </PressableScale>
  );
}

/** Grille simple (plan sans disposition physique connue) : ordre des cases, colonnes de la base. */
function SimpleGrid({ slots, lines, columns, selectedKey, onSelect }: DisplayMapProps) {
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
      {slots
        .filter((slot) => slot.product_id)
        .map((slot) => {
          const line = slot.product_id ? byProduct.get(slot.product_id) : undefined;
          const status = line ? getStockStatus(line.quantity, line.alertThreshold) : null;
          const tone = status ? theme.tones[stockStatusTone[status]] : null;
          const selected = selectedKey === `slot-${slot.slot_number}`;
          return (
            <PressableScale
              key={slot.slot_number}
              onPress={() => {
                selectionHaptic();
                onSelect({ kind: 'slot', slot });
              }}
              pressedScale={0.94}
              accessibilityLabel={`Case ${slot.slot_number}, ${line?.code ?? 'référence'}, quantité ${line?.quantity ?? '?'}`}
              accessibilityState={{ selected }}
              testID={`slot-${slot.slot_number}`}
              style={[
                styles.simpleTile,
                { width: tileWidth, height: tileHeight },
                tone ? { borderColor: tone.border, backgroundColor: tone.soft } : styles.neutral,
                selected ? styles.selected : null,
              ]}>
              <Text style={styles.code} numberOfLines={1}>
                {line?.code ?? String(slot.slot_number).padStart(2, '0')}
              </Text>
              <Text
                variant="code"
                color={tone ? tone.foreground : 'textTertiary'}
                style={styles.quantity}>
                {line ? line.quantity : '?'}
              </Text>
            </PressableScale>
          );
        })}
    </View>
  );
}

const useStyles = makeStyles(({ colors, isDark }) => ({
  wrap: { gap: spacing.sm, marginHorizontal: -screenPadding },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: screenPadding,
  },
  scroll: { paddingHorizontal: screenPadding, paddingBottom: spacing.sm },
  frame: {
    gap: GAP + 4,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: isDark ? colors.surface : colors.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  row: { flexDirection: 'row', gap: GAP },
  tile: {
    width: TILE_WIDTH,
    height: TILE_HEIGHT,
    borderRadius: radius.md - 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  body: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 5,
    paddingBottom: 3,
    paddingHorizontal: 3,
  },
  brand: {
    fontFamily: fontFamily.semibold,
    fontSize: 10,
    lineHeight: 13,
    color: colors.textSecondary,
  },
  name: {
    fontFamily: fontFamily.medium,
    fontSize: 10,
    lineHeight: 12,
    textAlign: 'center',
    color: colors.text,
  },
  simpleTile: {
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  neutral: { borderColor: colors.borderStrong, backgroundColor: colors.surface },
  empty: {
    borderColor: colors.borderStrong,
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  selected: {
    borderColor: colors.accent,
    borderWidth: 2,
    backgroundColor: colors.accentSurface,
    boxShadow: `0px 0px 0px 3px ${colors.accentSoft}`,
  },
  code: {
    fontFamily: fontFamily.mono,
    fontSize: 10,
    lineHeight: 13,
    color: colors.textSecondary,
    letterSpacing: 0.2,
  },
  quantity: { fontSize: 22, lineHeight: 26 },
  /** Bandeau d'étiquette, comme la bande jaune imprimée sous les cases du présentoir. */
  strip: {
    alignSelf: 'stretch',
    minHeight: 24,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: isDark ? 'rgba(245, 197, 24, 0.22)' : '#F7D84A',
  },
  stripMuted: { backgroundColor: isDark ? 'rgba(245, 197, 24, 0.10)' : 'rgba(247, 216, 74, 0.45)' },
  stripText: {
    fontFamily: fontFamily.mono,
    fontSize: 8.5,
    lineHeight: 10,
    textAlign: 'center',
    color: isDark ? '#F4E3A1' : '#3B2F00',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
}));
