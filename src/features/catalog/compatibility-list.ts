import { needsCheck } from './flag-reasons';
import { compactSearchKey } from './search-key';

/** Modèle compatible tel que transmis par le serveur (jamais de nom ni de code fournisseur). */
export type CompatibilityRow = {
  id: string;
  status: 'supplier' | 'flagged' | 'validated' | 'rejected';
  flag_reasons?: string[] | null;
  device_models: {
    id: string;
    display_name: string;
    region_variant: string | null;
    brands: { name: string } | null;
  } | null;
};

export type CompatibilitySection = { title: string; data: CompatibilityRow[] };

const NO_BRAND = 'Marque non renseignée';

/**
 * Prépare la liste des modèles compatibles d'une référence : rejetés exclus, filtre texte
 * (mêmes règles de normalisation que la recherche), option « à vérifier » seulement,
 * regroupement par marque (ordre alphabétique, « marque non renseignée » en dernier).
 */
export function buildCompatibilitySections(
  rows: readonly CompatibilityRow[],
  options: { filter?: string; flaggedOnly?: boolean } = {},
): CompatibilitySection[] {
  // Chaque mot saisi doit apparaître (« samsung a12 » trouve « Galaxy A12 » de Samsung).
  const tokens = (options.filter ?? '').split(/\s+/).map(compactSearchKey).filter(Boolean);
  const groups = new Map<string, CompatibilityRow[]>();
  for (const row of rows) {
    if (row.status === 'rejected') continue;
    if (options.flaggedOnly && !needsCheck(row.status, row.flag_reasons ?? [])) continue;
    if (tokens.length > 0) {
      const haystack = compactSearchKey(
        `${row.device_models?.brands?.name ?? ''} ${row.device_models?.display_name ?? ''}`,
      );
      if (!tokens.every((token) => haystack.includes(token))) continue;
    }
    const brand = row.device_models?.brands?.name ?? NO_BRAND;
    const list = groups.get(brand) ?? [];
    list.push(row);
    groups.set(brand, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === NO_BRAND ? 1 : b === NO_BRAND ? -1 : a.localeCompare(b, 'fr')))
    .map(([title, data]) => ({
      title,
      data: data.sort((a, b) =>
        (a.device_models?.display_name ?? '').localeCompare(
          b.device_models?.display_name ?? '',
          'fr',
          { numeric: true },
        ),
      ),
    }));
}

export function countVisible(rows: readonly CompatibilityRow[]) {
  const visible = rows.filter((row) => row.status !== 'rejected');
  return {
    total: visible.length,
    flagged: visible.filter((row) => needsCheck(row.status, row.flag_reasons ?? [])).length,
  };
}
