# Page web « Votre modèle » — mise en ligne

Page ouverte par le client quand il scanne le QR « Modèle du client » (ADR 0020). Elle se met en
ligne **une fois**, depuis Windows, dans le dossier du projet, avec le compte Expo déjà utilisé
pour les builds (offre gratuite d’Expo Hosting, aucun abonnement).

## 1. Construire la page

Le fichier `.env.local` doit contenir l’URL du serveur SNOWOLF et la clé **publique** (les mêmes
valeurs que pour l’application). S’il n’existe pas, le récupérer depuis les variables du build EAS
(il reste sur l’ordinateur, jamais dans git) :

```bash
npx eas-cli@latest env:pull --environment production
```

Puis :

```bash
npm run site:modele
```

Le dossier `dist-modele/` est créé (ignoré par git : il contient la clé publique).

## 2. La mettre en ligne

```bash
npx eas-cli@latest deploy --prod --export-dir dist-modele
```

À la première mise en ligne, EAS demande un **nom de sous-domaine** : choisir `glasshub-pro`.
La page est alors à l’adresse `https://glasshub-pro.expo.app`.

Si ce nom est déjà pris, en choisir un autre et l’indiquer à l’application avant le build :
ajouter `EXPO_PUBLIC_MODEL_PAGE_URL=https://<nom>.expo.app` dans les variables d’environnement
EAS du profil `production`.

## 3. Vérifier

Ouvrir `https://glasshub-pro.expo.app` sur un téléphone : le modèle doit s’afficher avec
« Montrez cet écran au vendeur ». Dans l’application : Recherche → icône QR → scanner le code
avec un autre téléphone → le modèle apparaît sur les deux écrans.

À refaire seulement si la page change ou si le serveur Supabase change d’adresse.

## Si la page reste sur « Recherche du modèle… »

Une page construite avec une version antérieure au 8 décembre 2026 sous Windows ne fonctionne
pas : git y extrait les fichiers avec des fins de ligne Windows (CRLF), le navigateur les
convertit avant de vérifier l’empreinte du script inscrite dans la politique de sécurité, et
l’empreinte ne correspond plus. Script et style sont alors bloqués : la page reste sur
« Recherche du modèle… », sans mise en forme, et rien n’est envoyé au vendeur. La construction
convertit désormais les fins de ligne. Récupérer la dernière version du projet, puis refaire les
étapes 1 et 2 (`npm run site:modele`, puis le déploiement).
