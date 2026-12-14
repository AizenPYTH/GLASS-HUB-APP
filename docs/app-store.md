# Publication sur l’App Store

Préparation de la première version publique (1.0.0) de GlassHub Pro. Rien n’est soumis à Apple
sans décision explicite du propriétaire du compte : la soumission se fait à la main dans App Store
Connect (bouton « Soumettre pour vérification »).

## État

| Élément exigé par Apple                                                      | État                                            |
| ---------------------------------------------------------------------------- | ----------------------------------------------- |
| Bundle ID `com.snowolf.glasshubpro`, fiche App Store Connect                 | ✅ existante (TestFlight)                       |
| Icône 1024 × 1024 sans transparence, iPhone uniquement                       | ✅                                              |
| Chiffrement (`usesNonExemptEncryption: false`), manifeste de confidentialité | ✅                                              |
| Suppression du compte dans l’app (règle 5.1.1 v)                             | ✅ Compte › Supprimer mon compte                |
| Pas d’achat intégré requis (marchandises physiques facturées hors de l’app)  | ✅                                              |
| Version 1.0.0                                                                | ✅ `app.json`                                   |
| Politique de confidentialité + page d’assistance (URL obligatoires)          | ✅ prêtes — ⏳ lancer le workflow « Pages web » |
| Liens Confidentialité / Aide dans l’app (accueil et Compte)                  | ✅                                              |
| Textes de la fiche, classification par âge, « Confidentialité de l’app »     | ✅ ci-dessous, à recopier                       |
| Captures 6,9 pouces (1320 × 2868)                                            | ✅ refaites le 11 décembre 2026 (boutique démo) |
| Compte de démonstration pour Apple sur le serveur de production              | ✅ créé (boutique démo exclue des statistiques) |
| Coordonnées de contact pour la vérification, statut de commerçant UE (DSA)   | ✅                                              |
| Soumission à la vérification d’Apple (version 1.0.0, build 23)               | ✅ envoyée le 14 décembre 2026                  |
| Serveur : offre Pro (pas de mise en pause, sauvegardes quotidiennes)         | ✅                                              |
| Prix des vitres (prix boutique, prix de vente conseillé) sur le serveur      | ⏳ à saisir (Administration › Prix)             |
| Build contenant la dernière version (écran Clients, alertes de commande)     | ✅ build TestFlight du 11 décembre 2026         |

## 1. Mettre en ligne les pages Confidentialité et Assistance

L’application est éditée à titre **individuel** (compte Apple Developer individuel : le nom du
vendeur affiché par l’App Store est le nom légal du titulaire). SNOWOLF est la marque des
présentoirs ; les pages l’indiquent ainsi : « boutiques partenaires SNOWOLF, éditée par … ».

GitHub › **Actions** › **Pages web (confidentialité, aide, modèle)** › **Run workflow**, puis saisir :

- **Éditeur** : votre nom (tel qu’il apparaît sur l’App Store) ;
- **E-mail de contact** : l’adresse de contact publique ;
- **Adresse** : `France` suffit (ou une adresse de domiciliation).

Ces valeurs ne sont jamais écrites dans le dépôt. Le workflow construit aussi la page « Votre
modèle » avec l’environnement EAS « production » et met le tout en ligne (secret `EXPO_TOKEN`).

En local, la même chose : variables `GLASSHUB_EDITEUR`, `GLASSHUB_CONTACT_EMAIL`,
`GLASSHUB_EDITEUR_ADRESSE` dans `.env.local`, puis `npm run site:modele` et
`npx eas-cli@latest deploy --prod --export-dir dist-modele`.

Adresses à indiquer dans App Store Connect :

- Politique de confidentialité : `https://glasshub-pro.expo.app/confidentialite.html`
- Assistance : `https://glasshub-pro.expo.app/support.html`

Si `GLASSHUB_*` manque, la page « Votre modèle » est construite quand même et un avertissement
indique que les deux pages ne l’ont pas été.

## 2. Textes de la fiche (App Store Connect › Distribution)

- **Nom** : GlassHub Pro
- **Sous-titre** (27/30) : Présentoir, ventes et stock
- **Catégorie** : Économie et entreprise (secondaire : Productivité)
- **Prix** : gratuit
- **Copyright** : 2026 + nom de l’éditeur (titulaire du compte individuel)
- **Mots-clés** (89/100) :
  `vitre,protection écran,verre trempé,présentoir,stock,boutique,téléphonie,inventaire,vente`
- **Texte promotionnel** (161/170) :
  Le plan de votre présentoir de protections d’écran dans la poche : trouvez la bonne vitre en
  quelques secondes, vendez en un geste, réapprovisionnez sans erreur.

**Description** :

```
GlassHub Pro est l’application des boutiques partenaires de SNOWOLF pour gérer leur présentoir de protections d’écran.

LE PRÉSENTOIR SUR VOTRE IPHONE
• Le plan exact de votre présentoir, case par case, avec le stock de chaque vitre en couleur : en stock, faible, vide.
• Touchez une case : référence, modèles compatibles, quantité.

TROUVER LA BONNE VITRE
• Tapez le modèle du client (« iPhone 15 », « Galaxy A54 »…) : l’application indique la case à prendre.
• Le client ne connaît pas son modèle ? Il scanne un QR code avec son téléphone et le modèle s’affiche chez vous.

VENDRE ET RÉAPPROVISIONNER
• Une vente en un geste : le stock se met à jour en temps réel sur tous les appareils de la boutique.
• Ajoutez au panier les cases à recompléter et envoyez la commande à SNOWOLF.
• Suivez vos commandes jusqu’à la réception.

TOUTE L’ÉQUIPE
• Le propriétaire invite ses salariés et choisit leurs droits.
• Historique des ventes, meilleures ventes de la semaine, chiffre d’affaires du jour.

SÉCURITÉ
• Chaque boutique ne voit que ses propres données.
• Déconnexion à distance de tous vos appareils en cas de perte ou de vol.

GlassHub Pro est réservée aux boutiques partenaires de SNOWOLF : l’accès se fait avec le code boutique et le code d’activation fournis par SNOWOLF.
```

## 3. Classification par âge

Répondre « Non » / « Aucun » partout (pas de violence, contenu sexuel, jeux d’argent, navigateur
web libre, contenu publié par les utilisateurs visible du public, messagerie, publicité) →
**4+**.

## 4. Confidentialité de l’app (« étiquettes »)

- **Suivi** (tracking) : **non**.
- **Données collectées**, toutes **liées à l’identité**, utilisées uniquement pour la
  **fonctionnalité de l’app**, jamais pour le suivi :
  - Coordonnées : nom, adresse e-mail, numéro de téléphone, adresse physique (de la boutique) ;
  - Identifiants : identifiant utilisateur ;
  - Achats : historique des achats (commandes de réapprovisionnement) ;
  - Contenu de l’utilisateur : autre contenu de l’utilisateur (notes de commande) ;
  - Historique de recherche (journal des recherches de compatibilité, protection contre la copie
    du catalogue : finalité « fonctionnalités de l’app », qui couvre les mesures de sécurité) ;
  - Données d’utilisation : autres données d’utilisation (ventes enregistrées par vendeur).
- Non collectées : localisation, contacts, photos, données de santé, financières, de navigation,
  de diagnostic, identifiant de l’appareil, interaction avec le produit, publicité. Aucun SDK publicitaire ni de mesure d’audience.

## 5. Informations pour la vérification (App Review)

- **Connexion requise** : oui → identifiant et mot de passe du compte de démonstration (saisis
  uniquement dans App Store Connect, jamais dans ce dépôt). Ce compte appartient à une boutique
  marquée « démo » (`shops.is_demo`) : ses ventes, son stock et son présentoir n’entrent pas dans
  le tableau de bord ni dans « Clients et ventes » ; ses commandes restent visibles dans Commandes.
  Pendant la revue, la boutique démo n’est pas bloquée par la protection du catalogue (exemption
  datée et limites ×3 dans Administration › Protection) : les alertes restent enregistrées.
- **Coordonnées** : prénom, nom, téléphone et e-mail d’un contact joignable.
- **Notes** (en anglais, lues par l’équipe d’Apple) :

```
GlassHub Pro is a business tool for phone-accessory shops that are partners of SNOWOLF. It manages their screen-protector display: stock per cell, sales, restocking orders and staff.

Accounts are created by SNOWOLF for its partner shops (shop code + activation code), so there is no public sign-up. Please use the demo account provided in the Sign-In Information. It belongs to a demo shop with fictitious data.

Suggested path: Accueil (home) → Présentoir (tap a cell, then « Vendu » to record a sale) → Recherche (type a phone model, e.g. "iPhone 15") → Commandes (restocking cart) → Compte (account settings; account deletion is under Compte › Supprimer mon compte).

« Modèle du client »: the app shows a QR code that the shop's customer scans with their own phone; a web page detects the phone model and sends it back to the app so the seller finds the right screen protector.

There are no in-app purchases: restocking orders are physical goods invoiced by SNOWOLF outside the app.
```

## 6. Compiler, envoyer, soumettre

1. Build de production (envoyé automatiquement dans App Store Connect / TestFlight) :

   ```bash
   npx eas-cli@latest build --platform ios --profile production --auto-submit
   ```

2. App Store Connect › GlassHub Pro › Distribution › version **1.0.0** : coller les textes,
   ajouter les captures, choisir le build, remplir « Informations pour la vérification ».
3. Recommandé : **publication manuelle** après acceptation (vous choisissez le jour de sortie).
4. « Ajouter pour vérification » puis « Soumettre » — décision du propriétaire du compte.

> Avertissement ITMS-90725 (reçu pour le build 23) : simple rappel, le build est accepté. À partir
> d’avril 2027, tout envoi devra être compilé avec le SDK iOS 27 (Xcode 27). `eas.json` ne fige
> aucune image de compilation : un nouveau build lancé après la sortie de Xcode 27 sur EAS
> l’utilisera ; rien à faire avant.

## 7. Remplir et soumettre automatiquement (workflow « App Store Connect »)

Le workflow `.github/workflows/app-store-connect.yml` remplit la fiche par l’API App Store
Connect à partir de `store/fiche-app-store.json` (textes publics) et de `store/captures/`
(captures 6,9 pouces). La publication reste **manuelle** : même acceptée, l’app ne sort que
lorsque vous appuyez sur « Publier » dans App Store Connect.

**Une seule fois** — clé API et secrets :

1. App Store Connect › Utilisateurs et accès › Intégrations › API App Store Connect › Clés
   d’équipe › « + », accès **Gestionnaire d’app** ; télécharger le fichier `.p8` (une seule fois).
2. GitHub › Settings › Secrets and variables › Actions › New repository secret :
   - `ASC_KEY_ID` : l’ID de la clé ;
   - `ASC_ISSUER_ID` : l’« Issuer ID » affiché au-dessus de la liste des clés ;
   - `ASC_PRIVATE_KEY` : tout le contenu du fichier `.p8` ;
   - `ASC_REVIEW` : le JSON ci-dessous, complété (jamais dans le dépôt).

```json
{
  "copyright": "2026 Prénom Nom",
  "contactFirstName": "Prénom",
  "contactLastName": "Nom",
  "contactPhone": "+33 6 00 00 00 00",
  "contactEmail": "adresse de contact",
  "demoAccountName": "identifiant du compte démo",
  "demoAccountPassword": "mot de passe du compte démo"
}
```

**Lancer** : GitHub › Actions › « App Store Connect (fiche et soumission) » › Run workflow.

1. `verifier` : lecture seule, le résumé liste ce qui est fait (✅) et ce qui reste (⏳).
2. `remplir` : met à jour la fiche (textes, catégories Économie et entreprise / Productivité,
   âge 4+, droits sur le contenu, gratuit, disponibilité si elle n’existe pas encore, contact et
   compte démo, notes pour Apple, captures, dernier build 1.0.0 prêt, publication manuelle).
   Relançable sans risque : ce qui est déjà à jour n’est pas renvoyé.
3. À la main dans App Store Connect (Apple ne l’ouvre pas à l’API) : **Confidentialité de
   l’app** (section 4) et **statut de commerçant UE (DSA)**.
4. `soumettre` : refait `remplir`, puis envoie à Apple seulement si toutes les étapes ont réussi.

Tests du script contre une fausse API (sans appel à Apple) : `npm run store:test`.
