import { router } from 'expo-router';
import { ArrowRight, KeyRound } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { Button, Enter, Halo, Logo, Screen, Text, spacing } from '@/ui';

/**
 * Premier écran : rien à remplir. « Commencer » ouvre la saisie du code boutique (reçu avec la
 * livraison ou dans l'invitation d'un collègue) ; « J'ai déjà un compte » ouvre la connexion.
 */
export default function WelcomeScreen() {
  return (
    <Screen
      entrance={false}
      edges={['top', 'bottom']}
      contentStyle={styles.content}
      backdrop={<Halo height={520} />}>
      <Enter index={0} style={styles.hero}>
        <Logo size={44} />
        <Text variant="display" style={styles.title}>
          Bienvenue
        </Text>
        <Text variant="callout" color="textSecondary">
          Munissez-vous du code boutique que vous avez reçu pour commencer.
        </Text>
      </Enter>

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
});
