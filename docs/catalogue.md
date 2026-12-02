# Catalogue fournisseur

## Principes

1. **Le fichier fournisseur est conservé tel quel** : chaque ligne (valeurs exactes, cellules fusionnées
   résolues, couleurs) est copiée dans `catalog_import_rows` et n’est jamais modifiée.
2. **Aucune correction silencieuse** : coquilles, doublons et libellés ambigus sont signalés
   (`catalog_issues`), pas corrigés.
3. **Aucune compatibilité douteuse validée automatiquement** : statut `flagged` affiché avec un
   avertissement dans l’app, jusqu’à validation ou rejet par une personne identifiée de SNOWOLF.
4. **Données privées** : le fichier Excel, le SQL généré et les rapports ne sont jamais versionnés
   (dépôt public). Ils restent dans `.data/` (ignoré par Git).

## Import

```bash
npm run catalog:import -- "chemin/vers/catalogue-fournisseur.xlsx"
```

Produit dans `.data/catalog/` : `import.sql`, `rapport.md`, `anomalies.csv` (pour le fournisseur),
`analysis.json`. Puis, sur la base visée :

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f .data/catalog/import.sql
```

Sans `psql` (Windows notamment), sur la base locale démarrée :

```bash
npm run catalog:load
```

Le script est transactionnel. Un même fichier (empreinte SHA-256) ne peut être importé qu’une fois ;
un nouveau fichier met à jour le catalogue sans écraser les décisions de validation déjà prises.

## Ce qui est déduit automatiquement (et documenté)

| Élément | Règle | Pourquoi c’est sûr |
|---|---|---|
| Case du présentoir | case n ↔ AI-n | Le présentoir est numéroté par référence AI (rangée iPhone : AI-01 à AI-15, sans numéro imprimé) |
| Marque harmonisée | dictionnaire `scripts/catalog/lib/brands.ts` | Libellé d’origine conservé ; libellés ambigus marqués « à vérifier » |
| Variante régionale | mentions 国际版, 国内版, 印度版… → International, Chine, Inde… | Nom d’origine affiché, variante en plus |
| Alias de recherche | SAM → Samsung Galaxy, 红米 → Redmi… | Servent uniquement à la recherche |
| Même modèle écrit différemment | comparaison sans espaces ni ponctuation | Regroupement signalé (« écrit de plusieurs façons ») |
| Modèle indiqué pour plusieurs références | **information**, pas « à vérifier » | Un même modèle peut convenir à plusieurs cases (ADR 0013) |

## Plan physique du présentoir (GH76-V1)

Relevé sur photo du présentoir réel (détail : [ADR 0013](decisions/0013-plan-physique-du-presentoir.md)) :
17 emplacements × 5 rangées. Rangée du haut : les iPhone (AI-01 à AI-15, étiquetés par modèle), puis
« 17AIR » (référence sans numéro AI) et « 18DUO » (sans référence). Rangées suivantes : Ai16 à Ai76 ;
les numéros 41, 47 et 48 n’existent pas sur le présentoir. Rangée du bas : Ai77 à Ai82 et 4 autres
emplacements, vides. La disposition est décrite dans l’application
(`src/features/stock/physical-layout.ts`) ; la base garde les 76 cases et la règle case n ↔ AI-n.

## Résultat de l’analyse du fichier fournisseur

Les résultats chiffrés (nombre de lignes, de modèles et de compatibilités, références annulées,
anomalies et points bloquants) sont **confidentiels** : ils ne sont pas publiés dans ce dépôt.
L’outil les génère localement dans `.data/catalog/rapport.md` et `.data/catalog/anomalies.csv`
(non versionnés), et l’application les présente à SNOWOLF dans l’écran « Catalogue fournisseur ».

Principe constant : aucune compatibilité n’est validée automatiquement ; les compatibilités douteuses
restent signalées « à vérifier » jusqu’à une décision humaine motivée.
