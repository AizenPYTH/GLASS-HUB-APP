import { Share2 } from 'lucide-react-native';
import { Share, StyleSheet, View } from 'react-native';

import { formatCode, invitationMessage } from '@/features/auth/login';
import { Button, Card, DataRow, Text, spacing } from '@/ui';

import type { NewCredentials } from './api';

/**
 * Identifiant + code provisoire, affichés une seule fois, avec un bouton « Partager » (message,
 * WhatsApp…). Ils s'affichent DANS la feuille qui a servi à les créer : sur iPhone, fermer une
 * feuille et en ouvrir une autre au même instant échoue sans message (bouton « sans effet »).
 */
/** Identifiant + code (affichés une seule fois) et bouton « Partager ». À placer dans une feuille. */
export function CredentialsView({
  credentials,
  shopName,
  onDone,
}: {
  credentials: NewCredentials;
  shopName: string;
  onDone: () => void;
}) {
  return (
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
      <Button label="Terminé" variant="ghost" onPress={onDone} testID="credentials-done" />
      <Text variant="code" style={styles.hidden} testID="credentials-login">
        {credentials.loginId}
      </Text>
      <Text variant="code" style={styles.hidden} testID="credentials-code">
        {credentials.code}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  // Valeurs brutes lisibles par les tests automatiques (masquées à l'écran et à VoiceOver).
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
