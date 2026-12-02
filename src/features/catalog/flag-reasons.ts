/**
 * Libellés des motifs de signalement d'une compatibilité (générés par l'outil d'import).
 * Une compatibilité signalée reste affichée, avec un avertissement : elle n'est jamais
 * validée automatiquement.
 */
export const flagReasonLabels: Record<string, string> = {
  model_in_multiple_refs:
    'Ce modèle est aussi indiqué pour une autre référence : un même modèle peut convenir à plusieurs cases.',
  duplicate_in_ref: 'Ce modèle est listé plusieurs fois dans la même référence.',
  missing_brand: "La marque n'est pas renseignée dans le fichier fournisseur.",
  ambiguous_brand_label: 'Le libellé de marque du fournisseur est ambigu.',
  unnumbered_reference: 'Référence sans numéro AI dans le fichier fournisseur.',
  color_marking: 'Ligne marquée en couleur par le fournisseur (signification à confirmer).',
  manual_review: 'Doute signalé lors d’une revue SNOWOLF : vérification en cours.',
};

export function describeFlagReasons(reasons: readonly string[] | null | undefined): string[] {
  return (reasons ?? []).map((reason) => flagReasonLabels[reason] ?? 'Compatibilité à vérifier.');
}

/**
 * Motifs purement informatifs : un modèle indiqué pour plusieurs références n'est PAS une erreur
 * par défaut (un même téléphone peut convenir à plusieurs cases). Une compatibilité signalée pour
 * ce seul motif s'affiche comme une compatibilité normale du fournisseur.
 */
export const INFORMATIONAL_FLAG_REASONS: ReadonlySet<string> = new Set(['model_in_multiple_refs']);

/**
 * Vrai si la compatibilité doit être présentée « à vérifier avant la pose » dans la boutique.
 * Décision du 02/12/2026 : SNOWOLF a vérifié les compatibilités signalées ; l'application des
 * boutiques n'affiche plus aucun avertissement. Les signalements restent en base, inchangés, pour
 * l'outil de catalogue de SNOWOLF.
 */
export function needsCheck(
  _status: string | null | undefined,
  _reasons: readonly string[] | null | undefined,
): boolean {
  return false;
}

/** Motifs à afficher pour une compatibilité à vérifier (sans les motifs informatifs). */
export function describeCheckReasons(reasons: readonly string[] | null | undefined): string[] {
  return describeFlagReasons((reasons ?? []).filter((r) => !INFORMATIONAL_FLAG_REASONS.has(r)));
}
