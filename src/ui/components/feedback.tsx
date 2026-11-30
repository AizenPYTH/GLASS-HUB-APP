import { CircleAlert, Info, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors, radius, spacing, type ColorToken } from '../theme/tokens';
import { Text } from './text';

type NoticeTone = 'info' | 'warning' | 'danger';

const noticeTones: Record<NoticeTone, { icon: LucideIcon; color: ColorToken; background: string; border: string }> = {
  info: { icon: Info, color: 'accentText', background: colors.accentSoft, border: colors.accentBorder },
  warning: { icon: TriangleAlert, color: 'warning', background: colors.warningSoft, border: 'rgba(245, 165, 36, 0.4)' },
  danger: { icon: CircleAlert, color: 'danger', background: colors.dangerSoft, border: 'rgba(255, 77, 94, 0.4)' },
};

/** Bandeau d'information, d'avertissement ou d'erreur. */
export function Notice({ tone = 'info', title, message }: { tone?: NoticeTone; title?: string; message: string }) {
  const t = noticeTones[tone];
  const Icon = t.icon;
  return (
    <View
      style={[styles.notice, { backgroundColor: t.background, borderColor: t.border }]}
      accessibilityRole={tone === 'info' ? 'text' : 'alert'}>
      <Icon size={18} color={colors[t.color]} />
      <View style={styles.noticeTexts}>
        {title ? (
          <Text variant="subhead" color={t.color}>
            {title}
          </Text>
        ) : null}
        <Text variant="footnote" color="textSecondary">
          {message}
        </Text>
      </View>
    </View>
  );
}

/** État vide ou d'attente, centré, avec action optionnelle. */
export function EmptyState({
  icon: Icon,
  title,
  message,
  action,
}: {
  icon: LucideIcon;
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon size={26} color={colors.accentText} />
      </View>
      <Text variant="title3" align="center">
        {title}
      </Text>
      {message ? (
        <Text variant="callout" color="textSecondary" align="center">
          {message}
        </Text>
      ) : null}
      {action ? <View style={styles.emptyAction}>{action}</View> : null}
    </View>
  );
}

export function LoadingState({ label = 'Chargement…' }: { label?: string }) {
  return (
    <View style={styles.loading} accessibilityLabel={label}>
      <ActivityIndicator color={colors.accent} />
      <Text variant="footnote" color="textSecondary">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noticeTexts: { flex: 1, gap: spacing.xxs },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.huge, paddingHorizontal: spacing.xl },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyAction: { marginTop: spacing.md, alignSelf: 'stretch' },
  loading: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingVertical: spacing.huge },
});
