# 0002 — Administration SNOWOLF intégrée à l’application

- **Statut** : accepté (30/11/2026, demande de SNOWOLF)
- **Décision** : pas de console web séparée. Un espace « Administration SNOWOLF » est intégré à
  l’application, visible uniquement des membres de `platform_admins`.
- **Sécurité** : la visibilité de l’écran n’est qu’un confort. Chaque fonction d’administration
  (`admin_*`) vérifie côté serveur que l’appelant est administrateur SNOWOLF (testé).
  Rôle `support` = lecture seule.
- **Conséquences** : un seul produit à maintenir. Les tâches lourdes (impression d’étiquettes QR,
  import de fichiers Excel) restent possibles via des scripts ou un futur écran dédié.
