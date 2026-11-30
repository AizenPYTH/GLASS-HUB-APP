/**
 * Libellés des motifs de signalement d'une compatibilité (générés par l'outil d'import).
 * Une compatibilité signalée reste affichée, avec un avertissement : elle n'est jamais
 * validée automatiquement.
 */
export const flagReasonLabels: Record<string, string> = {
  model_in_multiple_refs: 'Ce modèle apparaît dans plusieurs références du fichier fournisseur.',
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
