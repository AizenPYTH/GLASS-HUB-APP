import { useEffect, useRef, type ReactNode } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ScrollView, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';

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

/** Niveau de zoom du plan : « fit » montre les 85 emplacements d'un coup d'œil. */
export type MapZoom = 'fit' | 'medium' | 'large';

type DisplayMapProps = {
  /** Code du plan (ex. « GH76-V1 ») : choisit la disposition physique réelle si elle est connue. */
  layoutCode: string | null;
  slots: PlanSlot[];
  lines: StockLine[];
  /** Nombre de colonnes enregistré en base (utilisé seulement sans disposition physique). */
  columns: number;
  selectedKey: string | null;
  onSelect: (selection: MapSelection) => void;
  zoom?: MapZoom;
  /** Pincement à deux doigts : un cran de zoom en plus ou en moins. */
  onZoomStep?: (direction: 1 | -1) => void;
};

const GAP = 3;
/**
 * Couleurs du plan, comme le meuble : cadre sombre, cases pleines (chiffres blancs, contraste ≥ 4,5),
 * bande jaune des étiquettes. Identiques en thème clair et sombre.
 */
const PLAN = {
  frame: '#16181D',
  frameBorder: '#2A2E37',
  rowLabel: '#9AA0AB',
  ok: '#077A55',
  low: '#975800',
  out: '#C42638',
  neutral: '#2C3039',
  emptyBorder: '#3A3F4A',
  strip: '#F7D84A',
  stripText: '#3B2F00',
} as const;
const fillFor = (status: ReturnType<typeof getStockStatus> | null) =>
  status === 'ok'
    ? PLAN.ok
    : status === 'low'
      ? PLAN.low
      : status === 'out'
        ? PLAN.out
        : PLAN.neutral;
const FRAME_PADDING = 8;
const ROW_LABEL = 14;

/** Taille des cases selon le zoom ; en « fit », tout le présentoir tient dans la largeur. */
function tileSize(zoom: MapZoom, windowWidth: number, columns: number) {
  if (zoom === 'large') return { width: 80, height: 118 };
  if (zoom === 'medium') return { width: 48, height: 60 };
  const available =
    Math.min(windowWidth, 700) -
    screenPadding * 2 -
    FRAME_PADDING * 2 -
    ROW_LABEL -
    GAP * (columns - 1);
  const width = Math.max(14, Math.floor(available / columns));
  return { width, height: Math.round(width * 1.35) };
}

/**
 * Plan visuel du présentoir, conforme au présentoir réel : 17 emplacements × 5 rangées. Par défaut,
 * tout le présentoir est visible ; « Zoom » et « Détail » agrandissent les cases et centrent la vue
 * sur la case choisie. Couleurs : vert disponible, orange faible, rouge vide.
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
  zoom = 'fit',
  onZoomStep,
}: DisplayMapProps & { rows: PhysicalCell[][] }) {
  const styles = useStyles();
  const { width: windowWidth } = useWindowDimensions();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const bySlot = new Map(slots.map((slot) => [slot.slot_number, slot]));
  const byProduct = new Map(lines.map((line) => [line.productId, line]));
  const columns = rows[0]?.length ?? 17;
  const size = tileSize(zoom, windowWidth, columns);

  // Colonne de la case choisie : la vue zoomée se centre dessus (jamais besoin de la chercher).
  let selectedColumn = -1;
  rows.forEach((cells) =>
    cells.forEach((cell, index) => {
      const key =
        cell.kind === 'slot'
          ? `slot-${cell.slotNumber}`
          : cell.kind === 'empty'
            ? null
            : `${cell.kind}-${cell.label}`;
      if (key && key === selectedKey) selectedColumn = index;
    }),
  );
  useEffect(() => {
    if (zoom === 'fit' || selectedColumn < 0) return;
    const x =
      FRAME_PADDING +
      ROW_LABEL +
      selectedColumn * (size.width + GAP) -
      (windowWidth - size.width) / 2 +
      screenPadding;
    scrollRef.current?.scrollTo({ x: Math.max(0, x), animated: true });
  }, [zoom, selectedColumn, size.width, windowWidth]);

  const frame = (
    <View style={styles.frame} accessibilityLabel="Plan du présentoir">
      {rows.map((cells, rowIndex) => (
        <View key={rowIndex} style={styles.rowBlock}>
          <View
            style={styles.row}
            accessibilityLabel={
              rowIndex === 0 ? 'Rangée du haut, iPhone' : `Rangée ${rowIndex + 1}`
            }>
            <Text style={[styles.rowLabel, { lineHeight: size.height }]}>{rowIndex + 1}</Text>
            {cells.map((cell, columnIndex) => (
              <Tile
                key={`${rowIndex}-${columnIndex}`}
                cell={cell}
                slot={cell.kind === 'slot' ? bySlot.get(cell.slotNumber) : undefined}
                byProduct={byProduct}
                iphoneRow={rowIndex === 0}
                selectedKey={selectedKey}
                onSelect={onSelect}
                zoom={zoom}
                size={size}
              />
            ))}
          </View>
          {zoom === 'fit' ? <View style={styles.rowStrip} /> : null}
        </View>
      ))}
    </View>
  );

  const step = (direction: 1 | -1) => onZoomStep?.(direction);
  const pinch = Gesture.Pinch().onEnd((event) => {
    if (event.scale > 1.2) scheduleOnRN(step, 1);
    else if (event.scale < 0.83) scheduleOnRN(step, -1);
  });

  return (
    <GestureDetector gesture={pinch}>
      <View style={styles.wrap}>
        {zoom === 'fit' ? (
          <View style={styles.fitContainer}>{frame}</View>
        ) : (
          <ScrollView
            ref={scrollRef}
            horizontal
            showsHorizontalScrollIndicator
            contentContainerStyle={styles.scroll}>
            {frame}
          </ScrollView>
        )}
      </View>
    </GestureDetector>
  );
}

function Tile({
  cell,
  slot,
  byProduct,
  iphoneRow,
  selectedKey,
  onSelect,
  zoom,
  size,
}: {
  cell: PhysicalCell;
  slot: PlanSlot | undefined;
  byProduct: Map<string, StockLine>;
  iphoneRow: boolean;
  selectedKey: string | null;
  onSelect: (selection: MapSelection) => void;
  zoom: MapZoom;
  size: { width: number; height: number };
}) {
  const styles = useStyles();
  const dims = { width: size.width, height: size.height };
  const compact = zoom !== 'large';
  const qtyFont =
    zoom === 'fit'
      ? { fontSize: Math.min(11, Math.round(size.width * 0.6)), lineHeight: size.height }
      : null;

  if (cell.kind === 'empty') {
    return (
      <View
        style={[styles.tile, dims, styles.empty]}
        accessible
        accessibilityLabel={cell.label ? `Emplacement ${cell.label}, vide` : 'Emplacement vide'}>
        {compact ? null : (
          <>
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
          </>
        )}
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
        aria-selected={selected}
        testID={`cell-${cell.label}`}
        style={[styles.tile, dims, styles.neutral, selected ? styles.selected : null]}>
        {zoom === 'fit' ? (
          <Text style={[styles.fitQty, styles.onFillSoft, qtyFont]}>–</Text>
        ) : zoom === 'medium' ? (
          <MediumContent quantity="–" label={cell.label} />
        ) : (
          <>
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
          </>
        )}
      </PressableScale>
    );
  }

  const line = slot?.product_id ? byProduct.get(slot.product_id) : undefined;
  const status = line ? getStockStatus(line.quantity, line.alertThreshold) : null;
  const selected = selectedKey === `slot-${cell.slotNumber}`;
  const identity = cellIdentity(line?.mainModel, { iphoneRow });
  const label = [
    cell.label,
    identity.brand,
    identity.name,
    line ? `quantité ${line.quantity}` : 'stock non suivi',
  ]
    .filter(Boolean)
    .join(', ');
  const fill = fillFor(status);

  return (
    <PulseWrap quantity={line?.quantity}>
      <PressableScale
        onPress={() => {
          if (!slot) return;
          selectionHaptic();
          onSelect({ kind: 'slot', slot });
        }}
        pressedScale={0.94}
        accessibilityLabel={label}
        aria-selected={selected}
        testID={`slot-${cell.slotNumber}`}
        style={[
          styles.tile,
          dims,
          { backgroundColor: fill, borderColor: fill },
          selected ? styles.selected : null,
        ]}>
        {zoom === 'fit' ? (
          <Text style={[styles.fitQty, styles.onFill, qtyFont]} testID={`qty-${cell.slotNumber}`}>
            {line ? line.quantity : '?'}
          </Text>
        ) : zoom === 'medium' ? (
          <MediumContent
            quantity={line ? String(line.quantity) : '?'}
            label={cell.label}
            testID={`qty-${cell.slotNumber}`}
          />
        ) : (
          <>
            <View style={styles.body}>
              <Text style={[styles.brand, styles.onFillSoft]} numberOfLines={1}>
                {identity.brand ?? ' '}
              </Text>
              <Text
                variant="code"
                style={[styles.quantity, styles.onFill]}
                testID={`qty-${cell.slotNumber}`}>
                {line ? line.quantity : '?'}
              </Text>
              <Text style={[styles.name, styles.onFill]} numberOfLines={2}>
                {identity.name ?? ' '}
              </Text>
            </View>
            <View style={styles.strip}>
              <Text style={styles.stripText} numberOfLines={3}>
                {cell.label}
              </Text>
            </View>
          </>
        )}
      </PressableScale>
    </PulseWrap>
  );
}

/**
 * Cristal : quand la quantité d'une case change (vente ici ou sur un autre téléphone), la case
 * pulse 220 ms ; rien si les animations sont réduites.
 */
function PulseWrap({ quantity, children }: { quantity: number | undefined; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));
  const previous = useRef(quantity);
  useEffect(() => {
    if (previous.current === quantity) return;
    const changed = previous.current !== undefined;
    previous.current = quantity;
    if (!changed || reduceMotion) return;
    pulse.set(withSequence(withTiming(1.14, { duration: 110 }), withTiming(1, { duration: 110 })));
  }, [quantity, reduceMotion, pulse]);
  return <Animated.View style={pulseStyle}>{children}</Animated.View>;
}

/** Contenu d'une case au zoom moyen : quantité et étiquette abrégée. */
function MediumContent({
  quantity,
  label,
  testID,
}: {
  quantity: string;
  label: string;
  testID?: string;
}) {
  const styles = useStyles();
  return (
    <>
      <View style={styles.mediumBody}>
        <Text variant="code" style={[styles.mediumQty, styles.onFill]} testID={testID}>
          {quantity}
        </Text>
      </View>
      <View style={styles.strip}>
        <Text style={styles.mediumLabel} numberOfLines={2}>
          {label}
        </Text>
      </View>
    </>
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
              aria-selected={selected}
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
  wrap: { marginHorizontal: -screenPadding },
  fitContainer: { paddingHorizontal: screenPadding },
  scroll: { paddingHorizontal: screenPadding, paddingBottom: spacing.sm },
  frame: {
    gap: GAP + 3,
    padding: FRAME_PADDING,
    borderRadius: radius.lg,
    backgroundColor: PLAN.frame,
    borderWidth: 1,
    borderColor: PLAN.frameBorder,
  },
  rowBlock: { gap: 2 },
  row: { flexDirection: 'row', gap: GAP },
  rowStrip: { height: 3, marginLeft: ROW_LABEL, borderRadius: 2, backgroundColor: PLAN.strip },
  onFill: { color: '#FFFFFF' },
  onFillSoft: { color: 'rgba(255, 255, 255, 0.78)' },
  rowLabel: {
    width: ROW_LABEL - GAP,
    fontFamily: fontFamily.mono,
    fontSize: 9,
    textAlign: 'center',
    color: PLAN.rowLabel,
  },
  fitQty: { fontFamily: fontFamily.monoBold, textAlign: 'center', alignSelf: 'stretch' },
  mediumBody: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mediumQty: { fontSize: 16, lineHeight: 20 },
  mediumLabel: {
    fontFamily: fontFamily.mono,
    fontSize: 7,
    lineHeight: 8.5,
    textAlign: 'center',
    color: PLAN.stripText,
  },
  tile: {
    borderRadius: 6,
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
  neutral: { borderColor: PLAN.neutral, backgroundColor: PLAN.neutral },
  empty: {
    borderColor: PLAN.emptyBorder,
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  // Case choisie : contour épais et halo bleu, visibles même en vue d'ensemble.
  selected: {
    borderColor: '#FFFFFF',
    borderWidth: 2,
    boxShadow: `0px 0px 0px 3px ${colors.accent}`,
    zIndex: 2,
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
    minHeight: 18,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PLAN.strip,
  },
  stripMuted: { backgroundColor: 'rgba(247, 216, 74, 0.35)' },
  stripText: {
    fontFamily: fontFamily.mono,
    fontSize: 8.5,
    lineHeight: 10,
    textAlign: 'center',
    color: PLAN.stripText,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
}));
