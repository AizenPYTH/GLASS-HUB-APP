import { StyleSheet, View } from 'react-native';

import { radius, spacing, tones, type Tone } from '../theme/tokens';
import { Text } from './text';

export type BadgeTone = Tone;

export type BadgeProps = { label: string; tone?: BadgeTone; dot?: boolean };

/** Pastille de statut : la couleur est toujours accompagnée d'un libellé (accessibilité). */
export function Badge({ label, tone = 'neutral', dot = false }: BadgeProps) {
  const t = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.soft }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: t.solid }]} /> : null}
      <Text variant="subhead" color={t.foreground} style={styles.label}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { fontSize: 12, lineHeight: 16 },
});
