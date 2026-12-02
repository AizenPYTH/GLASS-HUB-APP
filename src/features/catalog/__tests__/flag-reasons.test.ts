import { describeCheckReasons, needsCheck } from '../flag-reasons';

describe('compatibilités « à vérifier »', () => {
  it('un modèle indiqué pour plusieurs références n’est pas une erreur par défaut', () => {
    expect(needsCheck('flagged', ['model_in_multiple_refs'])).toBe(false);
    expect(describeCheckReasons(['model_in_multiple_refs'])).toEqual([]);
  });

  it('les autres motifs restent à vérifier, même combinés', () => {
    expect(needsCheck('flagged', ['ambiguous_brand_label'])).toBe(true);
    expect(needsCheck('flagged', ['model_in_multiple_refs', 'missing_brand'])).toBe(true);
    expect(describeCheckReasons(['model_in_multiple_refs', 'missing_brand'])).toHaveLength(1);
    expect(needsCheck('flagged', [])).toBe(true);
  });

  it('les compatibilités fournisseur ou validées ne sont jamais à vérifier', () => {
    expect(needsCheck('supplier', ['missing_brand'])).toBe(false);
    expect(needsCheck('validated', null)).toBe(false);
  });
});
