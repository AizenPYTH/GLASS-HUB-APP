import {
  buildCompatibilitySections,
  countVisible,
  type CompatibilityRow,
} from '../compatibility-list';

const row = (
  id: string,
  name: string,
  brand: string | null,
  status: CompatibilityRow['status'] = 'supplier',
  supplierName = name,
): CompatibilityRow => ({
  id,
  status,
  flag_reasons: status === 'flagged' ? ['ambiguous_brand_label'] : [],
  review_note: null,
  device_models: {
    id: `m-${id}`,
    display_name: name,
    supplier_name: supplierName,
    region_variant: null,
    brands: brand ? { name: brand } : null,
  },
});

const rows = [
  row('1', 'Galaxy A12', 'Samsung'),
  row('2', 'Galaxy A2', 'Samsung'),
  row('3', 'Redmi Note 13', 'Redmi', 'flagged'),
  row('4', 'Modèle rejeté', 'Samsung', 'rejected'),
  row('5', '畅玩X00', null, 'supplier', '畅玩X00'),
  row('6', 'Galaxy A10', 'Samsung', 'validated'),
];

describe('buildCompatibilitySections', () => {
  it('exclut les compatibilités rejetées et groupe par marque (marque inconnue en dernier)', () => {
    const sections = buildCompatibilitySections(rows);
    expect(sections.map((s) => s.title)).toEqual(['Redmi', 'Samsung', 'Marque non renseignée']);
    expect(sections[1]!.data.map((r) => r.device_models?.display_name)).toEqual([
      'Galaxy A2',
      'Galaxy A10',
      'Galaxy A12',
    ]);
    expect(sections.flatMap((s) => s.data).some((r) => r.status === 'rejected')).toBe(false);
  });

  it('filtre mot par mot avec la normalisation de la recherche (casse, ponctuation, chinois)', () => {
    expect(
      buildCompatibilitySections(rows, { filter: 'redmi-note 13' })
        .flatMap((s) => s.data)
        .map((r) => r.id),
    ).toEqual(['3']);
    expect(
      buildCompatibilitySections(rows, { filter: '畅玩' })
        .flatMap((s) => s.data)
        .map((r) => r.id),
    ).toEqual(['5']);
    expect(
      buildCompatibilitySections(rows, { filter: 'samsung a1' })
        .flatMap((s) => s.data)
        .map((r) => r.id),
    ).toEqual(['6', '1']);
  });

  it('peut n’afficher que les compatibilités à vérifier', () => {
    expect(
      buildCompatibilitySections(rows, { flaggedOnly: true })
        .flatMap((s) => s.data)
        .map((r) => r.id),
    ).toEqual(['3']);
  });

  it('un modèle indiqué pour plusieurs références n’est pas « à vérifier »', () => {
    const multi = {
      ...row('7', 'Galaxy A15', 'Samsung', 'flagged'),
      flag_reasons: ['model_in_multiple_refs'],
    };
    const sections = buildCompatibilitySections([...rows, multi], { flaggedOnly: true });
    expect(sections.flatMap((s) => s.data).map((r) => r.id)).toEqual(['3']);
    expect(countVisible([...rows, multi])).toEqual({ total: 6, flagged: 1 });
  });
});

describe('countVisible', () => {
  it('compte les compatibilités visibles et celles à vérifier', () => {
    expect(countVisible(rows)).toEqual({ total: 5, flagged: 1 });
  });
});
