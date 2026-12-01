import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '../theme/theme';
import { radius, spacing, type Tone } from '../theme/tokens';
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

/** Feuille modale ancrée en bas d'écran (rayon 28) : confirmations, saisies rapides. */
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
  const body = <View style={styles.content}>{children}</View>;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fermer" />
        <View
          style={[styles.sheet, { paddingBottom: insets.bottom + spacing.xl }]}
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
        </View>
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
    borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    ...shadows.floating,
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
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flexGrow: 0 },
  content: { marginTop: spacing.lg, gap: spacing.md },
}));
