# Parcours de bout en bout et sondes de sécurité (base locale)

Ces scripts vérifient l'application **réelle** (interface web en format iPhone 15 Pro + API Supabase
locale), avec un contrôle en base après chaque action. Ils ne s'exécutent que sur la pile locale
(`127.0.0.1`) et n'utilisent que des comptes fictifs `@glasshub.test`.

Ils ne remplacent pas un essai sur un vrai iPhone : le rendu web est proche, mais la caméra, le
retour haptique, le trousseau iOS et les liens universels ne sont pas couverts.

## Prérequis

1. Pile locale démarrée : `npm run db:start`, catalogue importé (`npm run catalog:load`), données de démonstration créées
   (`scripts/dev/create-demo-data.ts`, mot de passe de démonstration dans un fichier local hors dépôt).
2. Application web servie : `npx expo start --web --clear` (le `--clear` évite qu'un bundle périmé
   compilé par le React Compiler soit servi).
3. Playwright et Chromium disponibles (`require('playwright')`).
4. Clés locales affichées par `npx supabase status -o env` (jamais versionnées).

## Ordre conseillé

```bash
node e2e/create-test-owner.cjs "$PUBLISHABLE_KEY" .data/demo-password.txt
```

```bash
OTHER_OWNER_PASSWORD=<valeur affichée par create-test-owner> node e2e/security-probes.cjs "$PUBLISHABLE_KEY" .data/demo-password.txt <adresse affichée par create-test-owner> <jeton QR de GH-001>
```

```bash
OTHER_OWNER_PASSWORD=<valeur affichée par create-test-owner> node e2e/catalog-protection-probes.cjs "$PUBLISHABLE_KEY" .data/demo-password.txt <adresse affichée par create-test-owner>
```

Les mots de passe des comptes fictifs créés par les scripts sont générés aléatoirement à chaque
exécution : aucun identifiant n'est écrit dans le dépôt.

```bash
node e2e/shop-flows.cjs /tmp/captures .data/demo-password.txt
```

```bash
node e2e/team-admin-flows.cjs /tmp/captures .data/demo-password.txt "$SECRET_KEY"
```

```bash
node e2e/navigation.cjs /tmp/captures .data/demo-password.txt "$PUBLISHABLE_KEY"
```

```bash
PUBLISHABLE_KEY="$PUBLISHABLE_KEY" node e2e/first-login-team.cjs /tmp/captures .data/demo-password.txt
```

```bash
node e2e/search-to-sale.cjs /tmp/captures .data/demo-password.txt
```

```bash
node e2e/modele-client.cjs /tmp/captures .data/demo-password.txt
```

```bash
node e2e/site-clavier.cjs /tmp/captures .data/demo-password.txt
```

Chaque script affiche `OK` / `ÉCHEC` par étape et se termine en erreur si une étape échoue.

| Script | Ce qui est vérifié |
|---|---|
| `create-test-owner.cjs` | Seconde boutique fictive et son propriétaire (première connexion faite) pour les sondes d'isolation |
| `security-probes.cjs` | 45 tentatives interdites (anonyme, employé, responsable, autre boutique, fonctions SNOWOLF) |
| `catalog-protection-probes.cjs` | 45 sondes sur la base de compatibilités : lecture directe des tables (REST, schéma privé, GraphQL), recherche plafonnée et sans référence interne, fiche sans aucun modèle compatible, isolation entre boutiques, limite de fréquence (rafale), fonctions SNOWOLF |
| `shop-flows.cjs` | Accueil, recherche, vente depuis le plan, mouvement, seuils, commande, traitement SNOWOLF, réception partielle, droits employé, cohérence du registre |
| `team-admin-flows.cjs` | Équipe, mot de passe, prix, revue « à vérifier », présentoir (QR, stock initial), suppression d'un compte temporaire en deux étapes (anonymisation, puis suppression effective : l'appareil du compte est déconnecté immédiatement) |
| `first-login-team.cjs` | SNOWOLF crée la boutique (identifiant + code) ; premier écran sans formulaire ; lien du QR commun ; première connexion (mot de passe, confirmation, e-mail) ; présentoir 17 × 5 ; invitation d'un collègue qui rejoint la même boutique sans scanner ; vente visible en temps réel sur l'autre téléphone ; dernière vitre vendue simultanément (une seule vente acceptée) ; prix de la boutique |
| `search-to-sale.cjs` | Parcours essentiel : recherche d'un modèle → la case est mise en évidence sur le présentoir avec son emplacement exact (rangée, rang) → « Vendu » en un geste puis « Annuler » (remise en stock tracée) ; cartes de résultat de hauteur identique ; rangée iPhone sans numéro AI ; vue « Tout » (73 cases à l'écran) et « Détail » centrée sur la case ; prix ajouté depuis la Recherche par le propriétaire, visible mais non modifiable par l'employé |
| `modele-client.cjs` | « Le client ne connaît pas son modèle » : QR à usage unique (salarié) ; page web construite et servie localement, ouverte par un Samsung, un iPhone, un Android au code inconnu et un ordinateur émulés ; modèle affiché sur les deux écrans ; recherche pré-remplie ; QR déjà utilisé, inventé ou imprimé ; CSP stricte et aucune lecture sans compte |
| `navigation.cjs` | Chaque écran atteint **uniquement par des clics** pour les trois profils (le compte SNOWOLF sans boutique arrive directement dans l'administration, écran « Clients et ventes » compris) ; « Se déconnecter » ne ferme que l'appareil courant ; « Déconnecter tous mes appareils » fait refuser immédiatement les autres sessions par le serveur |
| `site-clavier.cjs` | Site web 1440 px **au clavier seul** : connexion (Entrée soumet), recherche « A12 » → case localisée, flèches / Entrée / Espace / Échap sur le plan, vente, panier, envoi, historique, dialogue QR (focus piégé, Échap, retour du focus), thème sombre (`theme-color`), déconnexion ; focus visible |

Les modèles recherchés par ces scripts sont lus dans la base locale : aucun nom du catalogue
fournisseur n'est écrit dans le dépôt.

Les scripts modifient la base **locale** (ventes, commandes, présentoirs de test) : recréez-la avec
`npm run db:reset` puis l'import du catalogue et les données de démonstration pour repartir de zéro.
