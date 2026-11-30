import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { toUserMessage } from '@/lib/errors';
import { Button, Chip, Notice, Sheet, Stepper, Text, TextField, spacing } from '@/ui';

import { useRecordStockMovement, type ManualMovementType } from './api';

const types: { key: ManualMovementType; label: string; help: string }[] = [
  { key: 'manual_in', label: 'Entrée', help: 'Ajouter des protections au stock.' },
  { key: 'manual_out', label: 'Sortie', help: 'Retirer des protections (casse, retour…). Motif obligatoire.' },
  { key: 'adjustment', label: 'Inventaire', help: 'Saisir la quantité réellement comptée. Motif obligatoire.' },
];

/** Saisie d'un mouvement de stock (Administrateur / Responsable). */
export function MovementSheet({
  visible,
  onClose,
  displayId,
  productId,
  productCode,
  currentQuantity,
}: {
  visible: boolean;
  onClose: () => void;
  displayId: string;
  productId: string;
  productCode: string;
  currentQuantity: number;
}) {
  const [type, setType] = useState<ManualMovementType>('manual_in');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const mutation = useRecordStockMovement();
  const current = types.find((t) => t.key === type)!;

  function selectType(next: ManualMovementType) {
    setType(next);
    setQuantity(next === 'adjustment' ? currentQuantity : 1);
    setError(null);
  }

  async function submit() {
    if (type !== 'manual_in' && !reason.trim()) {
      setError('Merci d’indiquer un motif.');
      return;
    }
    try {
      await mutation.mutateAsync({ displayId, productId, type, quantity, reason: reason.trim() || undefined });
      setReason('');
      onClose();
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={`Mouvement de stock · ${productCode}`} subtitle={`Stock actuel : ${currentQuantity}`}>
      <View style={styles.types}>
        {types.map((t) => (
          <Chip key={t.key} label={t.label} selected={type === t.key} onPress={() => selectType(t.key)} />
        ))}
      </View>
      <Text variant="footnote" color="textSecondary">
        {current.help}
      </Text>
      <Stepper
        label={type === 'adjustment' ? 'Quantité comptée' : 'Quantité'}
        value={quantity}
        onChange={setQuantity}
        min={type === 'adjustment' ? 0 : 1}
      />
      <TextField
        label={type === 'manual_in' ? 'Motif (facultatif)' : 'Motif'}
        value={reason}
        onChangeText={setReason}
        placeholder="Ex. livraison hors commande, casse, comptage du lundi…"
        maxLength={300}
      />
      {error ? <Notice tone="danger" message={error} /> : null}
      <Button label="Enregistrer le mouvement" onPress={submit} loading={mutation.isPending} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  types: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});
