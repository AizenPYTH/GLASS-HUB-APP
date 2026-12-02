import { physicalLayoutFor, slotLabel, slotPosition, slotTitle } from '../physical-layout';

const layout = physicalLayoutFor('GH76-V1')!;
const cells = layout.rows.flat();
const slots = cells.flatMap((cell) => (cell.kind === 'slot' ? [cell.slotNumber] : []));

describe('disposition physique du présentoir GlassHub 76', () => {
  it('compte 17 emplacements de large et 5 rangées', () => {
    expect(layout.columns).toBe(17);
    expect(layout.rows).toHaveLength(5);
    for (const row of layout.rows) expect(row).toHaveLength(17);
  });

  it('place chaque référence numérotée AI-01 à AI-76 une seule fois, sauf 41, 47 et 48', () => {
    const expected = Array.from({ length: 76 }, (_, i) => i + 1).filter(
      (n) => ![41, 47, 48].includes(n),
    );
    expect([...slots].sort((a, b) => a - b)).toEqual(expected);
    expect(new Set(slots).size).toBe(slots.length);
  });

  it('ne crée aucun emplacement pour les numéros absents 41, 47 et 48', () => {
    const labels = cells.map((cell) => cell.label);
    for (const n of [41, 47, 48]) expect(labels).not.toContain(`Ai${n}`);
    expect(slotPosition(41)).toBeNull();
    expect(layout.rows[2]!.map((cell) => cell.label)).toEqual([
      ...[33, 34, 35, 36, 37, 38, 39, 40, 42, 43, 44, 45, 46, 49, 50, 51, 52].map((n) => `Ai${n}`),
    ]);
  });

  it('rangée du haut : les iPhone AI-01 à AI-15 sans numéro imprimé, puis 17AIR et 18DUO', () => {
    const top = layout.rows[0]!;
    expect(top.slice(0, 15).map((cell) => (cell.kind === 'slot' ? cell.slotNumber : null))).toEqual(
      Array.from({ length: 15 }, (_, i) => i + 1),
    );
    expect(top[0]).toMatchObject({ label: 'IP6/7/8' });
    expect(top[15]).toEqual({ kind: 'unnumbered', label: '17AIR' });
    expect(top[16]).toEqual({ kind: 'unlisted', label: '18DUO' });
    expect(top.some((cell) => /^Ai\d/.test(cell.label ?? ''))).toBe(false);
  });

  it('rangée du bas : Ai70 à Ai76, puis Ai77 à Ai82 vides et 4 emplacements sans étiquette', () => {
    const bottom = layout.rows[4]!;
    expect(bottom.slice(0, 7).map((cell) => cell.label)).toEqual(
      [70, 71, 72, 73, 74, 75, 76].map((n) => `Ai${n}`),
    );
    expect(bottom.slice(7, 13)).toEqual(
      [77, 78, 79, 80, 81, 82].map((n) => ({ kind: 'empty', label: `Ai${n}` })),
    );
    expect(bottom.slice(13)).toEqual(
      Array.from({ length: 4 }, () => ({ kind: 'empty', label: null })),
    );
  });

  it('désigne une case comme sur le présentoir', () => {
    expect(slotLabel(16)).toBe('16');
    expect(slotTitle(16)).toBe('Case 16');
    expect(slotLabel(7)).toBe('IP12PM');
    expect(slotTitle(7)).toBe('Case IP12PM');
    expect(slotTitle(null)).toBe('Case à confirmer');
    expect(slotPosition(16)).toEqual({ row: 2, column: 1, label: 'Ai16' });
    expect(slotPosition(76)).toEqual({ row: 5, column: 7, label: 'Ai76' });
  });

  it('ne s’applique qu’au plan GH76 (autre plan : grille de la base)', () => {
    expect(physicalLayoutFor('AUTRE')).toBeNull();
    expect(physicalLayoutFor(null)).toBeNull();
  });
});
