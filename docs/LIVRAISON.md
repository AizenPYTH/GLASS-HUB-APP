# Livraison — GlassHub Pro (préparation du premier essai sur iPhone)

Branche : `claude/eloquent-planck-4lxarp` · aucune mise en production · seul le projet Supabase
SNOWOLF est utilisé, réactivé avec votre accord (coût accepté) ; aucun autre projet touché.

## Fonctionnalités terminées (testées sur base locale)

- **Accès et sécurité** : connexion, lien profond au démarrage à froid, invitations à acceptation
  explicite, trois rôles, isolation des boutiques, déconnexion de l’appareil ou de **tous les appareils
  avec révocation immédiate côté serveur**.
- **Boutique** : recherche (marque / modèle → référence AI, case, stock), fiche référence, ventes
  (bloquées à zéro, sans doublon, avec quantité), plan du présentoir, liste et historique du stock,
  mouvements tracés, seuils d’alerte.
- **Commandes** : panier, récapitulatif, envoi, suivi, réception totale ou partielle, annulation ;
  confirmation et expédition par SNOWOLF.
- **Équipe et compte** : invitation, rôles, désactivation ; changement de mot de passe (actuel exigé) ;
  **suppression de compte complète** (demande dans l’app, anonymisation puis suppression effective du
  compte de connexion par SNOWOLF, historique conservé sans nom).
- **SNOWOLF** : tableau de bord, prix tracés, revue humaine du catalogue, présentoirs (code,
  attribution, libération, stock initial), suppressions de compte, journal d’activité.

- **Interface « Porcelain »** : thème clair par défaut et sombre au choix (Compte → Apparence),
  barre d’onglets flottante en verre givré (bleue boutique, violette SNOWOLF), cartes héros,
  animations discrètes et retour haptique ; contraste vérifié par tests (ADR 0011).

- **Boutique reconnue et invitation de l’équipe** (ADR 0017) : après le code boutique, la boutique
  s’affiche avec son nom, son adresse et son nombre de présentoirs ; juste après sa première
  connexion, le responsable voit « Invitez votre équipe » (invitations depuis la page, ou « Je le
  ferai plus tard », retrouvable dans Compte → Équipe). Guide : [guide-testeur.md](guide-testeur.md).
  Serveur SNOWOLF (04/12/2026) : migration appliquée ; boutique de test fictive « Atelier Mobile
  Saint-Charles » (2 présentoirs, stock d’essai) préparée sans toucher aux autres boutiques ; codes
  transmis à part, jamais dans le dépôt.

- **Tiret automatique, présentoir plein, envoi de l’invitation** (ADR 0019) : le tiret des codes se
  met tout seul ; à la première connexion du responsable, les présentoirs d’une boutique encore sans
  activité sont complétés à 10 vitres par case (mouvements tracés) ; l’invitation part par
  WhatsApp, SMS, e-mail ou toute autre application (Snapchat, Messenger…). Migration appliquée sur
  le serveur SNOWOLF le 04/12/2026 ; boutique de test complétée à 10 par case (tracé).

- **Modèle du client par QR code** (ADR 0020) : Recherche → icône QR ; le client scanne avec
  l’appareil photo de son téléphone (sans application), une page web détecte son modèle (Android :
  modèle exact ; iPhone : modèles de même taille d’écran, le client touche le sien) et l’affiche
  sur son téléphone **et** sur l’écran du vendeur, puis « Voir les vitres pour ce modèle ». QR à
  usage unique (15 min). Migration appliquée sur le serveur SNOWOLF le 07/12/2026 (données
  existantes inchangées). Page à mettre en ligne une fois sur Expo Hosting
  ([page-modele.md](page-modele.md)) ; l’écran vendeur demande un nouveau build.

- **Scan du QR retiré** (ADR 0018) : « Bienvenue » → **Commencer** → code boutique. Plus d’écran de
  scan ni de permission caméra ; l’ancien lien `glasshub://connexion` ouvre toujours la saisie du
  code boutique.

- **Code boutique, modèle vendu, panier** (ADR 0016) : « Code boutique » →
  boutique reconnue → code d’activation → mot de passe (l’identifiant à garder est affiché) ; les
  collègues reçoivent le même code boutique et leur propre code d’activation. « Les plus vendues »
  affiche le modèle vendu (case en second). Depuis le présentoir, « Ajouter au panier » avec choix de
  la quantité (10 vitres par case). Migration appliquée sur le serveur SNOWOLF le 03/12/2026 (données existantes inchangées).

- **Interface « Cristal »** (ADR 0015) : Ardoise « Aujourd’hui » sur l’Accueil (violette « À traiter »
  côté SNOWOLF), même case étiquetée sur le plan, la recherche, le panneau et la fiche, prix en
  chiffres lisibles sur chaque carte de recherche, onglet actif étendu (six onglets lisibles sur
  iPhone SE), bouton « Vendu » qui passe au vert avec une coche. Fonctionnement inchangé.

- **Préparation App Store** ([docs/app-store.md](app-store.md)) : version 1.0.0, pages publiques
  « Politique de confidentialité » et « Aide et contact » (construites par `npm run site:modele`,
  identité de l’éditeur lue dans `.env.local`), liens vers ces pages sur l’accueil et dans Compte,
  textes de la fiche, classification par âge, étiquettes de confidentialité et notes pour Apple.
  Reste : identité de l’éditeur, compte de démonstration pour Apple, captures validées, soumission.

- **Interface et animations « Atelier »** (ADR 0021) : police Schibsted Grotesk, plan « Tout » pleine
  largeur avec règle des colonnes et rangée repérée, case localisée depuis la Recherche (agrandie,
  anneau), vente et ajout au panier animés (mini-case vers Commandes, pastille du panier), stock en
  direct visible (« −1 » flottant), feuilles, toasts, onglets et chargements animés, Ardoise sur le
  Compte. Tout est désactivé ou réduit à un fondu avec « Réduire les animations ». Fonctionnement
  inchangé.

- **Connexion simplifiée et équipe** (ADR 0014) : identifiant +
  code provisoire remis avec la livraison, première connexion (mot de passe, e-mail), invitation d’un
  collègue par identifiant + code à partager, stock synchronisé en direct entre les téléphones, prix
  de vente de la boutique. Six espaces : Accueil, Présentoir, Commandes, Recherche, Historique,
  Compte. Le mode démonstration (ADR 0012) est retiré.

- **Plan du présentoir réel** : 17 emplacements × 5 rangées comme sur la photo (rangée iPhone
  étiquetée par modèle, numéros 41/47/48 absents, emplacements vides Ai77–Ai82), défilement
  horizontal ; un modèle compatible avec plusieurs cases n’est plus présenté comme une erreur
  (ADR 0013). Données de production inchangées.

- **Site web** (ADR 0022, [site-web.md](site-web.md)) : la même application dans un navigateur
  d'ordinateur. Au-delà de 860 px : barre latérale fixe (6 sections, badge du panier), contenu en
  colonnes (Accueil, Commandes ; Présentoir et Recherche avec panneau à droite dès 1241 px),
  connexion en 50/50, « Modèle du client » en boîte de dialogue, clavier (flèches sur le plan,
  Échap, focus visible), survol. iPhone inchangé. Mise en ligne sur Vercel par vos soins.

## Fonctionnalités encore incomplètes

| Élément | Ce qui manque |
|---|---|
| E-mails (invitation, activation, mot de passe oublié) | Service SMTP + fonction Edge ; mot de passe oublié jamais testé |
| Liens universels https (liens d’activation fiables) | Nom de domaine |
| Transfert de propriété d’une boutique | Fonction à écrire (nécessaire avant de supprimer un propriétaire) |
| Essai sur iPhone réel | Procédure prête ([installation-iphone-windows.md](installation-iphone-windows.md)), jamais exécutée |
| Serveur en ligne SNOWOLF | Installé (migrations, catalogue, comptes, boutique et présentoir d’essai) ; premier essai réel sur iPhone à faire ([serveur-snowolf.md](serveur-snowolf.md)) |
| Site web en ligne | Déploiement Vercel à faire par le propriétaire du compte ; session du navigateur gardée en stockage local (à revoir avant ouverture large, ADR 0022) ; navigateurs réels (Safari, Firefox, mobiles) non testés ici |

## Tests (base reconstruite depuis zéro)

| Vérification | Résultat |
|---|---|
| pgTAP (sécurité, F1–F6, parcours SNOWOLF/compte, sessions/suppression, comptes à identifiant/équipe, code boutique/modèle vendu, boutique reconnue/isolement, présentoir plein à l’ouverture, modèle du client par QR) | 280/280 |
| Concurrence (4 scénarios) · analyse statique SQL | 4/4 · sans erreur |
| Jest · TypeScript · ESLint | 119/119 · 0 erreur · 0 avertissement |
| Sondes de sécurité via l’API réelle | 45/45 |
| Parcours navigateur : code boutique + équipe à deux comptes · boutique · équipe/SNOWOLF · par clics · recherche → vente → panier · parcours testeur · modèle du client par QR | 21/21 · 13/13 · 14/14 · 21/21 · 11/11 · 18/18 · 13/13 |
| Export du bundle iOS | réussi |
| Compilation native et essai sur iPhone | non exécutés |

## Secrets et données fournisseur

- gitleaks sur tout l’historique : aucune fuite ; `.gitleaksignore` ne couvre que 4 valeurs de test
  fictives identifiées (voir l’ADR et le journal) ; aucune clé Supabase, Expo, Apple ou GitHub réelle.
- Dépôt public : ni fichier Excel, ni lignes brutes, ni rapport d’anomalies, ni chiffres du catalogue,
  ni noms de modèles issus du fichier fournisseur (0 sur 1 161) ; historique Git non réécrit.

## Limites connues

1. Essai sur iPhone réel non fait : caméra, vibrations, trousseau, VoiceOver réel et petits écrans
   restent à vérifier.
2. Connexion `http` de l’iPhone vers le PC (réseau local) : autorisée en principe pour une
   compilation de développement, à confirmer au premier essai.
3. Vulnérabilités `npm audit` : 22 « modérées », toutes dans des outils de build/test, non atteintes
   par l’application ; aucune correction sans risque disponible ([audit-dependances.md](audit-dependances.md)).
4. Aucun prix réel saisi. Plan du présentoir conforme au présentoir réel (17 × 5, ADR 0013) ;
   restent à confirmer : numéro de case de « 17AIR », référence de « 18DUO », enregistrement de la
   disposition en base.

## TestFlight

Configuration iOS vérifiée (projet natif généré, manifeste de confidentialité, autorisations,
chiffrement) et profils EAS prêts ; procédure : [testflight.md](testflight.md). Premier build « sans
serveur » compilé, envoyé et installé : la chaîne de distribution fonctionne. Build n° 3 relié au
serveur SNOWOLF compilé (contrôle « Configuration conforme ») : [serveur-snowolf.md](serveur-snowolf.md).

## Installer et tester sur iPhone

Procédure complète, depuis Windows avec compilation EAS dans le cloud :
[installation-iphone-windows.md](installation-iphone-windows.md).
