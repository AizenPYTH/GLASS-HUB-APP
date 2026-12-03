import { Share2 } from 'lucide-react-native';
import { Share, StyleSheet, View } from 'react-native';

import { formatCode, invitationMessage } from '@/features/auth/login';
import { Button, Card, DataRow, Text, spacing } from '@/ui';

import type { NewCredentials } from './api';

/**
 * Code boutique + code d'activation (affichés une seule fois) + identifiant, avec un bouton
 * « Partager » (message, WhatsApp…). Ils s'affichent DANS la feuille qui a servi à les créer : sur
 * iPhone, fermer une feuille et en ouvrir une autre au même instant échoue sans message.
 */
export function CredentialsView({
  credentials,
  shopName,
  shopCode,
  onDone,
}: {
  credentials: NewCredentials;
  shopName: string;
  /** Repli quand la réponse du serveur ne contient pas le code boutique. */
  shopCode?: string | null;
  onDone: () => void;
}) {
  const code = credentials.shopCode ?? shopCode ?? null;
  return (
    <View style={styles.body}>
      <Card>
        {code ? <DataRow label="Code boutique" value={code} /> : null}
        <DataRow label="Code d’activation" value={formatCode(credentials.code)} />
        <DataRow label="Identifiant" value={credentials.loginId} last />
      </Card>
      <Text variant="footnote" color="textSecondary">
        Scanner le QR du présentoir, saisir le code boutique puis le code d’activation (une seule
        fois, sous 7 jours). Ce code ne sera plus affiché.
      </Text>
      <Button
        label="Partager"
        icon={Share2}
        onPress={() =>
          void Share.share({
            message: invitationMessage({
              shopName,
              shopCode: code,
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
      <Text variant="code" style={styles.hidden} testID="credentials-shop-code">
        {code ?? ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  // Valeurs brutes lisibles par les tests automatiques (masquées à l'écran et à VoiceOver).
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
