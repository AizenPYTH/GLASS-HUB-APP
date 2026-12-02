import { router } from 'expo-router';
import { Check, ChevronDown, FlaskConical, LayoutGrid, LogOut } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { isDemoDisplay } from '@/features/demo/demo-display';
import { useDemoControls } from '@/features/demo/use-demo';
import {
  ListGroup,
  ListRow,
  PressableScale,
  Sheet,
  Text,
  makeStyles,
  radius,
  spacing,
  useTheme,
} from '@/ui';

/**
 * Pastille du présentoir actif ; permet d'en changer lorsque la boutique en possède plusieurs.
 * Pendant la démonstration, elle porte la mention « DÉMO » et permet de la quitter.
 */
export function DisplaySwitcher() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { shop, display, selectDisplay } = useSession();
  const demoControls = useDemoControls();
  const [open, setOpen] = useState(false);
  const displays = shop?.displays ?? [];
  if (!display) return null;
  const demo = isDemoDisplay(display.id);

  const content = (
    <>
      <View style={[styles.dot, demo ? styles.dotDemo : null]} />
      {demo ? (
        <FlaskConical size={14} color={colors.warning} />
      ) : (
        <LayoutGrid size={14} color={colors.accentText} />
      )}
      <Text variant="code" style={styles.code}>
        {display.code}
      </Text>
      {demo ? (
        <Text variant="caption" color="warning" style={styles.demoTag}>
          Démo
        </Text>
      ) : null}
      {demo || displays.length > 1 ? <ChevronDown size={14} color={colors.textSecondary} /> : null}
    </>
  );

  if (!demo && displays.length < 2) {
    return (
      <View style={styles.pill} accessible accessibilityLabel={`Présentoir actif ${display.code}`}>
        {content}
      </View>
    );
  }

  return (
    <>
      <PressableScale
        onPress={() => setOpen(true)}
        accessibilityLabel={
          demo
            ? `Présentoir de démonstration ${display.code}, quitter ou changer de présentoir`
            : `Présentoir actif ${display.code}, changer de présentoir`
        }
        style={[styles.pill, demo ? styles.pillDemo : null]}
        testID="display-switcher">
        {content}
      </PressableScale>
      <Sheet
        visible={open}
        onClose={() => setOpen(false)}
        title={demo ? 'Démonstration en cours' : 'Choisir le présentoir'}
        subtitle={
          demo ? 'Le présentoir GH-001 de démonstration est simulé sur cet iPhone.' : undefined
        }>
        <ListGroup>
          {demo ? (
            <ListRow
              icon={LogOut}
              title="Quitter la démonstration"
              subtitle="Le stock et les ventes de démonstration sont effacés"
              onPress={() => {
                setOpen(false);
                demoControls.stop();
                router.replace('/');
              }}
              testID="demo-quit-sheet"
            />
          ) : null}
          {displays.map((d) => (
            <ListRow
              key={d.id}
              icon={LayoutGrid}
              title={d.code}
              subtitle={d.name ?? undefined}
              showChevron={false}
              trailing={d.id === display.id ? <Check size={18} color={colors.accentText} /> : null}
              onPress={() => {
                selectDisplay(d.id);
                setOpen(false);
              }}
            />
          ))}
        </ListGroup>
      </Sheet>
    </>
  );
}

const useStyles = makeStyles(({ colors, shadows, isDark }) => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: isDark ? StyleSheet.hairlineWidth : 1,
    borderColor: colors.accentBorder,
    ...shadows.card,
  },
  pillDemo: { borderColor: colors.warningBorder, backgroundColor: colors.warningSoft },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
  dotDemo: { backgroundColor: colors.warning },
  code: { fontSize: 13 },
  demoTag: { fontSize: 10, letterSpacing: 0.6 },
}));
