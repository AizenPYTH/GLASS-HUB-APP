# 0007 — Navigation, données et session dans l’application

- **Statut** : accepté (30/11/2026)
- **Navigation** : Expo Router (routes par fichiers, liens profonds natifs pour les QR et les e-mails).
  Accès contrôlé par `Stack.Protected` avec redirections explicites (`redirectTo`) — on ne dépend
  jamais du « premier écran disponible ». Onglets JavaScript (`expo-router` Tabs) stylés par le
  design system ; passage aux onglets natifs iOS envisagé après tests sur appareil.
- **Données** : `@supabase/supabase-js` typé à partir du schéma (`npm run db:types`), TanStack Query
  pour le cache, les rafraîchissements et l’invalidation après chaque action.
- **Session** : trousseau iOS via `expo-secure-store` (entrées liées à l’appareil, découpées en
  fragments car un jeton peut dépasser 2 Ko). Rafraîchissement du jeton uniquement au premier plan.
- **Validation** : `zod` pour les réponses serveur non typées (contexte utilisateur, résumés).
- **Catalogue** : recherche côté serveur (`search_catalog`) pour cette première version ; un cache
  hors-ligne du catalogue est prévu (phase 8).
