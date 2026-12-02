import { Share2 } from 'lucide-react-native';
import { Share, StyleSheet, View } from 'react-native';

import { formatCode, invitationMessage } from '@/features/auth/login';
import { Button, Card, DataRow, Sheet, Text, spacing } from '@/ui';

import type { NewCredentials } from './api';

/**
 * Identifiant + code provisoire, affichés une seule fois, avec un bouton « Partager » (message,
 * WhatsApp…). Le code ne sert qu'une fois : à la première connexion, un mot de passe est choisi.
 */
export function CredentialsSheet({
  credentials,
  shopName,
  title = 'Invitation prête',
  onClose,
}: {
  credentials: NewCredentials | null;
  shopName: string;
  title?: string;
  onClose: () => void;
}) {
  return (
    <Sheet visible={!!credentials} onClose={onClose} title={title} icon={Share2}>
      {credentials ? (
        <View style={styles.body}>
          <Card>
            <DataRow label="Identifiant" value={credentials.loginId} />
            <DataRow label="Code" value={formatCode(credentials.code)} last />
          </Card>
          <Text variant="footnote" color="textSecondary">
            À utiliser une seule fois, sous 7 jours. Ce code ne sera plus affiché.
          </Text>
          <Button
            label="Partager"
            icon={Share2}
            onPress={() =>
              void Share.share({
                message: invitationMessage({
                  shopName,
                  loginId: credentials.loginId,
                  code: credentials.code,
                }),
              })
            }
            testID="credentials-share"
          />
          <Button label="Terminé" variant="ghost" onPress={onClose} testID="credentials-done" />
          <Text variant="code" style={styles.hidden} testID="credentials-login">
            {credentials.loginId}
          </Text>
          <Text variant="code" style={styles.hidden} testID="credentials-code">
            {credentials.code}
          </Text>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  // Valeurs brutes lisibles par les tests automatiques (masquées à l'écran et à VoiceOver).
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
