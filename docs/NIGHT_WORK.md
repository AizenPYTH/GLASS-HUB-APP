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

## Reprendre le travail

```bash
git checkout claude/eloquent-planck-4lxarp && git pull
```

```bash
npm install && npm run db:start
```

```bash
npm run db:test && npm run db:test:concurrency && npm test -- --ci && npm run typecheck && npm run lint
```
