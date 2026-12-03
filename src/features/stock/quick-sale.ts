import { useSession } from '@/features/auth/session-provider';
import { toUserMessage } from '@/lib/errors';
import { successHaptic, useToast } from '@/ui';

import { useRecordSale, useRecordStockMovement } from './api';

/** Motif des remises en stock créées par « Annuler » : déduites des ventes dans les statistiques. */
export const SALE_UNDO_REASON = 'Vente annulée';

/**
 * « Vendu » en un geste : la vente est enregistrée tout de suite (le serveur bloque toujours à 0),
 * avec vibration et un message « Annuler » pendant 6 secondes. L'annulation est une remise en stock
 * tracée (motif « Vente annulée »), réservée aux comptes autorisés à corriger le stock.
 */
export function useQuickSale() {
  const sale = useRecordSale();
  const undo = useRecordStockMovement();
  const toast = useToast();
  const { can } = useSession();

  /** Renvoie vrai si la vente est enregistrée (pour l'état « succès » du bouton). */
  async function sell(target: {
    displayId: string;
    productId: string;
    label: string;
    deviceModelId?: string | null;
  }): Promise<boolean> {
    try {
      const result = await sale.mutateAsync({
        displayId: target.displayId,
        productId: target.productId,
        quantity: 1,
        deviceModelId: target.deviceModelId,
      });
      successHaptic();
      toast({
        tone: 'success',
        title: `Vendu · ${target.label}`,
        message: `Reste ${result.quantity} en stock`,
        duration: 6000,
        action: can('stock.adjust')
          ? {
              label: 'Annuler',
              onPress: () =>
                void undo
                  .mutateAsync({
                    displayId: target.displayId,
                    productId: target.productId,
                    type: 'manual_in',
                    quantity: 1,
                    reason: SALE_UNDO_REASON,
                  })
                  .then((restored) =>
                    toast({
                      tone: 'info',
                      title: 'Vente annulée',
                      message: `${target.label} · stock ${restored.quantity}`,
                    }),
                  )
                  .catch((error: unknown) =>
                    toast({
                      tone: 'error',
                      title: 'Annulation impossible',
                      message: toUserMessage(error),
                    }),
                  ),
            }
          : undefined,
      });
      return true;
    } catch (error) {
      toast({ tone: 'error', title: 'Vente impossible', message: toUserMessage(error) });
      return false;
    }
  }

  return { sell, pending: sale.isPending };
}
