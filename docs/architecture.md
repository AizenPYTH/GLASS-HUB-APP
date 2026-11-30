# Architecture GlassHub Pro

## Vue d’ensemble

```
┌──────────────────────────────────────────────┐
│ GlassHub Pro (Expo · React Native · TS)       │
│  • Espace boutique : recherche, stock, ventes │
│  • Administration SNOWOLF (accès réservé)     │
└──────────────────────┬───────────────────────┘
                       │ HTTPS · jeton utilisateur · clé PUBLIQUE
┌──────────────────────▼───────────────────────┐
│ Supabase                                       │
│  Auth : e-mail + mot de passe, invitations     │
│  PostgreSQL : RLS sur toutes les tables        │
│    + fonctions serveur pour TOUTE écriture     │
│    + journal d’audit et registre de stock      │
└──────────────────────────────────────────────┘
```

Il n’y a pas de serveur applicatif intermédiaire : la base protège elle-même ses données.

## Principes de sécurité

1. **RLS partout, refus par défaut.** Chaque table a la sécurité au niveau des lignes activée. Les droits
   `anon` et `authenticated` sont révoqués puis accordés au cas par cas.
2. **Le serveur décide.** Les écritures métier (vente, mouvement, commande, équipe, administration) passent
   par des fonctions `SECURITY DEFINER` qui vérifient elles-mêmes la permission
   (`private.has_shop_permission`). Masquer un bouton dans l’app n’est qu’un confort d’affichage.
3. **Droits vérifiés en direct.** Les rôles ne sont pas stockés dans le jeton : désactiver un employé
   coupe l’accès immédiatement (testé).
4. **Schéma `private`** non exposé par l’API pour les fonctions internes ; un utilisateur connecté ne
   peut exécuter que les 6 fonctions nécessaires aux règles RLS (vérifié par test).
5. **Isolation des boutiques testée automatiquement** (`supabase/tests`, exécutés en CI), y compris
   sous accès concurrents (`scripts/db/concurrency-tests.sh`).
6. **Session** stockée dans le trousseau iOS (`expo-secure-store`, liée à l’appareil).

## Rôles et permissions

| Permission | Administrateur | Responsable | Employé |
|---|---|---|---|
| Rechercher, consulter le stock, déclarer une vente | ✅ | ✅ | ✅ |
| Entrées / sorties / inventaire, seuils d’alerte | ✅ | ✅ | ❌ |
| Commandes (panier, envoi, réception) | ✅ | ✅ | ❌ |
| Équipe, boutique, activité | ✅ | ❌ | ❌ |

Source unique : `private.role_has_permission` (SQL), reflétée dans `src/features/auth/permissions.ts`.
L’équipe SNOWOLF (`platform_admins`) a un rôle `admin` (lecture/écriture) ou `support` (lecture seule).

## Modèle de données (résumé)

| Domaine | Tables |
|---|---|
| Catalogue brut | `catalog_imports`, `catalog_import_rows` (copie fidèle du fichier), `catalog_issues` |
| Catalogue harmonisé | `product_lines`, `brands`, `brand_aliases`, `products` (références AI), `device_models`, `compatibilities` |
| Présentoirs | `display_layouts`, `display_layout_slots` (case ↔ référence), `displays` (GH-xxx + jeton QR) |
| Boutiques | `shops`, `shop_members`, `shop_invitations`, `profiles`, `platform_admins` |
| Stock | `stock_levels` (solde), `stock_movements` (registre immuable) |
| Commandes | `orders`, `order_items` (prix figés), `order_events` |
| Transverse | `audit_log` (immuable) |

## Règles métier implémentées

- **Vente bloquée si le stock est insuffisant** (`GH_STOCK_INSUFFICIENT`).
- **Registre de stock immuable** : une correction = un nouveau mouvement.
- **Anti-doublon** : chaque action porte un identifiant unique (`client_request_id`), vérifié **sous
  verrou** et limité à son périmètre (même présentoir, référence, type, auteur) ; un identifiant réutilisé
  ailleurs est refusé (`GH_REQUEST_ID_CONFLICT`) sans rien divulguer.
- **Inventaire** : l’écart est calculé sous verrou ; une vente simultanée ne fausse pas la quantité comptée.
- **Stock augmenté uniquement à la réception confirmée** d’une commande, jamais au-delà de la quantité
  commandée ; une réception partielle est acceptée et signalée (`orders.has_shortage`).
- **Prix figés à l’envoi** de la commande ; prix non renseignés affichés « Prix à définir ».
- **Présentoir** : il ne change de boutique que vide et sans commande en cours (`admin_release_display`
  puis `admin_assign_display`) ; ses lignes de stock suivent toujours la boutique du présentoir
  (contrôlé par déclencheurs, quelle que soit la voie d’écriture) et l’ancienne boutique conserve son historique.
- **Compatibilité douteuse jamais validée automatiquement** ; validation/rejet uniquement par une
  personne identifiée de SNOWOLF (contrainte en base).

## QR codes et comptes

- **QR présentoir** : `https://<domaine>/d/<jeton>` (lien universel, domaine à définir) ou
  `glasshub://d/<jeton>`. Le jeton est aléatoire (144 bits) ; `GH-001` n’est qu’un libellé imprimé.
  La fonction `resolve_display_token` ne divulgue aucune donnée de boutique sans connexion.
- **Activation** : SNOWOLF prépare la boutique (`admin_create_shop`) → invitation du propriétaire →
  lien reçu par e-mail (envoi à brancher : fonction Edge) → choix du mot de passe dans l’app →
  l’invitation s’affiche → le propriétaire **l’accepte explicitement** (`accept_invitation`), ce qui
  active la boutique. L’inscription libre est désactivée.
- **Invitations** : aucune fonction ne rattache un utilisateur sans son accord. Chaque invitation
  (`get_my_invitations`) s’accepte ou se refuse une par une (`accept_invitation`, `decline_invitation`),
  avec e-mail vérifié ; une invitation acceptée, refusée, révoquée ou expirée n’est plus utilisable.

## Application

- **Navigation** : Expo Router, routes protégées avec redirections explicites (`Stack.Protected` + `redirectTo`).
- **Données** : `@supabase/supabase-js` typé (types générés), TanStack Query pour le cache et les rafraîchissements.
- **Erreurs** : codes serveur `GH_*` traduits en messages français (`src/lib/errors.ts`) ; jamais de message technique brut.
- **Design system** : `src/ui` (tokens + composants), thème sombre, Inter + JetBrains Mono, animations Reanimated discrètes.
