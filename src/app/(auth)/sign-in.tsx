import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Lock, ShieldCheck, UserRound } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type TextInputInstance } from 'react-native';

import { signInWithLogin } from '@/features/auth/api';
import { loginEmailFor } from '@/features/auth/login';
import { readRemembered, remember } from '@/features/auth/remembered';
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
  WebForm,
  spacing,
  useTheme,
  useWebLayout,
} from '@/ui';

export default function SignInScreen() {
  const { colors } = useTheme();
  const { desktop } = useWebLayout();
  const params = useLocalSearchParams<{ notice?: string; login?: string; shop?: string }>();
  const [login, setLogin] = useState(params.login ?? '');
  const [shopName, setShopName] = useState(params.shop ?? '');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  // Appareil déjà utilisé : identifiant et boutique déjà remplis (jamais le mot de passe).
  useEffect(() => {
    void readRemembered().then((value) => {
      if (value.loginId) setLogin((current) => current || value.loginId!);
      if (value.shopName) setShopName((current) => current || value.shopName!);
    });
  }, []);

  async function submit() {
    setFormError(null);
    if (!loginEmailFor(login)) {
      setLoginError('Saisissez l’identifiant de votre fiche (ex. julien-4821).');
      return;
    }
    setLoginError(null);
    if (!password) {
      setFormError('Saisissez votre mot de passe ou votre code.');
      return;
    }
    setLoading(true);
    try {
      await signInWithLogin(login, password);
      if (!login.includes('@')) void remember({ loginId: login.trim().toLowerCase() });
      // La navigation est assurée par les routes protégées dès que la session est active.
    } catch (error) {
      setFormError(toUserMessage(error, 'Connexion impossible. Réessayez.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen
      entrance={false}
      maxWidth={400}
      desktopCentered
      keyboardAware
      edges={['top', 'bottom']}
      backdrop={<Halo />}>
      <IconButton
        icon={ChevronLeft}
        accessibilityLabel="Retour"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/welcome'))}
        style={styles.back}
      />

      <Enter index={0} style={styles.header}>
        {desktop ? null : (
          <View style={styles.logo}>
            <LogoMark size={72} />
          </View>
        )}
        <View style={styles.titles}>
          {desktop ? null : (
            <Text variant="caption" color="accentText">
              GlassHub Pro
            </Text>
          )}
          <Text variant="hero" accessibilityRole="header">
            Connexion
          </Text>
          <Text variant="callout" color="textSecondary" testID="sign-in-shop">
            {shopName
              ? `${shopName} · votre identifiant et votre mot de passe.`
              : 'Votre identifiant et votre mot de passe.'}
          </Text>
        </View>
      </Enter>

      {params.notice ? <Notice tone="info" message={params.notice} /> : null}

      <Enter index={1}>
        <WebForm style={styles.form} testID="sign-in-form">
          <TextField
            label="Identifiant"
            icon={UserRound}
            value={login}
            onChangeText={setLogin}
            error={loginError}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            placeholder="julien-4821"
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
            <Button
              label="Se connecter"
              onPress={submit}
              loading={loading}
              testID="sign-in-submit"
            />
            <Button
              label="Mot de passe oublié ?"
              variant="ghost"
              onPress={() => router.push('/forgot-password')}
            />
            <Button
              label="Première connexion"
              variant="ghost"
              onPress={() => router.push('/boutique')}
              testID="sign-in-first"
            />
          </View>
        </WebForm>
      </Enter>

      <Enter index={2} style={styles.trust}>
        <ShieldCheck size={14} color={colors.textTertiary} />
        <Text variant="footnote" color="textTertiary">
          {Platform.OS === 'web'
            ? 'Connexion chiffrée · session conservée dans ce navigateur'
            : 'Connexion chiffrée · session conservée dans le trousseau'}
        </Text>
      </Enter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  logo: {
    alignSelf: 'flex-start',
    borderRadius: 18,
    boxShadow: '0px 18px 40px rgba(47, 107, 255, 0.35)',
  },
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
