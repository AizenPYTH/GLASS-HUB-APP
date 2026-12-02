# 0014 — Connexion par QR commun et identifiant, équipe, application simplifiée

- **Statut** : accepté (02/12/2026) — remplace l’ADR 0012 (mode démonstration retiré)
- **Besoin** : un réparateur peu à l’aise avec la technologie doit pouvoir installer l’application,
  scanner le QR du présentoir, saisir les identifiants remis avec la livraison et travailler. Plusieurs
  réparateurs d’une même boutique partagent le même présentoir et le même stock, synchronisés.

## Décisions

1. **Un seul QR, identique sur tous les présentoirs** : `glasshub://connexion`. Il ouvre la connexion
   et n’identifie aucun présentoir. Le présentoir affiché est celui que SNOWOLF a attribué à la
   boutique. Le scanner n’accepte que ce contenu exact ; il n’ouvre ni n’exécute jamais autre chose.
   Les jetons QR propres à chaque présentoir restent en base (aucune donnée supprimée), inutilisés.
2. **Comptes à identifiant + code provisoire** (pas d’inscription libre, aucun e-mail nécessaire) :
   - SNOWOLF crée la boutique et le compte du propriétaire : identifiant lisible (« julie-4821 ») et
     code de 8 caractères sans ambiguïté, valable 7 jours, affiché une seule fois (fiche de livraison).
   - La connexion technique utilise l’adresse `<identifiant>@id.glasshub.invalid` (domaine réservé :
     aucun e-mail n’y est envoyé). L’équipe SNOWOLF garde sa connexion par adresse e-mail.
   - Les comptes sont créés par des fonctions serveur tracées (`admin_create_shop_account`,
     `invite_colleague`) ; seule l’empreinte du code est conservée et elle n’est jamais lisible.
3. **Première connexion obligatoire** : nouveau mot de passe (règles du service d’authentification),
   confirmation, adresse e-mail. `complete_first_login` vérifie côté serveur que le code provisoire
   ne fonctionne plus, puis enregistre l’adresse. Tant que ce n’est pas fait, seul cet écran s’ouvre.
   Code expiré : l’écran le dit et propose de demander un nouveau code.
4. **Équipe** (Compte → Équipe) : tout réparateur peut inviter un collègue ; le collègue reçoit un
   identifiant + un code (bouton « Partager » : message, WhatsApp…), installe l’application, appuie sur
   « J’ai mes identifiants » et rejoint directement la boutique existante, sans rien scanner. Il a les
   droits de travail (ventes, retraits, commandes, historique). Seul le propriétaire désactive un accès
   et fixe les prix. Garde-fou : 10 invitations en attente au plus par boutique.
5. **Récupération simple** : « Mot de passe oublié » → nouveau code provisoire donné par le
   propriétaire (pour son équipe) ou par SNOWOLF (pour le propriétaire) ; les sessions du compte sont
   fermées. L’envoi d’e-mails pourra s’ajouter plus tard sans changer ce parcours.
6. **Synchronisation** : les quantités (`stock_levels`) sont diffusées en temps réel aux membres de la
   boutique (règles d’accès appliquées) ; rafraîchissement de secours toutes les 30 s et au retour
   dans l’application. Les ventes restent protégées par le serveur : verrou, jamais de stock négatif,
   anti-doublon (scénarios de concurrence S2 et S3).
7. **Application simplifiée** : six espaces — Accueil (ventes et activité), Présentoir (plan 17 × 5 :
   marque, nom, quantité ; rangée iPhone désignée par son étiquette, sans numéro AI), Commandes,
   Recherche (fiche : « Vendu », « Retirer / ajouter », prix), Historique, Compte. Textes courts, une
   action principale par écran, confirmation des actions importantes.
8. **Prix de vente de la boutique** (`shop_prices`) : fixé par le propriétaire, visible par l’équipe ;
   les prix SNOWOLF (achat, conseillé) restent gérés par SNOWOLF.

## Rangée iPhone

L’application n’affiche jamais AI-01 à AI-15 : chaque case porte l’étiquette du présentoir
(« IP12PM »…), marque Apple. En base, son stock reste porté par la référence fournisseur
correspondante (vérifiée modèle par modèle), sans aucune modification de données.

## Marque et nom des cases

Lus dans le « modèle principal » de la référence (donnée fournisseur, affichée seulement) ; la marque
n’est affichée que lorsqu’elle est certaine (préfixe connu), sinon seul le nom apparaît.

## Mise en service (production)

La migration `20261202100000_comptes_identifiant_equipe.sql` a été appliquée sur le serveur SNOWOLF
le 02/12/2026, après validation (aucune donnée existante modifiée). L’ancien build TestFlight ne
reconnaît pas les nouvelles permissions et doit être remplacé par un nouveau build. Les comptes
existants à adresse e-mail continuent de fonctionner.

QR à imprimer (identique pour tous les présentoirs) : `docs/qr/qr-presentoir.png` (avec légende),
`docs/qr/qr-connexion-seul.png` et `docs/qr/qr-connexion.svg` (impression grand format).

## Compatibilités « à vérifier » (décision du 02/12/2026)

SNOWOLF a vérifié les compatibilités signalées par l'import (libellés de marque ambigus, doublons,
marque absente). L'application des boutiques n'affiche plus aucun avertissement « à vérifier » ;
les signalements restent en base, inchangés, et l'écran « Catalogue fournisseur » de SNOWOLF les
garde consultables. Aucune donnée de production n'a été modifiée pour ce changement.

