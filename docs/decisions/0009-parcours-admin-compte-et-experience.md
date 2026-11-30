# 0009 — Parcours d'administration, de compte et expérience premium (nuit du 30/11/2026)

- **Statut** : accepté (30/11/2026)
- **Migration** : `supabase/migrations/20261201100000_parcours_admin_et_compte.sql`
- **Tests** : `supabase/tests/03_parcours_admin_compte.test.sql` (35 tests pgTAP), sondes
  `e2e/security-probes.cjs` (45), parcours navigateur `e2e/*.cjs`.

## Décisions

| Sujet | Décision | Pourquoi |
|---|---|---|
| Écritures sur le catalogue | Plus **aucune** écriture directe sur `products`, `device_models`, `compatibilities`, `catalog_issues`, même pour un administrateur SNOWOLF : uniquement des fonctions tracées (`admin_set_product_prices`, `admin_review_compatibility`, `admin_resolve_catalog_issue`) | Les données d'origine du fournisseur ne sont jamais modifiées silencieusement ; chaque décision a un auteur, une date et un motif |
| Revue des compatibilités | Décision humaine obligatoire (valider / rejeter / à vérifier) avec motif d'au moins 5 caractères ; remettre « à vérifier » ajoute le motif `manual_review` | Aucune compatibilité n'est validée automatiquement |
| Prix | Saisis uniquement par un administrateur SNOWOLF (0 à 1 000 €) ; « Prix à définir » tant qu'aucun prix n'existe, jamais 0 € ; total de panier « partiel » explicite | Ne jamais présenter une donnée inventée comme réelle |
| Stock initial | `admin_record_initial_stock` : une seule fois, sur un présentoir sans aucun mouvement, en mouvements `initial` du registre ; le script de démonstration l'utilise | Le solde reste toujours la somme du registre (vérifié : 0 écart) |
| Suppression de compte | Demande depuis l'app (`request_account_deletion`) : accès coupés immédiatement, invitations révoquées ; clôture par SNOWOLF = anonymisation du profil. Aucune suppression de données de vente ; la suppression du compte d'authentification reste une action manuelle | Exigence App Store sans casser l'historique des boutiques ni risquer une suppression irréversible automatisée |
| Plan du présentoir | Nombre de colonnes et note lus en base (`display_layouts`) ; la disposition actuelle est marquée « provisoire » | S'adapter au plan physique réel sans nouvelle version de l'app |
| Retour visuel | Chaque action réussie affiche un toast (avec retour haptique et annonce VoiceOver) ; chaque action sensible passe par une feuille de confirmation ; chargements en squelettes ; erreurs avec « Réessayer » | Usage au comptoir : savoir immédiatement si l'action a fonctionné, éviter les erreurs de manipulation |
| Démarrage à froid | La navigation attend la session **et** le contexte (boutiques, rôles) avant d'appliquer les gardes | Un lien profond (fiche, commande) ouvert à froid n'est plus perdu |
| QR codes | Générés localement (`qrcode-generator`, MIT, sans dépendance) ; contenu provisoire `glasshub://d/<jeton>` en attendant un domaine | Aucun service externe ; impression définitive après choix du domaine |

## Conséquences

- Un administrateur SNOWOLF dispose toujours de tous les droits de boutique côté serveur (support) ;
  l'interface réserve toutefois la réception d'une commande aux membres de la boutique concernée.
- Les e-mails d'invitation/activation et les liens universels restent à brancher (voir
  `docs/roadmap.md`, « Branchements préparés côté code »).
