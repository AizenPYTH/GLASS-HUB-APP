# GlassHub Pro — SNOWOLF

Application mobile professionnelle des boutiques de réparation de smartphones équipées du présentoir
**GlassHub 76** : trouver la bonne protection d’écran (référence AI + case), suivre le stock, déclarer
les ventes et se réapprovisionner auprès de SNOWOLF. L’administration SNOWOLF est intégrée à l’application
(accès réservé).

> iPhone d’abord (App Store), Android ensuite — un seul code (Expo / React Native / TypeScript).

## État d’avancement (réel)

Légende : ✅ terminé et testé · 🟡 serveur testé, écran absent ou non testé · ⏳ à faire · ⛔ bloqué.
« Testé » signifie : tests automatisés sur une base Supabase **locale** et parcours dans l’aperçu web
au format iPhone. **Rien n’a encore été exécuté sur un iPhone** (aucune compilation native EAS).

| Domaine | État | Détail |
|---|---|---|
| Socle : Expo SDK 58, TypeScript strict, lint, tests, CI | ✅ | Compilation du bundle iOS reproductible |
| Base de données : RLS, rôles, isolation des boutiques | ✅ | 98 tests pgTAP + 4 scénarios de concurrence |
| Connexion | ✅ | Parcours navigateur |
| Invitations : acceptation **explicite** obligatoire | ✅ | Serveur + écran d’acceptation / refus |
| Activation du propriétaire | 🟡 | Fonctionne avec un lien généré par le serveur ; **aucun e-mail n’est encore envoyé** (fonction Edge à écrire) |
| Mot de passe oublié | 🟡 | Écran présent, non testé (dépend de l’envoi d’e-mails) |
| Changement de mot de passe | 🟡 | Non testé ; réauthentification exigée après 24 h non gérée |
| Recherche (marque / modèle → référence AI, case, stock) | ✅ | Données fournisseur réelles, compatibilités douteuses signalées |
| Ventes (bloquées à 0, anti-doublon, ventes simultanées) | ✅ | Serveur + écran |
| Plan du présentoir, tableau de bord | ✅ | Parcours navigateur |
| Mouvements de stock (entrée, sortie, inventaire) | 🟡 | Serveur testé (dont concurrence), écran non testé |
| Seuils d’alerte | 🟡 | Serveur seulement, aucun écran |
| Commandes : panier, envoi, réception | 🟡 | Serveur testé (dont réceptions partielles / excédentaires) ; écrans non testés ; réception partielle sans écran |
| Traitement des commandes par SNOWOLF, annulation | 🟡 | Serveur seulement, aucun écran |
| Équipe : invitations, rôles, désactivation | 🟡 | Serveur seulement ; écran Équipe en lecture seule |
| Administration SNOWOLF : tableau de bord, anomalies du catalogue | ✅ | Parcours navigateur |
| Administration : boutiques, présentoirs (création, attribution, libération) | 🟡 | Serveur testé ; écrans de création non testés, libération sans écran |
| Validation des compatibilités, saisie des prix, QR imprimable, stock initial | ⏳ | |
| Suppression de compte (exigence Apple), liens universels https | ⏳ | Nom de domaine requis |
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
| `npm run catalog:import -- <fichier.xlsx>` | Analyse le catalogue fournisseur et prépare l’import |

## Organisation

```
src/
  app/            Écrans (Expo Router : 1 fichier = 1 route)
    (auth)/       Bienvenue, connexion, mot de passe oublié
    (app)/        Espace connecté : onglets, fiche référence, équipe, administration
  features/       Logique par domaine : auth, invitations, catalog, stock, orders, displays, admin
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
