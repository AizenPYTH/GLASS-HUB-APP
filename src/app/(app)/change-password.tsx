import { router } from 'expo-router';
import { KeyRound, Lock } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { changePassword } from '@/features/account/api';
import { passwordSchema } from '@/features/auth/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import {
  Button,
  NavBar,
  Notice,
  Screen,
  ScreenHeader,
  TextField,
  WebForm,
  spacing,
  useToast,
} from '@/ui';

/** Modification du mot de passe : l'actuel est exigé (protection d'un iPhone laissé déverrouillé). */
export default function ChangePasswordScreen() {
  const { context } = useSession();
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const email = context?.profile?.email ?? null;

  async function submit() {
    if (!email) {
      setError('Adresse e-mail du compte introuvable. Reconnectez-vous.');
      return;
    }
    if (!current) {
      setError('Saisissez votre mot de passe actuel.');
      return;
    }
    const parsed = passwordSchema.safeParse(next);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Mot de passe invalide.');
      return;
    }
    if (next !== confirmation) {
      setError('Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }
    if (next === current) {
      setError('Le nouveau mot de passe doit être différent de l’ancien.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await changePassword(email, current, next);
      toast({ tone: 'success', title: 'Mot de passe modifié' });
      router.back();
    } catch (e) {
      setError(toUserMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen maxWidth={640} keyboardAware>
      <NavBar fallbackHref="/account" />
      <ScreenHeader
        title="Mot de passe"
        subtitle="Votre nouveau mot de passe remplacera l’actuel sur tous vos appareils."
      />
      <WebForm style={styles.form} username={context?.account?.login_id ?? email}>
        <TextField
          label="Mot de passe actuel"
          icon={Lock}
          secure
          value={current}
          onChangeText={setCurrent}
          autoComplete="current-password"
          textContentType="password"
          testID="current-password"
        />
        <TextField
          label="Nouveau mot de passe"
          icon={KeyRound}
          secure
          value={next}
          onChangeText={setNext}
          autoComplete="new-password"
          textContentType="newPassword"
          hint="10 caractères minimum, avec majuscules, minuscules et chiffres."
          testID="new-password"
        />
        <TextField
          label="Confirmation"
          icon={KeyRound}
          secure
          value={confirmation}
          onChangeText={setConfirmation}
          autoComplete="new-password"
          textContentType="newPassword"
          testID="confirm-password"
        />
        {error ? <Notice tone="danger" message={error} /> : null}
        <Button
          label="Enregistrer"
          onPress={() => void submit()}
          loading={loading}
          testID="change-password-submit"
        />
      </WebForm>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg, marginTop: spacing.sm },
});
