# Journal de travail de nuit — GlassHub Pro

> Mis à jour au fil de la session. Sert de point de reprise si la session s’interrompt.

## Point de départ (session de nuit n° 1)

- Branche : `claude/eloquent-planck-4lxarp` — dernier commit `2a89ffc` (synchronisé avec GitHub).
- Phase 1 (F1 à F6) : **déjà terminée** lors de la session précédente (commits `29cfa68`, `e3f1ca5`,
  `2a89ffc`). Revérifiée en début de nuit : 98/98 tests pgTAP, 4/4 scénarios de concurrence,
  29/29 tests Jest.

## Plan de la nuit

1. Serveur : prix tracés, stock initial tracé, revue humaine des compatibilités, demande de suppression
   de compte, statistiques SNOWOLF (+ tests pgTAP).
2. Design system premium partagé.
3. Refonte des écrans boutique.
4. Compte, équipe, administration SNOWOLF.
5. Tests complets, contrôle visuel, commits.

## Avancement

### Étape 1 — Serveur (terminée, testée)

Migration `supabase/migrations/20261201100000_parcours_admin_et_compte.sql` :

- **Prix tracés** : `admin_set_product_prices` (administrateur SNOWOLF uniquement, 0 à 1 000 €,
  auteur + date, journal d’audit avant/après). Plus aucune écriture directe sur `products` et
  `device_models`, même pour un administrateur.
- **Revue humaine des compatibilités** : `admin_review_compatibility` (décision + motif obligatoire,
  auteur, date, audit). Plus aucune modification directe de `compatibilities`.
- **Anomalies du catalogue** : `admin_resolve_catalog_issue` (motif obligatoire, audit).
- **Stock initial tracé** : `admin_record_initial_stock` (une seule fois, présentoir sans mouvement,
  mouvements `initial` dans le registre, audit). Le script de démonstration l’utilise désormais :
  le solde est exactement la somme du registre (vérifié : 321 = 321, 0 écart).
- **Demande de suppression de compte** (exigence Apple) : `request_account_deletion` coupe
  immédiatement les accès et révoque les invitations ; `admin_complete_account_deletion` anonymise
  le profil. Aucune donnée de production n’est supprimée (l’historique des ventes reste cohérent).
- **Statistiques SNOWOLF** enrichies (`admin_get_overview`).

Tests : `supabase/tests/03_parcours_admin_compte.test.sql` (35 tests). Résultats : pgTAP 133/133,
concurrence 4/4, Jest 29/29, TypeScript et ESLint sans erreur. Base locale reconstruite depuis zéro
(8 migrations), catalogue réimporté sans modification.

### Étape 2 — Design system premium (terminée)

Nouveaux composants partagés (`src/ui`) : `Toast` (confirmation visuelle + retour haptique + annonce
VoiceOver après chaque action), `ConfirmSheet` (actions sensibles), `Skeleton`/`SkeletonList`/
`SkeletonTiles` (chargement, respecte « Réduire les animations »), `ErrorState` (« Réessayer »),
`SegmentedControl`, `SectionHeader`, `IconButton` (44 pt), `NavBar` (retour unifié, repli si
l'historique est vide), `DataRow`, `SearchField` (focus visible). Tons fonctionnels centralisés
(`tones` : vert stock, orange faible, rouge rupture, bleu action) et ombres flottantes.
`src/lib/format.ts` : prix (« Prix à définir », jamais 0 €), saisie de prix, pluriels, dates relatives
(9 tests).

### Étape 3 — Écrans boutique (terminée, parcours vérifiés dans le navigateur)

- **Accueil** : recherche en premier, raccourcis « Vente rapide » et « Scanner », indicateurs,
  commandes en cours, alertes, activité récente.
- **Recherche** : saisie différée (moins de requêtes), suggestions d'exemples réellement présentes
  dans le catalogue, nombre de résultats, compatibilités douteuses en orange avec leur motif,
  compatibilités validées par SNOWOLF signalées, nom fournisseur d'origine affiché si différent.
- **Fiche référence** : liste des modèles compatibles virtualisée (plusieurs centaines pour une référence), filtre, segment
  « À vérifier », vente avec quantité et « stock après », mouvement (entrée/sortie/inventaire avec
  motif), seuils d'alerte, derniers mouvements, prix HT et conseillé (jamais inventés).
- **Stock** : Plan / Liste / Historique ; le plan lit sa disposition en base (4 colonnes, marquée
  « provisoire » en attendant le plan physique) ; panneau de case avec vente directe ; liste filtrable ;
  historique filtrable et paginé (`/history`).
- **Commandes** : panier, ajout de n'importe quelle référence du présentoir, total partiel explicite
  quand des prix manquent, récapitulatif avant envoi, suivi, détail de commande (`/order/[id]`) avec
  chronologie, réception totale ou partielle, annulation ; confirmation/expédition par SNOWOLF.

Défauts corrigés : libellés de la barre d'onglets coupés (zone utile 45 → 53 pt) ; **lien profond
perdu au démarrage à froid** (la navigation attend désormais la session ET le contexte) ; loupe écrasée
dans les champs de recherche.

Vérification navigateur (iPhone 15 Pro, base locale) : 12/13 étapes OK — vente de 2 unités depuis le
plan (7 → 5), sortie sans motif refusée, entrée tracée, seuil modifié et journalisé, commande de
16 références envoyée, confirmée et expédiée par SNOWOLF (sans bouton de réception côté SNOWOLF),
réception partielle (manquant signalé, stock + reçu uniquement), droits employé, registre cohérent
(0 écart). L'étape en échec venait du script de test (sélecteur ambigu), pas de l'application.

Point d'attention outil : Metro sert parfois une version périmée de l'application compilée par le
React Compiler ; redémarrer avec `npx expo start --web --clear` avant un contrôle visuel.

### Étape 4 — Compte, équipe, administration SNOWOLF (terminée, parcours vérifiés)

- **Équipe** (`/team`) : inviter (e-mail + rôle), invitations en attente, annulation, changement de
  rôle, désactivation / réactivation avec confirmation ; propriétaire et soi-même non modifiables.
  L'envoi de l'e-mail d'invitation n'est pas branché (prérequis documenté dans `docs/roadmap.md`).
- **Compte** : changement de mot de passe exigeant le mot de passe actuel (`/change-password`),
  déconnexion de tous les appareils, **demande de suppression de compte** (`/delete-account`, mot de
  confirmation) ; l'écran d'attente explique la suppression en cours.
- **SNOWOLF** : tableau de bord enrichi ; commandes (à traiter / confirmées / expédiées / closes) ;
  prix (saisie contrôlée, incohérence achat > conseillé signalée) ; catalogue (revue humaine motivée
  des compatibilités, traitement des anomalies) ; présentoirs (création confirmée, **QR code affiché**,
  attribution, libération, **stock initial tracé**) ; demandes de suppression (anonymisation) ;
  journal d'activité.
- Nouvelle dépendance : `qrcode-generator` 2.0.4 (MIT, sans dépendance, génération locale).

Vérification navigateur : 13/13 étapes (invitation, annulation, rôles, désactivation, mot de passe,
prix, revue « à vérifier » — aucune compatibilité validée —, présentoir GH-002 créé + QR + attribution
+ stock initial 2 lignes / 3 unités, libération refusée avec stock, suppression d'un compte
temporaire puis anonymisation, employé sans accès à l'administration). Jest 48/48.

### Étape 5 — Tests complets, qualité, contrôle visuel (terminée)

Base locale **reconstruite depuis zéro** (8 migrations, catalogue réimporté sans modification,
données de démonstration via le registre), puis :

| Vérification | Résultat |
|---|---|
| pgTAP (`supabase/tests/01`, `02` non-régression F1–F6, `03` nouveaux parcours) | **133/133** |
| Concurrence (4 scénarios à plusieurs sessions) | **4/4** |
| Jest (11 suites : format, totaux, compatibilités, QR, erreurs, catalogue…) | **48/48** |
| TypeScript (application + scripts) / ESLint | **0 erreur, 0 avertissement** |
| Sondes de sécurité via l'API réelle (`e2e/security-probes.cjs`) | **45/45** (dont 8 nouvelles) |
| Activation + invitation explicite F1 (`e2e/activation.cjs`) | **8/8** |
| Parcours boutique (`e2e/shop-flows.cjs`) | **13/13** |
| Parcours équipe / compte / SNOWOLF (`e2e/team-admin-flows.cjs`) | **13/13** |
| Export du bundle iOS (Hermes, hors ligne) | **réussi** (8,2 Mo, 4 113 modules) |
| Compilation native iOS / essai sur iPhone réel | **non exécutés** (impossible dans cet environnement) |
| gitleaks (historique complet, commande de la CI) | **conforme** — voir l'incident ci-dessous |
| `npm audit` | 24 vulnérabilités « modérées », toutes dans des outils de build/test (inchangé ; aucune mise à jour risquée faite) |

Qualité : libellés VoiceOver des lignes de liste complétés (statut de stock annoncé), sélecteur de
quantité « ajustable » (gestes VoiceOver), listes longues virtualisées, saisie de recherche différée.
Défauts visuels corrigés lors de la revue : espaces entre les lignes de la liste de stock, résumé des
prix maladroit, légendes tronquées du tableau de bord SNOWOLF, compte anonymisé affiché « Membre ».

**Incident corrigé (secrets)** : le contrôle gitleaks lancé avant le dernier commit a signalé des
valeurs fictives en dur (jeton factice d'un test unitaire dans `bfca962`, mots de passe de comptes
jetables locaux dans `9809264`), et ma commande a poursuivi le commit malgré l'alerte (code de retour
masqué par un tube). Aucun vrai secret n'est concerné. Correction sans réécrire l'historique : mots de
passe générés aléatoirement à l'exécution, jeton factice reconnaissable, et `.gitleaksignore` listant
précisément ces 4 empreintes historiques avec justification. Leçon appliquée : vérifier le code de
retour de gitleaks **avant** tout commit.

**CI GitHub** : run `46500728135` (commit `bec6b88`) **vert** sur les 3 contrôles (secrets,
application, base de données). Les runs de `bfca962` et `9809264` ont échoué uniquement sur la
détection de secrets (incident ci-dessus) ; application et base de données y étaient au vert.

Commits de la nuit : `10d3d60` (serveur), `9550b32` (design system + écrans boutique), `bfca962`
(équipe, compte, administration), `9809264` (e2e versionnés, accessibilité, docs), `bec6b88`
(correctif secrets).

## Consolidation du 1er décembre (avant le premier essai sur iPhone)

1. **Déconnexion de tous les appareils** : révocation effective côté serveur (pré-requête PostgREST
   `guard.check_request`, refus immédiat `GH_SESSION_REVOKED`) ; « Se déconnecter » ne ferme plus que
   l'appareil courant (le client Supabase était global par défaut) ; l'appareil révoqué est déconnecté
   avec un message, y compris au démarrage à froid. Vérifié : 3 sessions, refus immédiat (HTTP 401).
2. **Informations fournisseur** : chiffres et détails du catalogue retirés de la documentation ; les
   19 noms commerciaux des tests remplacés par des noms fictifs ; scripts e2e pilotés par la base
   locale ; 0 nom de modèle du fichier fournisseur dans le contenu suivi. Historique non réécrit,
   catalogue original inchangé.
3. **Suppression de compte** : deuxième étape SNOWOLF `admin_delete_auth_account` (confirmation
   `SUPPRIMER` côté serveur, comptes SNOWOLF protégés, accès actifs refusés) ; historique immuable
   compatible (seule l'anonymisation passe) ; demande conservée sans donnée personnelle ; journal
   `account.auth_deleted`. Vérifié de bout en bout, appareil du compte supprimé déconnecté.
4. **Tests par clics** versionnés : `e2e/navigation.cjs` (21 contrôles).
5. **Audit npm** : 22 « modérées », 3 causes racines (`minimatch`, `glob`, `uuid`) dans des outils de
   build/test, non atteintes par l'application ; aucune correction sans risque — aucune mise à jour
   faite (`docs/audit-dependances.md`).
6. **Procédure Windows + EAS cloud** : `docs/installation-iphone-windows.md` ; chargeur de catalogue
   sans `psql` (`npm run catalog:load`).
7. Documents : `docs/LIVRAISON.md`, ADR 0010, README, feuille de route.

Résultats (base reconstruite depuis zéro, catalogue chargé par `catalog:load`) : pgTAP **165/165**,
concurrence 4/4, analyse SQL sans erreur, Jest **50/50**, TypeScript/ESLint propres, sondes **45/45**,
activation 8/8, boutique 13/13, équipe/SNOWOLF **15/15**, par clics **21/21**, export iOS réussi.

## Préparation TestFlight (1er décembre)

- Fiche App Store Connect `com.snowolf.glasshubpro` accessible depuis le compte Expo connecté.
- `app.json` : déclaration Face ID inexacte retirée, manifeste de confidentialité, application en
  français ; Bundle ID inchangé. Projet iOS généré et contrôlé (`expo prebuild` dans une copie).
- `eas.json` : profil `production` en distribution App Store, numéro de build automatique ; profil
  `testflight-sans-serveur` pour valider la chaîne sans serveur en ligne.
- Contrôle de compilation `scripts/build/check-build-env.cjs` (hook `eas-build-pre-install`) : refuse
  toute clé secrète dans une variable publique ; exige un serveur https hors réseau local pour les
  builds App Store (6 tests).
- Premier build TestFlight (profil `testflight-sans-serveur`) compilé, envoyé et installé par
  l’utilisateur : chaîne signature → App Store Connect → iPhone validée ; l’application affiche
  « Version de test sans serveur », comme prévu.

## Serveur en ligne SNOWOLF (réactivation approuvée par l’utilisateur)

- Projet Supabase SNOWOLF réactivé à la demande de l’utilisateur (coût accepté) ; les autres projets
  de l’organisation n’ont pas été consultés ni modifiés.
- Inspection en lecture seule **avant toute écriture** : aucun compte, aucun fichier, aucune
  migration, aucune table applicative ; Postgres 17.6 (identique à la base locale) ; le rôle
  `postgres` a le droit de régler `authenticator` (révocation des sessions).
- Installation faite depuis le PC de l’utilisateur (`docs/serveur-snowolf.md`) ; l’identifiant du
  projet et la clé publique ne sont pas écrits dans le dépôt public. État vérifié ensuite :
  - 9 migrations appliquées par `supabase db push` ; réglages d’authentification poussés
    (`config push`) ; révocation des sessions active (`pgrst.db_pre_request`) ;
  - catalogue : même empreinte de fichier que l’import local, 1 474 lignes brutes, 77 références
    (73 actives, 3 annulées, 1 sans numéro), 1 368 modèles, 1 380 compatibilités dont 42 signalées
    **non validées** (décision humaine en attente), 39 anomalies ;
  - 2 comptes (administrateur SNOWOLF, propriétaire de la boutique d’essai), boutique active ;
  - présentoir GH-001 créé et attribué par les fonctions de l’application (`admin_create_display`,
    `admin_assign_display`), au nom de l’administrateur, journal d’activité renseigné ; 73 lignes de
    stock à 0, aucun mouvement (le stock initial se saisit dans l’application).
- Audit de sécurité Supabase : fonctions `SECURITY DEFINER` appelables par les comptes connectés
  (conçu ainsi : chaque fonction vérifie elle-même les droits) ; `resolve_display_token` ouverte
  aux visiteurs non connectés volontairement (scan du QR avant connexion, ne renvoie qu’un statut) ;
  à activer dans le tableau de bord : protection contre les mots de passe divulgués.
- Build TestFlight n° 3 (profil `production`) compilé ; contrôle de compilation : « Configuration
  conforme » (serveur https et clé publique présents).

## Refonte visuelle « Porcelain » (handoff du 01/12)

- Thème clair par défaut, sombre au choix (Compte → Apparence : Système / Clair / Sombre, mémorisé
  sur l’appareil) ; `app.json` en apparence automatique. ADR 0011.
- Composants migrés vers `useTheme()` / `makeStyles()` sans changement d’API ; nouveaux :
  `GlassTabBar` (verre givré, `expo-blur`), `HeroCard`, `Halo`, `Enter`, en-têtes SNOWOLF violets.
- Écrans : connexion, accueil, recherche, stock (plan / liste / historique, panneau de case),
  commandes, compte, fiche référence, commande, tableau de bord / boutiques / présentoirs SNOWOLF
  et barre d’onglets violette ; écrans non maquettés repris par les composants.
- Contraste ≥ 4,5:1 vérifié par 22 tests ; cinq couleurs du handoff légèrement foncées en clair.
- Entrée animée sur tous les écrans (portée par `Screen`) et listes en cascade ; boutons 50 / 56 pt ;
  jeton `adminAccent`.
- Vérifié : captures clair + sombre (SE et 15 Pro Max) des 35 écrans sans erreur, parcours e2e
  inchangés tous verts sur base recréée (8/8, 45/45, 13/13, 15/15, 21/21), TypeScript, ESLint,
  78 tests unitaires, bundle iOS.
- Nouveau build EAS nécessaire (module natif `expo-blur`, apparence automatique).

## Présentoir de démonstration GH-001 (02/12)

- QR de test au format réel (`glasshub://d/<jeton>`), reconnu par le même scanner et la même
  résolution que les vrais présentoirs ; QR à afficher sur un autre écran : `docs/demo/` (image,
  page imprimable), pas dans l’application. ADR 0012.
- Stock, ventes, mouvements et seuils simulés sur l’iPhone (mêmes règles et messages que le
  serveur) ; catalogue, plan et modèles compatibles réels lus en lecture seule ; aucune écriture
  serveur ; rôles, droits et backend inchangés ; commandes masquées pendant la démo.
- QR inconnu : message clair et « Scanner à nouveau » (scanner et lien direct).
- Tests : 17 tests unitaires (dont l’absence d’appel serveur), `e2e/demo-scan.cjs` (empreinte de la
  base identique), lecture du QR vérifiée par décodeur indépendant.

## Plan du présentoir réel (17 × 5)

- Disposition relevée sur photo : 17 emplacements × 5 rangées ; rangée iPhone sans numéro AI
  (AI-01 à AI-15 dans l’ordre physique, vérifié avec les compatibilités du catalogue), puis
  « 17AIR » et « 18DUO » ; Ai16 à Ai76 ensuite, sans 41, 47 ni 48 ; Ai77–Ai82 et 4 emplacements
  vides en bas. Décrite côté application (`physical-layout.ts`), base inchangée (ADR 0013).
- Plan à défilement horizontal avec bandeau d’étiquette jaune comme sur le présentoir ; les cases
  sont désignées comme sur le présentoir (« Case 16 », « Case IP12PM ») dans tous les écrans.
- « Modèle indiqué pour plusieurs références » devient une information : plus de « à vérifier »
  dans l’application ni de point bloquant à l’import ; la recherche indique « Aussi indiqué pour ».
  Les données déjà importées sur le serveur ne sont pas modifiées.
- Tests : 7 tests de disposition, 3 tests des motifs « à vérifier », test d’import mis à jour.

## Connexion simplifiée, équipe et application en six espaces (ADR 0014)

- QR commun à tous les présentoirs ; identifiant + code provisoire (7 jours, usage unique) remis
  avec la livraison ; première connexion : mot de passe, confirmation, e-mail ; aucun e-mail requis.
- Équipe : tout réparateur invite un collègue (identifiant + code à partager) qui rejoint la même
  boutique sans scanner ; le propriétaire désactive un accès ou donne un nouveau code.
- Stock synchronisé en temps réel entre téléphones ; prix de vente propre à la boutique.
- Six espaces : Accueil, Présentoir, Commandes, Recherche, Historique, Compte. Mode démonstration,
  liens par e-mail et invitations par adresse e-mail retirés de l'application (données conservées).
- Tests : 203 pgTAP (dont 38 nouveaux), 4 scénarios de concurrence, Jest, parcours navigateur à deux
  comptes `e2e/first-login-team.cjs` (14/14, vente visible sur l'autre téléphone en moins d'une seconde).
- Migration 10 appliquée en local seulement : à appliquer sur SNOWOLF après validation, avant le build.

## Parcours Recherche → case → Vendu, prix, zoom, boutons iPhone

- Toucher un résultat ouvre le Présentoir sur la case (contour bleu, seule mise en évidence),
  avec l'emplacement en clair (« Rangée 2 · 1re case en partant de la gauche ») et « Vendu ».
- Recherche : cartes de hauteur identique, noms lisibles (« iPhone 15 Pro »), rangée et rang de la
  case, stock, prix de la boutique ; bouton « Prix » (propriétaire seulement) directement sur la carte.
- Présentoir : vue « Tout » par défaut (tout le présentoir d'un coup d'œil), « Zoom » et « Détail »
  centrés sur la case choisie ; panneau avec « Vendu » et « Fiche ».
- Boutons sans effet sur iPhone corrigés : une feuille fermée et une autre ouverte au même instant
  (invitation, nouveau code, désactivation, création de boutique) → une seule feuille par action.
- Tests : `e2e/search-to-sale.cjs` 7/7 (trois exécutions de suite), toutes les suites relancées.

## Finitions visuelles et vente en un geste

- « Vendu » en un geste (vibration + message « Vendu · case » avec « Annuler » 6 s) ; le bouton
  « + » ouvre la vente de plusieurs vitres. L'annulation est une remise en stock tracée au motif
  « Vente annulée », déduite des ventes (réservée aux comptes autorisés à corriger le stock).
- Présentoir comme le meuble : cadre sombre, cases pleines (chiffres blancs), bande jaune sous
  chaque rangée ; écarter / pincer deux doigts pour zoomer.
- Accueil : ventes et chiffre d'affaires du jour (prix de la boutique), ventes des 7 derniers
  jours (graphique), 3 cases les plus vendues, « Tout ajouter à la commande ».
- Recherche : clavier ouvert d'office, recherches récentes, partie trouvée en gras, pastille de
  couleur par marque, noms commerciaux (« Galaxy A51 », « iPhone 15 Pro »).
- Tests : `search-to-sale.cjs` 8/8 (vente en un geste + annulation), toutes les suites vertes.

## Problèmes restants (connus, non masqués)

1. **Aucun e-mail n'est envoyé** (invitations, activation, mot de passe oublié) : SMTP + fonction Edge
   à brancher ; en local, les liens sont générés par le serveur. Mot de passe oublié non testé.
2. **Liens universels / domaine** : QR en `glasshub://` provisoire.
3. **Pas encore d'essai sur iPhone réel** : procédure prête, jamais exécutée ; connexion `http` vers
   le PC à confirmer.
4. Transfert de propriété d'une boutique à écrire (avant de supprimer le compte d'un propriétaire).
5. Prix réels : à fournir (écrans prêts). Plan physique : fait (17 × 5, ADR 0013) ; à confirmer :
   case de « 17AIR », référence de « 18DUO », étiquettes des 4 derniers emplacements, migration du
   plan en base.
6. Serveur en ligne SNOWOLF installé ; restent à faire par l’utilisateur : renouveler le mot de passe
   de la base après l’installation, activer la protection contre les mots de passe divulgués, envoyer
   le build n° 3 vers TestFlight et faire le premier essai réel.

## Prochaine tâche précise

Exécuter `docs/installation-iphone-windows.md` sur le PC Windows et l'iPhone (compte Expo et accès
Apple Developer requis), consigner les écarts constatés (caméra, réseau local, VoiceOver), puis les
corriger. Ensuite seulement : e-mails (après choix du SMTP) et transfert de propriété.

## Reprendre le travail

```bash
git checkout claude/eloquent-planck-4lxarp && git pull
```

```bash
npm install && npm run db:start && npm run catalog:load
```

```bash
npm run db:test && npm run db:test:concurrency && npm test -- --ci && npm run typecheck && npm run lint
```

Parcours navigateur et sondes : voir `e2e/README.md` (application servie par
`npx expo start --web --clear`).
