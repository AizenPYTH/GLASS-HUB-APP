# Protection de la base de compatibilités

La liste des compatibilités vitre ↔ modèle est une donnée commerciale SNOWOLF. Toutes les
protections sont **côté serveur** (Supabase) : l'application ne fait qu'afficher ce que le serveur
accepte d'envoyer. Migration : `supabase/migrations/20261211085939_protection_compatibilites.sql`.

## Ce qu'un compte boutique (propriétaire, responsable, employé) peut obtenir

| Demande | Réponse du serveur |
|---|---|
| Lire les tables `compatibilities`, `product_lines` | Rien (0 ligne) |
| Lire `device_models` | Seulement les modèles que la boutique a elle-même vendus (nom affiché) |
| Colonnes internes (`code` AI, `supplier_ref_label`, `import_key`, `notes`, `supplier_name`, note de case) | Refusé (droits par colonne) |
| Schéma `private` (journal, alertes, réglages) | Refusé |
| `catalog_search` (Recherche) | Un modèle tapé → sa case ; 25 lignes au plus (10 si moins de 4 caractères), 2 caractères minimum, jamais de code AI ni de nom fournisseur |
| `catalog_product` (fiche d'une case) | Prix, case, stock : **aucun modèle compatible ni leur nombre** |
| `search_catalog` (ancienne recherche, anciennes versions de l'app) | Mêmes contrôles, codes masqués |
| Présentoir d'une autre boutique | `GH_FORBIDDEN` |

## Limites, détection, blocage

Réglages par défaut (table `private.catalog_settings`, une ligne) :

- 30 recherches par minute et 300 par heure par utilisateur, 2 000 par jour par boutique ;
- balayage : 25 recherches différentes en 10 minutes → alerte, 40 → blocage 1 h ;
- refus répétés (script qui insiste) : 30 en 10 minutes → blocage 30 min ;
- modèles distincts montrés : utilisateur 200/400 par jour, 450/750 sur 7 jours ; boutique 300/600
  par jour, 600/900 sur 7 jours, 800/1 100 sur 30 jours (alerte / blocage 24 h).

Chaque recherche est journalisée (boutique, utilisateur, date, texte normalisé, nombre de
résultats), sans adresse IP ni appareil. Un blocage ne touche que la recherche de compatibilités :
la fiche, le stock, la vente et les commandes restent utilisables.

## Administration SNOWOLF (Admin → Protection du catalogue)

- **Alertes** : motif, boutique, utilisateur, blocage en cours ; « Clore » lève le blocage.
- **Boutiques** : recherche activée ou non, liste complète des compatibilités autorisée ou non,
  limites ×1 / ×2 / ×5, exemption temporaire, note. Aucun réglage n'est lié automatiquement aux
  achats : SNOWOLF décide boutique par boutique.
- **Filigrane** : les écrans de résultats portent un filigrane discret `bbbb·uuuu` (début de
  l'identifiant boutique et utilisateur). Saisir ce code retrouve la boutique et le compte
  d'origine d'une capture d'écran ou d'une photo.

L'équipe SNOWOLF lit les codes AI et les compatibilités par les fonctions `admin_*`.

## Limites connues

- Une capture ou une photo d'écran reste possible : le filigrane permet seulement d'en retrouver
  l'origine.
- Plusieurs comptes ou boutiques qui mettent leurs recherches en commun peuvent reconstituer
  davantage de compatibilités que chacun seul, mais plus lentement : les volumes par boutique
  et les alertes le font apparaître.
- Les étiquettes imprimées du présentoir physique (« Ai16… ») et l'ordre des cases restent visibles
  en boutique.
