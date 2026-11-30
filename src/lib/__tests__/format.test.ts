import {
  formatCount,
  formatPrice,
  formatRelative,
  parsePriceInput,
  plural,
  priceToInput,
} from '../format';

/** Les espaces insécables de l'Intl français sont normalisés pour la lisibilité des tests. */
const normalize = (value: string) => value.replace(/[\u00a0\u202f]/g, ' ');

describe('formatPrice', () => {
  it('affiche « Prix à définir » quand le prix est absent (jamais 0 €)', () => {
    expect(formatPrice(null)).toBe('Prix à définir');
    expect(formatPrice(undefined)).toBe('Prix à définir');
  });

  it('formate les centimes en euros à la française', () => {
    expect(normalize(formatPrice(1290))).toBe('12,90 €');
    expect(normalize(formatPrice(0))).toBe('0,00 €');
    expect(normalize(formatPrice(123456))).toBe('1 234,56 €');
  });
});

describe('parsePriceInput', () => {
  it('accepte virgule, point, espaces et symbole euro', () => {
    expect(parsePriceInput('12,9')).toBe(1290);
    expect(parsePriceInput('12.90')).toBe(1290);
    expect(parsePriceInput(' 3 € ')).toBe(300);
    expect(parsePriceInput('0,05')).toBe(5);
  });

  it('distingue champ vide (null) et saisie invalide (undefined)', () => {
    expect(parsePriceInput('')).toBeNull();
    expect(parsePriceInput('  ')).toBeNull();
    expect(parsePriceInput('abc')).toBeUndefined();
    expect(parsePriceInput('-3')).toBeUndefined();
    expect(parsePriceInput('1,234')).toBeUndefined();
    expect(parsePriceInput('99999')).toBeUndefined();
  });

  it('est l’inverse de priceToInput', () => {
    expect(priceToInput(1290)).toBe('12,90');
    expect(priceToInput(null)).toBe('');
    expect(parsePriceInput(priceToInput(1490))).toBe(1490);
  });
});

describe('plural / formatCount', () => {
  it('accorde en nombre', () => {
    expect(plural(0, 'référence')).toBe('0 référence');
    expect(plural(1, 'référence')).toBe('1 référence');
    expect(plural(3, 'référence')).toBe('3 références');
    expect(plural(2, 'unité vendue', 'unités vendues')).toBe('2 unités vendues');
  });

  it('sépare les milliers', () => {
    expect(normalize(formatCount(12345))).toBe('12 345');
  });
});

describe('formatRelative', () => {
  const now = new Date(2026, 10, 30, 15, 0, 0);

  it('donne des durées courtes lisibles', () => {
    expect(formatRelative(new Date(2026, 10, 30, 14, 59, 40), now)).toBe('à l’instant');
    expect(formatRelative(new Date(2026, 10, 30, 14, 55, 0), now)).toBe('il y a 5 min');
    expect(formatRelative(new Date(2026, 10, 30, 12, 0, 0), now)).toBe('il y a 3 h');
  });

  it('gère hier et les jours précédents', () => {
    expect(formatRelative(new Date(2026, 10, 29, 9, 5, 0), now)).toBe('hier à 09:05');
    expect(formatRelative(new Date(2026, 10, 27, 9, 5, 0), now)).toBe('il y a 3 jours');
    expect(normalize(formatRelative(new Date(2026, 9, 2, 9, 5, 0), now))).toBe('2 oct.');
    expect(normalize(formatRelative(new Date(2025, 9, 2, 9, 5, 0), now))).toBe('2 oct. 2025');
  });
});
