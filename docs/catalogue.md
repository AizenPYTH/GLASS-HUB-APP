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

Le script est transactionnel. Un même fichier (empreinte SHA-256) ne peut être importé qu’une fois ;
un nouveau fichier met à jour le catalogue sans écraser les décisions de validation déjà prises.

## Ce qui est déduit automatiquement (et documenté)

| Élément | Règle | Pourquoi c’est sûr |
|---|---|---|
| Case du présentoir | case n ↔ AI-n | Le présentoir est numéroté par référence AI |
| Marque harmonisée | dictionnaire `scripts/catalog/lib/brands.ts` | Libellé d’origine conservé ; libellés ambigus marqués « à vérifier » |
| Variante régionale | mentions 国际版, 国内版, 印度版… → International, Chine, Inde… | Nom d’origine affiché, variante en plus |
| Alias de recherche | SAM → Samsung Galaxy, 红米 → Redmi… | Servent uniquement à la recherche |
| Même modèle écrit différemment | comparaison sans espaces ni ponctuation | Regroupement signalé (« écrit de plusieurs façons ») |

## Résultat de l’analyse du fichier fournisseur actuel

- 1 474 lignes conservées, 1 392 lignes de modèles, 1 368 modèles, 1 380 compatibilités.
- 73 références AI avec modèles + 1 sans numéro (iPhone 17 Air) ; AI-41, AI-47, AI-48 annulées.
- **42 compatibilités signalées « à vérifier »**, 0 validée automatiquement.
- **13 points bloquants** à confirmer avec le fournisseur : 12 modèles rattachés à deux références,
  1 référence sans numéro ni case.
- Points à confirmer : plage annoncée dans le titre du fichier, 3 libellés de marque ambigus,
  signification des marquages rouges et jaunes, contenu des cases 41/47/48.

Le rapport complet est généré dans `.data/catalog/rapport.md` (non versionné).
