# 0012 — Présentoir de démonstration GH-001 (scan sans présentoir physique)

- **Statut** : remplacé par l’ADR 0014 (QR commun à tous les présentoirs) — mode démonstration retiré
- **Besoin** : tester le parcours complet du scan (reconnaissance, présentoir, références, modèles
  compatibles, stock, vente) sans présentoir physique, sans modifier aucune donnée réelle et sans
  toucher aux rôles, aux droits ni au backend SNOWOLF.

## Décisions

1. **Même QR, même parcours.** Le QR de démonstration a le format des étiquettes réelles
   (`glasshub://d/<jeton>`). Il passe par le même scanner (`scan.tsx`), le même lien direct
   (`d/[token]`) et la même fonction de résolution (`use-display-link`) ; il aboutit au même écran
   d’arrivée qu’un présentoir réel, puis aux écrans existants (accueil, stock, recherche, fiche,
   historique). Aucun écran parallèle : le QR n’est pas affiché dans l’application (on ne scanne pas
   l’écran de son propre téléphone) ; il est fourni dans `docs/demo/` (image, page imprimable).
2. **Reconnaissance stricte.** Seul le contenu exact `glasshub://d/GH001-DEMO-glasshub-presentoir`
   (ou ce jeton reçu par le lien direct de l’application) active la démonstration. Le jeton fait 30
   caractères ; les jetons réels en font toujours 24 : il ne peut désigner aucun présentoir réel.
   Tout autre contenu suit le chemin existant (vérification par le serveur, sinon message « QR
   inconnu » et « Scanner à nouveau »). Rien n’est jamais ouvert comme une adresse ni exécuté.
3. **Démonstration sur l’appareil, sans écriture serveur.** Aucune ligne de démonstration n’est
   créée sur le serveur (ce qui aurait ajouté une adhésion, donc changé les rôles, et pollué les
   statistiques SNOWOLF). Le catalogue et le plan GH76 sont lus en lecture seule ; le stock, les
   ventes, mouvements et seuils sont tenus en mémoire (`src/features/demo/demo-store.ts`), avec les
   mêmes règles et les mêmes codes d’erreur que les fonctions serveur. Les hooks de données
   (`features/stock/api.ts`, `features/catalog/api.ts`) aiguillent selon l’identifiant du présentoir :
   `demo-gh-001`, volontairement différent d’un UUID (une requête égarée échouerait au lieu de
   toucher une donnée). Les commandes, réelles, sont désactivées pendant la démonstration.
4. **Droits inchangés.** La boutique, le rôle et les permissions restent ceux du compte connecté :
   la démonstration n’ajoute aucun droit. Un compte « support » consulte sans vendre.
5. **Clairement signalée.** Bandeau « Mode démonstration », pastille « GH-001 DÉMO », messages de
   confirmation suffixés « (démonstration) » ; sortie à tout moment (le stock simulé est effacé).
   Connexion exigée : le catalogue est réservé aux comptes connectés.

## Vérifications

- Tests unitaires : règles du stock de démonstration, reconnaissance exacte du QR, contenus
  hostiles refusés, **aucun appel de fonction serveur** pour une vente, un mouvement ou des seuils
  de démonstration (`src/features/demo/__tests__`).
- `e2e/demo-scan.cjs` : parcours complet dans le navigateur, capture réseau (seule `search_catalog`,
  en lecture, est appelée) et empreinte de la base identique avant / après.
- Lecture du QR par un décodeur indépendant (OpenCV) sur l’écran de l’application (clair et
  sombre, avant retrait de l’écran) et sur `docs/demo/` (image et page), y compris avec flou, inclinaison,
  distance, reflet et bruit simulés.

## Limites

- Le scan par caméra n’est vérifiable que sur l’iPhone (le navigateur n’a pas d’appareil photo) :
  le test e2e ouvre le lien contenu dans le QR, par la même route qu’un scan.
- Le présentoir de démonstration porte le code GH-001 comme le présentoir de la boutique d’essai
  sur le serveur SNOWOLF : la mention « DÉMO » les distingue partout.
