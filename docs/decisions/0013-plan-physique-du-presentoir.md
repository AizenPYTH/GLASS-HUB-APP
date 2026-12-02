# 0013 — Plan physique du présentoir GlassHub 76 (17 × 5)

- **Statut** : accepté (02/12/2026)
- **Besoin** : le plan affiché dans l’application était une grille provisoire de 4 colonnes. Il doit
  représenter le présentoir réel, relevé sur photo, sans modifier les données de production ni
  supprimer aucune référence.

## Ce que montre le présentoir réel

- **17 emplacements de large, 5 rangées.**
- **Rangée 1 (haut) : les iPhone.** Les étiquettes ne portent pas de numéro AI, seulement les
  modèles (ex. « IP12PM »). Dans l’ordre : les 15 cases des références AI-01 à AI-15, puis
  « 17AIR » et « 18DUO ».
- **Rangées 2 à 5 : étiquettes Ai16 à Ai76**, de gauche à droite. Les numéros **41, 47 et 48
  n’existent pas** sur le présentoir (Ai40 → Ai42, Ai46 → Ai49) : aucun emplacement ne leur est
  attribué, et l’application n’en crée pas.
- **Rangée 5 (bas)** : Ai70 à Ai76, puis **Ai77 à Ai82 vides**, puis 4 emplacements vides dont
  l’étiquette n’est pas lisible sur la photo. Ce ne sont pas les numéros absents 41, 47 et 48.

## Décisions

1. **Représentation dans l’application, base inchangée.** La disposition est décrite dans
   `src/features/stock/physical-layout.ts` pour le code de plan `GH76-V1`. Les cases restent reliées
   aux références par leur numéro (case n ↔ AI-n), exactement comme en base. Aucune ligne de la base
   (plan, cases, références, stock) n’est modifiée ; un plan sans disposition physique connue garde la
   grille simple issue de la base.
2. **Correspondance de la rangée iPhone vérifiée.** Pour chacune des 15 premières cases, les modèles
   compatibles du catalogue concordent avec l’étiquette du présentoir : l’ordre AI-01 → AI-15 suit
   l’ordre physique de gauche à droite.
3. **Désignation des cases comme sur le présentoir.** « Case 16 » pour les rangées numérotées,
   l’étiquette imprimée pour la rangée iPhone (« Case IP12PM »), partout où une case est citée
   (plan, fiche, recherche, alertes, vente, commandes, administration).
4. **Emplacements particuliers.**
   - « 17AIR » : la référence existe au catalogue mais **sans numéro AI**, donc sans case en base ;
     elle est affichée « Sans n° », son stock n’est pas suivi tant que SNOWOLF ne lui a pas attribué
     de numéro.
   - « 18DUO » : étiquette présente sur le présentoir, **aucune référence** dans le catalogue actuel ;
     affichée « Hors cat. ».
   - Emplacements vides : affichés en pointillés, non sélectionnables.
5. **Un modèle compatible avec plusieurs références n’est pas une erreur.** Un même modèle peut
   convenir à plusieurs cases. Ce motif devient une **information** : il n’affiche plus « à
   vérifier » dans l’application, et l’import ne le compte plus comme point bloquant (pour les
   prochains imports). La recherche indique « Aussi indiqué pour AI-xx ». Les autres motifs (doublon
   dans une même référence, marque ambiguë ou absente, référence sans numéro) restent « à vérifier ».

## Ce qui reste à confirmer (décision humaine)

- Attribuer un numéro et une case à la référence « 17AIR » (stock non suivi d’ici là).
- Référence fournisseur pour « 18DUO ».
- Étiquettes de quelques cases iPhone qui citent des modèles absents des compatibilités du catalogue.
- Étiquettes des 4 derniers emplacements vides de la rangée du bas.
- Enregistrer la disposition 17 × 5 en base (migration du plan `GH76-V1`, aujourd’hui « 4 colonnes,
  grille provisoire ») : à faire après validation, la représentation actuelle ne l’exige pas.
- Sur le serveur, les compatibilités déjà importées avec ce seul motif restent marquées « à
  vérifier » en base et les signalements correspondants restent ouverts dans l’écran SNOWOLF : rien
  n’a été modifié ni clos automatiquement ; SNOWOLF les traite par la revue habituelle.
