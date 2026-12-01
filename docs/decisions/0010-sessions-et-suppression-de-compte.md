# 0010 — Révocation effective des sessions et suppression réelle des comptes

- **Statut** : accepté (01/12/2026)
- **Migration** : `supabase/migrations/20261201130000_sessions_et_suppression_compte.sql`
- **Tests** : `supabase/tests/04_sessions_et_suppression_compte.test.sql` (32 tests pgTAP),
  `e2e/navigation.cjs` (déconnexions), `e2e/team-admin-flows.cjs` (suppression en deux étapes).

## Problèmes constatés

1. « Déconnecter tous mes appareils » empêchait les autres appareils de renouveler leur session,
   mais leur jeton d'accès restait accepté par l'API jusqu'à son expiration (≈ 1 h) : l'API ne
   vérifie que la signature du jeton.
2. « Se déconnecter » utilisait la portée par défaut du client Supabase, **globale** : un simple
   départ d'un iPhone aurait déconnecté tous les appareils de l'utilisateur.
3. La suppression du compte d'authentification était impossible sans casser l'historique : le
   registre de stock et le journal refusent toute modification, y compris la mise à `NULL` de
   l'auteur ; et la demande de suppression elle-même aurait disparu en cascade.

## Décisions

| Sujet | Décision | Pourquoi |
|---|---|---|
| Révocation | Pré-requête PostgREST `guard.check_request()` : avant chaque requête, la session du jeton doit exister dans `auth.sessions` ; sinon HTTP 401 `GH_SESSION_REVOKED` | Révocation **côté serveur**, immédiate, valable pour toutes les lectures et fonctions ; pas de dépendance à la durée de vie des jetons |
| Emplacement | Schéma dédié `guard`, non exposé par l'API, exécutable par `anon`, `authenticated`, `service_role` | Ne modifie pas la règle F5 (fonctions internes de `private`) |
| Déconnexion simple | Portée `local` : seule la session de l'appareil est fermée (côté serveur aussi) | Le message affiché dit « cet iPhone » |
| Application | Toute réponse `GH_SESSION_REVOKED` déconnecte l'appareil avec un message, y compris au démarrage à froid | L'utilisateur comprend pourquoi il doit se reconnecter |
| Historique | Seule l'**anonymisation** est permise : auteur → `NULL`, adresses e-mail retirées des détails du journal ; toute autre modification ou suppression reste refusée | Intégrité du registre (quantités) et du journal (actions, dates) conservée |
| Suppression | Deux étapes SNOWOLF : anonymisation du profil, puis `admin_delete_auth_account` (confirmation `SUPPRIMER` vérifiée côté serveur) ; refus pour un compte SNOWOLF, pour soi-même ou si un accès boutique est encore actif | Action irréversible : volontaire, tracée, protégée |
| Preuve | La demande est conservée (identifiant, dates, auteur du traitement) sans donnée personnelle ; action `account.auth_deleted` au journal | Traçabilité sans conserver de donnée personnelle |

## Conséquences

- La suppression d'un **propriétaire** laisse la boutique sans propriétaire : le journal indique les
  boutiques concernées (`owned_shops`) ; une fonction de transfert de propriété reste à prévoir.
- Sur un projet Supabase hébergé, la pré-requête s'active par la même migration
  (`alter role authenticator set pgrst.db_pre_request …`), à vérifier lors de la première mise en
  ligne.
- Un identifiant opaque du compte supprimé peut subsister dans `audit_log.entity_id` (texte) ; il ne
  renvoie plus à aucune donnée personnelle.
