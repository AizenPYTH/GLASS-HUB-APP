import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  Platform,
  ScrollView,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';

import {
  GlintPass,
  PressableScale,
  Text,
  cellRelief,
  fontFamily,
  makeStyles,
  motion,
  radius,
  screenPadding,
  selectionHaptic,
  spacing,
  useTheme,
  type PlanColors,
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
  /**
   * Arrivée depuis la Recherche : une valeur nouvelle joue une fois l'anneau de localisation et le
   * reflet sur la case choisie.
   */
  locateToken?: string | null;
  /**
   * Site (> 860 px) : largeur disponible pour le plan. Cases proportionnelles en « Tout » (jamais
   * sous `minCell`), cadre arrondi, case choisie ×1,18. Absent sur iPhone.
   */
  availableWidth?: number;
  /** Site : largeur minimale d'une case en « Tout » (30 px ; 24 px en une colonne). */
  minCell?: number;
  /** Site : Échap désélectionne la case choisie. */
  onDeselect?: () => void;
};

/** Écart entre les cases : 2 en vue « Tout » (tout le présentoir dans la largeur), 3 sinon. */
const gapFor = (zoom: MapZoom) => (zoom === 'fit' ? 2 : 3);
const fillFor = (plan: PlanColors, status: ReturnType<typeof getStockStatus> | null) =>
  status === 'ok'
    ? plan.ok
    : status === 'low'
      ? plan.low
      : status === 'out'
        ? plan.out
        : plan.neutral;
/** Vue « Tout » : cadre sans marge latérale, 6 pt de bordure intérieure. */
const FIT_FRAME_PADDING = 6;
const FRAME_PADDING = 8;
const framePaddingFor = (zoom: MapZoom) => (zoom === 'fit' ? FIT_FRAME_PADDING : FRAME_PADDING);
const ROW_LABEL = 14;
/** Agrandissement de la case choisie en vue « Tout ». */
const SELECTED_SCALE = 1.55;
/** Site : cases plus grandes, agrandissement et impulsion plus discrets. */
const DESKTOP_SELECTED_SCALE = 1.18;
/** Plafond de Dynamic Type sur les cases, la règle et les numéros de rangée. */
const CELL_FONT_SCALE = 1.2;

/**
 * Taille des cases selon le zoom. En « Tout », tout le présentoir tient dans la largeur de l'écran :
 * largeur = floor((écran − 2·6 − 14 − 16·2) / 17), soit 18 pt sur iPhone SE et 19 sur iPhone 15 Pro.
 */
export function tileSize(zoom: MapZoom, windowWidth: number, columns: number) {
  if (zoom === 'large') return { width: 80, height: 118 };
  if (zoom === 'medium') return { width: 48, height: 60 };
  const available =
    Math.min(windowWidth, 700) - FIT_FRAME_PADDING * 2 - ROW_LABEL - gapFor(zoom) * (columns - 1);
  const width = Math.max(14, Math.floor(available / columns));
  return { width, height: Math.round((width * 25) / 18) };
}

/** Site : cases proportionnelles à la largeur disponible (`1fr`), jamais sous `minCell`. */
export function desktopTileSize(availableWidth: number, columns: number, minCell: number) {
  const gap = gapFor('fit');
  const inner = availableWidth - FRAME_PADDING * 2 - 2 - ROW_LABEL - gap * (columns - 1);
  const width = Math.min(72, Math.max(minCell, Math.floor(inner / columns)));
  return { width, height: Math.round((width * 25) / 18) };
}

/**
 * Impulsions simultanées (ventes, temps réel) : 3 au plus, au-delà la quantité change sans animation
 * (la valeur écrite reste toujours juste).
 */
const pulseBudget = { active: 0 };
function takePulse(duration: number) {
  if (pulseBudget.active >= 3) return false;
  pulseBudget.active += 1;
  setTimeout(() => {
    pulseBudget.active = Math.max(0, pulseBudget.active - 1);
  }, duration);
  return true;
}

/**
 * Plan visuel du présentoir, conforme au présentoir réel : 17 emplacements × 5 rangées. Par défaut,
 * tout le présentoir est visible ; « Zoom » et « Détail » agrandissent les cases et centrent la vue
 * sur la case choisie. Couleurs : vert disponible, orange faible, rouge vide.
 */
const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/**
 * Site : clavier sur le plan. Les flèches passent d'une case à l'autre (les emplacements vides
 * sont sautés), Entrée / Espace choisissent la case (bouton), Échap la désélectionne et rend le
 * focus à la case. Rien sur iPhone ; inactif quand une boîte de dialogue est ouverte.
 */
function usePlanKeyboard(
  grid: (string | null)[][],
  selectedTestId: string | null,
  onDeselect?: () => void,
) {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const positions = new Map<string, [number, number]>();
    grid.forEach((cells, row) =>
      cells.forEach((id, column) => {
        if (id) positions.set(id, [row, column]);
      }),
    );
    const focusCell = (id: string) =>
      (document.querySelector(`[data-testid="${CSS.escape(id)}"]`) as HTMLElement | null)?.focus();
    const onKey = (event: KeyboardEvent) => {
      const active = document.activeElement as HTMLElement | null;
      if (active?.closest('[aria-modal="true"]')) return;
      if (active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName)) return;
      const current = active?.getAttribute('data-testid') ?? null;
      const at = current ? positions.get(current) : undefined;
      if (event.key === 'Escape') {
        if (!selectedTestId || !onDeselect) return;
        if (!at) focusCell(selectedTestId);
        onDeselect();
        return;
      }
      const move = ARROWS[event.key];
      if (!move || !at) return;
      event.preventDefault();
      let [row, column] = at;
      for (;;) {
        row += move[0];
        column += move[1];
        const line = grid[row];
        if (!line || column < 0 || column >= line.length) return;
        // Rangée voisine : la case la plus proche dans la même colonne si celle-ci est vide.
        const target =
          line[column] ??
          (move[0] !== 0
            ? line
                .map((id, index) => ({ id, distance: Math.abs(index - column) }))
                .filter((item) => item.id)
                .sort((a, b) => a.distance - b.distance)[0]?.id
            : null);
        if (target) {
          focusCell(target);
          return;
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [grid, selectedTestId, onDeselect]);
}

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
  locateToken,
  availableWidth,
  minCell = 30,
  onDeselect,
}: DisplayMapProps & { rows: PhysicalCell[][] }) {
  const styles = useStyles();
  // Identifiants des cases (ceux des tests), rangée par rangée, pour la navigation au clavier.
  const grid = useMemo(
    () =>
      rows.map((cells) =>
        cells.map((cell) =>
          cell.kind === 'slot'
            ? `slot-${cell.slotNumber}`
            : cell.kind === 'empty'
              ? null
              : `cell-${cell.label}`,
        ),
      ),
    [rows],
  );
  const selectedTestId = selectedKey
    ? selectedKey.startsWith('slot-')
      ? selectedKey
      : `cell-${selectedKey.replace(/^(unnumbered|unlisted)-/, '')}`
    : null;
  usePlanKeyboard(grid, selectedTestId, onDeselect);
  const gap = gapFor(zoom);
  const desktop = availableWidth !== undefined;
  const framePadding = desktop ? FRAME_PADDING : framePaddingFor(zoom);
  const { width: screenWidth } = useWindowDimensions();
  const windowWidth = availableWidth ?? screenWidth;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const bySlot = new Map(slots.map((slot) => [slot.slot_number, slot]));
  const byProduct = new Map(lines.map((line) => [line.productId, line]));
  const columns = rows[0]?.length ?? 17;
  const size =
    desktop && zoom === 'fit'
      ? desktopTileSize(windowWidth, columns, minCell)
      : tileSize(zoom, windowWidth, columns);

  // Colonne et rangée de la case choisie : la vue zoomée se centre dessus, la règle et la bande de
  // rangée la repèrent (jamais besoin de la chercher).
  let selectedColumn = -1;
  let selectedRow = -1;
  rows.forEach((cells, rowIndex) =>
    cells.forEach((cell, index) => {
      const key =
        cell.kind === 'slot'
          ? `slot-${cell.slotNumber}`
          : cell.kind === 'empty'
            ? null
            : `${cell.kind}-${cell.label}`;
      if (key && key === selectedKey) {
        selectedColumn = index;
        selectedRow = rowIndex;
      }
    }),
  );
  useEffect(() => {
    if (zoom === 'fit' || selectedColumn < 0) return;
    const x =
      FRAME_PADDING +
      ROW_LABEL +
      selectedColumn * (size.width + gapFor(zoom)) -
      (windowWidth - size.width) / 2 +
      (desktop ? 0 : screenPadding);
    scrollRef.current?.scrollTo({ x: Math.max(0, x), animated: true });
  }, [zoom, selectedColumn, size.width, windowWidth, desktop]);

  const frame = (
    <View
      style={[
        styles.frame,
        zoom === 'fit' && !desktop ? styles.frameFit : null,
        { padding: framePadding },
      ]}
      accessibilityLabel="Plan du présentoir">
      {/* Règle des colonnes 1–17 : la colonne de la case choisie est mise en évidence. */}
      <View
        style={[styles.row, { gap }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <View style={{ width: ROW_LABEL - gap }} />
        {(rows[0] ?? []).map((_, columnIndex) => (
          <Text
            key={columnIndex}
            maxFontSizeMultiplier={CELL_FONT_SCALE}
            style={[
              styles.ruler,
              { width: size.width },
              columnIndex === selectedColumn ? styles.rulerActive : null,
            ]}>
            {columnIndex + 1}
          </Text>
        ))}
      </View>
      {rows.map((cells, rowIndex) => (
        <View
          key={rowIndex}
          style={[styles.rowBlock, rowIndex === selectedRow ? styles.rowOnTop : null]}>
          {rowIndex === selectedRow ? (
            <View
              pointerEvents="none"
              style={[
                styles.rowBand,
                {
                  top: -2,
                  height: size.height + 4,
                  left: -framePadding + 2,
                  right: -framePadding + 2,
                },
              ]}
            />
          ) : null}
          <View
            style={[styles.row, { gap }]}
            accessibilityLabel={
              rowIndex === 0 ? 'Rangée du haut, iPhone' : `Rangée ${rowIndex + 1}`
            }>
            <Text
              maxFontSizeMultiplier={CELL_FONT_SCALE}
              style={[
                styles.rowLabel,
                { width: ROW_LABEL - gap, lineHeight: size.height },
                rowIndex === selectedRow ? styles.rulerActive : null,
              ]}>
              {rowIndex + 1}
            </Text>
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
                locateToken={locateToken ?? null}
                desktop={desktop}
                edge={
                  columnIndex === 0 ? 'left' : columnIndex === cells.length - 1 ? 'right' : 'center'
                }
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
      <View style={desktop ? null : styles.wrap}>
        {zoom === 'fit' && !desktop ? (
          <View style={styles.fitContainer}>{frame}</View>
        ) : (
          <ScrollView
            ref={scrollRef}
            horizontal
            showsHorizontalScrollIndicator
            contentContainerStyle={desktop ? styles.scrollDesktop : styles.scroll}>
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
  locateToken,
  edge,
  desktop = false,
}: {
  cell: PhysicalCell;
  slot: PlanSlot | undefined;
  byProduct: Map<string, StockLine>;
  iphoneRow: boolean;
  selectedKey: string | null;
  onSelect: (selection: MapSelection) => void;
  zoom: MapZoom;
  size: { width: number; height: number };
  locateToken: string | null;
  /** Bord du présentoir : la case agrandie grandit vers l'intérieur (numéro de rangée visible). */
  edge: 'left' | 'center' | 'right';
  /** Site : case choisie ×1,18 et impulsion ×1,18. */
  desktop?: boolean;
}) {
  const styles = useStyles();
  const { plan } = useTheme();
  const dims = { width: size.width, height: size.height };
  const compact = zoom !== 'large';
  const tileShape = zoom === 'fit' ? styles.tileFit : null;
  // Quantité mono 10 pt minimum ; 9 pt seulement si la case fait moins de 17 pt (petit écran).
  const qtyFont =
    zoom === 'fit'
      ? {
          fontSize: size.width < 17 ? 9 : Math.max(10, Math.min(12, Math.round(size.width * 0.6))),
          lineHeight: size.height,
        }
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
      <CellMotion
        selected={selected}
        grow={zoom === 'fit'}
        locateToken={locateToken}
        edge={edge}
        size={size}
        desktop={desktop}>
        <PressableScale
          onPress={() => {
            selectionHaptic();
            onSelect(selection);
          }}
          pressedScale={0.94}
          accessibilityLabel={`${cell.label}, Apple, stock non suivi`}
          aria-selected={selected}
          testID={`cell-${cell.label}`}
          style={[styles.tile, tileShape, dims, styles.neutral, selected ? styles.selected : null]}>
          {zoom === 'fit' ? (
            <Text
              maxFontSizeMultiplier={CELL_FONT_SCALE}
              style={[styles.fitQty, styles.onFillSoft, qtyFont]}>
              –
            </Text>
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
      </CellMotion>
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
  const fill = fillFor(plan, status);

  return (
    <CellMotion
      quantity={line?.quantity}
      selected={selected}
      grow={zoom === 'fit'}
      locateToken={locateToken}
      edge={edge}
      size={size}
      desktop={desktop}>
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
          tileShape,
          dims,
          { backgroundColor: fill, borderColor: fill },
          selected ? styles.selected : null,
        ]}>
        {zoom === 'fit' ? (
          <Text
            maxFontSizeMultiplier={CELL_FONT_SCALE}
            style={[styles.fitQty, styles.onFill, qtyFont]}
            testID={`qty-${cell.slotNumber}`}>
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
    </CellMotion>
  );
}

/**
 * Mouvement d'une case (Atelier), uniquement transform et opacity :
 *   - case choisie en vue « Tout » : ×1,55 en 220 ms (retour 140 ms) ;
 *   - quantité modifiée (vente ici ou sur un autre téléphone) : impulsion ×1,22 en 300 ms et delta
 *     flottant (« −1 ») pendant 1 s, 3 cases au plus en même temps ;
 *   - arrivée depuis la Recherche : anneau de localisation ×2 (950 ms) et reflet unique.
 * Animations réduites : aucune échelle ni anneau ; le delta apparaît en fondu bref et la quantité,
 * le liseré et la règle restent écrits.
 */
function CellMotion({
  quantity,
  selected,
  grow,
  locateToken,
  edge,
  size,
  desktop = false,
  children,
}: {
  quantity?: number;
  selected: boolean;
  grow: boolean;
  locateToken: string | null;
  edge: 'left' | 'center' | 'right';
  size: { width: number; height: number };
  desktop?: boolean;
  children: ReactNode;
}) {
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const target =
    selected && grow && !reduceMotion ? (desktop ? DESKTOP_SELECTED_SCALE : SELECTED_SCALE) : 1;
  const lift = useSharedValue(target);
  const pulse = useSharedValue(1);
  const ring = useSharedValue(0);
  const deltaProgress = useSharedValue(0);
  const [glint, setGlint] = useState(0);

  // Quantité précédente et delta affiché (mis à jour pendant le rendu, sans effet).
  const [seen, setSeen] = useState(quantity);
  const [delta, setDelta] = useState<{ value: number; id: number } | null>(null);
  if (quantity !== seen) {
    setSeen(quantity);
    if (seen !== undefined && quantity !== undefined && quantity !== seen) {
      setDelta({ value: quantity - seen, id: (delta?.id ?? 0) + 1 });
    }
  }

  useEffect(() => {
    lift.set(
      withTiming(target, {
        duration: target > 1 ? motion.normal : motion.fast,
        easing: motion.settle,
      }),
    );
  }, [target, lift]);

  useEffect(() => {
    if (!delta || !takePulse(300)) return;
    if (reduceMotion) {
      deltaProgress.set(
        withSequence(
          withTiming(0.5, { duration: motion.instant }),
          withDelay(800, withTiming(1, { duration: motion.instant })),
        ),
      );
      return;
    }
    pulse.set(
      withSequence(
        withTiming(desktop ? DESKTOP_SELECTED_SCALE : 1.22, {
          duration: 120,
          easing: motion.settle,
        }),
        withTiming(1, { duration: 180, easing: motion.settle }),
      ),
    );
    deltaProgress.set(0);
    deltaProgress.set(withTiming(1, { duration: 1000, easing: Easing.out(Easing.quad) }));
  }, [delta, reduceMotion, pulse, deltaProgress, desktop]);

  const played = useRef<string | null>(null);
  useEffect(() => {
    if (!locateToken || !selected || played.current === locateToken) return;
    played.current = locateToken;
    if (reduceMotion) return;
    ring.set(0);
    ring.set(withTiming(1, { duration: 950, easing: motion.settle }));
    const timer = setTimeout(() => setGlint((value) => value + 1), motion.normal);
    return () => clearTimeout(timer);
  }, [locateToken, selected, reduceMotion, ring]);

  const cellStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.get() * lift.get() }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.get() > 0 && ring.get() < 1 ? 1 - ring.get() : 0,
    transform: [{ scale: 1 + ring.get() }],
  }));
  const deltaStyle = useAnimatedStyle(() => {
    const t = deltaProgress.get();
    return {
      opacity: t <= 0 || t >= 1 ? 0 : t < 0.15 ? t / 0.15 : t > 0.7 ? (1 - t) / 0.3 : 1,
      transform: [{ translateY: reduceMotion ? 0 : -6 - t * 16 }],
    };
  });

  return (
    <Animated.View
      style={[
        { transformOrigin: edge === 'center' ? 'center' : `${edge} center` },
        cellStyle,
        selected ? styles.cellOnTop : null,
      ]}>
      {children}
      {locateToken && selected ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[styles.locateRing, { width: size.width, height: size.height }, ringStyle]}
          />
          {glint > 0 ? <GlintPass key={glint} radius={radius.cell} /> : null}
        </>
      ) : null}
      {delta ? (
        <Animated.View pointerEvents="none" style={[styles.deltaWrap, deltaStyle]}>
          <Text maxFontSizeMultiplier={CELL_FONT_SCALE} style={styles.delta}>
            {delta.value > 0 ? `+${delta.value}` : `−${Math.abs(delta.value)}`}
          </Text>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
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

const useStyles = makeStyles(({ colors, plan }) => ({
  wrap: { marginHorizontal: -screenPadding },
  // Vue « Tout » : le cadre occupe toute la largeur (pas de marge latérale).
  fitContainer: { paddingHorizontal: 0 },
  scroll: { paddingHorizontal: screenPadding, paddingBottom: spacing.sm },
  scrollDesktop: { paddingBottom: spacing.sm },
  frame: {
    gap: 5,
    borderRadius: radius.lg,
    backgroundColor: plan.frame,
    borderWidth: 1,
    borderColor: plan.frameBorder,
  },
  frameFit: { borderRadius: 0, borderLeftWidth: 0, borderRightWidth: 0 },
  rowBlock: { gap: 2 },
  row: { flexDirection: 'row' },
  rowStrip: { height: 3, marginLeft: ROW_LABEL, borderRadius: 2, backgroundColor: plan.strip },
  rowBand: {
    position: 'absolute',
    borderRadius: radius.sm,
    backgroundColor: plan.rowBand,
  },
  onFill: { color: plan.onFill },
  onFillSoft: { color: plan.onFillSoft },
  rowLabel: {
    fontFamily: fontFamily.mono,
    fontSize: 9,
    textAlign: 'center',
    color: plan.rowLabel,
  },
  ruler: {
    fontFamily: fontFamily.mono,
    fontSize: 8,
    lineHeight: 11,
    textAlign: 'center',
    color: plan.ruler,
    fontVariant: ['tabular-nums'],
  },
  rulerActive: { color: plan.rulerActive, fontFamily: fontFamily.monoBold },
  cellOnTop: { zIndex: 3 },
  // La case agrandie de la rangée choisie passe au-dessus des rangées voisines.
  rowOnTop: { zIndex: 2 },
  locateRing: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  deltaWrap: {
    position: 'absolute',
    top: 0,
    left: -8,
    right: -8,
    alignItems: 'center',
  },
  delta: {
    fontFamily: fontFamily.monoBold,
    fontSize: 11,
    lineHeight: 13,
    color: plan.rulerActive,
    textShadowColor: 'rgba(0, 0, 0, 0.6)',
    textShadowRadius: 3,
  },
  fitQty: {
    fontFamily: fontFamily.monoBold,
    textAlign: 'center',
    alignSelf: 'stretch',
    fontVariant: ['tabular-nums'],
  },
  mediumBody: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mediumQty: { fontSize: 16, lineHeight: 20 },
  mediumLabel: {
    fontFamily: fontFamily.mono,
    fontSize: 7,
    lineHeight: 8.5,
    textAlign: 'center',
    color: plan.stripText,
  },
  tile: {
    borderRadius: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
    boxShadow: cellRelief,
  },
  tileFit: { borderRadius: radius.cell },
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
  neutral: { borderColor: plan.neutral, backgroundColor: plan.neutral },
  empty: {
    borderColor: plan.emptyBorder,
    boxShadow: 'none',
    borderStyle: 'dashed',
    backgroundColor: 'transparent',
  },
  // Case choisie : contour épais et halo bleu, visibles même en vue d'ensemble.
  selected: {
    borderColor: plan.selectedRing,
    borderWidth: 2,
    boxShadow: `${cellRelief}, 0px 0px 0px 3px ${colors.accent}`,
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
    backgroundColor: plan.strip,
  },
  stripMuted: { backgroundColor: plan.stripMuted },
  stripText: {
    fontFamily: fontFamily.mono,
    fontSize: 8.5,
    lineHeight: 10,
    textAlign: 'center',
    color: plan.stripText,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
}));
