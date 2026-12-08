import { router } from 'expo-router';
import { ChevronLeft, KeyRound } from 'lucide-react-native';
import { StyleSheet } from 'react-native';

import { Button, EmptyState, Halo, IconButton, Screen, spacing } from '@/ui';

/**
 * Récupération simple, sans e-mail : un nouveau code provisoire est donné par le propriétaire de
 * la boutique (Compte → Équipe) ou, pour le propriétaire, par SNOWOLF.
 */
export default function ForgotPasswordScreen() {
  return (
    <Screen
      entrance={false}
      maxWidth={400}
      desktopCentered
      edges={['top', 'bottom']}
      backdrop={<Halo height={320} />}>
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel="Retour"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/sign-in'))}
        style={styles.back}
      />
      <EmptyState
        icon={KeyRound}
        title="Mot de passe oublié"
        message="Demandez un nouveau code au propriétaire de la boutique. Si vous êtes le propriétaire, contactez SNOWOLF."
        action={<Button label="Retour à la connexion" onPress={() => router.replace('/sign-in')} />}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ back: { marginTop: spacing.sm } });
