# 0016 — Code boutique, modèle vendu, panier par case (10 vitres)

- **Statut** : accepté (03/12/2026) — précise l’ADR 0014 (connexion par identifiant, équipe)
- **Besoin** :
  1. Le QR est **le même sur tous les présentoirs** et n’identifie aucune boutique. Après le scan, il
     faut reconnaître la boutique avant l’activation ou la connexion, avec le parcours le plus simple.
  2. « Les plus vendues » doit montrer le **modèle cherché puis vendu**, pas le nom de la case.
  3. Depuis le présentoir, commander une case vide ou presque vide (rouge / orange) en un geste ;
     chaque case contient **10 vitres**.

## Décisions

### 1. « Code boutique »

- Libellé retenu : **« Code boutique »**. Il identifie la boutique (toute l’équipe partage le même
  stock), alors que « Identifiant du présentoir » laisserait croire qu’il faut un code par présentoir.
- Format `K7P4-M2QX` : 8 caractères sans ambiguïté (ni O/0, ni I/1/L), saisie tolérante (minuscules,
  espaces, sans tiret). Généré par le serveur, **immuable**, imprimé sur la fiche de livraison et
  repris dans chaque invitation.
- Parcours : **QR commun → « Code boutique » → boutique reconnue (nom, ville) → « Code d’activation »
  → choix du mot de passe** (l’identifiant à garder est affiché) → application. « J’ai déjà un
  compte » mène à la connexion habituelle (identifiant + mot de passe). Sans appareil photo, l’accueil
  propose « Saisir le code boutique ».
- L’appareil retient le code boutique, le nom de la boutique et l’identifiant (jamais le mot de passe)
  pour préremplir la reconnexion.
- Invitations : le collègue reçoit le **même code boutique** et **son propre code d’activation** ; il
  a son propre compte, rejoint la même boutique et voit le même stock.

### Sécurité

- Le code boutique n’est pas un secret et **n’ouvre rien seul** : `find_shop` ne renvoie que le nom,
  la ville et le code (rien pour une boutique suspendue ou un code inconnu) ; aucun visiteur ne peut
  lister les boutiques.
- `resolve_activation(code boutique, code d’activation)` ne désigne qu’un compte **en attente** de
  cette boutique (code haché, valable 7 jours, à usage unique). Le code d’une autre boutique est
  refusé. **10 essais manqués par boutique et par quart d’heure**, puis refus même avec le bon code.
- La connexion reste celle de l’ADR 0014 (mot de passe ≥ 10 caractères, session dans le trousseau).

### 2. Modèle vendu

- Table `sale_models` à part (le registre des mouvements reste immuable et inchangé) : le modèle est
  rattaché à la vente seulement s’il est compatible avec la référence vendue ; doublons ignorés.
- « Les plus vendues » : modèle en titre, « Case X » en sous-titre ; une vente faite directement
  depuis le présentoir (sans recherche) reste affichée par case. L’historique affiche aussi le modèle.

### 3. Panier depuis le présentoir

- Panneau d’une case : « Ajouter au panier » (ou « Au panier : n · modifier ») pour qui peut gérer les
  commandes, avec choix de la quantité. Proposé par défaut : de quoi **remplir la case à 10**.
- `CASE_CAPACITY = 10` : seuils d’alerte et quantités cibles plafonnés à 10 ; la suggestion de
  commande complète à 10 au maximum.

## Conséquences

- Migration `20261203100000_code_boutique_modele_vendu.sql` : **appliquée sur le serveur SNOWOLF le
  03/12/2026**, avant le build (l’application lit `shop_code` et `sale_models`). Aucune donnée existante
  n’est modifiée : nouvelle colonne (un code généré par boutique existante), nouvelles tables et
  fonctions.
- Les fiches déjà remises (identifiant + code) restent valables : « J’ai déjà un compte » permet
  toujours la première connexion avec l’identifiant et le code provisoire.
