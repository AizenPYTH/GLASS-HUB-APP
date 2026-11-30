import { router, type Href } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '../theme/tokens';
import { IconButton } from './icon-button';
import { Text } from './text';

export type NavBarProps = {
  /** Titre court centré (facultatif : le grand titre reste dans le contenu). */
  title?: string;
  /** Écran de repli si l'historique est vide (ouverture par lien ou QR code). */
  fallbackHref?: Href;
  onBack?: () => void;
  right?: ReactNode;
};

/** Barre de navigation des écrans empilés : retour cohérent partout, sans écran blanc. */
export function NavBar({ title, fallbackHref = '/', onBack, right }: NavBarProps) {
  const goBack =
    onBack ??
    (() => {
      if (router.canGoBack()) router.back();
      else router.replace(fallbackHref);
    });
  return (
    <View style={styles.bar}>
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel="Retour"
        onPress={goBack}
        testID="nav-back"
      />
      <View style={styles.title}>
        {title ? (
          <Text variant="subhead" color="textSecondary" numberOfLines={1} align="center">
            {title}
          </Text>
        ) : null}
      </View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    minHeight: 52,
  },
  title: { flex: 1 },
  right: { minWidth: 44, alignItems: 'flex-end' },
});
