# 0001 — Supabase comme backend, sans serveur intermédiaire

- **Statut** : accepté (30/11/2026)
- **Contexte** : données relationnelles (stock, commandes, compatibilités), isolation stricte entre
  boutiques, permissions côté serveur, authentification avec invitations, hébergement européen.
- **Décision** : Supabase (PostgreSQL + Auth). Toute la logique sensible est en SQL versionné
  (migrations) : RLS, fonctions `SECURITY DEFINER`, contraintes et triggers.
- **Conséquences** : pas de serveur à maintenir ; portabilité (PostgreSQL standard) ; chaque règle de
  sécurité est testée en pgTAP. Les besoins futurs nécessitant une clé serveur (envoi d’e-mails
  d’invitation) passeront par des Edge Functions.
- **Projet** : SNOWOLF (voir [../supabase.md](../supabase.md)). En attendant sa réactivation,
  développement sur une pile locale identique.
