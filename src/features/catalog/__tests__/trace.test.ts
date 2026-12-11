import { catalogTrace } from '../trace';

describe('filigrane de traçabilité', () => {
  it('combine les débuts des identifiants de la boutique et de l’utilisateur', () => {
    expect(
      catalogTrace('0d000000-0000-4000-8000-000000000001', 'A1B2C3D4-0000-4000-8000-000000000000'),
    ).toBe('0d00·a1b2');
  });

  it('reste utilisable sans boutique (équipe SNOWOLF) et vide sans compte', () => {
    expect(catalogTrace(null, 'c0ffee00-0000-4000-8000-000000000000')).toBe('0000·c0ff');
    expect(catalogTrace(null, null)).toBeNull();
  });
});
