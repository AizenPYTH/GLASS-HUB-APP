import { router } from 'expo-router';
import { FlaskConical, X } from 'lucide-react-native';
import { View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { PressableScale, Text, makeStyles, radius, spacing, useTheme } from '@/ui';

import { isDemoDisplay } from './demo-display';
import { useDemoControls } from './use-demo';

/**
 * Bandeau affiché sur les écrans du présentoir pendant la démonstration : rappelle que le stock et
 * les ventes sont simulés sur l'appareil, et permet de quitter la démonstration à tout moment.
 */
export function DemoBanner({ compact = false }: { compact?: boolean }) {
  const { display } = useSession();
  const { colors } = useTheme();
  const styles = useStyles();
  const demo = useDemoControls();
  if (!isDemoDisplay(display?.id)) return null;

  return (
    <View style={styles.banner} accessibilityRole="alert" testID="demo-banner">
      <View style={styles.icon}>
        <FlaskConical size={18} color={colors.warning} strokeWidth={2.2} />
      </View>
      <View style={styles.texts}>
        <Text variant="subhead" color="warning" numberOfLines={1}>
          Mode démonstration
        </Text>
        <Text variant="footnote" color="textSecondary">
          {compact
            ? 'Présentoir GH-001 · stock simulé sur cet iPhone'
            : 'Présentoir GH-001 : stock et ventes simulés sur cet iPhone, aucune donnée réelle n’est modifiée. Références et modèles compatibles issus du vrai catalogue.'}
        </Text>
      </View>
      <PressableScale
        onPress={() => {
          demo.stop();
          router.replace('/');
        }}
        accessibilityLabel="Quitter la démonstration"
        hitSlop={8}
        style={styles.quit}
        testID="demo-quit">
        <X size={14} color={colors.warning} strokeWidth={2.4} />
        <Text variant="footnote" color="warning" style={styles.quitText}>
          Quitter
        </Text>
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles(({ colors }) => ({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  icon: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.warningSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
  quit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  quitText: { fontFamily: 'Inter_600SemiBold' },
}));
