import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LogoMark, SlateCard, Text, spacing, useTheme, useWebLayout } from '@/ui';

export const unstable_settings = { anchor: 'welcome' };

/**
 * Site (> 860 px) : écran partagé 50/50. À gauche l'ardoise (reflet lent), le logo et l'accueil ;
 * à droite les écrans existants (bienvenue, code boutique, connexion…) sur 400 px.
 * Sous 860 px et sur iPhone : les écrans seuls, comme avant.
 */
export default function AuthLayout() {
  const { colors } = useTheme();
  const { desktop } = useWebLayout();
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {desktop ? <WelcomeSlate /> : null}
      <View style={styles.flex}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: 'slide_from_right',
          }}
        />
      </View>
    </View>
  );
}

function WelcomeSlate() {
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
            Bienvenue
          </Text>
          <Text variant="callout" color="onSlateMuted" style={styles.lead}>
            Munissez-vous du code boutique que vous avez reçu pour commencer.
          </Text>
        </View>
      </SlateCard>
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
