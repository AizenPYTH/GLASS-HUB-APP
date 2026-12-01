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
  'team.manage',
  'shop.manage',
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
  ],
  employee: ['catalog.read', 'stock.read', 'sale.declare'],
};

export function roleHasPermission(role: ShopRole, permission: Permission): boolean {
  return matrix[role].includes(permission);
}

export const roleLabels: Record<ShopRole, string> = {
  admin: 'Administrateur',
  manager: 'Responsable',
  employee: 'Employé',
};

export const roleDescriptions: Record<ShopRole, string> = {
  admin: 'Accès complet : équipe, boutique, stock, ventes et commandes.',
  manager: 'Gestion des stocks, des ventes et des commandes.',
  employee: 'Recherche, consultation du stock et déclaration des ventes.',
};
