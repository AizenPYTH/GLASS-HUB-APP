import { roleHasPermission } from '../permissions';

/** Doit rester aligné sur private.role_has_permission (supabase/migrations/…_foundations.sql). */
describe('matrice des permissions', () => {
  it('Employé : recherche, consultation et ventes uniquement', () => {
    expect(roleHasPermission('employee', 'catalog.read')).toBe(true);
    expect(roleHasPermission('employee', 'stock.read')).toBe(true);
    expect(roleHasPermission('employee', 'sale.declare')).toBe(true);
    expect(roleHasPermission('employee', 'stock.adjust')).toBe(false);
    expect(roleHasPermission('employee', 'order.manage')).toBe(false);
    expect(roleHasPermission('employee', 'team.manage')).toBe(false);
  });

  it('Responsable : stocks, ventes et commandes, sans gestion d’équipe', () => {
    expect(roleHasPermission('manager', 'stock.adjust')).toBe(true);
    expect(roleHasPermission('manager', 'stock.thresholds')).toBe(true);
    expect(roleHasPermission('manager', 'order.manage')).toBe(true);
    expect(roleHasPermission('manager', 'team.manage')).toBe(false);
    expect(roleHasPermission('manager', 'shop.manage')).toBe(false);
  });

  it('Administrateur : accès complet', () => {
    expect(roleHasPermission('admin', 'team.manage')).toBe(true);
    expect(roleHasPermission('admin', 'shop.manage')).toBe(true);
    expect(roleHasPermission('admin', 'activity.read')).toBe(true);
  });
});
