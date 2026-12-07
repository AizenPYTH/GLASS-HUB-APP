import {
  CircleAlert,
  CircleCheck,
  CloudOff,
  Info,
  RotateCw,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { makeStyles, useTheme } from '../theme/theme';
import { radius, spacing, type Tone } from '../theme/tokens';
import { Button } from './button';
import { Text } from './text';

type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

const noticeTones: Record<NoticeTone, { icon: LucideIcon; tone: Tone }> = {
  info: { icon: Info, tone: 'accent' },
  success: { icon: CircleCheck, tone: 'success' },
  warning: { icon: TriangleAlert, tone: 'warning' },
  danger: { icon: CircleAlert, tone: 'danger' },
};

export type NoticeProps = {
  tone?: NoticeTone;
  title?: string;
  message: string;
  /** Action courte sous le message (« Réessayer », « Voir »…). */
  action?: { label: string; onPress: () => void };
  testID?: string;
};

/** Bandeau d'information, de succès, d'avertissement ou d'erreur. */
export function Notice({ tone = 'info', title, message, action, testID }: NoticeProps) {
  const theme = useTheme();
  const styles = useStyles();
  const n = noticeTones[tone];
  const t = theme.tones[n.tone];
  const Icon = n.icon;
  return (
    <View
      testID={testID}
      style={[styles.notice, { backgroundColor: t.soft, borderColor: t.border }]}
      accessibilityRole={tone === 'info' || tone === 'success' ? 'text' : 'alert'}>
      <View style={[styles.noticeIcon, { backgroundColor: t.soft }]}>
        <Icon size={17} color={theme.colors[t.foreground]} strokeWidth={2.2} />
      </View>
      <View style={styles.noticeTexts}>
        {title ? (
          <Text variant="subhead" color={t.foreground}>
            {title}
          </Text>
        ) : null}
        <Text variant="footnote" color="textSecondary">
          {message}
        </Text>
        {action ? (
          <Text
            variant="subhead"
            color={t.foreground}
            onPress={action.onPress}
            accessibilityRole="button"
            style={styles.noticeAction}>
            {action.label}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Erreur de chargement : message compréhensible et bouton « Réessayer » (jamais d'écran vide). */
export function ErrorState({
  title = 'Impossible de charger ces informations',
  message,
  onRetry,
  retrying = false,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.empty} accessibilityRole="alert" testID="error-state">
      <View style={[styles.emptyIcon, styles.emptyIconDanger]}>
        <CloudOff size={26} color={colors.danger} />
      </View>
      <Text variant="title3" align="center">
        {title}
      </Text>
      <Text variant="callout" color="textSecondary" align="center">
        {message}
      </Text>
      {onRetry ? (
        <View style={styles.emptyAction}>
          <Button
            label="Réessayer"
            variant="secondary"
            icon={RotateCw}
            onPress={onRetry}
            loading={retrying}
          />
        </View>
      ) : null}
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
  const { colors } = useTheme();
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  // Atelier : les états vides apparaissent en fondu (200 ms ; 90 ms si animations réduites).
  return (
    <Animated.View style={styles.empty} entering={FadeIn.duration(reduceMotion ? 90 : 200)}>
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
    </Animated.View>
  );
}

export function LoadingState({ label = 'Chargement…' }: { label?: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.loading} accessibilityLabel={label}>
      <ActivityIndicator color={colors.accent} />
      <Text variant="footnote" color="textSecondary">
        {label}
      </Text>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  notice: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md + 2,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noticeIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeTexts: { flex: 1, gap: spacing.xxs, paddingTop: 5 },
  noticeAction: { marginTop: spacing.xs, alignSelf: 'flex-start' },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.huge,
    paddingHorizontal: spacing.xl,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.xl,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyIconDanger: { backgroundColor: colors.dangerSoft },
  emptyAction: { marginTop: spacing.md, alignSelf: 'stretch' },
  loading: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingVertical: spacing.huge,
  },
}));
