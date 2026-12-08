# Site web (Vercel)

Le site est la même application que sur iPhone, avec une mise en page adaptée aux grands écrans
(ADR 0022). Rien n'est publié automatiquement : la mise en ligne se fait depuis votre compte
Vercel.

## 1. Essayer sur votre ordinateur

```bash
npm run web
```

Ouvrez l'adresse affichée (http://localhost:8081) et agrandissez la fenêtre : au-delà de 860 px de
large, la barre latérale remplace la barre d'onglets.

## 2. Mettre en ligne sur Vercel

1. Sur vercel.com : **Add New… › Project**, importez le dépôt GitHub, branche
   `claude/eloquent-planck-4lxarp` (ou la branche principale une fois fusionnée).
2. **Framework Preset** : « Other ». Ne changez rien d'autre : `vercel.json` fournit la commande
   de construction (`npm run site:web`) et le dossier publié (`dist`).
3. **Environment Variables** (Production et Preview) — les mêmes valeurs que pour l'application :
   - `EXPO_PUBLIC_SUPABASE_URL` : `https://<votre-projet>.supabase.co`, sans `/rest/v1` à la fin (l’adresse « REST » du tableau de bord est corrigée automatiquement, mais un avertissement s’affiche au build)
   - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` : la clé **publique** (« publishable key » du tableau de bord Supabase)

   Jamais la clé secrète : la construction s'arrête si une clé secrète, une adresse en `http` ou
   une adresse du réseau local est fournie.

4. **Deploy**. L'adresse obtenue (ex. `glasshub-pro.vercel.app`) s'ouvre sur l'écran de connexion.

> L'offre gratuite « Hobby » de Vercel est réservée à un usage **non commercial**. Pour un outil
> utilisé par des boutiques, prévoyez l'offre « Pro » (payante) : décision du propriétaire du
> compte.

## 3. Ce que fait la construction

- contrôle des variables `EXPO_PUBLIC_*` ;
- `expo export -p web` dans `dist/` (jamais versionné) ;
- préchargement des polices principales.

`vercel.json` ajoute : retour vers `index.html` pour toutes les adresses de l'application,
politique de sécurité du contenu (scripts du site uniquement, connexions limitées à
`*.supabase.co`), interdiction d'affichage dans un cadre, pas d'indexation par les moteurs de
recherche, cache long pour les fichiers à empreinte.

## 4. À vérifier avant d'ouvrir le site aux boutiques

- **Session** : dans un navigateur, la session est gardée dans le stockage local du navigateur
  (pas de trousseau). Utiliser le site sur un ordinateur de la boutique, et « Se déconnecter » sur
  un poste partagé. Voir ADR 0022, point 6.
- Chrome, Safari et Firefox récents ; Safari iPhone et Chrome Android (la barre d'onglets du bas
  revient sous 860 px).
- Deux navigateurs ouverts sur la même boutique : une vente sur l'un apparaît sur l'autre.
