import { router } from 'expo-router';
import { ArrowRight, KeyRound } from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';

import { openAppStore, openLegalPage } from '@/features/legal/links';

import {
  Button,
  Enter,
  Halo,
  Logo,
  PressableScale,
  Screen,
  Text,
  spacing,
  useWebLayout,
} from '@/ui';

/**
 * Premier écran : rien à remplir. « Commencer » ouvre la saisie du code boutique (reçu avec la
 * livraison ou dans l'invitation d'un collègue) ; « J'ai déjà un compte » ouvre la connexion.
 */
export default function WelcomeScreen() {
  // Site : logo, « Bienvenue » et texte sont sur l'ardoise de gauche (voir (auth)/_layout).
  const { desktop } = useWebLayout();
  return (
    <Screen
      entrance={false}
      edges={['top', 'bottom']}
      maxWidth={400}
      desktopCentered
      contentStyle={desktop ? null : styles.content}
      backdrop={desktop ? null : <Halo height={520} />}>
      {desktop ? null : (
        <Enter index={0} style={styles.hero}>
          <Logo size={44} />
          <Text variant="display" style={styles.title}>
            Bienvenue
          </Text>
          <Text variant="callout" color="textSecondary">
            Munissez-vous du code boutique que vous avez reçu pour commencer.
          </Text>
        </Enter>
      )}

      <Enter index={1} style={styles.actions}>
        <Button
          label="Commencer"
          icon={ArrowRight}
          onPress={() => router.push('/boutique')}
          testID="welcome-shop-code"
        />
        <Button
          label="J’ai déjà un compte"
          variant="ghost"
          icon={KeyRound}
          onPress={() => router.push('/sign-in')}
          testID="welcome-sign-in"
        />
        <View style={styles.links}>
          <PressableScale
            accessibilityRole="link"
            hitSlop={12}
            onPress={() => openLegalPage('privacy')}
            testID="welcome-privacy">
            <Text variant="footnote" color="textTertiary">
              Confidentialité
            </Text>
          </PressableScale>
          <Text variant="footnote" color="textTertiary" accessible={false}>
            ·
          </Text>
          <PressableScale
            accessibilityRole="link"
            hitSlop={12}
            onPress={() => openLegalPage('support')}
            testID="welcome-support">
            <Text variant="footnote" color="textTertiary">
              Aide et contact
            </Text>
          </PressableScale>
          {Platform.OS === 'web' ? (
            <>
              <Text variant="footnote" color="textTertiary" accessible={false}>
                ·
              </Text>
              <PressableScale
                accessibilityRole="link"
                accessibilityLabel="Application iPhone sur l’App Store"
                hitSlop={12}
                onPress={openAppStore}
                testID="welcome-app-store">
                <Text variant="footnote" color="textTertiary">
                  App iPhone
                </Text>
              </PressableScale>
            </>
          ) : null}
        </View>
      </Enter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingTop: spacing.xxl,
    gap: spacing.xxxl,
  },
  hero: { gap: spacing.lg },
  title: { marginTop: spacing.lg },
  actions: { gap: spacing.sm },
  links: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
});
