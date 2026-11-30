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
4. **Schéma `private`** non exposé par l’API pour les fonctions internes.
5. **Isolation des boutiques testée automatiquement** (`supabase/tests`, exécutés en CI).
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
- **Anti-doublon** : chaque action porte un identifiant unique (`client_request_id`).
- **Stock augmenté uniquement à la réception confirmée** d’une commande.
- **Prix figés à l’envoi** de la commande ; prix non renseignés affichés « Prix à définir ».
- **Compatibilité douteuse jamais validée automatiquement** ; validation/rejet uniquement par une
  personne identifiée de SNOWOLF (contrainte en base).

## QR codes et comptes

- **QR présentoir** : `https://<domaine>/d/<jeton>` (lien universel, domaine à définir) ou
  `glasshub://d/<jeton>`. Le jeton est aléatoire (144 bits) ; `GH-001` n’est qu’un libellé imprimé.
  La fonction `resolve_display_token` ne divulgue aucune donnée de boutique sans connexion.
- **Activation** : SNOWOLF prépare la boutique (`admin_create_shop`) → invitation du propriétaire →
  lien reçu par e-mail → choix du mot de passe dans l’app → `accept_pending_invitations` rattache
  le compte et active la boutique. L’inscription libre est désactivée.

## Application

- **Navigation** : Expo Router, routes protégées avec redirections explicites (`Stack.Protected` + `redirectTo`).
- **Données** : `@supabase/supabase-js` typé (types générés), TanStack Query pour le cache et les rafraîchissements.
- **Erreurs** : codes serveur `GH_*` traduits en messages français (`src/lib/errors.ts`) ; jamais de message technique brut.
- **Design system** : `src/ui` (tokens + composants), thème sombre, Inter + JetBrains Mono, animations Reanimated discrètes.
