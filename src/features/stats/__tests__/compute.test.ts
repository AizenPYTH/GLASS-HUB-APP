import {
  bucketLabel,
  bucketTitle,
  evolution,
  evolutionLabel,
  exportMonths,
  marginOf,
  type StatsBucket,
} from '../compute';

const bucket = (over: Partial<StatsBucket> = {}): StatsBucket => ({
  start: '2026-12-14',
  units: 10,
  revenue_cents: 15000,
  unpriced_units: 0,
  cost_cents: 6000,
  uncosted_units: 0,
  ...over,
});

describe('statistiques', () => {
  it('libellés des semaines et des mois', () => {
    expect(bucketLabel('2026-12-07', 'weeks')).toBe('07/12');
    expect(bucketLabel('2026-02-01', 'months')).toBe('févr.');
    expect(bucketTitle('2026-12-14', 'weeks')).toBe('semaine du 14 décembre');
    expect(bucketTitle('2026-08-01', 'months')).toBe('août 2026');
  });

  it('évolution par rapport à la période précédente', () => {
    expect(evolution(12, 10)).toBe(20);
    expect(evolution(5, 10)).toBe(-50);
    expect(evolution(3, 0)).toBeNull();
    expect(evolutionLabel(20)).toBe('+20 %');
    expect(evolutionLabel(-50)).toBe('−50 %');
    expect(evolutionLabel(0)).toBe('=');
    expect(evolutionLabel(null)).toBe('');
  });

  it('marge seulement si tous les prix sont connus', () => {
    expect(marginOf(bucket())).toBe(9000);
    expect(marginOf(bucket({ uncosted_units: 1 }))).toBeNull();
    expect(marginOf(bucket({ unpriced_units: 2 }))).toBeNull();
    expect(marginOf(bucket({ units: 0, revenue_cents: 0, cost_cents: 0 }))).toBeNull();
  });

  it('mois proposés pour l’export, le plus récent d’abord', () => {
    const months = exportMonths(new Date(2026, 0, 15), 3);
    expect(months).toEqual([
      { value: '2026-01-01', label: 'Janvier 2026' },
      { value: '2025-12-01', label: 'Décembre 2025' },
      { value: '2025-11-01', label: 'Novembre 2025' },
    ]);
  });
});
