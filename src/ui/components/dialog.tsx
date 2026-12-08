import { X } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { motion } from '../theme/motion';
import { makeStyles } from '../theme/theme';
import { radius, spacing } from '../theme/tokens';
import { IconButton } from './icon-button';
import { Text } from './text';

export type DialogProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  /** Largeur de la boîte (440 par défaut). */
  width?: number;
  children: ReactNode;
  testID?: string;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Site (> 860 px) : boîte de dialogue centrée, à la place d'un écran plein sur iPhone.
 * Le focus reste dans la boîte, Échap ou le voile la ferment et le focus revient sur le bouton
 * qui l'a ouverte (Modal de react-native-web). Entrée : fondu + 0,96 → 1 (280 ms, « posée ») ;
 * animations réduites : fondu de 120 ms, sans échelle.
 */
export function Dialog({ visible, onClose, title, width = 440, children, testID }: DialogProps) {
  const styles = useStyles();
  const reduceMotion = useReducedMotion();
  // Reste affichée pendant l'animation de fermeture (mise à jour pendant le rendu à l'ouverture).
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!mounted) return;
    const duration = reduceMotion ? 120 : visible ? 280 : motion.normal;
    progress.set(
      withTiming(visible ? 1 : 0, { duration, easing: motion.settle }, (finished) => {
        if (finished && !visible) scheduleOnRN(setMounted, false);
      }),
    );
  }, [visible, mounted, reduceMotion, progress]);
  const boxStyle = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: progress.get() }
      : { opacity: progress.get(), transform: [{ scale: 0.96 + 0.04 * progress.get() }] },
  );
  const scrimStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.center}>
        <AnimatedPressable
          style={[styles.backdrop, scrimStyle]}
          onPress={onClose}
          accessibilityLabel="Fermer"
          tabIndex={-1}
        />
        <Animated.View
          style={[styles.box, { width }, boxStyle]}
          accessibilityViewIsModal
          role="dialog"
          aria-modal
          aria-label={title}
          testID={testID}>
          <View style={styles.header}>
            <Text variant="title3" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            <IconButton
              icon={X}
              accessibilityLabel="Fermer"
              onPress={onClose}
              testID="dialog-close"
            />
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  box: {
    maxWidth: '100%',
    maxHeight: '92%',
    backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
    borderRadius: radius.xxl,
    overflow: 'hidden',
    ...shadows.floating,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.xl,
    paddingRight: spacing.md,
    paddingTop: spacing.md,
  },
  title: { flex: 1 },
  scroll: { flexGrow: 0 },
  content: { padding: spacing.xl, paddingTop: spacing.sm, gap: spacing.lg },
}));
