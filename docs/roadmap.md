# Feuille de route

| Phase | Contenu | État |
|---|---|---|
| 0 · Fondations | Structure, Expo SDK 58, TS strict, lint, tests, CI, design system, docs | ✅ |
| 1 · Catalogue | Import fournisseur, anomalies, recherche | ✅ local · validation fournisseur à faire |
| 2 · Comptes & présentoirs | Auth, activation, RLS, scan QR, administration minimale | ✅ local · e-mails et domaine à brancher |
| 3 · Stock | Registre, ventes, mouvements, plan, alertes | ✅ local |
| 3 bis · Robustesse | Corrections F1–F6 de la revue (invitations explicites, anti-doublon, présentoirs, réceptions, droits, concurrence) | ✅ local — [ADR 0008](decisions/0008-corrections-revue-f1-f6.md) |
| 3 ter · Expérience premium | Design system complet, refonte de tous les écrans, retours visuels, états de chargement/erreur | ✅ local (nuit 1) |
| ★ Pilote | TestFlight dans 1 à 3 boutiques | ⏳ après mise en ligne Supabase |
| 4 · Équipe | Écrans d’invitation, rôles, désactivation ✅ · fonction Edge d’envoi d’e-mails ⏳ | 🟡 e-mails à brancher |
| 5 · Commandes | Panier, récapitulatif, réception partielle, traitement SNOWOLF (confirmation, expédition, annulation) | ✅ local |
| 6 · Administration | Revue humaine des compatibilités, prix tracés, QR à l’écran, stock initial tracé ✅ · étiquettes QR imprimables (PDF) ⏳ | 🟡 domaine à fixer |
| 7 · Publication | Demande de suppression de compte ✅ · finitions, Sentry, fiche App Store, compilation native ⏳ | 🟡 |
| 8 · Évolutions | Android, notifications, mode hors-ligne, inventaire guidé, statistiques | ⏳ |

## Prérequis à lever (hors code)

1. **Supabase** : régulariser la facturation de l’organisation, puis réactiver le projet SNOWOLF.
2. **Nom de domaine** pour les liens universels (QR des présentoirs, liens d’activation fiables :
   plusieurs messageries bloquent les liens `glasshub://`).
3. **Service d’envoi d’e-mails** (SMTP professionnel) et adresse d’expédition.
4. **Identifiant d’app Apple** (`com.snowolf.glasshubpro` proposé — définitif après la 1re soumission).
5. **Fournisseur** : réponses aux points bloquants listés dans le rapport local du catalogue.
6. **Prix** : prix d’achat HT et prix de vente conseillé par référence (écran de saisie prêt côté
   SNOWOLF ; aucun prix n’est inventé, « Prix à définir » est affiché tant qu’il manque).
7. **Plan physique du présentoir** : nombre de colonnes et ordre réel des cases (la disposition
   actuelle, 4 colonnes, est marquée « provisoire » en base et se modifie sans changer l’application).
8. **Suppression définitive des comptes de connexion** : l’application anonymise le profil ; la
   suppression du compte d’authentification se fait dans la console Supabase (action irréversible,
   volontairement non automatisée) — à intégrer à une fonction Edge sécurisée si souhaité.

## Branchements préparés côté code (sans service externe engagé)

| Besoin | État du code | Ce qu’il faut fournir |
|---|---|---|
| E-mails d’invitation / d’activation | Invitations enregistrées et sécurisées côté serveur ; modèles d’e-mails français dans `supabase/config.jsonc` ; activation testée avec un lien généré | SMTP + fonction Edge appelant `auth.admin.inviteUserByEmail` (clé secrète côté serveur uniquement) |
| Liens universels | Lecture de `https://<domaine>/d/<jeton>` déjà acceptée par le lecteur de QR ; `displayQrLink(token, domaine)` prêt | Domaine, fichier `apple-app-site-association`, `associatedDomains` dans `app.json` |
| Étiquettes QR imprimables | QR affiché à l’écran pour chaque présentoir (génération locale, sans service) | Domaine définitif avant impression |
