import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { env } from '@/lib/env';
import { Card, Logo, Notice, Screen, Text, spacing } from '@/ui';

/**
 * Écran affiché lorsque la configuration Supabase est absente ou invalide.
 * Ne peut apparaître qu'en développement : les builds EAS reçoivent leurs variables publiques.
 */
export function ConfigurationRequired({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Logo />
      </View>
      <Text variant="title1">Configuration requise</Text>
      <Text variant="callout" color="textSecondary">
        L’application n’est pas encore reliée à son serveur Supabase.
      </Text>
      {env.usesSecretKeyByMistake ? (
        <Notice
          tone="danger"
          title="Clé secrète détectée"
          message="La variable EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY contient une clé secrète. Remplacez-la immédiatement par la clé publique (publishable) et révoquez la clé secrète."
        />
      ) : null}
      <Card>
        <Text variant="subhead" color="textSecondary">
          1. Copier .env.example en .env.local{'\n'}2. Renseigner EXPO_PUBLIC_SUPABASE_URL et
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY{'\n'}3. Relancer « npm start »
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { paddingVertical: spacing.xxl },
});
