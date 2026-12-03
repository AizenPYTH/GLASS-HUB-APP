# 0015 — Refonte visuelle « Cristal » (v2)

- **Statut** : accepté (03/12/2026) — prolonge l’ADR 0011 (Porcelain), qui reste la base des thèmes
- **Besoin** : donner une signature visuelle à l’application sans changer son fonctionnement. Le seul
  élément identitaire (la case étiquetée du présentoir) était isolé ; le prix, information clé, se
  lisait mal dans la recherche ; la barre d’onglets à six libellés était illisible sur iPhone SE.

## Décisions

1. **Refonte visuelle uniquement** : aucune route, aucun droit, aucune requête, aucune règle de stock,
   aucun texte métier ni `testID` modifié. Les props publiques de `@/ui` sont conservées ; seul ajout :
   `Button.status` (`idle` / `success` / `error`).
2. **Ardoise** (`SlateCard`) : un seul aplat sombre par écran, identique en clair et en sombre
   (Accueil « Aujourd’hui » ; tableau de bord SNOWOLF en variante violette « À traiter »). Le plan du
   présentoir reste le second bloc sombre autorisé.
3. **Case étiquetée** (`StockTile`) : fond de statut + quantité mono blanche + bande jaune avec le code.
   Le même objet apparaît sur le plan, dans la recherche, le panneau de case et la fiche : le parcours
   Recherche → Présentoir se reconnaît d’un écran à l’autre.
4. **Liseré** (contour bleu 1,5 pt + halo doux) réservé à l’élément actif : onglet, champ en focus,
   case choisie, présentoir actif. Le bleu n’est plus décoratif : icônes de listes neutres par défaut.
5. **Chiffres en mono** (`PriceText`) : prix, quantités et codes ; « € » plus petit et plus clair.
6. **Barre d’onglets** : l’onglet actif s’étend (icône + libellé), les autres n’affichent que l’icône
   et gardent leur nom pour VoiceOver. Six onglets lisibles à 375 pt.
7. **Bouton à états** : pressé, chargement (largeur figée), succès vert avec coche (« Vendu »),
   désactivé en aplat neutre (plus d’opacité), erreur avec liseré rouge et secousse.
8. **Élévation** : ombres posé / flottant en clair ; en sombre, liseré blanc 8 % au lieu des ombres.
9. **Animations** : pulse de la case à la mise à jour du stock, largeur de l’onglet, états du bouton ;
   toutes désactivées quand « Réduire les animations » est actif.

## Contrôles

- Contrastes ≥ 4,5:1 vérifiés par `src/ui/theme/__tests__/contrast.test.ts` (textes sur Ardoise,
  étiquette jaune, chiffres blancs des cases).
- Parcours e2e inchangés dans leur contenu ; deux lectures adaptées au nouveau rendu (nom annoncé des
  onglets, prix lu dans `price-value-*`).
- Mention « À vérifier » sur les cartes : non reprise (décision du 02/12/2026, ADR 0014).
