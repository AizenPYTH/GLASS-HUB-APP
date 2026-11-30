import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing, type ColorToken } from '../theme/tokens';
import { Text } from './text';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

const tones: Record<BadgeTone, { background: string; text: ColorToken; dot: string }> = {
  neutral: { background: colors.surfacePressed, text: 'textSecondary', dot: colors.textTertiary },
  accent: { background: colors.accentSoft, text: 'accentText', dot: colors.accent },
  success: { background: colors.successSoft, text: 'success', dot: colors.success },
  warning: { background: colors.warningSoft, text: 'warning', dot: colors.warning },
  danger: { background: colors.dangerSoft, text: 'danger', dot: colors.danger },
};

export type BadgeProps = { label: string; tone?: BadgeTone; dot?: boolean };

/** Pastille de statut : la couleur est toujours accompagnée d'un libellé (accessibilité). */
export function Badge({ label, tone = 'neutral', dot = false }: BadgeProps) {
  const t = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.background }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: t.dot }]} /> : null}
      <Text variant="subhead" color={t.text} style={styles.label}>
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
