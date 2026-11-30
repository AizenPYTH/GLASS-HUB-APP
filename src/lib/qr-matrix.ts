import createQr from 'qrcode-generator';

/**
 * Matrice d'un QR code (niveau de correction « M ») et tracé SVG compact : un seul chemin
 * pour tous les modules sombres, ce qui reste léger même pour un QR dense.
 */
export function qrMatrix(value: string): boolean[][] {
  const qr = createQr(0, 'M');
  qr.addData(value, 'Byte');
  qr.make();
  const size = qr.getModuleCount();
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => qr.isDark(row, col)),
  );
}

export function qrPath(matrix: readonly (readonly boolean[])[]): string {
  const parts: string[] = [];
  matrix.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x += 1;
        continue;
      }
      let run = 1;
      while (x + run < row.length && row[x + run]) run += 1;
      parts.push(`M${x} ${y}h${run}v1h-${run}z`);
      x += run;
    }
  });
  return parts.join('');
}

/** Lien encodé dans le QR d'un présentoir (domaine universel à définir ; schéma de l'app en attendant). */
export function displayQrLink(token: string, universalDomain?: string | null): string {
  return universalDomain ? `https://${universalDomain}/d/${token}` : `glasshub://d/${token}`;
}
