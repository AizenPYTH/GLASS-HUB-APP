import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Line, Text as SvgText } from 'react-native-svg';

import { Bar } from '@/features/stock/sales-chart';
import { Text, fontFamily, makeStyles, spacing, useTheme } from '@/ui';

export type ChartItem = {
  key: string;
  /** Étiquette courte sous la barre (« 14/12 », « déc. »). */
  label: string;
  value: number;
  /** Valeur lisible (« 12 vitres », « 158,00 € »). */
  valueLabel: string;
  /** Période en clair (« semaine du 14 décembre »). */
  title: string;
};

const HEIGHT = 150;
const LABEL_SPACE = 18;
const TOP_SPACE = 20;

/**
 * Barres des 12 dernières semaines ou des 12 derniers mois : la période en cours est en couleur
 * pleine ; toucher une barre affiche sa valeur. Une étiquette sur deux quand la place manque.
 */
export function StatsChart({
  items,
  width,
  accessibilityLabel,
}: {
  items: readonly ChartItem[];
  width: number;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [picked, setPicked] = useState(items.length - 1);
  const current = items[picked] ?? items[items.length - 1];
  const max = Math.max(1, ...items.map((item) => item.value));
  const slot = width / Math.max(1, items.length);
  const barWidth = Math.min(18, slot * 0.6);
  const baseline = HEIGHT - LABEL_SPACE;
  const scale = (baseline - TOP_SPACE) / max;
  const sparse = slot < 34;

  return (
    <View
      accessible
      accessibilityLabel={`${accessibilityLabel}. ${items
        .map((item) => `${item.title} : ${item.valueLabel}`)
        .join(', ')}`}>
      {items.map((item, index) => (
        <Bar
          key={item.key}
          index={index}
          x={index * slot + (slot - barWidth) / 2}
          width={barWidth}
          height={item.value * scale}
          baseline={baseline}
          color={colors.accent}
          opacity={index === picked || index === items.length - 1 ? 1 : 0.42}
        />
      ))}
      <Svg width={width} height={HEIGHT}>
        <Line
          x1={0}
          x2={width}
          y1={baseline}
          y2={baseline}
          stroke={colors.border}
          strokeWidth={1}
        />
        {items.map((item, index) =>
          sparse && (items.length - 1 - index) % 2 === 1 ? null : (
            <SvgText
              key={`l-${item.key}`}
              x={index * slot + slot / 2}
              y={HEIGHT - 4}
              fontSize={11}
              fontFamily={fontFamily.medium}
              fill={index === items.length - 1 ? colors.text : colors.textTertiary}
              textAnchor="middle">
              {item.label}
            </SvgText>
          ),
        )}
      </Svg>
      <View style={styles.hits}>
        {items.map((item, index) => (
          <Pressable
            key={`h-${item.key}`}
            style={styles.hit}
            onPress={() => setPicked(index)}
            accessibilityLabel={`${item.title}, ${item.valueLabel}`}
          />
        ))}
      </View>
      {current ? (
        <Text variant="footnote" color="textSecondary" style={styles.caption}>
          {current.title.replace(/^./, (c) => c.toUpperCase())} :{' '}
          <Text variant="footnote" style={styles.value}>
            {current.valueLabel}
          </Text>
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  hits: { position: 'absolute', top: 0, left: 0, right: 0, height: HEIGHT, flexDirection: 'row' },
  hit: { flex: 1 },
  caption: { marginTop: spacing.xs, textAlign: 'center' },
  value: { fontFamily: fontFamily.monoBold, color: colors.text },
}));
