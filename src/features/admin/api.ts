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
        .select('id, name, city, status, email, created_at, displays ( id, code )')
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
    mutationFn: async (input: { name: string; ownerEmail: string; city?: string; postalCode?: string; phone?: string }) => {
      const { data, error } = await supabase.rpc('admin_create_shop', {
        p_name: input.name,
        p_owner_email: input.ownerEmail,
        p_city: input.city,
        p_postal_code: input.postalCode,
        p_phone: input.phone,
      });
      if (error) throw error;
      return data;
    },
    onSettled: invalidate,
  });
}

export function useCreateDisplay() {
  const invalidate = useInvalidateAdmin();
  return useMutation({
    mutationFn: async (code?: string) => {
      const { data, error } = await supabase.rpc('admin_create_display', { p_code: code || undefined });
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
