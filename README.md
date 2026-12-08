# GlassHub Pro — SNOWOLF

Application mobile professionnelle des boutiques de réparation de smartphones équipées du présentoir
**GlassHub 76** : trouver la bonne protection d’écran (référence AI + case), suivre le stock, déclarer
les ventes et se réapprovisionner auprès de SNOWOLF. L’administration SNOWOLF est intégrée à l’application
(accès réservé).

> iPhone d’abord (App Store), Android ensuite — un seul code (Expo / React Native / TypeScript).
>
> **Premier essai sur iPhone depuis Windows** : [docs/installation-iphone-windows.md](docs/installation-iphone-windows.md) ·
> **État de livraison** : [docs/LIVRAISON.md](docs/LIVRAISON.md) ·
> **Première version TestFlight** : [docs/testflight.md](docs/testflight.md) ·
> **Serveur en ligne SNOWOLF** : [docs/serveur-snowolf.md](docs/serveur-snowolf.md) ·
> **Publication App Store** : [docs/app-store.md](docs/app-store.md) ·
> **Site web (Vercel)** : [docs/site-web.md](docs/site-web.md)

## État d’avancement (réel)

Légende : ✅ terminé et testé · 🟡 serveur testé, écran absent ou non testé · ⏳ à faire · ⛔ bloqué.
« Testé » signifie : tests automatisés sur une base Supabase **locale** et parcours dans l’aperçu web
au format iPhone. **Rien n’a encore été exécuté sur un iPhone** (aucune compilation native EAS).

| Domaine | État | Détail |
|---|---|---|
| Socle : Expo SDK 58, TypeScript strict, lint, tests, CI | ✅ | Compilation du bundle iOS reproductible ; **aucune compilation native iOS exécutée** |
| Base de données : RLS, rôles, isolation des boutiques | ✅ | 203 tests pgTAP + 4 scénarios de concurrence |
| Design system (toasts, confirmations, squelettes, erreurs, segments, QR) | ✅ | Contrôle visuel navigateur (iPhone 15 Pro) |
| Connexion : « Commencer » → code boutique → code d’activation → première connexion (mot de passe, e-mail) | ✅ | pgTAP + parcours navigateur ; **aucun e-mail nécessaire** (ADR 0014) |
| Équipe : tout réparateur invite un collègue (identifiant + code à partager), le propriétaire désactive | ✅ | Parcours navigateur à deux comptes dans la même boutique |
| Mot de passe oublié : nouveau code provisoire (propriétaire pour son équipe, SNOWOLF pour le propriétaire) | ✅ | pgTAP + écran |
| Stock synchronisé en temps réel entre les téléphones de la boutique | ✅ | Parcours navigateur à deux comptes (mise à jour < 1 s) |
| Prix de vente propre à la boutique (fixé par le propriétaire) | ✅ | pgTAP + parcours navigateur |
| Changement de mot de passe (mot de passe actuel exigé) | ✅ | Parcours navigateur |
| Déconnexion : simple (cet appareil seulement) et de tous les appareils (sessions **révoquées côté serveur**, refus immédiat) | ✅ | pgTAP + parcours navigateur à plusieurs sessions |
| Suppression de compte (exigence App Store) : demande dans l’app, anonymisation puis suppression effective du compte de connexion par SNOWOLF | ✅ | pgTAP + parcours navigateur (l’appareil du compte supprimé est déconnecté immédiatement) |
| Recherche (marque / modèle → référence AI, case, stock) | ✅ | Données fournisseur réelles, compatibilités douteuses et validées distinguées |
| Modèle du client par QR code : le client scanne, son modèle s’affiche sur son téléphone et sur celui du vendeur (sans application) | ✅ | pgTAP + Jest + parcours navigateur (Samsung, iPhone, Android inconnu) ; page web à mettre en ligne une fois ([docs/page-modele.md](docs/page-modele.md), ADR 0020) |
| Interface « Atelier » : plan pleine largeur avec règle et rangée repérée, case localisée, ventes et panier animés, stock en direct visible ; animations réduites respectées | ✅ | Contrastes (Jest) + parcours navigateur + captures clair/sombre iPhone SE et 15 Pro (ADR 0021) |
| Site web : même application sur ordinateur (barre latérale, colonnes, connexion 50/50, QR en dialogue, clavier, survol) ; iPhone inchangé | ✅ | Parcours au clavier seul + captures 360 → 1920 px clair/sombre + build de production avec en-têtes Vercel ; mise en ligne par vos soins ([docs/site-web.md](docs/site-web.md), ADR 0022) |
| Fiche référence (liste virtualisée des modèles compatibles, filtre, vente, mouvement, seuils, historique) | ✅ | Parcours navigateur |
| Ventes (bloquées à 0, anti-doublon, ventes simultanées, quantité) | ✅ | Serveur + écran (plan et fiche) |
| Présentoir : plan réel 17 × 5 (marque, nom, quantité ; rangée iPhone sans AI), historique | ✅ | Parcours navigateur |
| Mouvements de stock (entrée, sortie, inventaire) et seuils d’alerte | ✅ | Serveur + écrans testés |
| Commandes : panier, ajout libre, récapitulatif, envoi, réception totale ou partielle, annulation | ✅ | Parcours navigateur (dont réception partielle) |
| Traitement des commandes par SNOWOLF (confirmer, expédier) | ✅ | Parcours navigateur |
| Administration : tableau de bord, prix tracés, revue humaine des compatibilités, anomalies | ✅ | Parcours navigateur ; aucune compatibilité validée sans décision motivée |
| Administration : présentoirs (création, attribution, libération, stock initial tracé) | ✅ | Parcours navigateur |
| Administration : demandes de suppression (deux étapes), journal d’activité | ✅ | Suppression testée de bout en bout ; journal atteint et affiché (parcours par clics) |
| Liens universels https | ⏳ | Nom de domaine requis |
| Projet Supabase distant | ⛔ | Voir [docs/supabase.md](docs/supabase.md) |

Feuille de route détaillée : [docs/roadmap.md](docs/roadmap.md).

## Démarrer en local

Prérequis : Node.js 22, Docker (pour Supabase local), application **Expo Go** ou un *development build* sur iPhone.

```bash
npm install
```

```bash
npm run db:start
```

```bash
cp .env.example .env.local
```

Renseigner dans `.env.local` l’URL `http://127.0.0.1:54321` et la clé **publique** affichée par `npx supabase status`, puis :

```bash
npm start
```

Importer le catalogue fournisseur (le fichier Excel n’est jamais versionné) : voir [docs/catalogue.md](docs/catalogue.md).

## Commandes utiles

| Commande | Rôle |
|---|---|
| `npm start` | Serveur de développement Expo |
| `npm run typecheck` | Vérification TypeScript (application + scripts) |
| `npm run lint` | ESLint (configuration Expo + React Compiler) |
| `npm test` | Tests unitaires (Jest) |
| `npm run db:start` / `db:stop` | Supabase local (Docker) |
| `npm run db:reset` | Recrée la base locale depuis les migrations |
| `npm run db:test` | Tests de sécurité et de règles métier (pgTAP) |
| `npm run db:test:concurrency` | Tests de concurrence à plusieurs sessions (base locale uniquement) |
| `npm run db:types` | Régénère les types TypeScript de la base |
| `node e2e/*.cjs …` | Parcours navigateur et sondes de sécurité sur la pile locale (voir [e2e/README.md](e2e/README.md)) |
| `npm run catalog:import -- <fichier.xlsx>` | Analyse le catalogue fournisseur et prépare l’import |
| `npm run catalog:load` | Charge le catalogue préparé dans la base locale (sans `psql`, compatible Windows) |
| `npm run site:modele` | Construit la page web « Votre modèle » dans `dist-modele/` (voir [docs/page-modele.md](docs/page-modele.md)) |
| `npm run site:web` | Construit le site GlassHub Pro dans `dist/` pour Vercel (voir [docs/site-web.md](docs/site-web.md)) |

## Organisation

```
src/
  app/            Écrans (Expo Router : 1 fichier = 1 route)
    (auth)/       Bienvenue, connexion, mot de passe oublié
    (app)/        Espace connecté : onglets, fiche référence, équipe, administration
  features/       Logique par domaine : auth, team, catalog, stock, orders, displays, admin
  ui/             Design system : tokens (couleurs, typographie…) et composants
  lib/            Client Supabase, gestion des erreurs, configuration
supabase/
  migrations/     Schéma, sécurité RLS, fonctions serveur (versionnés)
  tests/          Tests pgTAP (isolation des boutiques, règles métier)
  templates/      E-mails d’invitation et de réinitialisation (FR)
scripts/
  catalog/        Import et analyse du fichier fournisseur
  db/             Tests de concurrence et contrôle des messages d’erreur
  dev/            Données de démonstration (local uniquement)
docs/             Architecture, décisions, catalogue, Supabase, feuille de route
```

## Sécurité (dépôt public)

- Aucun secret dans le code ni dans Git : `.env*` (sauf `.env.example`), clés, certificats et
  données fournisseur (`*.xlsx`, `.data/`) sont exclus par `.gitignore`.
- L’application n’embarque que l’URL et la clé **publique** Supabase ; la protection des données
  repose sur RLS et les fonctions serveur. Un garde-fou refuse une clé secrète placée par erreur.
- Chaque envoi sur GitHub est analysé par **gitleaks** (CI).

Détails : [docs/architecture.md](docs/architecture.md) et [docs/decisions/](docs/decisions/).

## Connexion d’une boutique

Pas de QR à scanner (ADR 0018) : « Bienvenue » → **Commencer** → code boutique → code d’activation.
Le présentoir affiché est celui que SNOWOLF a attribué à la boutique.
