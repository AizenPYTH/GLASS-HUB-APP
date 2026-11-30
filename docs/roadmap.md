# Feuille de route

| Phase | Contenu | État |
|---|---|---|
| 0 · Fondations | Structure, Expo SDK 58, TS strict, lint, tests, CI, design system, docs | ✅ |
| 1 · Catalogue | Import fournisseur, anomalies, recherche | ✅ local · validation fournisseur à faire |
| 2 · Comptes & présentoirs | Auth, activation, RLS, scan QR, administration minimale | ✅ local · e-mails et domaine à brancher |
| 3 · Stock | Registre, ventes, mouvements, plan, alertes | ✅ local |
| 3 bis · Robustesse | Corrections F1–F6 de la revue (invitations explicites, anti-doublon, présentoirs, réceptions, droits, concurrence) | ✅ local — [ADR 0008](decisions/0008-corrections-revue-f1-f6.md) |
| ★ Pilote | TestFlight dans 1 à 3 boutiques | ⏳ après mise en ligne Supabase |
| 4 · Équipe | Écrans d’invitation, rôles, désactivation, activité ; fonction Edge d’envoi d’e-mails | ⏳ fonctions serveur prêtes |
| 5 · Commandes | Traitement complet côté SNOWOLF (confirmation, expédition) dans l’app | ⏳ fonctions serveur prêtes |
| 6 · Administration | Validation des compatibilités, gestion des prix, étiquettes QR (PDF) | ⏳ |
| 7 · Publication | Finitions, accessibilité, Sentry, suppression de compte, fiche App Store | ⏳ |
| 8 · Évolutions | Android, notifications, mode hors-ligne, inventaire guidé, statistiques | ⏳ |

## Prérequis à lever (hors code)

1. **Supabase** : régulariser la facturation de l’organisation, puis réactiver le projet SNOWOLF.
2. **Nom de domaine** pour les liens universels (QR des présentoirs, liens d’activation fiables :
   plusieurs messageries bloquent les liens `glasshub://`).
3. **Service d’envoi d’e-mails** (SMTP professionnel) et adresse d’expédition.
4. **Identifiant d’app Apple** (`com.snowolf.glasshubpro` proposé — définitif après la 1re soumission).
5. **Fournisseur** : réponses sur les 13 points bloquants du catalogue.
6. **Prix** : prix d’achat HT et prix public conseillé par référence.
