# 0011 — Refonte visuelle « Porcelain » : thème clair par défaut, sombre au choix

- **Statut** : accepté (01/12/2026) — remplace la partie « thème sombre uniquement » de l’ADR 0004
- **Périmètre** : visuel uniquement. Aucune modification de `supabase/`, des `features/*/api.ts`,
  des hooks de données, des permissions ni des routes. Seule addition fonctionnelle : le choix du
  thème (préférence locale à l’appareil).
- **Dépendance ajoutée** : `expo-blur` ~58.0.6 (barre d’onglets en verre givré). Module natif : un
  nouveau build EAS est nécessaire.

## Décisions

1. **Deux thèmes aux clés identiques** (`src/ui/theme/tokens.ts`) : clair « porcelaine » (défaut)
   et sombre (reprend `palette`). `ThemeProvider` / `useTheme()` (`src/ui/theme/theme.tsx`) :
   « Système » suit iOS (clair si iOS ne précise rien), « Clair » / « Sombre » sont mémorisés dans
   le trousseau (localStorage sur le web). `app.json` passe en `userInterfaceStyle: automatic`,
   écran de démarrage clair et sombre.
2. **Aucune couleur statique dans les composants** : l’export `colors` a été supprimé, ce qui force
   chaque écran à passer par `useTheme()` ou `makeStyles((theme) => …)` (feuilles de styles
   calculées une fois par thème).
3. **Contraste vérifié par test** (`src/ui/theme/__tests__/contrast.test.ts`, 22 tests) : tous les
   textes ≥ 4,5:1 sur leurs fonds, dans les deux thèmes. Écarts au handoff, tous en mode clair, pour
   respecter cette exigence du handoff lui-même :

   | Jeton | Handoff | Retenu | Contraste obtenu |
   |---|---|---|---|
   | textTertiary | `#858C9A` (3,1:1) | `#656C7B` | ≥ 4,6:1 |
   | success | `#0B8F63` (3,8:1) | `#077A55` | ≥ 4,9:1 |
   | warning | `#A86300` (4,4:1) | `#975800` | ≥ 4,9:1 |
   | danger | `#D32F42` (4,3:1 sur fond teinté) | `#C42638` | ≥ 4,9:1 |
   | texte violet | `#6A5CF5` (4,3:1) | `#5546E0` (texte), `#6A5CF5` conservé pour les aplats | ≥ 5,4:1 |
   | bouton principal | dégradé `#4B80FF → #2F6BFF` (3,6:1 en haut) | `#3B74FF → #2457E6` | ≥ 4,8:1 au centre |
   | puces bleues avec texte | `#2F6BFF` (4,499:1) | `#2A63F5` (aplats portant du texte) | 5,0:1 |

   Le bleu électrique `#2F6BFF` reste la couleur de marque (icônes, halos, bordures, ombres).
4. **Animations d’entrée** par un style animé (`<Enter>`, fondu + montée de 8 pt en 220 ms, cascade
   de 30 ms) et non par les animations de mise en page `entering` de Reanimated : sur le web, ces
   dernières laissaient les blocs en `position: absolute`, hors du flux, et les écrans se
   chevauchaient. **Tous les écrans** entrent ainsi (porté par `Screen`) ; les listes (`ListGroup`,
   liste du stock, historique, recherche, modèles compatibles) apparaissent en cascade. Toutes les
   animations respectent « Réduire les animations ».
5. **Barre d’onglets flottante** (`GlassTabBar`, hauteur 66, rayon 28, marges 16) : bleue côté
   boutique (adaptateur de `Tabs`, qui conserve les événements `tabPress` et le masquage de
   « Commandes »), violette côté SNOWOLF. Le groupe `admin/` garde sa pile et son garde d’accès :
   la barre SNOWOLF ne fait que naviguer dans cette pile (`dismissTo` / `push`). Les écrans
   défilants réservent l’espace de la barre via `FloatingBarInsetProvider`.
6. **Noms et tailles du handoff** : jeton `adminAccent` (accent violet), boutons de 50 pt (taille
   moyenne) et 56 pt (grande taille).
7. **Retour haptique** léger : onglets, segments, cases du présentoir, puces ; notification de
   succès / d’erreur à chaque message de confirmation (inchangé).

## Vérifications

- Captures clair + sombre sur iPhone SE (375 × 667) et iPhone 15 Pro Max (430 × 932) : les 22
  écrans maquettés, puis les 13 écrans non maquettés (mot de passe oublié / modifié, détail de
  commande, historique, équipe, suppression de compte, scan, catalogue, prix, comptes, journal,
  attente d’invitation), sans erreur de console ; corrections faites après revue (logo sur le web,
  libellés d’onglets et actions rapides tronqués sur SE).
- Parcours de bout en bout existants (`e2e/*.cjs`), **sans modification**, sur base locale
  recréée : 8/8, 45/45, 13/13, 15/15, 21/21.
- TypeScript, ESLint, 78 tests unitaires, export du bundle iOS de production.

## Limites

- Les maquettes `GlassHub Pro Redesign.dc.html` citées par le handoff n’ont pas été fournies :
  l’implémentation suit le texte du handoff (palette, composants, écrans 01–09).
- Le flou de la barre d’onglets n’est pas appliqué sur Android (application iOS d’abord) : la barre
  y reste translucide.
- Rendu vérifié sur le web ; flou natif, haptique et VoiceOver à confirmer sur iPhone (build
  TestFlight).
