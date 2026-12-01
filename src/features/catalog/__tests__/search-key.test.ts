import { compactSearchKey } from '../search-key';

describe('compactSearchKey (miroir de private.compact_search_key)', () => {
  it('met en majuscules et retire espaces et ponctuation', () => {
    expect(compactSearchKey('Redmi Note 13 Pro 5G')).toBe('REDMINOTE13PRO5G');
    expect(compactSearchKey('  sam  a12 ')).toBe('SAMA12');
    expect(compactSearchKey('TESTPHONE X77 4G/5G')).toBe('TESTPHONEX774G5G');
    expect(compactSearchKey('S1 PRO(国内版)')).toBe('S1PRO国内版');
  });

  it('normalise les caractères pleine chasse (NFKC) et conserve le « + »', () => {
    expect(compactSearchKey('RMNOTE00T 5G（国外）')).toBe('RMNOTE00T5G国外');
    expect(compactSearchKey('红米X00PRO+')).toBe('红米X00PRO+');
  });

  it('gère les espaces insécables et les valeurs vides', () => {
    expect(compactSearchKey('Testo 50A Prime ')).toBe('TESTO50APRIME');
    expect(compactSearchKey(null)).toBe('');
    expect(compactSearchKey(undefined)).toBe('');
  });
});
