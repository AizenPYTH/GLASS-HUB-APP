import {
  physicalLayoutFor,
  referenceLabel,
  slotLabel,
  slotPosition,
  slotTitle,
} from '../physical-layout';

const layout = physicalLayoutFor('GH76-V1')!;
const cells = layout.rows.flat();
const slots = cells.flatMap((cell) => (cell.kind === 'slot' ? [cell.slotNumber] : []));

describe('disposition physique du présentoir GlassHub 76', () => {
  it('compte 17 emplacements de large et 5 rangées', () => {
    expect(layout.columns).toBe(17);
    expect(layout.rows).toHaveLength(5);
    for (const row of layout.rows) expect(row).toHaveLength(17);
  });

  it('place les cases 1 à 76 une seule fois (sauf 41, 47 et 48), puis les cases 17AIR et 18DUO', () => {
    const expected = [
      ...Array.from({ length: 76 }, (_, i) => i + 1).filter((n) => ![41, 47, 48].includes(n)),
      83,
      84,
    ];
    expect([...slots].sort((a, b) => a - b)).toEqual(expected);
    expect(new Set(slots).size).toBe(slots.length);
  });

  it('ne crée aucun emplacement pour les numéros absents 41, 47 et 48', () => {
    const labels = cells.map((cell) => cell.label);
    for (const n of [41, 47, 48]) expect(labels).not.toContain(String(n));
    expect(slotPosition(41)).toBeNull();
    expect(layout.rows[2]!.map((cell) => cell.label)).toEqual([
      ...[33, 34, 35, 36, 37, 38, 39, 40, 42, 43, 44, 45, 46, 49, 50, 51, 52].map(String),
    ]);
  });

  it('rangée du haut : les iPhone (cases 1 à 15) sans numéro imprimé, puis 17AIR et 18DUO', () => {
    const top = layout.rows[0]!;
    expect(top.slice(0, 15).map((cell) => (cell.kind === 'slot' ? cell.slotNumber : null))).toEqual(
      Array.from({ length: 15 }, (_, i) => i + 1),
    );
    expect(top[0]).toMatchObject({ label: 'IP6/7/8' });
    expect(top[15]).toEqual({ kind: 'slot', slotNumber: 83, label: '17AIR' });
    expect(top[16]).toEqual({ kind: 'slot', slotNumber: 84, label: '18DUO' });
    expect(slotLabel(83)).toBe('17AIR');
    expect(slotLabel(84)).toBe('18DUO');
    expect(referenceLabel({ display_layout_slots: [{ slot_number: 84 }] })).toBe('18DUO');
    expect(referenceLabel({ display_layout_slots: [{ slot_number: 7 }] })).toBe('IP12PM');
    expect(top.some((cell) => /^\d+$/.test(cell.label ?? ''))).toBe(false);
  });

  it('rangée du bas : 70 à 76, puis 77 à 82 vides et 4 emplacements sans étiquette', () => {
    const bottom = layout.rows[4]!;
    expect(bottom.slice(0, 7).map((cell) => cell.label)).toEqual(
      [70, 71, 72, 73, 74, 75, 76].map(String),
    );
    expect(bottom.slice(7, 13)).toEqual(
      [77, 78, 79, 80, 81, 82].map((n) => ({ kind: 'empty', label: String(n) })),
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
    expect(slotTitle(null)).toBe('Hors présentoir');
    expect(slotPosition(16)).toEqual({ row: 2, column: 1, label: '16' });
    expect(slotPosition(76)).toEqual({ row: 5, column: 7, label: '76' });
  });

  it('ne montre jamais de référence interne fournisseur', () => {
    const labels = cells.map((cell) => cell.label ?? '');
    expect(labels.some((label) => /^ai/i.test(label))).toBe(false);
    expect(referenceLabel({ display_layout_slots: [{ slot_number: 16 }] })).toBe('16');
    expect(referenceLabel({ display_layout_slots: [] })).toBeNull();
    expect(referenceLabel(null)).toBeNull();
  });

  it('ne s’applique qu’au plan GH76 (autre plan : grille de la base)', () => {
    expect(physicalLayoutFor('AUTRE')).toBeNull();
    expect(physicalLayoutFor(null)).toBeNull();
  });
});
