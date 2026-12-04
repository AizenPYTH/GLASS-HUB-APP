import { KeyRound, Lock, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  completeFirstLogin,
  emailSchema,
  passwordSchema,
  updatePassword,
} from '@/features/auth/api';
import { useSession } from '@/features/auth/session-provider';
import { markTeamOnboarding } from '@/features/team/onboarding';
import { toUserMessage } from '@/lib/errors';
import {
  Button,
  Card,
  DataRow,
  EmptyState,
  Halo,
  LogoMark,
  Notice,
  Screen,
  Text,
  TextField,
  spacing,
} from '@/ui';

/**
 * Première connexion (obligatoire) : nouveau mot de passe, confirmation, adresse e-mail.
 * Ensuite, la boutique s'ouvre directement.
 */
export default function FirstLoginScreen() {
  const { context, session, refreshContext, signOut } = useSession();
  const loginId = context?.account?.login_id ?? null;
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (context?.account?.code_expired) {
    return (
      <Screen edges={['top', 'bottom']} backdrop={<Halo height={320} />}>
        <EmptyState
          icon={KeyRound}
          title="Code expiré"
          message="Demandez un nouveau code à la personne qui vous a invité (ou à SNOWOLF)."
          action={<Button label="Retour" onPress={() => void signOut()} />}
        />
      </Screen>
    );
  }

  async function submit() {
    const parsedPassword = passwordSchema.safeParse(password);
    if (!parsedPassword.success) {
      setError(parsedPassword.error.issues[0]?.message ?? 'Mot de passe invalide.');
      return;
    }
    if (password !== confirmation) {
      setError('Les deux mots de passe ne sont pas identiques.');
      return;
    }
    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) {
      setError(parsedEmail.error.issues[0]?.message ?? 'Adresse e-mail invalide.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await updatePassword(password);
      await completeFirstLogin(parsedEmail.data);
      // Responsable : la page « Invitez votre équipe » s'ouvrira une fois, juste après.
      if (session?.user.id) await markTeamOnboarding(session.user.id);
      // La navigation s'ouvre sur la boutique dès que le contexte est à jour.
      await refreshContext();
    } catch (e) {
      setError(toUserMessage(e));
      setLoading(false);
    }
  }

  return (
    <Screen keyboardAware edges={['top', 'bottom']} backdrop={<Halo height={360} />}>
      <View style={styles.header}>
        <LogoMark size={56} />
        <Text variant="display" accessibilityRole="header">
          Votre mot de passe
        </Text>
        <Text variant="callout" color="textSecondary">
          Première connexion : choisissez votre mot de passe.
        </Text>
      </View>
      {loginId ? (
        <Card testID="first-login-id">
          <DataRow label="Votre identifiant" value={loginId} mono last />
        </Card>
      ) : null}
      {loginId ? (
        <Text variant="footnote" color="textSecondary">
          Notez-le : avec votre mot de passe, il sert à vous reconnecter.
        </Text>
      ) : null}
      <View style={styles.form}>
        <TextField
          label="Nouveau mot de passe"
          icon={Lock}
          secure
          value={password}
          onChangeText={setPassword}
          autoComplete="new-password"
          textContentType="newPassword"
          hint="10 caractères minimum, avec majuscules, minuscules et chiffres."
          testID="first-password"
        />
        <TextField
          label="Confirmer le mot de passe"
          icon={KeyRound}
          secure
          value={confirmation}
          onChangeText={setConfirmation}
          autoComplete="new-password"
          textContentType="newPassword"
          testID="first-confirmation"
        />
        <TextField
          label="Votre adresse e-mail"
          icon={Mail}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="done"
          onSubmitEditing={submit}
          placeholder="vous@boutique.fr"
          testID="first-email"
        />
        {error ? <Notice tone="danger" message={error} /> : null}
        <Button label="Valider" onPress={submit} loading={loading} testID="first-submit" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.md, marginTop: spacing.xxl, marginBottom: spacing.md },
  form: { gap: spacing.lg },
});
