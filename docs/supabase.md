# Supabase — choix du projet, environnement local et mise en ligne

## Choix du projet (30/11/2026)

- Les projets **actifs** de l’organisation sont utilisés en production par d’autres applications : ils
  ont été **exclus** (l’authentification est commune à tout un projet : partager un projet aurait mélangé
  les comptes, les modèles d’e-mails et des tables de même nom). Ils n’ont pas été modifiés.
- **Projet cible retenu : « SNOWOLF »** (nom de la société, actuellement en pause).
- **Blocage** : la réactivation a été refusée par Supabase (facturation de l’organisation à régulariser).
  Conformément à la consigne, aucun projet n’a été réactivé ni créé.
- **Solution provisoire** : développement et tests sur une pile Supabase **locale** (Docker), identique au
  service hébergé. Les migrations sont prêtes à être appliquées telles quelles.

## Mise en ligne sur SNOWOLF (une fois le compte régularisé)

1. Réactiver le projet SNOWOLF depuis le tableau de bord Supabase.
2. **Inspecter son contenu** (schémas, tables, utilisateurs). S’il contient des données, en faire une
   sauvegarde (Database → Backups, ou `pg_dump`) avant toute modification.
3. Lier le dépôt et appliquer les migrations :
   `npx supabase link --project-ref <référence du projet SNOWOLF>` puis `npx supabase db push`.
4. Paramètres Auth (tableau de bord) : inscription désactivée, mots de passe ≥ 10 caractères avec
   majuscules/minuscules/chiffres, protection contre les mots de passe compromis, modèles d’e-mails
   de `supabase/templates`, URL de redirection de l’app.
5. **SMTP professionnel** (l’envoi d’e-mails intégré de Supabase est limité et réservé aux tests).
6. Premier administrateur SNOWOLF (SQL, éditeur Supabase) :
   `insert into public.platform_admins (user_id, role) select id, 'admin' from auth.users where email = '<adresse>';`
7. Importer le catalogue (voir [catalogue.md](catalogue.md)).
8. Renseigner `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dans les variables
   d’environnement EAS (jamais dans le dépôt).

## Développement local

```bash
npm run db:start
```

```bash
npm run db:reset
```

```bash
npm run db:test
```

Données de démonstration fictives (local uniquement) : `scripts/dev/create-demo-data.ts`.

## Sauvegardes

- Plan Pro : sauvegardes quotidiennes automatiques du projet hébergé.
- Recommandé : export régulier externe (`pg_dump`) vers un stockage privé, et restauration testée.
