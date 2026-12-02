import { PackageCheck } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { slotTitle } from '@/features/stock/physical-layout';
import { isDemoDisplay } from '@/features/demo/demo-display';
import { toUserMessage } from '@/lib/errors';
import { ConfirmSheet, Stepper, Text, makeStyles, radius, spacing, useToast } from '@/ui';

import { useRecordSale } from './api';

export type SaleTarget = {
  displayId: string;
  displayCode: string | null;
  productId: string;
  productCode: string;
  slotNumber: number | null;
  available: number;
};

/**
 * Déclaration d'une vente au comptoir : quantité (1 par défaut), récapitulatif, confirmation.
 * Le serveur reste seul juge : la vente est refusée si le stock est insuffisant.
 */
export function SaleSheet({ target, onClose }: { target: SaleTarget | null; onClose: () => void }) {
  const styles = useStyles();
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const sale = useRecordSale();
  const toast = useToast();

  const close = () => {
    setQuantity(1);
    setError(null);
    onClose();
  };

  async function confirm() {
    if (!target) return;
    setError(null);
    try {
      const result = await sale.mutateAsync({
        displayId: target.displayId,
        productId: target.productId,
        quantity,
      });
      toast({
        tone: 'success',
        title: isDemoDisplay(target.displayId)
          ? 'Vente enregistrée (démonstration)'
          : 'Vente enregistrée',
        message: `${quantity} × ${target.productCode} · stock restant : ${result.quantity}`,
      });
      close();
    } catch (e) {
      setError(toUserMessage(e));
    }
  }

  const remaining = target ? target.available - quantity : 0;

  return (
    <ConfirmSheet
      visible={!!target}
      onClose={close}
      title="Confirmer la vente"
      message={
        target
          ? `${target.productCode}${target.slotNumber ? ` · ${slotTitle(target.slotNumber).toLowerCase()}` : ''} · présentoir ${
              target.displayCode ?? ''
            }`
          : undefined
      }
      icon={PackageCheck}
      confirmLabel={quantity > 1 ? `Vendre ${quantity} protections` : 'Confirmer la vente'}
      onConfirm={confirm}
      loading={sale.isPending}
      error={error}
      confirmDisabled={!target || target.available <= 0}
      testID="sale-confirm">
      {target ? (
        <View style={styles.box}>
          <Stepper
            label="Quantité vendue"
            value={quantity}
            onChange={setQuantity}
            min={1}
            max={Math.max(1, target.available)}
          />
          <View style={styles.after}>
            <Text variant="footnote" color="textSecondary">
              Stock après la vente
            </Text>
            <Text
              variant="title3"
              color={remaining <= 0 ? 'danger' : 'text'}
              style={styles.tabular}>
              {Math.max(remaining, 0)}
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
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  after: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tabular: { fontVariant: ['tabular-nums'] },
}));
