# 0008 — Corrections F1 à F6 (revue technique du 30/11/2026)

- **Statut** : accepté (01/12/2026)
- **Migration** : `supabase/migrations/20261201090000_corrections_revue_f1_f6.sql`
- **Tests** : `supabase/tests/02_corrections_revue.test.sql` (58 tests pgTAP) et
  `scripts/db/concurrency-tests.sh` (4 scénarios à plusieurs sessions). Les tests ont été écrits
  **avant** la correction et exécutés sur l’ancien schéma : 42 échecs pgTAP et 3 scénarios de
  concurrence en échec, puis 58/58 et 4/4 après correction.

| Faille | Correction | Règle de sécurité préservée |
|---|---|---|
| F1 · Un administrateur pouvait rattacher un utilisateur existant sans son accord (acceptation automatique au chargement de session) | Suppression de `accept_pending_invitations` ; `get_my_invitations`, `accept_invitation`, `decline_invitation` (une invitation à la fois, e-mail vérifié, même réponse pour une invitation inexistante ou d’autrui) ; l’app n’accepte plus rien automatiquement et affiche un écran Accepter / Refuser | Seul le destinataire vérifié peut accepter ; invitations à usage unique et expirables |
| F2 · Anti-doublon non limité au présentoir appelant | Contrôle déplacé dans `private.apply_stock_movement`, **après** verrouillage de la ligne de stock : même périmètre → résultat déjà enregistré ; autre périmètre → `GH_REQUEST_ID_CONFLICT` ; renvois simultanés → une seule écriture, aucune erreur | Permission vérifiée avant tout accès ; aucune donnée d’une autre boutique renvoyée |
| F3 · Modification directe de `displays.shop_id` laissant le stock à l’ancienne boutique | Écriture directe de `displays` retirée (seul le nom reste modifiable) ; déclencheurs : changement de boutique refusé si stock > 0 ou commande en cours (avec verrouillage des lignes de stock), lignes de stock réalignées, paniers de l’ancienne boutique annulés ; `stock_levels.shop_id` toujours égal à la boutique du présentoir ; `admin_release_display` ; envoi/réception d’une commande refusés si le présentoir a changé de boutique | Valable pour toute voie d’écriture, y compris SQL direct et clé serveur |
| F4 · Réception jusqu’à 999 unités quelle que soit la commande | Liste de réception complète et validée (chaque référence de la commande, une fois, entier ≥ 0) ; refus au-delà de la quantité commandée ; réception partielle acceptée et signalée (`orders.has_shortage`) | Le stock n’augmente toujours qu’à la réception |
| F5 · `authenticated` pouvait exécuter toutes les fonctions internes | Droits retirés ; seules les 6 fonctions utilisées par les règles RLS ou par `search_catalog` restent exécutables ; plus aucune exécution par défaut pour les futures fonctions du schéma `private` | Fonctions publiques inchangées (elles s’exécutent avec les droits du propriétaire) |
| F6 · Inventaire calculé sur une quantité lue sans verrou | Lecture `for update` avant le calcul de l’écart | Registre toujours immuable |

## Conséquences

- Le test d’origine n° 39 utilise désormais l’acceptation explicite (`accept_invitation`).
- Un nouveau test unitaire vérifie que chaque code `GH_*` levé par la base a un message français ;
  il a révélé l’absence de message pour `GH_REVIEW_REQUIRES_REVIEWER` (corrigé).
- Le nettoyage du banc de concurrence désactive temporairement les déclencheurs d’immutabilité
  (`session_replication_role = replica`) : le script refuse donc toute base autre que locale.
