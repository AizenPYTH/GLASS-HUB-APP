# 0018 — Retrait du scan du QR à la première connexion

- **Statut** : accepté (04/12/2026) — remplace la partie « QR commun » des ADR 0014, 0016 et 0017
- **Constat** : le QR commun (`glasshub://connexion`) ne désignait aucune boutique (choix de
  sécurité). Le scanner menait exactement au même écran que « Saisir le code boutique » : une étape
  et une permission caméra en plus, sans information utile. Il n'ouvrait l'application que si elle
  était déjà installée (installation par TestFlight de toute façon nécessaire).

## Décisions

1. **Écran « Bienvenue »** : deux choix seulement, **Commencer** (saisie du code boutique) et
   **J'ai déjà un compte**. Plus aucun bouton ni écran de scan.
2. **Permission caméra retirée** : écran de scan supprimé, module `expo-camera` désinstallé
   (l'application ne demande plus l'accès à l'appareil photo).
3. Messages d'invitation, fiche des codes, page « Invitez votre équipe » et administration des
   présentoirs ne parlent plus de QR. Le présentoir affiche son code GH-xxx.
4. **Compatibilité** : le lien `glasshub://connexion` (QR des premières étiquettes) ouvre toujours la
   saisie du code boutique ; il n'est plus mis en avant ni imprimé (fichiers `docs/qr` retirés).

## Sécurité

Inchangée : l'accès dépend du code boutique, du code d'activation à usage unique puis du compte,
contrôlés par le serveur (RLS). Moins de permissions demandées à l'iPhone.

## Suite possible

Un QR utile plus tard : lien de **téléchargement** (lien public TestFlight, puis fiche App Store),
collé sur le présentoir. Le composant d'affichage de QR reste disponible dans le design system.
