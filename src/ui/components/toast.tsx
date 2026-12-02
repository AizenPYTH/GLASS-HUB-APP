import * as Haptics from 'expo-haptics';
import {
  CircleAlert,
  CircleCheck,
  Info,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react-native';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '../theme/theme';
import { motion, radius, spacing, type Tone } from '../theme/tokens';
import { Text } from './text';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export type ToastInput = {
  tone?: ToastTone;
  title: string;
  message?: string;
  /** Durée d'affichage en millisecondes. */
  duration?: number;
  /** Action rapide (ex. « Annuler » une vente) ; le message se ferme après l'action. */
  action?: { label: string; onPress: () => void };
};

type ToastState = ToastInput & { id: number };

const toastStyles: Record<ToastTone, { icon: LucideIcon; tone: Tone }> = {
  success: { icon: CircleCheck, tone: 'success' },
  error: { icon: CircleAlert, tone: 'danger' },
  warning: { icon: TriangleAlert, tone: 'warning' },
  info: { icon: Info, tone: 'accent' },
};

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

/**
 * Retour visuel après chaque action (vente, entrée de stock, invitation…) : message bref en haut
 * d'écran, retour haptique et annonce VoiceOver. Un nouveau message remplace le précédent.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const counter = useRef(0);

  const show = (input: ToastInput) => {
    counter.current += 1;
    setToast({ ...input, id: counter.current });
    const tone = input.tone ?? 'success';
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(
        tone === 'error'
          ? Haptics.NotificationFeedbackType.Error
          : tone === 'warning'
            ? Haptics.NotificationFeedbackType.Warning
            : Haptics.NotificationFeedbackType.Success,
      );
    }
    AccessibilityInfo.announceForAccessibility(
      [input.title, input.message].filter(Boolean).join('. '),
    );
  };

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), toast.duration ?? motion.toast);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <ToastHost toast={toast} onDismiss={() => setToast(null)} />
    </ToastContext>
  );
}

export function useToast() {
  const show = use(ToastContext);
  if (!show) throw new Error('useToast doit être utilisé dans <ToastProvider>.');
  return show;
}

function ToastHost({ toast, onDismiss }: { toast: ToastState | null; onDismiss: () => void }) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  if (!toast) return null;
  const style = toastStyles[toast.tone ?? 'success'];
  const tone = theme.tones[style.tone];
  const Icon = style.icon;
  return (
    <View pointerEvents="box-none" style={[styles.host, { top: insets.top + spacing.sm }]}>
      <Animated.View
        key={toast.id}
        entering={FadeInUp.duration(motion.normal)}
        exiting={FadeOutUp.duration(motion.fast)}
        style={[styles.toast, styles.toastRow, { borderColor: tone.border }]}>
        <Pressable
          onPress={onDismiss}
          accessibilityRole="alert"
          accessibilityLabel={[toast.title, toast.message].filter(Boolean).join('. ')}
          accessibilityHint="Touchez pour fermer"
          style={styles.content}
          testID="toast">
          <View style={[styles.icon, { backgroundColor: tone.soft }]}>
            <Icon size={18} color={theme.colors[tone.foreground]} strokeWidth={2.2} />
          </View>
          <View style={styles.texts}>
            <Text variant="subhead" numberOfLines={2}>
              {toast.title}
            </Text>
            {toast.message ? (
              <Text variant="footnote" color="textSecondary" numberOfLines={3}>
                {toast.message}
              </Text>
            ) : null}
          </View>
        </Pressable>
        {toast.action ? (
          <Pressable
            onPress={() => {
              toast.action?.onPress();
              onDismiss();
            }}
            accessibilityRole="button"
            accessibilityLabel={toast.action.label}
            hitSlop={8}
            style={styles.action}
            testID="toast-action">
            <Text variant="subhead" color="accentText">
              {toast.action.label}
            </Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  toastRow: { flexDirection: 'row', alignItems: 'center' },
  action: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginRight: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSurface,
  },
  host: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
    zIndex: 1000,
  },
  toast: {
    width: '100%',
    maxWidth: 480,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
    ...shadows.floating,
  },
  content: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
}));
