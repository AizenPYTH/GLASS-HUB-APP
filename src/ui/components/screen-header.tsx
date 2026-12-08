import type { ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { useWebLayout } from '../theme/layout';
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
  // iPhone SE (375 pt) : titre 28 pt pour qu'un mot ne soit jamais coupé à côté d'un accessoire.
  const compact = useWindowDimensions().width < 400;
  // Site (> 860 px) : titre 40 px / 700, interlettrage −0,035 em.
  const { desktop } = useWebLayout();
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
        <Text
          variant="display"
          accessibilityRole="header"
          style={desktop ? styles.desktopTitle : compact ? styles.compactTitle : null}>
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
  compactTitle: { fontSize: 28, lineHeight: 34 },
  desktopTitle: { fontSize: 40, lineHeight: 46, letterSpacing: -1.4 },
});
