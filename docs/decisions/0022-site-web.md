# 0022 — Site web (même application, mise en page « site »)

- **Statut** : accepté (08/12/2026) — prolonge l'ADR 0021 (Atelier)
- **Besoin** : utiliser GlassHub Pro depuis un ordinateur (navigateur), avec une mise en page de
  site, sans rien changer aux fonctionnalités de l'application iPhone.

## Décisions

1. **Une seule base de code** : le site est l'export web d'Expo (react-native-web, application
   monopage, `web.output: "single"`). Routes, droits, requêtes, règles de stock, libellés et
   `testID` sont ceux de l'application ; l'application iPhone n'est pas modifiée.
2. **Points de rupture** (`useWebLayout`, `src/ui/theme/layout.ts`), sur le web uniquement :
   - ≤ 860 px : comme sur iPhone (barre d'onglets en bas, marges 16) ;
   - ≥ 861 px : barre latérale fixe de 248 px (mêmes 6 sections, même ordre, badge du panier,
     carte « Nom · code du présentoir »), contenu centré (1500 px max, marges 44), titres 40 px ;
     l'espace SNOWOLF garde sa propre barre (violette) ;
   - ≥ 1241 px : Présentoir et Recherche en deux colonnes (panneau de case / carte QR de 360 px à
     droite) ; en dessous, le panneau passe sous le plan.
     L'arbre de navigation est identique à toutes les largeurs (la pile est conservée quand on
     redimensionne la fenêtre).
3. **Écrans** : Connexion en 50/50 (Ardoise « Bienvenue » à gauche, formulaires de 400 px à
   droite) ; Accueil et Commandes en colonnes ; Historique et écrans secondaires centrés à 900 px,
   Compte et réglages à 640 px ; « Modèle du client » en boîte de dialogue de 440 px depuis la
   Recherche (même contenu, même relecture du serveur) ; feuilles du bas centrées à 520 px.
4. **Clavier et souris** : focus visible partout (liseré 2 px + halo), flèches entre les cases du
   plan, Entrée / Espace pour choisir, Échap pour désélectionner ; dialogue QR avec focus piégé,
   Échap et retour du focus ; survol (+4 %, case plus lumineuse) seulement sur les appareils à
   souris. Styles globaux dans `public/index.html` (modèle HTML du site).
5. **Animations** : les mêmes ; reflet de l'Ardoise en pause quand l'onglet du navigateur est
   masqué ; « Réduire les animations » du système respecté comme sur iPhone.
6. **Session** : `expo-secure-store` n'existe pas dans un navigateur ; le repli existant
   (`localStorage`, `src/lib/supabase/secure-storage.ts`) est conservé, sans nouveau parcours.
   Conséquence : un script injecté dans la page pourrait lire le jeton. Atténuations : politique
   CSP stricte (`script-src 'self'`, connexions limitées à Supabase), aucun script tiers, aucune
   donnée saisie affichée comme HTML. La mention « session conservée dans le trousseau » devient
   « … dans ce navigateur » sur le site. À revoir avant d'ouvrir le site à d'autres boutiques
   (cookie `HttpOnly` via un serveur intermédiaire).
7. **Hébergement** : Vercel, `npm run site:web` (contrôle des variables publiques comme pour un
   build App Store, export, préchargement des polices) et `vercel.json` (réécriture vers
   `index.html`, en-têtes de sécurité, cache long des fichiers à empreinte, `noindex`).

## Conséquences

- Toute évolution d'écran se fait une fois et vaut pour l'iPhone et le site ; les tests de
  parcours existants (mobile) restent la référence, complétés par un parcours au clavier seul.
- Le site n'est qu'un client de plus du même serveur : la sécurité repose toujours sur les règles
  RLS, jamais sur l'interface.
