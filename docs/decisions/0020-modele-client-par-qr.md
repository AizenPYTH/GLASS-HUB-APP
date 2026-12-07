# 0020 — Modèle du téléphone du client par QR code

- **Statut** : accepté (05/12/2026)
- **Besoin** : « Bonjour, je veux une vitre pour mon téléphone. — Quel est votre modèle ? — Je ne
  sais pas. » Le client scanne un QR code avec son téléphone et son modèle s’affiche, de
  préférence aussi sur l’écran du vendeur, sans que le client installe d’application.

## Décisions

1. **QR à usage unique affiché par le vendeur** (Recherche → icône QR, ou « Afficher le QR code »
   quand rien n’est trouvé). Tout membre actif de la boutique peut en créer (30 par
   10 minutes au plus). Le QR contient l’adresse d’une page web et un jeton aléatoire
   (144 bits), valable **15 minutes**.
2. **Page web autonome, sans application** (`site-modele/`, un seul fichier HTML construit par
   `scripts/build/model-page.mjs`) : le client vise le QR avec l’appareil photo, touche le lien,
   la page s’ouvre dans Safari ou Chrome.
   - **Android** : le navigateur fournit le code fabricant (`SM-A546B`) → nom commercial
     (« Samsung Galaxy A54 5G ») d’après une table de noms publics (Samsung, Huawei ; Google,
     Motorola… donnent déjà le nom). Code inconnu : le client tape le nom lu dans
     *Paramètres › À propos du téléphone*.
   - **iPhone** : Safari ne donne jamais le modèle exact. La taille d’écran donne les modèles
     possibles (ex. iPhone 16, 15 Pro, 15, 14 Pro) ; le client touche le sien (*Réglages ›
     Général › Informations › Nom du modèle* en cas de doute). Taille unique (ex. iPhone Air) :
     modèle certain.
   - Le modèle s’affiche **sur le téléphone du client** dans tous les cas, même hors connexion ou
     avec un QR expiré : il peut montrer son écran au vendeur.
3. **Affichage chez le vendeur** : la page envoie le résultat avec le jeton
   (`submit_model_lookup`, seule fonction ouverte sans compte avec la reconnaissance de
   boutique et l’activation) ; l’écran du vendeur le relit toutes les 1,5 s et l’affiche
   aussitôt, avec « Voir les vitres pour ce modèle » (Recherche pré-remplie). Pendant le choix
   d’un iPhone, le vendeur voit déjà les modèles possibles et peut chercher directement.
4. **Sécurité** : la page ne lit rien (aucune lecture de la table sans compte, réponse sans
   information sur la boutique, même erreur pour un jeton inventé ou expiré) ; un jeton confirmé
   ne peut plus être réécrit ; 10 envois au plus par jeton ; textes nettoyés et tronqués côté
   serveur. La page n’a aucune ressource externe, une CSP stricte (scripts et styles autorisés
   par empreinte, connexion au seul serveur Supabase), pas d’indexation, pas de référent.
   Elle contient l’URL Supabase et la clé **publique** — comme l’application — injectées à la
   construction, jamais écrites dans le dépôt ; une clé secrète est refusée.
5. **Hébergement : Expo Hosting**, compris dans le compte Expo existant (offre gratuite, aucun
   abonnement). Supabase ne peut pas servir de page HTML (réponses forcées en texte brut).
   Adresse par défaut : `https://glasshub-pro.expo.app` (modifiable par
   `EXPO_PUBLIC_MODEL_PAGE_URL` au moment du build si ce nom est pris).
6. **QR imprimé** : l’adresse seule (sans jeton) fonctionne aussi : le modèle s’affiche
   uniquement sur le téléphone du client.

## Conséquences

- Migration `20261205100000_modele_client_qr.sql` (table `model_lookups` + 2 fonctions, aucune
  donnée existante modifiée) ; tests pgTAP 09 (18 contrôles) ; Jest (détection) ; e2e
  `e2e/modele-client.cjs` (13 étapes : Samsung, iPhone, Android inconnu, QR expiré, QR imprimé,
  ordinateur, sécurité).
- Migration appliquée sur le serveur SNOWOLF le 07/12/2026 : aucune donnée existante modifiée
  (empreinte du stock et nombre de mouvements identiques avant et après) ; droits vérifiés
  (lecture refusée sans compte, seule `submit_model_lookup` ajoutée aux fonctions ouvertes) ;
  essai complet QR → envoi → lecture par la boutique exécuté puis annulé (rien conservé).
- Les demandes de plus d’un jour sont effacées (elles ne contiennent qu’un nom de modèle).
- L’écran vendeur demande un nouveau build ; la page web se met en ligne une fois
  (`docs/page-modele.md`), sans build.
- Limites : la liste des iPhone dépend de la taille d’écran (le zoom d’affichage peut la fausser :
  le client choisit alors « Mon modèle n’est pas dans la liste ») ; les codes Android inconnus de
  la table demandent une saisie.
