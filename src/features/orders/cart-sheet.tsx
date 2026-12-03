import { router } from 'expo-router';
import { ShoppingCart } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { CASE_CAPACITY, fillQuantity } from '@/features/stock/capacity';
import { toUserMessage } from '@/lib/errors';
import { ConfirmSheet, Stepper, Text, makeStyles, radius, spacing, useToast } from '@/ui';

import { useSetCartItem } from './api';

export type CartTarget = {
  displayId: string;
  productId: string;
  /** Code de la case (« Ai16 », « IP12PM »). */
  label: string;
  stock: number;
  /** Quantité déjà au panier pour cette référence (0 si absente). */
  inCart: number;
};

/**
 * Ajout au panier depuis le présentoir : quantité proposée pour remplir la case (10 vitres),
 * ou la quantité déjà au panier. La commande reste à envoyer depuis l'onglet Commandes.
 */
export function CartSheet({ target, onClose }: { target: CartTarget | null; onClose: () => void }) {
  const styles = useStyles();
  const toast = useToast();
  const setItem = useSetCartItem();
  const [quantity, setQuantity] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const value = quantity ?? (target ? target.inCart || fillQuantity(target.stock) : 1);

  const close = () => {
    setQuantity(null);
    setError(null);
    onClose();
  };

  async function confirm() {
    if (!target) return;
    setError(null);
    try {
      await setItem.mutateAsync({
        displayId: target.displayId,
        productId: target.productId,
        quantity: value,
      });
      toast({
        tone: 'success',
        title: 'Ajouté au panier',
        message: `${value} × ${target.label} · à envoyer depuis Commandes`,
        action: { label: 'Voir', onPress: () => router.navigate('/orders') },
      });
      close();
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  return (
    <ConfirmSheet
      visible={!!target}
      onClose={close}
      title="Ajouter au panier"
      message={
        target
          ? `Case ${target.label} · ${target.stock} en stock sur ${CASE_CAPACITY}${
              target.inCart ? ` · déjà ${target.inCart} au panier` : ''
            }`
          : undefined
      }
      icon={ShoppingCart}
      confirmLabel={`Ajouter ${value} vitre${value > 1 ? 's' : ''} au panier`}
      onConfirm={confirm}
      loading={setItem.isPending}
      error={error}
      testID="cart-confirm">
      {target ? (
        <View style={styles.box}>
          <Stepper
            label="Quantité à commander"
            value={value}
            onChange={setQuantity}
            min={1}
            max={Math.max(1, CASE_CAPACITY - target.stock, target.inCart)}
          />
          <View style={styles.after}>
            <Text variant="footnote" color="textSecondary">
              Case après réception
            </Text>
            <Text variant="title3" style={styles.tabular}>
              {`${target.stock + value} / ${CASE_CAPACITY}`}
            </Text>
          </View>
        </View>
      ) : null}
    </ConfirmSheet>
  );
}

const useStyles = makeStyles(({ colors, isDark }) => ({
  box: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.card,
    backgroundColor: isDark ? colors.surface : colors.background,
    boxShadow: `inset 0px 0px 0px 1px ${colors.hairline}`,
  },
  after: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tabular: { fontVariant: ['tabular-nums'] },
}));
