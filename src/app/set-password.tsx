import { router, useLocalSearchParams } from 'expo-router';
import { KeyRound, Lock } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { passwordSchema, updatePassword } from '@/features/auth/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { Button, Halo, LogoMark, Notice, Screen, Text, TextField, spacing } from '@/ui';

const titles = {
  invite: {
    title: 'Activez votre compte',
    subtitle: 'Choisissez le mot de passe de votre espace GlassHub Pro.',
  },
  recovery: {
    title: 'Nouveau mot de passe',
    subtitle: 'Définissez un nouveau mot de passe pour votre compte.',
  },
  change: {
    title: 'Modifier le mot de passe',
    subtitle: 'Votre nouveau mot de passe remplacera l’actuel.',
  },
} as const;

export default function SetPasswordScreen() {
  const { mode = 'change' } = useLocalSearchParams<{ mode?: keyof typeof titles }>();
  const { status, refreshContext } = useSession();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const copy = titles[mode] ?? titles.change;

  async function submit() {
    const parsed = passwordSchema.safeParse(password);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Mot de passe invalide.');
      return;
    }
    if (password !== confirmation) {
      setError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await updatePassword(password);
      await refreshContext();
      router.replace('/');
    } catch (e) {
      setError(toUserMessage(e));
    } finally {
      setLoading(false);
    }
  }

  if (status !== 'signedIn') {
    return (
      <Screen edges={['top', 'bottom']} backdrop={<Halo height={320} />}>
        <Text variant="display" style={styles.sessionTitle}>
          Session requise
        </Text>
        <Notice
          tone="warning"
          message="Ouvrez le lien reçu par e-mail depuis cet iPhone pour continuer."
        />
        <Button label="Retour" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  return (
    <Screen keyboardAware edges={['top', 'bottom']} backdrop={<Halo height={360} />}>
      <View style={styles.header}>
        <LogoMark size={56} />
        <Text variant="display" accessibilityRole="header">
          {copy.title}
        </Text>
        <Text variant="callout" color="textSecondary">
          {copy.subtitle}
        </Text>
      </View>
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
        />
        <TextField
          label="Confirmation"
          icon={KeyRound}
          secure
          value={confirmation}
          onChangeText={setConfirmation}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        {error ? <Notice tone="danger" message={error} /> : null}
        <Button label="Enregistrer" onPress={submit} loading={loading} />
        {mode === 'change' ? (
          <Button label="Annuler" variant="ghost" onPress={() => router.back()} />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.md, marginTop: spacing.xxl, marginBottom: spacing.md },
  sessionTitle: { marginTop: spacing.xxl },
  form: { gap: spacing.lg },
});
