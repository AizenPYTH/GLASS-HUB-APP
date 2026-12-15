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
  catalog_alerts_open: z.number().default(0),
  catalog_blocks_active: z.number().default(0),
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
      // Codes internes : lisibles uniquement par l'équipe SNOWOLF, via une fonction contrôlée.
      const { data, error } = await supabase.rpc('admin_catalog_products');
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
      const { data, error } = await supabase.rpc('admin_flagged_compatibilities', { p_limit: 300 });
      if (error) throw error;
      return ((data ?? []) as unknown as FlaggedCompatibility[]).sort((a, b) =>
        `${a.products?.code ?? ''}${a.device_models?.display_name ?? ''}`.localeCompare(
          `${b.products?.code ?? ''}${b.device_models?.display_name ?? ''}`,
          'fr',
          { numeric: true },
        ),
      );
    },
  });
}

export type FlaggedCompatibility = {
  id: string;
  status: 'supplier' | 'flagged' | 'validated' | 'rejected';
  flag_reasons: string[];
  review_note: string | null;
  products: { code: string | null } | null;
  device_models: {
    display_name: string;
    supplier_name: string;
    brands: { name: string } | null;
  } | null;
};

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
          'id, code, name, status, qr_token, shop_id, assigned_at, shops ( name ), display_layouts ( name, display_layout_slots ( slot_number, product_id ) )',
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
      const products = await supabase.rpc('admin_catalog_products');
      if (products.error) throw products.error;
      const codes = new Map((products.data ?? []).map((p) => [p.id, p.code]));
      return {
        ...data,
        movementCount: movements.count ?? 0,
        units: (units.data ?? []).reduce((sum, row) => sum + row.quantity, 0),
        slots: [...(data.display_layouts?.display_layout_slots ?? [])]
          .filter((slot) => slot.product_id)
          .map((slot) => ({ ...slot, products: { code: codes.get(slot.product_id!) ?? null } }))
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
  'catalog_access.update': 'Droits catalogue modifiés',
  'catalog_alert.resolve': 'Alerte catalogue traitée',
};

// ─── Protection du catalogue de compatibilités ──────────────────────────
export type CatalogAlertReason =
  | 'sweep'
  | 'repeated_refusals'
  | 'user_day_volume'
  | 'shop_day_volume'
  | 'user_week_volume'
  | 'shop_week_volume'
  | 'shop_month_volume';

export const catalogAlertLabels: Record<CatalogAlertReason, string> = {
  sweep: 'Recherches en rafale (balayage)',
  repeated_refusals: 'Insistance malgré les limites',
  user_day_volume: 'Volume inhabituel sur 24 h (compte)',
  shop_day_volume: 'Volume inhabituel sur 24 h (boutique)',
  user_week_volume: 'Volume inhabituel sur 7 jours (compte)',
  shop_week_volume: 'Volume inhabituel sur 7 jours (boutique)',
  shop_month_volume: 'Volume inhabituel sur 30 jours (boutique)',
};

export type CatalogAlert = {
  id: string;
  created_at: string;
  updated_at: string;
  shop_id: string | null;
  shop_name: string | null;
  user_id: string | null;
  user_name: string | null;
  reason: CatalogAlertReason;
  severity: 'warning' | 'critical';
  details: { models?: number; distinct_searches?: number; refusals?: number };
  blocked_until: string | null;
  blocked: boolean | null;
  status: 'open' | 'resolved';
  open: boolean;
  resolved_at: string | null;
  resolution_note: string | null;
};

export type CatalogShopAccess = {
  shop_id: string;
  name: string;
  search_enabled: boolean;
  full_compatibility_list: boolean;
  limit_factor: number;
  exempt_until: string | null;
  note: string | null;
  searches_7d: number;
  models_7d: number;
  models_30d: number;
  alerts_open: number;
};

export type CatalogProtection = {
  alerts: CatalogAlert[];
  shops: CatalogShopAccess[];
  models_total: number;
};

export function useCatalogProtection() {
  return useQuery({
    queryKey: ['admin', 'catalog-protection'],
    queryFn: async (): Promise<CatalogProtection> => {
      const { data, error } = await supabase.rpc('admin_catalog_protection');
      if (error) throw error;
      return data as unknown as CatalogProtection;
    },
  });
}

export function useResolveCatalogAlert() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (input: { alertId: string; note: string }) => {
      const { error } = await supabase.rpc('admin_resolve_catalog_alert', {
        p_alert_id: input.alertId,
        p_note: input.note,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export function useSetCatalogAccess() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (input: {
      shopId: string;
      searchEnabled: boolean;
      fullCompatibilityList: boolean;
      limitFactor: number;
      exemptHours: number | null;
      note: string | null;
    }) => {
      const { error } = await supabase.rpc('admin_set_catalog_access', {
        p_shop_id: input.shopId,
        p_search_enabled: input.searchEnabled,
        p_full_compatibility_list: input.fullCompatibilityList,
        p_limit_factor: input.limitFactor,
        p_exempt_hours: input.exemptHours as number,
        p_note: input.note as string,
      });
      if (error) throw error;
    },
    onSettled: invalidate,
  });
}

export type TraceMatch = {
  shop_id: string;
  shop_name: string;
  members: { user_id: string; name: string | null; role: string; status: string }[];
};

/** Retrouve la boutique et le compte d'origine d'un filigrane relevé sur une capture. */
export async function identifyTrace(trace: string): Promise<TraceMatch[]> {
  const { data, error } = await supabase.rpc('admin_identify_trace', { p_trace: trace });
  if (error) throw error;
  return (data ?? []) as unknown as TraceMatch[];
}

// ─── Suivi des clients ──────────────────────────────────────────────────
export type ClientActivity = {
  shop_id: string;
  name: string;
  city: string | null;
  status: string;
  created_at: string;
  activated_at: string | null;
  owner_name: string | null;
  members: number;
  last_seen_at: string | null;
  displays: { id: string; code: string; assigned_at: string | null }[];
  /** Vitres vendues (ventes moins ventes annulées). */
  sold_total: number;
  sold_30d: number;
  sold_7d: number;
  sold_today: number;
  last_sale_at: string | null;
  stock_units: number;
  stock_alerts: number;
  orders_open: number;
  orders_total: number;
};

export type ClientsActivity = {
  displays_total: number;
  /** Présentoirs attribués à une boutique. */
  displays_sold: number;
  displays_available: number;
  clients: ClientActivity[];
};

/** Présentoirs vendus (et à qui) et ventes de chaque boutique : équipe SNOWOLF uniquement. */
export function useClientsActivity() {
  return useQuery({
    queryKey: ['admin', 'clients'],
    queryFn: async (): Promise<ClientsActivity> => {
      const { data, error } = await supabase.rpc('admin_clients_activity');
      if (error) throw error;
      return data as unknown as ClientsActivity;
    },
  });
}

export type PickingItem = {
  product_id: string;
  code: string;
  supplier_ref_label: string | null;
  main_model: string | null;
  slot_number: number | null;
  quantity: number;
};

export type PickingOrder = {
  order_id: string;
  reference: string;
  status: 'submitted' | 'confirmed';
  submitted_at: string | null;
  notes: string | null;
  shop_name: string;
  city: string | null;
  display_code: string;
  units: number;
  items: PickingItem[];
};

export type PickingList = {
  orders: PickingOrder[];
  /** Total à sortir du stock SNOWOLF, toutes commandes confondues. */
  totals: (Omit<PickingItem, 'slot_number'> & { orders: number })[];
};

/** Liste de préparation : un carton par commande envoyée ou confirmée (équipe SNOWOLF). */
export function usePickingList() {
  return useQuery({
    queryKey: ['admin', 'picking'],
    queryFn: async (): Promise<PickingList> => {
      const { data, error } = await supabase.rpc('admin_picking_list');
      if (error) throw error;
      return data as unknown as PickingList;
    },
  });
}

export type RestockPriority = {
  display_id: string;
  code: string;
  shop_id: string;
  shop_name: string;
  city: string | null;
  /** Cases vides. */
  empty: number;
  /** Cases sous le seuil d'alerte (non vides). */
  low: number;
  /** Références et vitres à recommander (même calcul que le bouton de la boutique). */
  to_order_refs: number;
  to_order_units: number;
  open_order: boolean;
  last_order_at: string | null;
  sold_7d: number;
};

/** Présentoirs à réassortir en priorité (hors boutique de démonstration). */
export function useRestockPriorities() {
  return useQuery({
    queryKey: ['admin', 'restock-priorities'],
    queryFn: async (): Promise<RestockPriority[]> => {
      const { data, error } = await supabase.rpc('admin_restock_priorities');
      if (error) throw error;
      return data as unknown as RestockPriority[];
    },
  });
}
