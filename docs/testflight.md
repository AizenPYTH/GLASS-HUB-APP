# Première version TestFlight — depuis un PC Windows

Objectif : compiler GlassHub Pro dans le cloud (EAS Build) et l’envoyer dans App Store Connect pour
**TestFlight (testeurs internes)**. Rien n’est publié sur l’App Store public : aucune demande de
vérification (« Soumettre pour vérification ») ne doit être faite.

## Ce qui a été vérifié dans le dépôt

| Élément | État |
|---|---|
| Fiche App Store Connect `com.snowolf.glasshubpro` | Accessible par les clés App Store Connect du compte Expo connecté (aucun build encore) |
| Bundle ID dans `app.json` | `com.snowolf.glasshubpro` (inchangé) |
| Projet iOS généré (`expo prebuild`) | Sans erreur ; iPhone uniquement ; iOS 16.4 minimum ; version 1.0.0 (depuis la préparation App Store) |
| Chiffrement | Standard uniquement (`ITSAppUsesNonExemptEncryption = NO`) : pas de démarche d’export |
| Autorisations | Caméra (scan du QR, texte en français) ; plus de déclaration Face ID (non utilisée) ; l’accès au réseau local du module de développement est retiré des builds de production |
| Manifeste de confidentialité | Généré (`PrivacyInfo.xcprivacy`) : usages d’API justifiés, aucun suivi publicitaire |
| Langue | Application déclarée en français (menus système en français) |
| Icône | 1024 × 1024, sans transparence |
| Versions des dépendances | Les 24 modules suivis par le SDK Expo 58 sont aux versions attendues |
| Code | TypeScript, ESLint, 55 tests unitaires, export du bundle iOS de production : OK |
| Compilation native iOS | **Non exécutée ici** (elle a lieu sur EAS) |

## Le serveur : à savoir avant de compiler

Un build TestFlight **embarque définitivement** l’adresse du serveur. Un contrôle exécuté sur EAS
(`scripts/build/check-build-env.cjs`) bloque le profil `production` tant qu’aucun serveur https
n’est configuré, et refuse toujours une clé secrète. Serveur en ligne : projet SNOWOLF, mis en place
selon [serveur-snowolf.md](serveur-snowolf.md).

| Profil EAS | Usage | Résultat dans TestFlight |
|---|---|---|
| `testflight-sans-serveur` | Valider toute la chaîne **maintenant** : signature, envoi, traitement Apple, installation | L’application s’ouvre sur l’écran « Configuration requise » : elle n’est pas utilisable |
| `production` | Version utilisable, quand un serveur https existera | Application complète |

## Étapes (PowerShell, dans le dossier du projet)

Coût : la compilation EAS est gratuite dans la limite du quota mensuel de l’offre gratuite
d’Expo — vérifiez sur expo.dev (Billing) qu’aucun forfait payant n’est activé. TestFlight est
gratuit.

1. Mettre à jour la branche :

```powershell
git pull
```

2. Se connecter à Expo :

```powershell
npx eas-cli@latest login
```

3. Créer le projet EAS (ajoute `owner` et `extra.eas.projectId` à `app.json`, valeurs non secrètes) :

```powershell
npx eas-cli@latest init
```

```powershell
git add app.json
```

```powershell
git commit -m "chore(eas): lie le projet à EAS"
```

```powershell
git push
```

4. Compiler puis envoyer vers App Store Connect (validation de la chaîne, sans serveur) :

```powershell
npx eas-cli@latest build --platform ios --profile testflight-sans-serveur --auto-submit-with-profile production
```

Pendant la commande : connectez-vous au compte Apple Developer (double authentification),
acceptez la création du **certificat de distribution** et du **profil de provisionnement App
Store**, puis, pour l’envoi, choisissez l’app « GlassHub Pro » existante dans App Store Connect.

5. Version **utilisable**, reliée au serveur SNOWOLF (clé **publique** uniquement ; détail dans
   [serveur-snowolf.md](serveur-snowolf.md)) :

```powershell
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value "https://<projet>.supabase.co" --visibility plaintext
```

```powershell
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "<clé publique>" --visibility plaintext
```

```powershell
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

## Dans App Store Connect (TestFlight interne uniquement)

1. Attendre la fin du traitement du build par Apple (de quelques minutes à une heure).
2. Onglet **TestFlight** → **Tests internes** → créer un groupe → ajouter les testeurs (membres de
   l’équipe App Store Connect).
3. Les testeurs installent l’app **TestFlight** sur leur iPhone et acceptent l’invitation.
4. Ne pas utiliser « Tests externes » (vérification Apple requise) ni « Soumettre pour
   vérification » (publication App Store).

## Après ce premier build

Une fois le projet relié à EAS (étape 3), le dépôt GitHub connecté au projet (expo.dev → projet →
Settings → GitHub) et les certificats créés (étape 4), les compilations suivantes peuvent être
lancées depuis l’intégration Expo, avec votre accord pour chacune.

## Quand le quota gratuit d’EAS Build est épuisé

Le plan gratuit d’Expo limite le nombre de builds par mois ; le compteur repart le 1er du mois.
Sans attendre ni payer, le workflow **« Build iOS (TestFlight) »**
(`.github/workflows/ios-testflight.yml`) compile l’app sur un Mac de GitHub avec
`eas build --local`, ce qui ne compte pas dans le quota EAS Build, puis l’envoie sur TestFlight
avec `eas submit`. Les Mac de GitHub sont gratuits pour un dépôt public.

1. expo.dev → Account settings → **Access tokens** → créer un jeton.
2. GitHub → dépôt → Settings → Secrets and variables → Actions → **New repository secret** :
   nom `EXPO_TOKEN`, valeur = le jeton.
3. GitHub → onglet **Actions** → « Build iOS (TestFlight) » → **Run workflow**. Compter 20 à
   40 minutes ; le build apparaît ensuite dans TestFlight.

Le workflow ne démarre jamais tout seul. Les variables de l’environnement EAS « production »
doivent être en visibilité « Plain text » ou « Sensitive » : la visibilité « Secret » n’est pas
lue par les builds locaux. Le contrôle `eas-build-pre-install` refuse le build si elles
manquent. Le dépôt étant public, le journal complet n’est pas affiché : seule la fin s’affiche,
en cas d’échec. Le fichier .ipa n’est jamais publié.

## Mises à jour sans build (EAS Update)

À partir du build qui contient `expo-updates`, les changements de JavaScript (écrans, textes,
logique, images) partent sur les iPhone sans nouveau build ni passage par TestFlight :

- **Publier :** GitHub → onglet **Actions** → **« Mise à jour iOS (sans build) »** → **Run
  workflow**, avec une phrase qui dit ce qui change. Le workflow utilise le secret `EXPO_TOKEN`.
- **Sur les iPhone :** l'app télécharge la mise à jour au lancement et l'installe au lancement
  suivant. Si l'app est restée ouverte, elle vérifie aussi au retour au premier plan, au plus
  toutes les 30 minutes, puis affiche « Mise à jour prête » avec un bouton **Redémarrer**. Le bas
  de l'écran **Compte** affiche la version et, le cas échéant, la date de la mise à jour reçue.
- **Ce qui demande quand même un build :** un module natif ajouté ou mis à jour, un réglage iOS
  dans `app.json` (permissions, icône, écran de lancement…), une montée de version d'Expo.

Garde-fous :

- La politique `runtimeVersion` est `appVersion` : une mise à jour publiée pour la version 1.0.0
  n'atteint que les apps 1.0.0.
- `scripts/build/native-fingerprint.json` mémorise l'empreinte du code natif iOS de la version.
  `npm run native:check` vérifie que cette empreinte n'a pas changé ; il tourne avant chaque build
  et avant chaque mise à jour. S'il échoue, augmentez `expo.version` dans `app.json` (ex. 1.0.1),
  lancez `npm run native:record`, puis faites un nouveau build.
- Avant de publier, le workflow refuse aussi un environnement EAS « production » sans URL ou sans
  clé publique du serveur. Sans ce contrôle, toutes les apps afficheraient « Configuration requise ».
- Les canaux : `production` pour le profil production, `preview`, `development` et
  `sans-serveur` pour les autres profils. Seul le canal `production` est publié par le workflow.
