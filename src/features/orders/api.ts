import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase/client';

export const orderStatusLabels: Record<string, string> = {
  draft: 'Panier',
  submitted: 'Envoyée',
  confirmed: 'Confirmée',
  shipped: 'Expédiée',
  received: 'Reçue',
  cancelled: 'Annulée',
};

export function useOrders(displayId: string | null | undefined) {
  return useQuery({
    queryKey: ['orders', displayId],
    enabled: !!displayId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(
          `id, reference, status, total_cents, has_unpriced_items, currency, submitted_at, created_at,
           order_items ( id, product_id, quantity, unit_price_cents, products ( code, unit_price_cents ) )`,
        )
        .eq('display_id', displayId!)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return data ?? [];
    },
  });
}

function useInvalidateOrders() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['orders'] }),
      queryClient.invalidateQueries({ queryKey: ['stock-levels'] }),
      queryClient.invalidateQueries({ queryKey: ['display-overview'] }),
    ]);
}

export function useSetCartItem() {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: async (input: { displayId: string; productId: string; quantity: number }) => {
      const { error } = await supabase.rpc('set_cart_item', {
        p_display_id: input.displayId,
        p_product_id: input.productId,
        p_quantity: input.quantity,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useSubmitOrder() {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: async (input: { orderId: string; notes?: string }) => {
      const { data, error } = await supabase.rpc('submit_order', { p_order_id: input.orderId, p_notes: input.notes });
      if (error) throw error;
      return data;
    },
    onSettled: invalidate,
  });
}

export function useReceiveOrder() {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: async (orderId: string) => {
      const { error } = await supabase.rpc('receive_order', { p_order_id: orderId });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function formatPrice(cents: number | null | undefined, currency = 'EUR'): string {
  if (cents === null || cents === undefined) return 'Prix à définir';
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(cents / 100);
}
