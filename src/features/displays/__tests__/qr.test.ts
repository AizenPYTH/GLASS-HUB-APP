import { extractDisplayToken } from '../qr';

const token = 'fake-display-token-0001';

describe('extractDisplayToken', () => {
  it('lit un lien universel https', () => {
    expect(extractDisplayToken(`https://exemple.fr/d/${token}`)).toBe(token);
    expect(extractDisplayToken(`https://exemple.fr/d/${token}/`)).toBe(token);
    expect(extractDisplayToken(`https://exemple.fr/d/${token}?src=qr`)).toBe(token);
  });

  it("lit un lien direct vers l'application", () => {
    expect(extractDisplayToken(`glasshub://d/${token}`)).toBe(token);
  });

  it('refuse tout autre contenu', () => {
    expect(extractDisplayToken('GH-001')).toBeNull();
    expect(extractDisplayToken(`http://exemple.fr/d/${token}`)).toBeNull();
    expect(extractDisplayToken('https://exemple.fr/d/court')).toBeNull();
    expect(extractDisplayToken(`https://exemple.fr/autre/${token}`)).toBeNull();
    expect(extractDisplayToken('javascript:alert(1)')).toBeNull();
    expect(extractDisplayToken('')).toBeNull();
    expect(extractDisplayToken(null)).toBeNull();
  });
});
