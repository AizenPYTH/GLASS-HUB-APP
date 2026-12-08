import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useWebLayout } from '../theme/layout';
import { makeStyles, useTheme } from '../theme/theme';
import { radius, spacing, type Tone } from '../theme/tokens';
import { motion } from '../theme/motion';
import { Text } from './text';

export type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Pictogramme d'en-tête, coloré selon le ton (bleu par défaut, rouge pour une action destructrice). */
  icon?: LucideIcon;
  tone?: Tone;
  children: ReactNode;
  /** Contenu long (listes, formulaires) : défilement à l'intérieur de la feuille. */
  scrollable?: boolean;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Feuille modale ancrée en bas d'écran (rayon 28) : confirmations, saisies rapides.
 * Atelier : la feuille monte (translateY 105 % → 0, 360 ms, courbe « posée ») pendant que le voile
 * apparaît (220 ms) ; à la fermeture, l'inverse en 220 ms avant de quitter l'écran. Animations
 * réduites : fondu de 120 ms, sans déplacement.
 */
export function Sheet({
  visible,
  onClose,
  title,
  subtitle,
  icon: Icon,
  tone = 'accent',
  children,
  scrollable,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useStyles();
  const t = theme.tones[tone];
  const reduceMotion = useReducedMotion();
  const { height: windowHeight } = useWindowDimensions();
  // Site (> 860 px) : feuille centrée de 520 px, détachée du bord, au lieu de toute la largeur.
  const { desktop } = useWebLayout();
  // Reste affichée pendant l'animation de fermeture (mise à jour pendant le rendu à l'ouverture).
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);
  const scrim = useSharedValue(0);
  const sheetHeight = useSharedValue(windowHeight);
  useEffect(() => {
    if (!mounted) return;
    const duration = reduceMotion ? motion.instant + 30 : visible ? motion.slow : motion.normal;
    scrim.set(withTiming(visible ? 1 : 0, { duration: reduceMotion ? 120 : motion.normal }));
    progress.set(
      withTiming(visible ? 1 : 0, { duration, easing: motion.settle }, (finished) => {
        if (finished && !visible) scheduleOnRN(setMounted, false);
      }),
    );
  }, [visible, mounted, reduceMotion, progress, scrim]);
  const sheetStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: progress.get() }
      : { transform: [{ translateY: (1 - progress.get()) * sheetHeight.get() * 1.05 }] },
  );
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.get() }));
  const body = <View style={styles.content}>{children}</View>;
  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <AnimatedPressable
          style={[styles.backdrop, scrimStyle]}
          onPress={onClose}
          accessibilityLabel="Fermer"
        />
        <Animated.View
          onLayout={(event) => sheetHeight.set(event.nativeEvent.layout.height)}
          style={[
            styles.sheet,
            { paddingBottom: insets.bottom + spacing.xl },
            desktop ? styles.sheetDesktop : null,
            sheetStyle,
          ]}
          accessibilityViewIsModal>
          <View style={styles.handle} />
          <View style={styles.header}>
            {Icon ? (
              <View style={[styles.icon, { backgroundColor: t.soft, borderColor: t.border }]}>
                <Icon size={20} color={theme.colors[t.foreground]} />
              </View>
            ) : null}
            <View style={styles.headerTexts}>
              <Text variant="title2" accessibilityRole="header">
                {title}
              </Text>
              {subtitle ? (
                <Text variant="callout" color="textSecondary">
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </View>
          {scrollable ? (
            <ScrollView
              style={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {body}
            </ScrollView>
          ) : (
            body
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  flex: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  sheet: {
    maxHeight: '92%',
    backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    ...shadows.floating,
  },
  sheetDesktop: {
    alignSelf: 'center',
    width: 520,
    maxWidth: '100%',
    marginBottom: spacing.xl,
    borderRadius: radius.xxl,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.lg,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  headerTexts: { flex: 1, gap: spacing.xs },
  icon: {
    width: 42,
    height: 42,
    borderRadius: radius.md + 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flexGrow: 0 },
  content: { marginTop: spacing.lg, gap: spacing.md },
}));
