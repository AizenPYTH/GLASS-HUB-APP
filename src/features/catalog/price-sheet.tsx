import { Euro } from 'lucide-react-native';
import { useState } from 'react';

import { formatPrice, parsePriceInput } from '@/lib/format';
import { toUserMessage } from '@/lib/errors';
import { ConfirmSheet, TextField, useToast } from '@/ui';

import { useSetShopPrice } from './api';

/** Prix de vente de la boutique : saisie simple en euros, vide pour retirer le prix. */
export function PriceSheet({
  target,
  onClose,
}: {
  target: { shopId: string; productId: string; label: string; priceCents: number | null } | null;
  onClose: () => void;
}) {
  const setPrice = useSetShopPrice();
  const toast = useToast();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  if (target && openedFor !== target.productId) {
    setOpenedFor(target.productId);
    setValue(target.priceCents === null ? '' : String(target.priceCents / 100).replace('.', ','));
    setError(null);
  }
  if (!target && openedFor) setOpenedFor(null);

  async function save() {
    if (!target) return;
    const cents = parsePriceInput(value);
    if (cents === undefined) {
      setError('Montant invalide (ex. 19,90).');
      return;
    }
    try {
      await setPrice.mutateAsync({
        shopId: target.shopId,
        productId: target.productId,
        priceCents: cents,
      });
      toast({
        tone: 'success',
        title: 'Prix enregistré',
        message: `${target.label} · ${formatPrice(cents)}`,
      });
      onClose();
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <ConfirmSheet
      visible={!!target}
      onClose={onClose}
      title="Prix de vente"
      message={target ? `${target.label} · visible par toute l’équipe` : undefined}
      confirmLabel="Enregistrer"
      icon={Euro}
      loading={setPrice.isPending}
      error={error}
      onConfirm={() => void save()}
      testID="price-sheet">
      <TextField
        label="Prix TTC (€)"
        value={value}
        onChangeText={setValue}
        keyboardType="decimal-pad"
        placeholder="19,90"
        returnKeyType="done"
        onSubmitEditing={() => void save()}
        testID="price-input"
      />
    </ConfirmSheet>
  );
}
