import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase/client';

export type OrderStatus =
  'draft' | 'submitted' | 'confirmed' | 'shipped' | 'received' | 'cancelled';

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
    // Les commandes sont réelles (SNOWOLF) : jamais pour le présentoir de démonstration.
    enabled: !!displayId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(
          `id, reference, status, total_cents, has_unpriced_items, has_shortage, currency, submitted_at, created_at,
           order_items ( id, product_id, quantity, unit_price_cents, products ( unit_price_cents, display_layout_slots ( slot_number ) ) )`,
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
      queryClient.invalidateQueries({ queryKey: ['restock'] }),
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
      const { data, error } = await supabase.rpc('submit_order', {
        p_order_id: input.orderId,
        p_notes: input.notes,
      });
      if (error) throw error;
      return data;
    },
    onSettled: invalidate,
  });
}

/**
 * Réception d'une commande : SEUL moment où le stock augmente. Sans détail, toutes les quantités
 * commandées sont considérées reçues ; sinon une quantité reçue par référence (réception partielle).
 */
export function useReceiveOrder() {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: async (input: {
      orderId: string;
      received?: { product_id: string; quantity: number }[];
    }) => {
      const { error } = await supabase.rpc('receive_order', {
        p_order_id: input.orderId,
        p_received: input.received,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useCancelOrder() {
  const invalidate = useInvalidateOrders();
  return useMutation({
    mutationFn: async (input: { orderId: string; note?: string }) => {
      const { error } = await supabase.rpc('cancel_order', {
        p_order_id: input.orderId,
        p_note: input.note,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

/** Traitement SNOWOLF : envoyée → confirmée → expédiée (contrôlé côté serveur). */
export function useAdminUpdateOrderStatus() {
  const invalidate = useInvalidateOrders();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      orderId: string;
      status: 'confirmed' | 'shipped';
      note?: string;
    }) => {
      const { error } = await supabase.rpc('admin_update_order_status', {
        p_order_id: input.orderId,
        p_status: input.status,
        p_note: input.note,
      });
      if (error) throw error;
    },
    onSettled: () =>
      Promise.all([invalidate(), queryClient.invalidateQueries({ queryKey: ['admin'] })]),
  });
}

/** Détail d'une commande : lignes, quantités reçues et chronologie des statuts. */
export function useOrder(orderId: string | undefined) {
  return useQuery({
    queryKey: ['orders', 'detail', orderId],
    enabled: !!orderId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(
          `id, shop_id, reference, status, notes, total_cents, has_unpriced_items, has_shortage, currency,
           created_at, submitted_at, confirmed_at, shipped_at, received_at, cancelled_at,
           shops ( name ), displays ( code ),
           order_items ( id, product_id, quantity, quantity_received, unit_price_cents, products ( display_layout_slots ( slot_number ) ) ),
           order_events ( id, from_status, to_status, note, created_at )`,
        )
        .eq('id', orderId!)
        .single();
      if (error) throw error;
      return {
        ...data,
        order_items: [...data.order_items].sort(
          (a, b) =>
            (a.products?.display_layout_slots?.[0]?.slot_number ?? Number.MAX_SAFE_INTEGER) -
            (b.products?.display_layout_slots?.[0]?.slot_number ?? Number.MAX_SAFE_INTEGER),
        ),
        order_events: [...data.order_events].sort((a, b) =>
          a.created_at.localeCompare(b.created_at),
        ),
      };
    },
  });
}
