import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line, Text as SvgText } from 'react-native-svg';

import { Text, fontFamily, makeStyles, motion, spacing, useTheme } from '@/ui';

type Day = { key: string; label: string; count: number; date: Date };

const HEIGHT = 120;
const LABEL_SPACE = 18;
const TOP_SPACE = 18;

/**
 * Barre aux coins supérieurs arrondis (4 px), posée sur la ligne de base. Atelier : elle monte depuis
 * la base (scaleY 0,05 → 1, 500 ms, décalage de 40 ms par jour) ; aucune animation si réduites.
 */
export function Bar({
  index,
  x,
  width,
  height,
  baseline,
  color,
  opacity,
}: {
  index: number;
  x: number;
  width: number;
  height: number;
  baseline: number;
  color: string;
  opacity: number;
}) {
  const reduceMotion = useReducedMotion();
  const grow = useSharedValue(reduceMotion ? 1 : 0.05);
  useEffect(() => {
    if (reduceMotion) return;
    grow.set(withDelay(index * 40, withTiming(1, { duration: 500, easing: motion.settle })));
  }, [grow, index, reduceMotion]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: grow.get() }] }));
  if (height <= 0) return null;
  const radius = Math.min(4, width / 2, height);
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: x,
          top: baseline - height,
          width,
          height,
          opacity,
          backgroundColor: color,
          borderTopLeftRadius: radius,
          borderTopRightRadius: radius,
          transformOrigin: 'bottom',
        },
        style,
      ]}
    />
  );
}

/**
 * Ventes des 7 derniers jours : une seule série (le titre la nomme, pas de légende), barres fines,
 * valeur affichée pour aujourd'hui ; toucher une barre affiche sa valeur.
 */
export function SalesChart({ days, width }: { days: readonly Day[]; width: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [picked, setPicked] = useState<number>(days.length - 1);
  const max = Math.max(1, ...days.map((day) => day.count));
  const slot = width / days.length;
  const barWidth = Math.min(16, slot * 0.6);
  const baseline = HEIGHT - LABEL_SPACE;
  const scale = (baseline - TOP_SPACE) / max;
  const summary = days
    .map((day) => `${day.date.toLocaleDateString('fr-FR', { weekday: 'long' })} : ${day.count}`)
    .join(', ');

  return (
    <View accessible accessibilityLabel={`Ventes des 7 derniers jours. ${summary}`}>
      {days.map((day, index) => {
        const today = index === days.length - 1;
        const active = index === picked;
        return (
          <Bar
            key={day.key}
            index={index}
            x={index * slot + (slot - barWidth) / 2}
            width={barWidth}
            height={day.count * scale}
            baseline={baseline}
            color={colors.accent}
            opacity={active || today ? 1 : 0.42}
          />
        );
      })}
      <Svg width={width} height={HEIGHT}>
        <Line
          x1={0}
          x2={width}
          y1={baseline}
          y2={baseline}
          stroke={colors.border}
          strokeWidth={1}
        />
        {days.map((day, index) => (
          <SvgText
            key={`l-${day.key}`}
            x={index * slot + slot / 2}
            y={HEIGHT - 4}
            fontSize={11}
            fontFamily={fontFamily.medium}
            fill={index === days.length - 1 ? colors.text : colors.textTertiary}
            textAnchor="middle">
            {day.label}
          </SvgText>
        ))}
        {days[picked] ? (
          <SvgText
            x={picked * slot + slot / 2}
            y={Math.max(12, baseline - days[picked]!.count * scale - 5)}
            fontSize={12}
            fontFamily={fontFamily.monoBold}
            fill={colors.text}
            textAnchor="middle">
            {String(days[picked]!.count)}
          </SvgText>
        ) : null}
      </Svg>
      {/* Zones de toucher plus larges que les barres. */}
      <View style={styles.hits}>
        {days.map((day, index) => (
          <Pressable
            key={`h-${day.key}`}
            style={styles.hit}
            onPress={() => setPicked(index)}
            accessibilityLabel={`${day.date.toLocaleDateString('fr-FR', { weekday: 'long' })}, ${day.count} vente${day.count > 1 ? 's' : ''}`}
          />
        ))}
      </View>
      <Text variant="footnote" color="textTertiary" style={styles.caption}>
        {picked === days.length - 1
          ? 'Aujourd’hui'
          : days[picked]?.date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' })}
      </Text>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  hits: { position: 'absolute', top: 0, left: 0, right: 0, height: HEIGHT, flexDirection: 'row' },
  hit: { flex: 1 },
  caption: { marginTop: spacing.xs, textAlign: 'center' },
}));
