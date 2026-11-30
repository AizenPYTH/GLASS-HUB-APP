# GlassHub Pro — SNOWOLF

Application mobile professionnelle des boutiques de réparation de smartphones équipées du présentoir
**GlassHub 76** : trouver la bonne protection d’écran (référence AI + case), suivre le stock, déclarer
les ventes et se réapprovisionner auprès de SNOWOLF. L’administration SNOWOLF est intégrée à l’application
(accès réservé).

> iPhone d’abord (App Store), Android ensuite — un seul code (Expo / React Native / TypeScript).

## État d’avancement

| Domaine | État |
|---|---|
| Structure, configuration Expo SDK 58, TypeScript strict, lint, tests | ✅ |
| Base de données (migrations, sécurité RLS, fonctions serveur) | ✅ testée en local — 40 tests de sécurité |
| Authentification : connexion, activation par lien, mot de passe oublié | ✅ testée de bout en bout (local) |
| Recherche catalogue (marque / modèle → référence AI, case, stock) | ✅ sur les données fournisseur réelles (local) |
| Stock : plan du présentoir, ventes (bloquées à 0), mouvements, alertes | ✅ |
| Commandes : panier, envoi, réception (seul moment où le stock augmente) | ✅ côté serveur et écran |
| Administration SNOWOLF dans l’app : boutiques, présentoirs, anomalies catalogue | ✅ première version |
| Équipe : invitations d’employés, changement de rôle | ⏳ fonctions serveur prêtes, écrans et envoi d’e-mails à venir |
| Projet Supabase distant | ⛔ en attente — voir [docs/supabase.md](docs/supabase.md) |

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
| `npm run db:types` | Régénère les types TypeScript de la base |
| `npm run catalog:import -- <fichier.xlsx>` | Analyse le catalogue fournisseur et prépare l’import |

## Organisation

```
src/
  app/            Écrans (Expo Router : 1 fichier = 1 route)
    (auth)/       Bienvenue, connexion, mot de passe oublié
    (app)/        Espace connecté : onglets, fiche référence, équipe, administration
  features/       Logique par domaine : auth, catalog, stock, orders, displays, admin
  ui/             Design system : tokens (couleurs, typographie…) et composants
  lib/            Client Supabase, gestion des erreurs, configuration
supabase/
  migrations/     Schéma, sécurité RLS, fonctions serveur (versionnés)
  tests/          Tests pgTAP (isolation des boutiques, règles métier)
  templates/      E-mails d’invitation et de réinitialisation (FR)
scripts/
  catalog/        Import et analyse du fichier fournisseur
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
