# 0021 — Refonte visuelle et animations « Atelier »

- **Statut** : accepté (07/12/2026) — prolonge l’ADR 0015 (Cristal) et l’ADR 0011 (Porcelain)
- **Besoin** : rendre l’application plus vivante et plus lisible au comptoir (plan du présentoir
  sur petit écran, retour visuel des ventes et du panier) sans rien changer à son fonctionnement.

## Décisions

1. **Visuel et mouvement uniquement** : aucune route, aucun droit, aucune requête, aucune règle de
   stock, aucun texte métier ni `testID` modifié. Les props publiques de `@/ui` sont conservées ;
   ajouts seulement : `GlassTabItem.name` / `.badge`, `Enter.duration` / `.maxStagger`,
   `SlateChip`, `GlintPass` / `GlintLoop`, `flyToTab`, `errorHaptic`.
2. **Tokens** : police Schibsted Grotesk (texte ; JetBrains Mono inchangée pour les chiffres et
   codes), porcelaine `#F3F4F7` / `#E9EBF0`, `radius.cell = 4`, `statHero` 46/46 (−2,3),
   `motion` (instant 90, fast 140, normal 220, slow 360 ms, courbe `settle` =
   cubic-bezier(0.2, 0.8, 0.2, 1), ressort 420/32/1). Les couleurs du plan (`planColors`, exposées
   par `useTheme().plan`) et de l’Ardoise (`onSlate*`) sont des tokens : plus de couleur ni de police
   en dur dans les écrans. La courbe Reanimated est isolée dans `theme/motion.ts` (les tokens restent
   testables sans module natif).
3. **Une Ardoise par écran** : Accueil, Compte (identité), SNOWOLF (violette). Commandes passe en
   carte standard avec icône en dégradé.
4. **Reflet** (bande −18°, blanc 10 %, repris du logo) : lent sur l’Ardoise (cycle 5 s, en pause
   hors écran), passage unique de 600 ms sur une vente réussie, une case localisée, un modèle QR
   trouvé.
5. **Plan du présentoir** : vue « Tout » sans marge latérale (cadre 6 pt), cases
   `floor((largeur − 2·6 − 14 − 16·2) / 17)` → 18 × 25 pt sur iPhone SE ; quantité mono 10 pt
   minimum ; règle des colonnes 1–17 ; bande et numéro de la rangée choisie ; case choisie ×1,55 ;
   anneau de localisation ×2 (950 ms) en arrivant de la Recherche ; impulsion ×1,22 et delta
   flottant (« −1 ») au changement de quantité, trois cases au plus en même temps.
6. **Retours d’action** : bouton sur ressort, chargement visible 420 ms au moins, succès vert en
   fondu (220 ms) avec coche et reflet, erreur avec secousse ±5 pt (260 ms) et vibration ; ajout au
   panier : la mini-case vole vers l’onglet Commandes (600 ms) puis la pastille du panier rebondit.
7. **Transitions** : onglets (fondu + montée de 10 pt, 320 ms), feuilles (montée 360 ms, voile
   220 ms, fermeture animée), toasts (descente de 90 pt), squelettes à reflet, cascade des résultats
   de recherche (280 ms, 30 ms par ligne, 8 lignes au plus), graphique 7 jours (barres qui montent).
8. **Accessibilité** : avec « Réduire les animations », ni déplacement ni échelle (fondu ≤ 120 ms ou
   rien), état final toujours écrit ; seules boucles : squelettes, point « en attente du scan »,
   reflet de l’Ardoise. Dynamic Type plafonné à ×1,2 sur la barre d’onglets, les puces et les cases
   (×1,4 ailleurs). Cibles tactiles ≥ 44 pt (Stepper 38–42 pt avec zone étendue à 50 pt).

## Contrôles

- `contrast.test.ts` étendu : puces de l’Ardoise, pastille du panier, règle et numéros du plan,
  chiffres blancs des cases.
- Parcours e2e existants inchangés ; captures clair / sombre sur iPhone SE et 15 Pro, et une série
  avec animations réduites.
