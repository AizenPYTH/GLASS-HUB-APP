import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '../theme/tokens';
import { Text } from './text';

export type ScreenHeaderProps = {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  accessory?: ReactNode;
  /** Couleur du sur-titre : bleu (boutique) ou violet (espace SNOWOLF). */
  tone?: 'accent' | 'admin';
};

/** En-tête d'écran en grand titre, à la manière des apps iOS natives. */
export function ScreenHeader({
  title,
  eyebrow,
  subtitle,
  accessory,
  tone = 'accent',
}: ScreenHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.texts}>
        {eyebrow ? (
          <Text
            variant="caption"
            color={tone === 'admin' ? 'adminText' : 'accentText'}
            numberOfLines={1}>
            {eyebrow}
          </Text>
        ) : null}
        <Text variant="display" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="callout" color="textSecondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {accessory}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  texts: { flex: 1, gap: spacing.xs },
});
