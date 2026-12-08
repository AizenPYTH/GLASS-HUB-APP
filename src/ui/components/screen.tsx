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

import { desktopMetrics, useWebLayout } from '../theme/layout';
import { makeStyles, useTheme } from '../theme/theme';
import { screenPadding, spacing } from '../theme/tokens';
import { Enter } from './enter';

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
  /**
   * Entrée de l'écran (fondu + montée de 8 pt, 220 ms). Désactiver lorsque l'écran anime déjà
   * ses blocs un par un en cascade.
   */
  entrance?: boolean;
  /**
   * Site (> 860 px) : largeur maximale du contenu (1500 par défaut ; 640–900 pour les écrans de
   * lecture ou de réglage). Sans effet sur iPhone.
   */
  maxWidth?: number;
  /** Site (> 860 px) : contenu centré verticalement (écrans de connexion). */
  desktopCentered?: boolean;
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
  entrance = true,
  maxWidth = desktopMetrics.contentMaxWidth,
  desktopCentered = false,
}: ScreenProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const barInset = useFloatingBarInset();
  const { desktop } = useWebLayout();
  // Site : contenu centré, marges de 44 px, largeur bornée.
  const desktopFrame = desktop
    ? [
        styles.desktopFrame,
        { maxWidth: maxWidth + 2 * desktopMetrics.gutter },
        padded ? styles.desktopPadded : null,
        desktopCentered ? styles.desktopCentered : null,
      ]
    : null;
  const bottomSpace = { paddingBottom: Math.max(spacing.huge, barInset) };
  const content = scroll ? (
    <ScrollView
      contentContainerStyle={[
        padded ? styles.padded : null,
        styles.scrollContent,
        bottomSpace,
        desktopFrame,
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
        desktopFrame,
        contentStyle,
      ]}>
      {children}
    </View>
  );
  const inner = entrance ? <Enter style={styles.flex}>{content}</Enter> : content;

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
  desktopFrame: { width: '100%', alignSelf: 'center', paddingTop: spacing.xl },
  desktopPadded: { paddingHorizontal: desktopMetrics.gutter },
  desktopCentered: { flexGrow: 1, justifyContent: 'center' },
}));
