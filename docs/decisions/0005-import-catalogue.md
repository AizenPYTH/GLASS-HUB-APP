# 0005 — Import du catalogue fournisseur sans altération

- **Statut** : accepté (30/11/2026)
- **Décision** : l’outil `scripts/catalog` copie chaque ligne du fichier fournisseur à l’identique
  (`catalog_import_rows`), puis dérive un catalogue harmonisé qui garde la trace des lignes d’origine.
  Les anomalies sont enregistrées (`catalog_issues`) et les compatibilités douteuses marquées
  `flagged` avec leurs motifs.
- **Règle absolue** : aucune compatibilité n’est validée automatiquement. Le passage en `validated`
  ou `rejected` exige un relecteur identifié (contrainte en base, testée).
- **Confidentialité** : le fichier fournisseur et tout ce qui en est dérivé (SQL, rapports) restent
  hors du dépôt public (`.data/`, `*.xlsx` ignorés par Git).
- **Détails** : [../catalogue.md](../catalogue.md).
