import { isFreshSubmission } from '../order-alerts';

const now = Date.parse('2026-12-11T10:00:00Z');

describe('isFreshSubmission', () => {
  it('annonce une commande envoyée à l’instant', () => {
    expect(
      isFreshSubmission(
        { id: 'o1', status: 'submitted', submitted_at: '2026-12-11T09:59:30Z' },
        now,
      ),
    ).toBe(true);
  });
  it('n’annonce pas une commande ancienne ou à un autre statut', () => {
    expect(
      isFreshSubmission(
        { id: 'o1', status: 'submitted', submitted_at: '2026-12-11T09:40:00Z' },
        now,
      ),
    ).toBe(false);
    expect(
      isFreshSubmission(
        { id: 'o1', status: 'confirmed', submitted_at: '2026-12-11T09:59:30Z' },
        now,
      ),
    ).toBe(false);
    expect(isFreshSubmission({ id: 'o1', status: 'draft', submitted_at: null }, now)).toBe(false);
    expect(isFreshSubmission(null, now)).toBe(false);
  });
});
