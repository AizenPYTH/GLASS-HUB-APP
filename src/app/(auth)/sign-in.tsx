import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Lock, Mail, ShieldCheck } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import { emailSchema, signInWithPassword } from '@/features/auth/api';
import { toUserMessage } from '@/lib/errors';
import {
  Button,
  Halo,
  IconButton,
  LogoMark,
  Notice,
  Screen,
  Text,
  TextField,
  Enter,
  spacing,
  useTheme,
} from '@/ui';

export default function SignInScreen() {
  const { colors } = useTheme();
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
    <Screen entrance={false} keyboardAware edges={['top', 'bottom']} backdrop={<Halo />}>
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel="Retour"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
        style={styles.back}
      />

      <Enter index={0} style={styles.header}>
        <LogoMark size={64} />
        <View style={styles.titles}>
          <Text variant="caption" color="accentText">
            GlassHub Pro
          </Text>
          <Text variant="hero" accessibilityRole="header">
            Connexion
          </Text>
          <Text variant="callout" color="textSecondary">
            Accédez à l’espace de votre boutique.
          </Text>
        </View>
      </Enter>

      {params.notice ? <Notice tone="info" message={params.notice} /> : null}

      <Enter index={1} style={styles.form}>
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
        <View style={styles.actions}>
          <Button label="Se connecter" onPress={submit} loading={loading} testID="sign-in-submit" />
          <Button
            label="Mot de passe oublié ?"
            variant="ghost"
            onPress={() => router.push('/forgot-password')}
          />
        </View>
      </Enter>

      <Enter index={2} style={styles.trust}>
        <ShieldCheck size={14} color={colors.textTertiary} />
        <Text variant="footnote" color="textTertiary">
          Connexion chiffrée · session conservée dans le trousseau
        </Text>
      </Enter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { marginTop: spacing.sm },
  header: { gap: spacing.xl, marginTop: spacing.lg, marginBottom: spacing.sm },
  titles: { gap: spacing.sm },
  form: { gap: spacing.md },
  actions: { gap: spacing.xs, marginTop: spacing.sm },
  trust: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    marginTop: spacing.lg,
  },
});
