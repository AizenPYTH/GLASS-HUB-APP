/**
 * Clé de recherche compacte : NFKC, majuscules, sans espaces ni ponctuation.
 * DOIT rester identique à `private.compact_search_key` (supabase/migrations/…_foundations.sql),
 * car l'outil d'import génère les clés côté Node et la recherche les compare côté Postgres.
 */
const REMOVED_CHARACTERS = /[-_/\\().,;:'’"【】[\]]/g;

export function compactSearchKey(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFKC')
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(REMOVED_CHARACTERS, '');
}
