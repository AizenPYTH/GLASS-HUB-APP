import { router } from 'expo-router';
import { ChevronLeft, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { emailSchema, requestPasswordReset } from '@/features/auth/api';
import { toUserMessage } from '@/lib/errors';
import { Button, Halo, IconButton, Notice, Screen, Text, TextField, Enter, spacing } from '@/ui';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit() {
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Adresse e-mail invalide.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await requestPasswordReset(parsed.data);
      setSent(true);
    } catch (e) {
      setError(toUserMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen
      entrance={false}
      keyboardAware
      edges={['top', 'bottom']}
      backdrop={<Halo height={320} />}>
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel="Retour"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/sign-in'))}
        style={styles.back}
      />
      <Enter index={0} style={styles.header}>
        <Text variant="display" accessibilityRole="header">
          Mot de passe oublié
        </Text>
        <Text variant="callout" color="textSecondary">
          Saisissez l’adresse e-mail de votre compte : vous recevrez un lien pour définir un nouveau
          mot de passe.
        </Text>
      </Enter>
      {sent ? (
        <Notice
          tone="info"
          title="E-mail envoyé"
          message="Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé. Ouvrez-le depuis cet iPhone."
        />
      ) : (
        <Enter index={1} style={styles.form}>
          <TextField
            label="Adresse e-mail"
            icon={Mail}
            value={email}
            onChangeText={setEmail}
            error={error}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="send"
            onSubmitEditing={submit}
          />
          <Button label="Envoyer le lien" onPress={submit} loading={loading} />
        </Enter>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { marginTop: spacing.sm },
  header: { gap: spacing.md, marginTop: spacing.lg, marginBottom: spacing.md },
  form: { gap: spacing.lg },
});
