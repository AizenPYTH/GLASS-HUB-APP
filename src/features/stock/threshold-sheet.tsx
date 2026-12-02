import { BellRing } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { isDemoDisplay } from '@/features/demo/demo-display';
import { toUserMessage } from '@/lib/errors';
import { Button, Chip, ConfirmSheet, Stepper, Text, spacing, useToast } from '@/ui';

import { useSetStockSettings } from './api';

export type ThresholdTarget = {
  displayId: string;
  productId: string;
  productCode: string;
  alertThreshold: number;
  targetQuantity: number | null;
};

/** Réglage du seuil d'alerte et de la quantité cible d'une référence (tracé dans le journal). */
export function ThresholdSheet({
  target,
  onClose,
}: {
  target: ThresholdTarget | null;
  onClose: () => void;
}) {
  // La feuille est remontée (key) à chaque ouverture : l'état initial reprend les valeurs actuelles.
  return target ? (
    <ThresholdForm key={`${target.productId}`} target={target} onClose={onClose} />
  ) : null;
}

function ThresholdForm({ target, onClose }: { target: ThresholdTarget; onClose: () => void }) {
  const [threshold, setThreshold] = useState(target.alertThreshold);
  const [targetQuantity, setTargetQuantity] = useState<number | null>(target.targetQuantity);
  const [error, setError] = useState<string | null>(null);
  const mutation = useSetStockSettings();
  const toast = useToast();

  async function save() {
    if (targetQuantity !== null && targetQuantity < threshold) {
      setError('La quantité cible doit être au moins égale au seuil d’alerte.');
      return;
    }
    setError(null);
    try {
      await mutation.mutateAsync({
        displayId: target.displayId,
        productId: target.productId,
        alertThreshold: threshold,
        targetQuantity,
      });
      toast({
        tone: 'success',
        title: isDemoDisplay(target.displayId)
          ? 'Seuils enregistrés (démonstration)'
          : 'Seuils enregistrés',
        message: `${target.productCode} · alerte à ${threshold}`,
      });
      onClose();
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <ConfirmSheet
      visible
      onClose={onClose}
      title={`Alertes · ${target.productCode}`}
      message="L’alerte « stock faible » s’affiche quand le stock atteint ce seuil."
      icon={BellRing}
      confirmLabel="Enregistrer"
      onConfirm={save}
      loading={mutation.isPending}
      error={error}>
      <Stepper
        label="Seuil d’alerte"
        value={threshold}
        onChange={setThreshold}
        min={0}
        max={1000}
      />
      <View style={styles.target}>
        <Text variant="subhead" color="textSecondary">
          Quantité cible (réassort suggéré)
        </Text>
        {targetQuantity === null ? (
          <Button
            label="Définir une quantité cible"
            variant="secondary"
            size="md"
            onPress={() => setTargetQuantity(Math.max(threshold * 2, threshold + 1))}
          />
        ) : (
          <>
            <Stepper
              label="Quantité cible"
              value={targetQuantity}
              onChange={setTargetQuantity}
              min={0}
              max={10000}
            />
            <Chip label="Sans quantité cible" onPress={() => setTargetQuantity(null)} />
          </>
        )}
      </View>
    </ConfirmSheet>
  );
}

const styles = StyleSheet.create({
  target: { gap: spacing.sm },
});
