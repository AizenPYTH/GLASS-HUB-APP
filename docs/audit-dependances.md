# Audit des dépendances (`npm audit`) — 1er décembre 2026

Résultat : **22 vulnérabilités « modérées »** (aucune faible, élevée ou critique). Le chiffre de 24
annoncé précédemment provenait d'une version antérieure de la base d'avis.

## Trois causes racines

| Paquet vulnérable (version installée) | Avis | Qui l'utilise | Atteint par l'application iPhone ? |
|---|---|---|---|
| `minimatch` 9.0.9 et 10.2.6 | Déni de service par motifs de recherche malveillants (versions ≥ 7 et < 11.0.1) | `@expo/fingerprint` (empreinte de compilation d'Expo, déjà à sa dernière version 0.22.0) et outils de couverture de Jest | **Non** — outil de compilation et de test ; les motifs sont écrits par le projet, jamais fournis par un utilisateur |
| `glob` 10.5.0 et 13.0.7 | Contournement d'annulation et motifs d'exclusion non bornés | Jest (exécution des tests) | **Non** — outil de test uniquement |
| `uuid` 8.3.2 | Contrôle de taille manquant dans v3/v5/v6 avec tampon fourni | `exceljs` (outil d'import du catalogue, dépendance de développement) | **Non** — `exceljs` n'appelle que `uuid.v4`, non concerné |

Les 19 autres entrées de `npm audit` sont les paquets qui **dépendent** de ces trois-là (chaîne Jest,
`expo` via `@expo/fingerprint`, `exceljs`).

Vérification : aucun de ces paquets n'apparaît dans le bundle iOS exporté (`npx expo export
--platform ios`), et aucun n'est importé par le code de `src/`.

## Ce qui peut être corrigé sans risque

**Rien, à ce jour.** Aucune version corrigée n'existe dans les lignes majeures actuellement
utilisées par Expo et Jest. Les « correctifs » proposés par `npm audit fix --force` sont des
**rétrogradations majeures** (Expo 52, Jest 30.4, exceljs 3.4) : ils casseraient le projet et sont
écartés. Forcer `glob`/`minimatch`/`uuid` en version majeure supérieure par des « overrides »
modifierait des dépendances internes d'Expo et de Jest sans validation par leurs auteurs : non fait,
pour un bénéfice nul (code non atteignable).

## Conduite à tenir

1. Relancer `npm audit` à chaque mise à jour mineure d'Expo SDK 58 ou de Jest 30 ; appliquer les
   mises à jour **dans la même version majeure** dès qu'elles embarquent les correctifs.
2. Toute vulnérabilité **élevée ou critique**, ou atteignable par l'application, est à traiter
   immédiatement.
