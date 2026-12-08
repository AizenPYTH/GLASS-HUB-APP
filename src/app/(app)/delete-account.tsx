import { CircleCheck, Trash2, TriangleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useMyDeletionRequest, useRequestAccountDeletion } from '@/features/account/api';
import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import {
  Button,
  Card,
  ConfirmSheet,
  EmptyState,
  NavBar,
  Notice,
  Screen,
  ScreenHeader,
  Text,
  TextField,
  spacing,
} from '@/ui';

const CONFIRM_WORD = 'SUPPRIMER';

/**
 * Suppression de compte initiée depuis l'application (exigence App Store 5.1.1 v).
 * Les accès sont coupés immédiatement ; SNOWOLF anonymise puis supprime le compte sous 30 jours.
 * L'historique des ventes et du stock des boutiques est conservé, sans données personnelles.
 */
export default function DeleteAccountScreen() {
  const { shop, signOut } = useSession();
  const pending = useMyDeletionRequest();
  const request = useRequestAccountDeletion();
  const [reason, setReason] = useState('');
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setError(null);
    try {
      await request.mutateAsync(reason.trim() || null);
      setOpen(false);
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  if (pending.data) {
    return (
      <Screen maxWidth={640}>
        <NavBar fallbackHref="/account" />
        <EmptyState
          icon={CircleCheck}
          title="Demande enregistrée"
          message={`Votre demande du ${formatDateTime(pending.data.requested_at)} est en cours de traitement par SNOWOLF. Vos accès aux boutiques sont désactivés.`}
          action={
            <Button label="Se déconnecter" variant="secondary" onPress={() => void signOut()} />
          }
        />
      </Screen>
    );
  }

  return (
    <Screen maxWidth={640} keyboardAware>
      <NavBar fallbackHref="/account" />
      <ScreenHeader title="Supprimer mon compte" />
      <Card>
        <View style={styles.list}>
          <Text variant="bodyStrong">Ce qui se passe :</Text>
          <Text variant="callout" color="textSecondary">
            • Vos accès à toutes les boutiques sont coupés immédiatement.
          </Text>
          <Text variant="callout" color="textSecondary">
            • Sous 30 jours, SNOWOLF supprime définitivement votre compte et vos données
            personnelles (nom, e-mail, téléphone).
          </Text>
          <Text variant="callout" color="textSecondary">
            • L’historique des ventes et du stock de la boutique est conservé, sans votre nom.
          </Text>
        </View>
      </Card>
      {shop?.is_owner ? (
        <Notice
          tone="warning"
          title="Vous êtes propriétaire de la boutique"
          message="Contactez SNOWOLF pour transmettre la boutique à une autre personne : sans propriétaire actif, plus personne ne pourra gérer l’équipe."
        />
      ) : null}
      <TextField
        label="Motif (facultatif)"
        value={reason}
        onChangeText={setReason}
        maxLength={500}
        multiline
        placeholder="Aidez-nous à nous améliorer"
      />
      <Button
        label="Demander la suppression"
        icon={Trash2}
        variant="danger"
        onPress={() => {
          setError(null);
          setTyped('');
          setOpen(true);
        }}
        testID="delete-account-start"
      />

      <ConfirmSheet
        visible={open}
        onClose={() => setOpen(false)}
        title="Confirmer la suppression ?"
        message={`Saisissez ${CONFIRM_WORD} pour confirmer. Vos accès seront coupés immédiatement.`}
        icon={TriangleAlert}
        tone="danger"
        confirmLabel="Supprimer mon compte"
        cancelLabel="Garder mon compte"
        confirmDisabled={typed.trim().toUpperCase() !== CONFIRM_WORD}
        loading={request.isPending}
        error={error}
        onConfirm={() => void confirm()}
        testID="delete-account-confirm">
        <TextField
          label={`Saisissez ${CONFIRM_WORD}`}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
          testID="delete-account-word"
        />
      </ConfirmSheet>
      <Text variant="footnote" color="textTertiary" style={styles.note}>
        Besoin d’aide ? Contactez SNOWOLF avant de supprimer votre compte.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  note: { textAlign: 'center' },
});
