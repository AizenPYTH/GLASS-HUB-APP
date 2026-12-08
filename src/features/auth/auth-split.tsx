import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { LogoMark, SlateCard, Text, spacing, useTheme, useWebLayout } from '@/ui';

type SlateText = { title?: string; lead?: string };

const DEFAULT_TITLE = 'Bienvenue';
const DEFAULT_LEAD = 'Munissez-vous du code boutique que vous avez reçu pour commencer.';

/** Ardoise de gauche des écrans de connexion du site : logo, titre et phrase d'accueil. */
export function AuthSlate({ title = DEFAULT_TITLE, lead = DEFAULT_LEAD }: SlateText) {
  return (
    <View style={styles.side}>
      <SlateCard style={styles.slate}>
        <View style={styles.brand}>
          <LogoMark size={44} />
          <Text variant="title2" color="onSlate">
            GlassHub Pro
          </Text>
        </View>
        <View style={styles.welcome}>
          <Text variant="display" color="onSlate" style={styles.title} selectable={false}>
            {title}
          </Text>
          <Text variant="callout" color="onSlateMuted" style={styles.lead}>
            {lead}
          </Text>
        </View>
      </SlateCard>
    </View>
  );
}

/**
 * Site (> 860 px) : écran partagé 50/50, ardoise à gauche et écran à droite. Sous 860 px et sur
 * iPhone : l'écran seul.
 */
export function AuthSplit({ children, ...text }: SlateText & { children: ReactNode }) {
  const { colors } = useTheme();
  const { desktop } = useWebLayout();
  // Arbre stable : passer sous 860 px ne remonte pas l'écran (ni la saisie en cours).
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {desktop ? <AuthSlate {...text} /> : null}
      <View style={styles.flex}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  flex: { flex: 1 },
  side: { flex: 1, padding: spacing.lg },
  slate: { flex: 1, padding: 56, justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  welcome: { gap: spacing.lg, maxWidth: 520 },
  title: { fontSize: 64, lineHeight: 68, letterSpacing: -2.24 },
  lead: { fontSize: 18, lineHeight: 26 },
});
