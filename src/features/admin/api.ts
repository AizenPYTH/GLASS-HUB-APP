import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

import { supabase } from '@/lib/supabase/client';

const overviewSchema = z.object({
  shops_total: z.number(),
  shops_active: z.number(),
  shops_pending: z.number(),
  displays_total: z.number(),
  displays_available: z.number(),
  orders_to_process: z.number(),
  catalog_products: z.number(),
  catalog_models: z.number(),
  catalog_flagged: z.number(),
  catalog_issues_open: z.number(),
  orders_submitted: z.number(),
  orders_confirmed: z.number(),
  orders_shipped: z.number(),
  sales_7d: z.number(),
  stock_units: z.number(),
  stock_alerts: z.number(),
  users_total: z.number(),
  deletion_requests_pending: z.number(),
  products_unpriced: z.number(),
});

export function useAdminOverview() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_get_overview');
      if (error) throw error;
      return overviewSchema.parse(data);
    },
  });
}

export function useAdminShops() {
  return useQuery({
    queryKey: ['admin', 'shops'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('shops')
        .select(
          'id, name, city, status, email, created_at, shop_code, displays ( id, code ), shop_members ( id, is_owner )',
        )
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useAdminDisplays() {
  return useQuery({
    queryKey: ['admin', 'displays'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('displays')
        .select('id, code, status, name, shop_id, shops ( name )')
        .order('code');
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCatalogIssues() {
  return useQuery({
    queryKey: ['admin', 'catalog-issues'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('catalog_issues')
        .select('id, issue_type, severity, title, details, source_rows, product_codes, status')
        .order('severity')
        .order('created_at')
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });
}

function useInvalidateAdmin() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['admin'] });
}

export function useCreateShop() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (input: {
      name: string;
      ownerName: string;
      city?: string;
      address?: string;
      postalCode?: string;
    }) => {
      const { data, error } = await supabase.rpc('admin_create_shop_account', {
        p_shop_name: input.name,
        p_owner_name: input.ownerName,
        p_city: input.city,
        p_address: input.address,
        p_postal_code: input.postalCode,
      });
      if (error) throw error;
      const value = data as {
        login_id: string;
        code: string;
        expires_at: string;
        shop_code?: string;
      };
      return {
        loginId: value.login_id,
        code: value.code,
        expiresAt: value.expires_at,
        shopCode: value.shop_code ?? null,
      };
    },
    onSettled: invalidate,
  });
}

export function useCreateDisplay() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (code?: string) => {
      const { data, error } = await supabase.rpc('admin_create_display', {
        p_code: code || undefined,
      });
      if (error) throw error;
      return data as { id: string; code: string; qr_token: string };
    },
    onSettled: invalidate,
  });
}

export function useAssignDisplay() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (input: { displayId: string; shopId: string }) => {
      const { error } = await supabase.rpc('admin_assign_display', {
        p_display_id: input.displayId,
        p_shop_id: input.shopId,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export const shopStatusLabels: Record<string, string> = {
  provisioned: 'En attente d’activation',
  active: 'Active',
  suspended: 'Suspendue',
};

export const displayStatusLabels: Record<string, string> = {
  in_stock: 'Disponible',
  assigned: 'Attribué',
  active: 'Actif',
  retired: 'Retiré',
};

// ─── Commandes à traiter ────────────────────────────────────────────────
export function useAdminOrders(statuses: readonly string[]) {
  return useQuery({
    queryKey: ['admin', 'orders', statuses.join(',')],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('orders')
        .select(
          'id, reference, status, submitted_at, total_cents, has_unpriced_items, shops ( name ), displays ( code ), order_items ( id )',
        )
        .in('status', [...statuses] as (
          'submitted' | 'confirmed' | 'shipped' | 'received' | 'cancelled'
        )[])
        .order('submitted_at', { ascending: true })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });
}

// ─── Prix ───────────────────────────────────────────────────────────────
export function useAdminProducts() {
  return useQuery({
    queryKey: ['admin', 'products'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products')
        .select(
          'id, code, status, position, unit_price_cents, recommended_retail_price_cents, prices_updated_at, supplier_ref_label',
        )
        .order('position');
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useSetProductPrices() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      productId: string;
      unitPriceCents: number | null;
      retailPriceCents: number | null;
    }) => {
      const { error } = await supabase.rpc('admin_set_product_prices', {
        p_product_id: input.productId,
        // null = prix retiré (affiché « Prix à définir ») : accepté par la fonction serveur,
        // mais les types générés ne marquent pas les paramètres SQL comme annulables.
        p_unit_price_cents: input.unitPriceCents as number,
        p_recommended_retail_price_cents: input.retailPriceCents as number,
      });
      if (error) throw error;
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
        queryClient.invalidateQueries({ queryKey: ['product'] }),
        queryClient.invalidateQueries({ queryKey: ['stock-levels'] }),
      ]),
  });
}

// ─── Revue des compatibilités et anomalies (décision humaine tracée) ─────
export function useFlaggedCompatibilities() {
  return useQuery({
    queryKey: ['admin', 'flagged-compatibilities'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('compatibilities')
        .select(
          'id, status, flag_reasons, review_note, products ( code ), device_models ( display_name, supplier_name, brands ( name ) )',
        )
        .eq('status', 'flagged')
        .limit(300);
      if (error) throw error;
      return (data ?? []).sort((a, b) =>
        `${a.products?.code ?? ''}${a.device_models?.display_name ?? ''}`.localeCompare(
          `${b.products?.code ?? ''}${b.device_models?.display_name ?? ''}`,
          'fr',
          { numeric: true },
        ),
      );
    },
  });
}

export type ReviewDecision = 'validated' | 'rejected' | 'flagged';

export function useReviewCompatibility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      compatibilityId: string;
      decision: ReviewDecision;
      note: string;
    }) => {
      const { error } = await supabase.rpc('admin_review_compatibility', {
        p_compatibility_id: input.compatibilityId,
        p_decision: input.decision,
        p_note: input.note,
      });
      if (error) throw error;
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
        queryClient.invalidateQueries({ queryKey: ['catalog-search'] }),
        queryClient.invalidateQueries({ queryKey: ['product'] }),
      ]),
  });
}

export function useResolveCatalogIssue() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (input: {
      issueId: string;
      status: 'resolved' | 'accepted' | 'open';
      note: string;
    }) => {
      const { error } = await supabase.rpc('admin_resolve_catalog_issue', {
        p_issue_id: input.issueId,
        p_status: input.status,
        p_note: input.note,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

// ─── Présentoir : détail, libération, stock initial ─────────────────────
export function useAdminDisplay(displayId: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'display', displayId],
    enabled: !!displayId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('displays')
        .select(
          'id, code, name, status, qr_token, shop_id, assigned_at, shops ( name ), display_layouts ( name, display_layout_slots ( slot_number, product_id, products ( code ) ) )',
        )
        .eq('id', displayId!)
        .single();
      if (error) throw error;
      const movements = await supabase
        .from('stock_movements')
        .select('id', { count: 'exact', head: true })
        .eq('display_id', displayId!);
      if (movements.error) throw movements.error;
      const units = await supabase
        .from('stock_levels')
        .select('quantity')
        .eq('display_id', displayId!);
      if (units.error) throw units.error;
      return {
        ...data,
        movementCount: movements.count ?? 0,
        units: (units.data ?? []).reduce((sum, row) => sum + row.quantity, 0),
        slots: [...(data.display_layouts?.display_layout_slots ?? [])]
          .filter((slot) => slot.product_id)
          .sort((a, b) => a.slot_number - b.slot_number),
      };
    },
  });
}

export function useReleaseDisplay() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (displayId: string) => {
      const { error } = await supabase.rpc('admin_release_display', { p_display_id: displayId });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useRecordInitialStock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      displayId: string;
      items: { product_id: string; quantity: number }[];
    }) => {
      const { data, error } = await supabase.rpc('admin_record_initial_stock', {
        p_display_id: input.displayId,
        p_items: input.items,
      });
      if (error) throw error;
      return data;
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
        queryClient.invalidateQueries({ queryKey: ['stock-levels'] }),
        queryClient.invalidateQueries({ queryKey: ['stock-movements'] }),
      ]),
  });
}

// ─── Comptes : demandes de suppression, journal d'activité ──────────────
export function useDeletionRequests() {
  return useQuery({
    queryKey: ['admin', 'deletion-requests'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('account_deletion_requests')
        .select('id, email, reason, status, requested_at, processed_at, note, auth_deleted_at')
        .order('requested_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCompleteAccountDeletion() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (input: { requestId: string; note?: string }) => {
      const { error } = await supabase.rpc('admin_complete_account_deletion', {
        p_request_id: input.requestId,
        p_note: input.note,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

/**
 * Étape 2 de la suppression : suppression effective du compte d'authentification (sessions fermées,
 * profil et adhésions supprimés, historique anonymisé). Confirmation « SUPPRIMER » vérifiée côté serveur.
 */
export function useDeleteAuthAccount() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (input: { requestId: string; confirmation: string }) => {
      const { error } = await supabase.rpc('admin_delete_auth_account', {
        p_request_id: input.requestId,
        p_confirmation: input.confirmation,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useAuditLog(limit = 100) {
  return useQuery({
    queryKey: ['admin', 'audit', limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('audit_log')
        .select('id, action, entity_type, entity_id, created_at, shop_id, shops ( name )')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data ?? [];
    },
  });
}

/** Libellés lisibles des actions du journal (les actions inconnues restent affichées telles quelles). */
export const auditActionLabels: Record<string, string> = {
  'product.prices_updated': 'Prix modifiés',
  'catalog.compatibility_reviewed': 'Compatibilité revue',
  'catalog.issue_resolved': 'Anomalie résolue',
  'catalog.issue_accepted': 'Anomalie acceptée',
  'catalog.issue_open': 'Anomalie rouverte',
  'stock.initial_recorded': 'Stock initial saisi',
  'stock.settings_updated': 'Seuils modifiés',
  'order.submitted': 'Commande envoyée',
  'order.confirmed': 'Commande confirmée',
  'order.shipped': 'Commande expédiée',
  'order.received': 'Commande reçue',
  'order.cancelled': 'Commande annulée',
  'member.invited': 'Invitation envoyée',
  'member.joined': 'Invitation acceptée',
  'member.invitation_declined': 'Invitation refusée',
  'member.invitation_revoked': 'Invitation annulée',
  'member.role_changed': 'Rôle modifié',
  'member.disabled': 'Accès désactivé',
  'member.enabled': 'Accès réactivé',
  'member.deletion_requested': 'Suppression de compte demandée',
  'account.deletion_completed': 'Profil anonymisé',
  'account.auth_deleted': 'Compte supprimé définitivement',
  'shop.created': 'Boutique préparée',
  'display.created': 'Présentoir créé',
  'display.assigned': 'Présentoir attribué',
  'display.released': 'Présentoir libéré',
};
