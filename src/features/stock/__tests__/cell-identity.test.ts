import { cellIdentity, prettyModelName } from '../cell-identity';
import { displayCode } from '../physical-layout';

describe('marque et nom d’une case', () => {
  it('rangée iPhone : Apple, sans nom ni numéro AI', () => {
    expect(cellIdentity('n’importe quoi', { iphoneRow: true })).toEqual({
      brand: 'Apple',
      name: null,
    });
    expect(displayCode('AI-07')).toBe('IP12PM');
    expect(displayCode('AI-01')).toBe('IP6/7/8');
    expect(displayCode('AI-16')).toBe('AI-16');
    expect(displayCode(null)).toBeNull();
  });

  it('lit la marque au début du modèle principal (exemples fictifs)', () => {
    expect(cellIdentity('SAM Z99 5G')).toEqual({ brand: 'Samsung', name: 'Z99 5G' });
    expect(cellIdentity('RM NOTE 99 PRO')).toEqual({ brand: 'Redmi', name: 'Note 99 Pro' });
    expect(cellIdentity('红米99C')).toEqual({ brand: 'Redmi', name: '99C' });
    expect(cellIdentity('VIVO Z99（一体）')).toEqual({ brand: 'vivo', name: 'Z99' });
  });

  it('sans marque certaine : le nom seul, jamais de marque devinée', () => {
    expect(cellIdentity('ZX99')).toEqual({ brand: null, name: 'ZX99' });
    expect(cellIdentity(null)).toEqual({ brand: null, name: null });
    expect(cellIdentity('6.1寸')).toEqual({ brand: null, name: null });
  });
});

describe('nom de modèle lisible (affichage seulement)', () => {
  it('écrit les iPhone en toutes lettres et adoucit les majuscules', () => {
    expect(prettyModelName('IP 15 PRO MAX', 'Apple')).toBe('iPhone 15 Pro Max');
    expect(prettyModelName('IP 15', 'Apple')).toBe('iPhone 15');
    expect(prettyModelName('ZX NOTE 99 PRO 5G', 'Redmi')).toBe('Redmi ZX Note 99 Pro 5G');
    expect(prettyModelName('Z99', 'Samsung')).toBe('Galaxy Z99');
    expect(prettyModelName('SAM Z99', 'Samsung')).toBe('Galaxy Z99');
    expect(prettyModelName('RM NOTE 99', 'Redmi')).toBe('Redmi Note 99');
    expect(prettyModelName('IP 15', null)).toBe('IP 15');
  });
});

describe('noms en chinois du fichier fournisseur (exemples fictifs)', () => {
  it('affiche la case et le modèle en caractères latins', () => {
    expect(cellIdentity('荣耀00青春')).toEqual({ brand: 'Honor', name: '00 Youth' });
    expect(prettyModelName('红米K00至尊版', 'Redmi')).toBe('Redmi K00 Ultra');
    expect(prettyModelName('传音HOT 00')).toBe('Infinix Hot 00');
  });
});
