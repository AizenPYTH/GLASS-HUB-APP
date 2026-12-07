import { useEffect, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { makeStyles } from '../theme/theme';
import { cellRelief, fontFamily } from '../theme/tokens';
import { motion } from '../theme/motion';
import { Text } from './text';

export type StockTileStatus = 'ok' | 'low' | 'out' | 'unknown';
export type StockTileSize = 'mini' | 'md' | 'lg';

const SIZES = {
  mini: { width: 46, height: 62, radius: 8, qty: 22, strip: 16, code: 9 },
  md: { width: 64, height: 86, radius: 10, qty: 26, strip: 22, code: 11 },
  lg: { width: 84, height: 112, radius: 12, qty: 40, strip: 22, code: 11 },
} as const;

const SHADOWS = {
  mini: '0px 4px 10px rgba(14, 20, 36, 0.18)',
  md: '0px 6px 14px rgba(14, 20, 36, 0.16)',
  lg: '0px 8px 18px rgba(14, 20, 36, 0.20)',
} as const;

/**
 * « Case étiquetée » : la même case que sur le présentoir — aplat de statut en relief (reflet haut,
 * ombre basse), quantité mono 700 blanche, bande jaune avec le code. Présentation seule. L'état
 * n'est jamais porté par la couleur seule : la quantité (et, en recherche, « en stock » / « vide »)
 * est toujours écrite. Atelier : impulsion ×1,22 (260 ms) quand la quantité change ; aucune si les
 * animations sont réduites.
 */
export function StockTile({
  quantity,
  status,
  code,
  size = 'md',
  caption,
  style,
}: {
  quantity: number | string | null;
  status: StockTileStatus;
  code: string;
  size?: StockTileSize;
  /** Libellé sous la quantité (ex. « en stock », « vide ») — taille « md » seulement. */
  caption?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  const dims = SIZES[size];
  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));
  const previous = useRef(quantity);
  useEffect(() => {
    if (previous.current === quantity) return;
    previous.current = quantity;
    if (reduceMotion) return;
    pulse.set(
      withSequence(
        withTiming(1.22, { duration: 110, easing: motion.settle }),
        withTiming(1, { duration: 150, easing: motion.settle }),
      ),
    );
  }, [quantity, reduceMotion, pulse]);
  const fill =
    status === 'ok'
      ? styles.ok
      : status === 'low'
        ? styles.low
        : status === 'out'
          ? styles.out
          : styles.none;
  return (
    <Animated.View
      style={[
        styles.tile,
        {
          width: dims.width,
          height: dims.height,
          borderRadius: dims.radius,
          boxShadow: `${cellRelief}, ${SHADOWS[size]}`,
        },
        style,
        pulseStyle,
      ]}
      accessible
      accessibilityLabel={`Case ${code}, ${quantity ?? 'stock inconnu'}${caption ? ` ${caption}` : ''}`}>
      <View style={[styles.top, fill]}>
        <Text
          style={[styles.qty, { fontSize: dims.qty, lineHeight: Math.round(dims.qty * 1.1) }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          maxFontSizeMultiplier={1.2}>
          {quantity ?? '—'}
        </Text>
        {caption && size !== 'mini' ? (
          <Text style={styles.caption} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {caption}
          </Text>
        ) : null}
      </View>
      <View style={[styles.strip, { height: dims.strip }]}>
        <Text
          style={[styles.code, { fontSize: dims.code }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.6}
          maxFontSizeMultiplier={1.2}>
          {code}
        </Text>
      </View>
    </Animated.View>
  );
}

const useStyles = makeStyles(({ colors, plan }) => ({
  tile: { overflow: 'hidden', flexShrink: 0 },
  top: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 1, paddingHorizontal: 2 },
  ok: { backgroundColor: colors.stockOk },
  low: { backgroundColor: colors.stockLow },
  out: { backgroundColor: colors.stockOut },
  none: { backgroundColor: colors.stockNone },
  qty: {
    fontFamily: fontFamily.monoBold,
    color: plan.onFill,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  caption: {
    fontFamily: fontFamily.semibold,
    fontSize: 9.5,
    lineHeight: 12,
    color: plan.onFill,
    opacity: 0.9,
  },
  strip: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    backgroundColor: colors.labelStrip,
  },
  code: { fontFamily: fontFamily.mono, color: colors.labelStripText, textAlign: 'center' },
}));
