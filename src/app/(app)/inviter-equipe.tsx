import { Redirect, router } from 'expo-router';
import { Check, UserPlus, Users } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { useInviteColleague, useShopCode, type NewCredentials } from '@/features/team/api';
import { CredentialsView } from '@/features/team/credentials-view';
import { toUserMessage } from '@/lib/errors';
import {
  Button,
  Card,
  Enter,
  Halo,
  Notice,
  Screen,
  Text,
  TextField,
  spacing,
  useTheme,
} from '@/ui';

/**
 * Juste après la première connexion du responsable : inviter ses salariés (chacun son compte,
 * même boutique, même stock) ou « Je le ferai plus tard ». Jamais bloquant : l'invitation reste
 * dans Compte → Équipe.
 */
export default function TeamOnboardingScreen() {
  const { colors } = useTheme();
  const { shop, can } = useSession();
  const shopCode = useShopCode(shop?.shop_id);
  const invite = useInviteColleague();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<NewCredentials | null>(null);
  const [invited, setInvited] = useState<string[]>([]);

  if (!shop || !can('team.invite')) return <Redirect href="/" />;

  const finish = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const code = shopCode.data ?? '…';

  async function submit() {
    setError(null);
    const value = name.trim();
    if (value.length < 2) {
      setError('Saisissez le prénom de votre salarié.');
      return;
    }
    try {
      const result = await invite.mutateAsync({ shopId: shop!.shop_id, name: value });
      setCredentials(result);
      setInvited((list) => [...list, value]);
      setName('');
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  const steps = [
    'Saisissez le prénom de votre salarié : son invitation est créée.',
    `Envoyez-lui le message (SMS, WhatsApp…) : il contient le code boutique ${code} et son code d’activation personnel, valable 7 jours.`,
    'Sur son iPhone, il installe GlassHub Pro, touche « Commencer », saisit le code boutique puis son code d’activation.',
  ];

  return (
    <Screen maxWidth={640} keyboardAware edges={['top', 'bottom']} backdrop={<Halo height={360} />}>
      <Enter index={0} style={styles.header}>
        <View style={[styles.badge, { backgroundColor: colors.accentSoft }]}>
          <Users size={26} color={colors.accentText} />
        </View>
        <Text variant="caption" color="accentText">
          {shop.shop_name}
        </Text>
        <Text variant="hero" accessibilityRole="header" testID="onboarding-title">
          Invitez votre équipe
        </Text>
        <Text variant="callout" color="textSecondary">
          Chaque salarié a son propre compte et voit le même stock que vous.
        </Text>
      </Enter>

      <Enter index={1}>
        <Card>
          <View style={styles.steps}>
            {steps.map((step, index) => (
              <View key={index} style={styles.step}>
                <View style={[styles.stepNumber, { backgroundColor: colors.accentSoft }]}>
                  <Text variant="footnote" color="accentText">
                    {index + 1}
                  </Text>
                </View>
                <Text variant="callout" style={styles.stepText}>
                  {step}
                </Text>
              </View>
            ))}
          </View>
        </Card>
      </Enter>

      <Enter index={2} style={styles.form}>
        {credentials ? (
          <Card testID="onboarding-credentials">
            <CredentialsView
              credentials={credentials}
              shopName={shop.shop_name}
              shopCode={shopCode.data}
              onDone={() => setCredentials(null)}
            />
          </Card>
        ) : (
          <>
            <TextField
              label={invited.length ? 'Prénom d’un autre salarié' : 'Prénom du salarié'}
              icon={UserPlus}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              maxLength={80}
              returnKeyType="go"
              onSubmitEditing={submit}
              testID="onboarding-name"
            />
            {error ? <Notice tone="danger" message={error} /> : null}
            <Button
              label="Créer son invitation"
              icon={UserPlus}
              onPress={submit}
              loading={invite.isPending}
              testID="onboarding-invite"
            />
          </>
        )}

        {invited.length ? (
          <View style={styles.invited} testID="onboarding-invited">
            {invited.map((person, index) => (
              <View key={`${person}-${index}`} style={styles.invitedRow}>
                <Check size={16} color={colors.success} />
                <Text variant="footnote" color="textSecondary">
                  Invitation créée pour {person}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </Enter>

      <Enter index={3} style={styles.footer}>
        {invited.length ? (
          <Button
            label="Continuer vers l’application"
            onPress={finish}
            testID="onboarding-continue"
          />
        ) : (
          <Button
            label="Je le ferai plus tard"
            variant="ghost"
            onPress={finish}
            testID="onboarding-later"
          />
        )}
        <Text variant="footnote" color="textTertiary" style={styles.center}>
          Vous retrouverez l’invitation des salariés dans Compte → Équipe.
        </Text>
      </Enter>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.sm, marginTop: spacing.lg, marginBottom: spacing.sm },
  badge: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  steps: { gap: spacing.md },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1 },
  form: { gap: spacing.md },
  invited: { gap: spacing.xs },
  invitedRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  footer: { gap: spacing.sm, marginTop: spacing.sm },
  center: { textAlign: 'center' },
});
