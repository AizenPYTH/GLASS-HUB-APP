import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';

import { Text, fontFamily, makeStyles, spacing, useTheme } from '@/ui';

type Day = { key: string; label: string; count: number; date: Date };

const HEIGHT = 120;
const LABEL_SPACE = 18;
const TOP_SPACE = 18;

/** Barre aux coins supérieurs arrondis (4 px), posée sur la ligne de base. */
function barPath(x: number, width: number, top: number, bottom: number, r = 4) {
  const radius = Math.min(r, width / 2, bottom - top);
  if (bottom - top <= 0) return '';
  return `M${x},${bottom} V${top + radius} Q${x},${top} ${x + radius},${top} H${x + width - radius} Q${x + width},${top} ${x + width},${top + radius} V${bottom} Z`;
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
  const barWidth = Math.min(22, slot * 0.5);
  const baseline = HEIGHT - LABEL_SPACE;
  const scale = (baseline - TOP_SPACE) / max;
  const summary = days
    .map((day) => `${day.date.toLocaleDateString('fr-FR', { weekday: 'long' })} : ${day.count}`)
    .join(', ');

  return (
    <View accessible accessibilityLabel={`Ventes des 7 derniers jours. ${summary}`}>
      <Svg width={width} height={HEIGHT}>
        <Line x1={0} x2={width} y1={baseline} y2={baseline} stroke={colors.border} strokeWidth={1} />
        {days.map((day, index) => {
          const x = index * slot + (slot - barWidth) / 2;
          const top = baseline - day.count * scale;
          const today = index === days.length - 1;
          const active = index === picked;
          return (
            <Path
              key={day.key}
              d={barPath(x, barWidth, top, baseline)}
              fill={colors.accent}
              opacity={active || today ? 1 : 0.45}
            />
          );
        })}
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
            fontFamily={fontFamily.semibold}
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
