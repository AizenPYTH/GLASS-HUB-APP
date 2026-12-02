/**
 * Permissions GlassHub — miroir de `private.role_has_permission` (supabase/migrations).
 * Côté application, elles servent UNIQUEMENT à adapter l'interface (masquer un bouton).
 * La décision réelle est toujours prise par le serveur.
 */
export const PERMISSIONS = [
  'catalog.read',
  'stock.read',
  'sale.declare',
  'stock.adjust',
  'stock.thresholds',
  'order.manage',
  'team.invite',
  'team.manage',
  'shop.manage',
  'price.manage',
  'activity.read',
] as const;

export type Permission = (typeof PERMISSIONS)[number];
export type ShopRole = 'admin' | 'manager' | 'employee';

const matrix: Record<ShopRole, readonly Permission[]> = {
  admin: PERMISSIONS,
  manager: [
    'catalog.read',
    'stock.read',
    'sale.declare',
    'stock.adjust',
    'stock.thresholds',
    'order.manage',
    'team.invite',
  ],
  employee: ['catalog.read', 'stock.read', 'sale.declare', 'team.invite'],
};

export function roleHasPermission(role: ShopRole, permission: Permission): boolean {
  return matrix[role].includes(permission);
}

export const roleLabels: Record<ShopRole, string> = {
  admin: 'Propriétaire',
  manager: 'Réparateur',
  employee: 'Vendeur',
};

export const roleDescriptions: Record<ShopRole, string> = {
  admin: 'Tout gérer : équipe, prix, stock, ventes et commandes.',
  manager: 'Ventes, stock, commandes et historique.',
  employee: 'Ventes et consultation du stock.',
};
