import { ChevronDown, LayoutGrid } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { Button, PressableScale, Sheet, Text, colors, radius, spacing } from '@/ui';

/** Pastille du présentoir actif ; permet d'en changer lorsque la boutique en possède plusieurs. */
export function DisplaySwitcher() {
  const { shop, display, selectDisplay } = useSession();
  const [open, setOpen] = useState(false);
  const displays = shop?.displays ?? [];
  if (!display) return null;

  const content = (
    <>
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
        style={styles.pill}>
        {content}
      </PressableScale>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Choisir le présentoir">
        {displays.map((d) => (
          <Button
            key={d.id}
            label={d.name ? `${d.code} · ${d.name}` : d.code}
            variant={d.id === display.id ? 'primary' : 'secondary'}
            onPress={() => {
              selectDisplay(d.id);
              setOpen(false);
            }}
          />
        ))}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    minHeight: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.accentBorder,
  },
  code: { fontSize: 13 },
});
