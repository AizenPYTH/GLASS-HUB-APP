import { createContext, use, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { makeStyles, useTheme } from '../theme/theme';
import { screenPadding, spacing } from '../theme/tokens';

/**
 * Hauteur occupée par une barre d'onglets flottante au-dessus du contenu : les écrans défilants
 * réservent cet espace en bas pour que le dernier élément ne passe jamais sous la barre.
 */
const FloatingBarInsetContext = createContext(0);

export function FloatingBarInsetProvider({
  inset,
  children,
}: {
  inset: number;
  children: ReactNode;
}) {
  return <FloatingBarInsetContext value={inset}>{children}</FloatingBarInsetContext>;
}

/** Espace à réserver sous le contenu (0 hors des écrans à barre d'onglets). */
export function useFloatingBarInset() {
  return use(FloatingBarInsetContext);
}

export type ScreenProps = {
  children: ReactNode;
  /** Contenu défilant (par défaut). Mettre à false pour les listes virtualisées. */
  scroll?: boolean;
  edges?: Edge[];
  padded?: boolean;
  keyboardAware?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  footer?: ReactNode;
  /** Décor placé derrière le contenu (halo lumineux…). */
  backdrop?: ReactNode;
};

/** Conteneur d'écran : fond du thème, zones sûres iPhone, défilement et clavier gérés. */
export function Screen({
  children,
  scroll = true,
  edges = ['top'],
  padded = true,
  keyboardAware = false,
  refreshing,
  onRefresh,
  contentStyle,
  footer,
  backdrop,
}: ScreenProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const barInset = useFloatingBarInset();
  const bottomSpace = { paddingBottom: Math.max(spacing.huge, barInset) };
  const inner = scroll ? (
    <ScrollView
      contentContainerStyle={[
        padded ? styles.padded : null,
        styles.scrollContent,
        bottomSpace,
        contentStyle,
      ]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      scrollIndicatorInsets={{ bottom: barInset }}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={!!refreshing}
            onRefresh={onRefresh}
            tintColor={colors.textSecondary}
          />
        ) : undefined
      }>
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        styles.flex,
        padded ? styles.padded : null,
        barInset ? { paddingBottom: barInset - spacing.lg } : null,
        contentStyle,
      ]}>
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.root} edges={edges}>
      {backdrop}
      {keyboardAware ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {inner}
          {footer}
        </KeyboardAvoidingView>
      ) : (
        <>
          {inner}
          {footer}
        </>
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  padded: { paddingHorizontal: screenPadding },
  scrollContent: { gap: spacing.lg },
}));
