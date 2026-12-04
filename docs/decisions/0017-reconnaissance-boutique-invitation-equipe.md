# 0017 — Boutique reconnue (adresse, présentoirs) et page « Invitez votre équipe »

- **Statut** : accepté (04/12/2026) — complète l’ADR 0016 (code boutique)
- **Besoin** : préparer un premier test réel. Après le QR commun et le code boutique, le testeur
  doit reconnaître sa boutique sans ambiguïté ; juste après sa première connexion, le responsable
  doit pouvoir inviter ses salariés, ou le faire plus tard sans être bloqué.

## Décisions

1. **Boutique reconnue** : `find_shop` renvoie le nom, l’adresse, le code postal, la ville, le code
   boutique et le **nombre de présentoirs en service** (attribués ou actifs ; un présentoir retiré
   n’est pas compté). Toujours rien d’autre : ni identifiant interne, ni équipe, ni stock ; rien pour
   un code inconnu ou une boutique suspendue.
2. **Création par SNOWOLF** : adresse et code postal facultatifs dans « Préparer une boutique »
   (`admin_create_shop_account`, ancienne signature retirée pour éviter toute ambiguïté).
3. **Page « Invitez votre équipe »** (`/inviter-equipe`) : proposée **une seule fois**, juste après
   la première connexion du **responsable** (propriétaire de la boutique). Trois étapes expliquées,
   invitation directe depuis la page (même fiche que Compte → Équipe : code boutique, code
   d’activation personnel, identifiant, « Partager »). « Je le ferai plus tard » mène directement à
   l’application ; l’invitation reste dans **Compte → Équipe** (les réglages de l’application). Un
   salarié invité ne voit pas cette page.
4. Le repère « page à proposer » est local à l’appareil (posé à la fin de la première connexion,
   effacé dès l’affichage) : aucune donnée sensible, et rien ne peut bloquer l’accès.

## Sécurité

- Le QR imprimé reste **commun** (`glasshub://connexion`, vérifié par décodage indépendant :
  `e2e/qr-commun.cjs`) ; il ne désigne aucune boutique.
- Connecté, l’écran « Code boutique » n’est plus accessible ; modifier le code boutique retenu sur
  l’appareil ne change rien : l’accès dépend uniquement de l’appartenance à la boutique, contrôlée
  par le serveur (RLS). Lecture, présentoirs, stock et ventes d’une autre boutique sont refusés
  (pgTAP 07, parcours `e2e/parcours-testeur.cjs`).
- L’adresse d’une boutique devient visible à qui connaît son code boutique (8 caractères parmi 31,
  soit environ 850 milliards de combinaisons) : information de vitrine, choisie pour confirmer la
  boutique avant l’activation.

## Conséquences

- Migration `20261204100000_boutique_adresse_presentoirs.sql` (deux fonctions remplacées, aucune
  donnée modifiée) à appliquer sur le serveur avant le build qui l’utilise. Une application déjà
  installée continue de fonctionner (champs supplémentaires ignorés).
