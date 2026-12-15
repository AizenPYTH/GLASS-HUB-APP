import { daysSinceSale, inactiveClients, inactivityLabel } from '../pilotage';

const now = new Date('2026-12-15T12:00:00Z');
const clients = [
  { id: 'recent', last_sale_at: '2026-12-14T10:00:00Z' },
  { id: 'never', last_sale_at: null },
  { id: 'old', last_sale_at: '2026-11-20T10:00:00Z' },
  { id: 'mid', last_sale_at: '2026-12-01T10:00:00Z' },
];

describe('pilotage SNOWOLF', () => {
  it('compte les jours depuis la dernière vente', () => {
    expect(daysSinceSale(null, now)).toBeNull();
    expect(daysSinceSale('2026-12-15T08:00:00Z', now)).toBe(0);
    expect(daysSinceSale('2026-12-01T10:00:00Z', now)).toBe(14);
  });

  it('liste les boutiques inactives, sans vente en tête puis la plus ancienne', () => {
    expect(inactiveClients(clients, 7, now).map((c) => c.id)).toEqual(['never', 'old', 'mid']);
    expect(inactiveClients(clients, 14, now).map((c) => c.id)).toEqual(['never', 'old', 'mid']);
    expect(inactiveClients(clients, 30, now).map((c) => c.id)).toEqual(['never']);
  });

  it('formule la dernière vente', () => {
    expect(inactivityLabel(null, now)).toBe('Aucune vente');
    expect(inactivityLabel('2026-12-15T08:00:00Z', now)).toBe('Dernière vente aujourd’hui');
    expect(inactivityLabel('2026-12-14T10:00:00Z', now)).toBe('Dernière vente hier');
    expect(inactivityLabel('2026-11-20T10:00:00Z', now)).toBe('Dernière vente il y a 25 jours');
  });
});
