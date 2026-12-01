import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { env } from '@/lib/env';
import { Card, Halo, Logo, Notice, Screen, Text, spacing } from '@/ui';

/**
 * Écran affiché lorsque la configuration Supabase est absente ou invalide.
 * En développement : instructions pour relier l'application à un serveur.
 * Dans une version compilée (TestFlight) : message clair pour le testeur, sans détail technique
 * (cas d'une version de validation compilée volontairement sans serveur).
 */
export function ConfigurationRequired({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);

  return (
    <Screen edges={['top', 'bottom']} backdrop={<Halo />}>
      <View style={styles.header}>
        <Logo />
      </View>
      <Text variant="display">
        {__DEV__ ? 'Configuration requise' : 'Version de test sans serveur'}
      </Text>
      <Text variant="callout" color="textSecondary">
        {__DEV__
          ? 'L’application n’est pas encore reliée à son serveur Supabase.'
          : 'Cette version sert uniquement à vérifier l’installation de GlassHub Pro. Elle n’est reliée à aucun serveur : la connexion, la recherche et le stock ne sont pas disponibles. Une version complète vous sera envoyée dans TestFlight.'}
      </Text>
      {env.usesSecretKeyByMistake ? (
        <Notice
          tone="danger"
          title="Clé secrète détectée"
          message="La variable EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY contient une clé secrète. Remplacez-la immédiatement par la clé publique (publishable) et révoquez la clé secrète."
        />
      ) : null}
      {__DEV__ ? (
        <Card>
          <Text variant="subhead" color="textSecondary">
            1. Copier .env.example en .env.local{'\n'}2. Renseigner EXPO_PUBLIC_SUPABASE_URL et
            EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY{'\n'}3. Relancer « npm start »
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingVertical: spacing.xxl },
});
