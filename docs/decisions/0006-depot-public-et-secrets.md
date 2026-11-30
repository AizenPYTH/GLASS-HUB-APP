# 0006 — Dépôt public : protection des secrets et des données

- **Statut** : accepté (30/11/2026, dépôt maintenu public à la demande de SNOWOLF)
- **Décisions** :
  1. Seules des valeurs publiques sont lues par l’app (`EXPO_PUBLIC_*` : URL et clé publique
     Supabase). Un garde-fou refuse une clé secrète configurée par erreur.
  2. `.gitignore` exclut : fichiers `.env*` (sauf `.env.example`), clés et certificats
     (`*.p8`, `*.p12`, `*.key`, `*.pem`…), données fournisseur (`*.xlsx`, `.data/`), sauvegardes.
  3. Analyse **gitleaks** de tout l’historique à chaque envoi (CI) ; analyse locale avant chaque push.
  4. Les variables de production sont stockées dans les variables d’environnement EAS / Supabase,
     jamais dans le dépôt.
  5. Les données de démonstration sont fictives (`@glasshub.test`) et le script qui les crée refuse
     de s’exécuter ailleurs qu’en local.
  6. Aucune information sur d’autres projets de l’organisation (noms de tables, failles) n’est publiée.
