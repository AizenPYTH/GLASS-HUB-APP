import { extractDisplayToken } from '@/features/displays/qr';

import { displayQrLink, qrMatrix, qrPath } from '../qr-matrix';

describe('qrMatrix / qrPath', () => {
  it('produit une matrice carrée avec les trois motifs de positionnement', () => {
    const matrix = qrMatrix('glasshub://d/abcdefghijklmnopqrstuvwx');
    const size = matrix.length;
    expect(size).toBeGreaterThanOrEqual(21);
    expect(matrix.every((row) => row.length === size)).toBe(true);
    // Coins : motifs 7×7 dont la bordure est sombre.
    expect(matrix[0]![0]).toBe(true);
    expect(matrix[0]![size - 1]).toBe(true);
    expect(matrix[size - 1]![0]).toBe(true);
    expect(matrix[6]![6]).toBe(true);
  });

  it('regroupe les modules sombres contigus en segments', () => {
    expect(qrPath([[true, true, false, true]])).toBe('M0 0h2v1h-2zM3 0h1v1h-1z');
    expect(qrPath([[false, false]])).toBe('');
  });
});

describe('displayQrLink', () => {
  it('encode un lien relisible par le lecteur de QR de l’application', () => {
    const token = 'fake-display-token-0002';
    expect(extractDisplayToken(displayQrLink(token))).toBe(token);
    expect(extractDisplayToken(displayQrLink(token, 'app.exemple.fr'))).toBe(token);
  });
});
