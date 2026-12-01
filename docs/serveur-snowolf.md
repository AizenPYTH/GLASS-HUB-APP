# Serveur en ligne SNOWOLF (projet Supabase de test) — mise en place depuis Windows

Projet Supabase : **SNOWOLF** (réactivé avec votre accord ; base, comptes et clés **séparés** de tout
autre projet de l’organisation, qui ne sont jamais modifiés).

`<REF_DU_PROJET_SNOWOLF>` : identifiant du projet, visible dans l’adresse du tableau de bord Supabase
(`supabase.com/dashboard/project/<identifiant>`). Il n’est volontairement pas écrit dans ce dépôt public.

État vérifié avant installation (lecture seule) : projet vide — aucun compte, aucun fichier, aucune
migration, aucune table — et Postgres 17.6, identique à la base locale.

**Gagner du temps** : l’étape 6 (compilation, environ 20 min chez EAS puis traitement Apple) ne
dépend que de l’adresse et de la clé publique, déjà connues. Elle peut être lancée **en premier**,
pendant que les étapes 1 à 5 sont faites.

Pourquoi ces étapes se font depuis votre PC : les migrations doivent être appliquées à l’identique
depuis le dépôt (outil officiel `supabase db push`), et le catalogue fournisseur (1,7 Mo, confidentiel)
se trouve sur votre PC. Rien de tout cela ne passe par le dépôt public.

## 1. Relier le dépôt au projet en ligne (une fois)

```powershell
git pull
```

```powershell
npx supabase login
```

```powershell
npx supabase link --project-ref <REF_DU_PROJET_SNOWOLF>
```

Le mot de passe demandé est celui de la base du projet SNOWOLF. S’il est inconnu : tableau de bord
Supabase → projet SNOWOLF → Project Settings → Database → **Reset database password**.

## 2. Installer la base (9 migrations)

Aperçu sans rien modifier :

```powershell
npx supabase db push --dry-run
```

Puis application :

```powershell
npx supabase db push
```

## 3. Appliquer les réglages d’authentification du dépôt

Inscriptions fermées (accès sur invitation uniquement), mots de passe de 10 caractères avec
majuscules, minuscules et chiffres, changement de mot de passe sécurisé, modèles d’e-mails en
français. La commande affiche le détail des changements et demande confirmation :

```powershell
npx supabase config push
```

## 4. Charger le catalogue fournisseur

Si le fichier `.data/catalog/import.sql` n’existe pas encore sur votre PC :

```powershell
npm run catalog:import -- "C:\chemin\vers\catalogue-fournisseur.xlsx"
```

Adresse de connexion : tableau de bord → projet SNOWOLF → bouton **Connect** → **Session pooler**
(compatible IPv4) → copier l’adresse en remplaçant `[YOUR-PASSWORD]` par le mot de passe de la base.
Docker Desktop doit être démarré :

```powershell
$env:SUPABASE_DB_URL = Read-Host "Adresse de connexion (Session pooler)"; npm run catalog:load
```

```powershell
Remove-Item Env:SUPABASE_DB_URL
```

Le chargement est refusé si la base visée n’a pas le schéma GlassHub (protection contre une erreur
de projet) ou si le catalogue y est déjà chargé.

## 5. Créer les comptes

Tableau de bord → projet SNOWOLF → **Authentication** → **Users** → **Add user** → **Create new
user**, avec « Auto Confirm User » coché :

1. votre compte d’administration SNOWOLF (votre adresse e-mail, mot de passe d’au moins 10
   caractères avec majuscules, minuscules et chiffres) ;
2. un compte « propriétaire » pour la boutique d’essai (une autre adresse e-mail à vous).

Ensuite, donnez à Claude les deux adresses : il attribue les rôles (administrateur SNOWOLF,
propriétaire) et crée la boutique d’essai avec le présentoir GH-001, **sans stock** (le stock initial
se saisit dans l’application, écran SNOWOLF → Présentoirs, ce qui permet de tester ce parcours).

## 6. Relier TestFlight au serveur et compiler

Valeurs **publiques** uniquement (jamais la clé secrète) ; la clé publique est fournie par Claude
ou dans le tableau de bord → Project Settings → API Keys → *Publishable key* :

```powershell
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value "https://<REF_DU_PROJET_SNOWOLF>.supabase.co" --visibility plaintext
```

```powershell
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "<clé publique>" --visibility plaintext
```

```powershell
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

Le contrôle de compilation refuse le build si l’adresse n’est pas en https ou si une clé secrète a
été fournie par erreur.

## Limites de ce serveur de test

- Aucun e-mail n’est envoyé (pas de service SMTP) : les comptes se créent depuis le tableau de bord.
- Coût : projet actif facturé selon la formule de l’organisation (estimation ≈ 10 $/mois de calcul,
  à confirmer dans Billing). Pour l’arrêter : tableau de bord → projet SNOWOLF → Pause project.
