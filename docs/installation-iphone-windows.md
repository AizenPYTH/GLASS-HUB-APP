# Premier essai de GlassHub Pro sur iPhone — depuis un PC Windows

Cette procédure ne suppose **aucun Mac** : l'application iOS est compilée dans le cloud par EAS
(Expo Application Services), puis installée directement sur l'iPhone. Le PC Windows sert de serveur
d'essai (base Supabase locale + serveur de l'application) sur votre réseau Wi-Fi.

Ce n'est **pas** une mise en production : aucun projet Supabase distant, aucune publication sur
l'App Store, aucune donnée réelle de client.

> Statut : ces étapes s'appuient sur la configuration du dépôt (profils `eas.json`, identifiant
> `com.snowolf.glasshubpro`) et sur des contrôles faits sur la pile locale. Elles n'ont **pas encore
> été exécutées de bout en bout** sur un PC Windows et un iPhone réels (impossible dans
> l'environnement de développement). Les points incertains sont signalés « à vérifier ».

## 0. Ce qu'il faut

| Élément | Remarque |
|---|---|
| PC Windows 10 ou 11 (64 bits), 16 Go de mémoire conseillés | Virtualisation activée dans le BIOS (nécessaire à Docker) |
| iPhone sous iOS 16 ou plus récent | Même réseau Wi-Fi que le PC |
| Compte Apple Developer (Organisation) | Votre identifiant Apple doit avoir le rôle *Admin* (ou *Account Holder*) pour qu'EAS crée les certificats |
| Compte Expo (gratuit) | Créé sur expo.dev ; l'offre gratuite d'EAS comporte un **quota mensuel** de compilations et une file d'attente : vérifiez-le sur expo.dev avant de lancer |
| Docker Desktop | Gratuit pour les petites entreprises (moins de 250 salariés **et** moins de 10 M$ de chiffre d'affaires) ; sinon une licence payante est exigée — à vérifier avant installation |
| Git et Node.js 22 LTS (ou plus récent) | La CI du projet utilise Node 22 |

Aucune de ces étapes n'engage de coût si les quotas gratuits et la condition de licence Docker sont
respectés.

## 1. Préparer le PC (une seule fois)

Dans **PowerShell** :

```powershell
winget install --id Git.Git -e
```

```powershell
winget install --id OpenJS.NodeJS.LTS -e
```

```powershell
winget install --id Docker.DockerDesktop -e
```

Redémarrez le PC, ouvrez **Docker Desktop** et attendez « Engine running ». Vérifiez :

```powershell
node -v
```

```powershell
docker info --format "{{.ServerVersion}}"
```

## 2. Récupérer le projet

```powershell
git clone https://github.com/AizenPYTH/GLASS-HUB-APP.git
```

```powershell
cd GLASS-HUB-APP
```

```powershell
git checkout claude/eloquent-planck-4lxarp
```

```powershell
npm ci
```

## 3. Base de données locale, catalogue et comptes d'essai

Démarrez la base locale (le premier démarrage télécharge les images Docker, plusieurs minutes) :

```powershell
npm run db:start
```

Préparez puis chargez le catalogue. Le fichier Excel fournisseur reste sur votre PC (dossier
`.data/`, jamais publié) ; remplacez le chemin par le vôtre :

```powershell
npm run catalog:import -- "C:\chemin\vers\catalogue-fournisseur.xlsx"
```

```powershell
npm run catalog:load
```

Affichez les clés **locales** (elles ne servent qu'à cette base locale ; ne les publiez jamais) :

```powershell
npx supabase status -o env
```

Notez `PUBLISHABLE_KEY` (clé publique) et `SECRET_KEY` (clé secrète locale). Créez les comptes
d'essai : la commande vous demande de saisir un mot de passe de votre choix (10 caractères minimum,
avec majuscules, minuscules et chiffres) puis la clé secrète locale ; rien n'est écrit dans la
commande ni dans l'historique PowerShell :

```powershell
$env:DEMO_PASSWORD = Read-Host "Mot de passe d'essai"; $env:SUPABASE_URL = "http://127.0.0.1:54321"; $env:SUPABASE_SECRET_KEY = Read-Host "Clé secrète locale (SECRET_KEY)"; npx tsx scripts/dev/create-demo-data.ts
```

Effacez ensuite la clé secrète de la session PowerShell :

```powershell
Remove-Item Env:SUPABASE_SECRET_KEY
```

Comptes créés (tous fictifs, même mot de passe) : `proprietaire@glasshub.test`,
`responsable@glasshub.test`, `employe@glasshub.test`, `snowolf.admin@glasshub.test`.

## 4. Ouvrir le PC à l'iPhone sur le Wi-Fi

1. Adresse IP du PC : lancez `ipconfig` et notez l'« Adresse IPv4 » de la carte Wi-Fi
   (exemple : `192.168.1.20`).
2. Réseau Wi-Fi en profil **Privé** : Paramètres → Réseau et Internet → Wi-Fi → votre réseau →
   Type de profil réseau : Privé.
3. Autorisez les deux ports d'essai, **uniquement sur les réseaux privés**, dans un PowerShell ouvert
   en tant qu'administrateur :

```powershell
New-NetFirewallRule -DisplayName "GlassHub essai iPhone" -Direction Inbound -Protocol TCP -LocalPort 8081,54321 -Action Allow -Profile Private
```

4. Créez à la racine du projet un fichier `.env.local` (il est ignoré par Git) contenant :

```text
EXPO_PUBLIC_SUPABASE_URL=http://192.168.1.20:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<PUBLISHABLE_KEY affichée à l'étape 3>
```

N'y mettez **jamais** la clé secrète : l'application refuse de démarrer si elle en détecte une.

5. Depuis Safari sur l'iPhone, ouvrez `http://192.168.1.20:54321/auth/v1/health` : une réponse
   JSON doit s'afficher. Sinon, revoyez le profil réseau et la règle de pare-feu.

## 5. Compiler l'application iOS dans le cloud (EAS)

```powershell
npx eas-cli@latest login
```

Liez le projet à votre compte Expo (ajoute `owner` et `extra.eas.projectId` dans `app.json` ; ces
valeurs ne sont pas secrètes, vous pouvez les commiter) :

```powershell
npx eas-cli@latest init
```

Enregistrez l'iPhone auprès d'Apple (choisissez « Website », puis ouvrez le lien ou le QR code
**sur l'iPhone avec Safari** et installez le profil proposé dans Réglages → Profil téléchargé) :

```powershell
npx eas-cli@latest device:create
```

Lancez la compilation de développement (EAS demande de se connecter au compte Apple Developer,
avec la double authentification, puis crée les certificats et le profil d'installation) :

```powershell
npx eas-cli@latest build --profile development --platform ios
```

Comptez de quinze minutes à plus d'une heure selon la file d'attente de l'offre gratuite.

> À vérifier au premier essai : l'identifiant `com.snowolf.glasshubpro` doit être disponible pour
> votre équipe Apple (sinon, choisissez-en un autre dans `app.json`).

## 6. Installer l'application sur l'iPhone

1. À la fin de la compilation, ouvrez le lien (ou le QR code) affiché, **sur l'iPhone avec Safari**,
   puis touchez « Installer ».
2. Activez le **mode développeur** (iOS 16 et plus) : Réglages → Confidentialité et sécurité → Mode
   développeur → activer, redémarrez l'iPhone, puis confirmez « Activer ».
3. Sur le PC, démarrez le serveur de l'application :

```powershell
npx expo start --dev-client
```

4. Ouvrez « GlassHub Pro » sur l'iPhone et choisissez le serveur proposé, ou scannez avec l'appareil
   photo le QR code affiché dans le terminal. Si rien n'apparaît, ouvrez `http://192.168.1.20:8081/status`
   dans Safari (réponse attendue : `packager-status:running`).

> À vérifier au premier essai : iOS autorise en principe les connexions `http` vers le réseau local
> pour une compilation de développement. Si la connexion échoue à l'écran de connexion (« Connexion
> impossible »), le plus simple est d'attendre un projet Supabase de test en `https` (après
> régularisation de la facturation) ; un tunnel `https` temporaire est une alternative, à décider.

## 7. Parcours d'essai au comptoir

| Profil | À vérifier |
|---|---|
| Propriétaire | Connexion, accueil, recherche d'un modèle, fiche référence, vente (vibration + message), plan du présentoir, commande, équipe |
| Employé | Vente possible ; ni commandes, ni équipe, ni administration |
| SNOWOLF | Administration : présentoir GH-001 → QR code affiché à l'écran |
| Tous | Scan du QR GH-001 avec l'écran « Scanner » (autorisation caméra), retour depuis l'arrière-plan, VoiceOver sur l'accueil et le plan, déconnexion |

Pour scanner un QR code, affichez-le sur le PC : ouvrez `http://localhost:8081` dans un navigateur,
connectez-vous avec `snowolf.admin@glasshub.test`, puis Administration → Présentoirs → GH-001.

Test de déconnexion de tous les appareils : connectez le même compte sur l'iPhone et sur le
navigateur du PC, puis utilisez Compte → « Déconnecter tous mes appareils » sur l'un des deux :
l'autre est déconnecté dès sa prochaine action.

## 8. Après l'essai

```powershell
npx supabase stop
```

Dans un PowerShell administrateur, retirez la règle de pare-feu :

```powershell
Remove-NetFirewallRule -DisplayName "GlassHub essai iPhone"
```
