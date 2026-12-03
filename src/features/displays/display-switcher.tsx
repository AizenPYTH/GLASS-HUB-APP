import { Check, ChevronDown, LayoutGrid } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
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

/** Pastille du présentoir actif ; permet d'en changer lorsque la boutique en possède plusieurs. */
export function DisplaySwitcher() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { shop, display, selectDisplay } = useSession();
  const [open, setOpen] = useState(false);
  const displays = shop?.displays ?? [];
  if (!display) return null;

  const content = (
    <>
      <View style={styles.dot} />
      <LayoutGrid size={14} color={colors.accentText} />
      <Text variant="code" style={styles.code}>
        {display.code}
      </Text>
      {displays.length > 1 ? <ChevronDown size={14} color={colors.textSecondary} /> : null}
    </>
  );

  if (displays.length < 2) {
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
        accessibilityLabel={`Présentoir actif ${display.code}, changer de présentoir`}
        style={styles.pill}
        testID="display-switcher">
        {content}
      </PressableScale>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Choisir le présentoir">
        <ListGroup>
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
    // Liseré « Cristal » : contour bleu 1,5 pt et halo doux (présentoir actif).
    borderWidth: 1.5,
    borderColor: colors.accent,
    boxShadow: `0px 0px 0px 5px ${colors.accentSoft}${isDark ? '' : `, ${shadows.card.boxShadow}`}`,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.success },
  code: { fontSize: 13 },
}));
