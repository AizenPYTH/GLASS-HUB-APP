import { describeCheckReasons, needsCheck } from '../flag-reasons';

describe('compatibilités « à vérifier » (boutique)', () => {
  it('aucun avertissement n’est affiché : compatibilités vérifiées par SNOWOLF', () => {
    for (const reasons of [
      ['ambiguous_brand_label'],
      ['missing_brand'],
      ['model_in_multiple_refs'],
      [],
    ]) {
      expect(needsCheck('flagged', reasons)).toBe(false);
    }
    expect(needsCheck('supplier', null)).toBe(false);
    expect(needsCheck('validated', null)).toBe(false);
  });

  it('les motifs restent lisibles pour l’outil de catalogue SNOWOLF', () => {
    expect(describeCheckReasons(['model_in_multiple_refs', 'missing_brand'])).toHaveLength(1);
  });
});
