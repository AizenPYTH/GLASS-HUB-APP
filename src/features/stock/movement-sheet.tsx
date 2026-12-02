import {
  ArrowDownLeft,
  ArrowUpRight,
  ClipboardCheck,
  SlidersHorizontal,
} from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { isDemoDisplay } from '@/features/demo/demo-display';
import { toUserMessage } from '@/lib/errors';
import {
  ConfirmSheet,
  SegmentedControl,
  Stepper,
  Text,
  TextField,
  makeStyles,
  radius,
  spacing,
  useToast,
} from '@/ui';

import { useRecordStockMovement, type ManualMovementType } from './api';

const types = [
  { value: 'manual_in', label: 'Entrée', icon: ArrowDownLeft },
  { value: 'manual_out', label: 'Sortie', icon: ArrowUpRight },
  { value: 'adjustment', label: 'Inventaire', icon: ClipboardCheck },
] as const;

const help: Record<ManualMovementType, string> = {
  manual_in: 'Ajouter des protections reçues hors commande SNOWOLF.',
  manual_out: 'Retirer des protections (casse, retour, échantillon…). Motif obligatoire.',
  adjustment: 'Saisir la quantité réellement comptée dans la case. Motif obligatoire.',
};

export type MovementTarget = {
  displayId: string;
  productId: string;
  productCode: string;
  currentQuantity: number;
};

/** Mouvement de stock tracé (Administrateur / Responsable) : entrée, sortie ou inventaire. */
export function MovementSheet({
  target,
  onClose,
}: {
  target: MovementTarget | null;
  onClose: () => void;
}) {
  return target ? <MovementForm key={target.productId} target={target} onClose={onClose} /> : null;
}

function MovementForm({ target, onClose }: { target: MovementTarget; onClose: () => void }) {
  const styles = useStyles();
  const [type, setType] = useState<ManualMovementType>('manual_in');
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const mutation = useRecordStockMovement();
  const toast = useToast();

  const after =
    type === 'manual_in'
      ? target.currentQuantity + quantity
      : type === 'manual_out'
        ? target.currentQuantity - quantity
        : quantity;

  function selectType(next: ManualMovementType) {
    setType(next);
    setQuantity(next === 'adjustment' ? target.currentQuantity : 1);
    setError(null);
  }

  async function submit() {
    if (type !== 'manual_in' && reason.trim().length < 3) {
      setError('Merci d’indiquer un motif (au moins 3 caractères).');
      return;
    }
    if (after < 0) {
      setError('La sortie dépasse le stock disponible.');
      return;
    }
    setError(null);
    try {
      const result = await mutation.mutateAsync({
        displayId: target.displayId,
        productId: target.productId,
        type,
        quantity,
        reason: reason.trim() || undefined,
      });
      toast({
        tone: 'success',
        title: isDemoDisplay(target.displayId)
          ? 'Mouvement enregistré (démonstration)'
          : 'Mouvement enregistré',
        message: `${target.productCode} · nouveau stock : ${result.quantity}`,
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
      title={`Mouvement · ${target.productCode}`}
      message={help[type]}
      icon={SlidersHorizontal}
      confirmLabel="Enregistrer le mouvement"
      onConfirm={submit}
      loading={mutation.isPending}
      error={error}
      testID="movement-confirm">
      <SegmentedControl
        options={types}
        value={type}
        onChange={selectType}
        accessibilityLabel="Type de mouvement"
      />
      <Stepper
        label={type === 'adjustment' ? 'Quantité comptée' : 'Quantité'}
        value={quantity}
        onChange={setQuantity}
        min={type === 'adjustment' ? 0 : 1}
        max={type === 'manual_out' ? Math.max(1, target.currentQuantity) : 999}
      />
      <View style={styles.preview}>
        <Text variant="footnote" color="textSecondary">
          Stock actuel {target.currentQuantity}
        </Text>
        <Text variant="subhead" color={after < 0 ? 'danger' : 'text'} style={styles.tabular}>
          Après : {after}
        </Text>
      </View>
      <TextField
        label={type === 'manual_in' ? 'Motif (facultatif)' : 'Motif'}
        value={reason}
        onChangeText={setReason}
        placeholder="Ex. livraison hors commande, casse, comptage du lundi…"
        maxLength={300}
        testID="movement-reason"
      />
    </ConfirmSheet>
  );
}

const useStyles = makeStyles(({ colors, isDark }) => ({
  preview: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: isDark ? colors.surface : colors.background,
  },
  tabular: { fontVariant: ['tabular-nums'] },
}));
