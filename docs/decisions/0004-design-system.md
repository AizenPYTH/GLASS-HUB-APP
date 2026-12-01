# 0004 — Design system maison, thème sombre

- **Statut** : accepté (30/11/2026) ; thème : remplacé par l’ADR 0011 (clair par défaut, sombre au choix)
- **Décision** : composants propres (`src/ui`) plutôt qu’un kit d’interface générique, pour un rendu
  premium cohérent avec la direction artistique (noir profond `#07080A`, bleu électrique `#2F6BFF`,
  anthracite, blanc). Thème sombre uniquement en v1.
- **Typographie** : Inter (interface, chiffres tabulaires) et JetBrains Mono (références AI, codes GH).
  Polices libres (SIL OFL) embarquées.
- **Icônes** : Lucide, jeu unique et cohérent sur iOS et Android.
- **Animations** : Reanimated, discrètes (pression des boutons, apparition des écrans), compatibles
  React Compiler.
- **Accessibilité** : zones tactiles ≥ 44 pt, couleurs d’état toujours accompagnées d’un libellé,
  respect de la taille de texte iOS (plafonnée à ×1,4).
- **Icône de l’app** : provisoire, à remplacer par l’identité graphique définitive de SNOWOLF.
