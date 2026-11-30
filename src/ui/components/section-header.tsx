import { StyleSheet, View } from 'react-native';

import { spacing } from '../theme/tokens';
import { PressableScale } from './pressable-scale';
import { Text } from './text';

export type SectionHeaderProps = {
  title: string;
  /** Lien d'action à droite (« Tout voir », « Gérer »…). */
  action?: { label: string; onPress: () => void };
  count?: number;
};

/** Titre de section en petites capitales, avec compteur et action optionnels. */
export function SectionHeader({ title, action, count }: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <Text
        variant="caption"
        color="textTertiary"
        accessibilityRole="header"
        style={styles.title}
        numberOfLines={1}>
        {count === undefined ? title : `${title} · ${count}`}
      </Text>
      {action ? (
        <PressableScale
          onPress={action.onPress}
          accessibilityLabel={action.label}
          hitSlop={10}
          style={styles.action}>
          <Text variant="subhead" color="accentText">
            {action.label}
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    marginTop: spacing.xs,
    marginBottom: -spacing.xs,
  },
  title: { flex: 1 },
  action: { paddingVertical: spacing.xs },
});
