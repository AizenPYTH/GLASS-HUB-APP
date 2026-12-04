import {
  Mail,
  MessageCircle,
  MessageSquareText,
  Share2,
  type LucideIcon,
} from 'lucide-react-native';
import { Linking, Share, StyleSheet, View } from 'react-native';

import { formatCode, invitationMessage } from '@/features/auth/login';
import {
  Button,
  Card,
  DataRow,
  PressableScale,
  Text,
  makeStyles,
  radius,
  spacing,
  useTheme,
} from '@/ui';

import type { NewCredentials } from './api';
import { inviteLink, type InviteChannel } from './share-links';

/**
 * Code boutique + code d'activation (affichés une seule fois) + identifiant, puis l'envoi de
 * l'invitation : WhatsApp, SMS, e-mail en un geste, ou toute autre application (Snapchat,
 * Messenger…) par le partage de l'iPhone. Ils s'affichent DANS la feuille qui a servi à les créer :
 * sur iPhone, fermer une feuille et en ouvrir une autre au même instant échoue sans message.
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
  const message = invitationMessage({
    shopName,
    shopCode: code,
    loginId: credentials.loginId,
    code: credentials.code,
  });
  const shareSheet = () => void Share.share({ message });
  // Application absente (pas de compte Mail, par exemple) : le partage de l'iPhone prend le relais.
  const send = (channel: InviteChannel) =>
    void Linking.openURL(inviteLink(channel, message)).catch(shareSheet);
  return (
    <View style={styles.body}>
      <Card>
        {code ? <DataRow label="Code boutique" value={code} /> : null}
        <DataRow label="Code d’activation" value={formatCode(credentials.code)} />
        <DataRow label="Identifiant" value={credentials.loginId} last />
      </Card>
      <Text variant="footnote" color="textSecondary">
        Dans l’application : « Commencer », code boutique, puis code d’activation (une seule fois,
        sous 7 jours). Ce code ne sera plus affiché.
      </Text>
      <Text variant="caption" color="textTertiary" accessibilityRole="header">
        Envoyer l’invitation
      </Text>
      <View style={styles.channels}>
        <Channel
          label="WhatsApp"
          icon={MessageCircle}
          onPress={() => send('whatsapp')}
          testID="credentials-share-whatsapp"
        />
        <Channel
          label="SMS"
          icon={MessageSquareText}
          onPress={() => send('sms')}
          testID="credentials-share-sms"
        />
        <Channel
          label="E-mail"
          icon={Mail}
          onPress={() => send('email')}
          testID="credentials-share-email"
        />
        <Channel
          label="Autres"
          hint="Snapchat, Messenger, AirDrop…"
          icon={Share2}
          onPress={shareSheet}
          testID="credentials-share"
        />
      </View>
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

/** Un moyen d'envoi : pictogramme + libellé, compact (quatre côte à côte, même sur iPhone SE). */
function Channel({
  label,
  hint,
  icon: Icon,
  onPress,
  testID,
}: {
  label: string;
  hint?: string;
  icon: LucideIcon;
  onPress: () => void;
  testID: string;
}) {
  const { colors } = useTheme();
  const tile = useTileStyles();
  return (
    <PressableScale
      onPress={onPress}
      style={tile.tile}
      accessibilityRole="button"
      accessibilityLabel={`Envoyer par ${label}`}
      accessibilityHint={hint}
      testID={testID}>
      <View style={tile.icon}>
        <Icon size={20} color={colors.accentText} strokeWidth={2} />
      </View>
      <Text variant="footnote" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
    </PressableScale>
  );
}

const useTileStyles = makeStyles(({ colors }) => ({
  tile: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
}));

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  channels: { flexDirection: 'row', gap: spacing.sm },
  // Valeurs brutes lisibles par les tests automatiques (masquées à l'écran et à VoiceOver).
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
});
