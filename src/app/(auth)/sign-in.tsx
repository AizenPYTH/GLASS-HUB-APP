import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Lock, Mail } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import { emailSchema, signInWithPassword } from '@/features/auth/api';
import { toUserMessage } from '@/lib/errors';
import { Button, Logo, Notice, PressableScale, Screen, Text, TextField, colors, spacing } from '@/ui';

export default function SignInScreen() {
  const params = useLocalSearchParams<{ notice?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  async function submit() {
    setFormError(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message ?? 'Adresse e-mail invalide.');
      return;
    }
    setEmailError(null);
    if (!password) {
      setFormError('Saisissez votre mot de passe.');
      return;
    }
    setLoading(true);
    try {
      await signInWithPassword(parsed.data, password);
      // La navigation est assurée par les routes protégées dès que la session est active.
    } catch (error) {
      setFormError(toUserMessage(error, 'Connexion impossible. Réessayez.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen keyboardAware edges={['top', 'bottom']}>
      <PressableScale
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
        accessibilityLabel="Retour"
        style={styles.back}>
        <ArrowLeft size={22} color={colors.text} />
      </PressableScale>

      <View style={styles.header}>
        <Logo size={36} />
        <Text variant="title1">Connexion</Text>
        <Text variant="callout" color="textSecondary">
          Accédez à l’espace de votre boutique.
        </Text>
      </View>

      {params.notice ? <Notice tone="info" message={params.notice} /> : null}

      <View style={styles.form}>
        <TextField
          label="Adresse e-mail"
          icon={Mail}
          value={email}
          onChangeText={setEmail}
          error={emailError}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          placeholder="vous@boutique.fr"
          testID="sign-in-email"
        />
        <TextField
          ref={passwordRef}
          label="Mot de passe"
          icon={Lock}
          secure
          value={password}
          onChangeText={setPassword}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          testID="sign-in-password"
        />
        {formError ? <Notice tone="danger" message={formError} /> : null}
        <Button label="Se connecter" onPress={submit} loading={loading} testID="sign-in-submit" />
        <Button label="Mot de passe oublié ?" variant="ghost" onPress={() => router.push('/forgot-password')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { width: 44, height: 44, justifyContent: 'center', marginTop: spacing.sm },
  header: { gap: spacing.md, marginTop: spacing.md, marginBottom: spacing.md },
  form: { gap: spacing.lg },
});
