# Présentoir de démonstration GH-001

Pour tester **le vrai parcours de scan** sans présentoir physique.

![QR code du présentoir de démonstration GH-001](qr-presentoir-demo.png)

Contenu du QR : `glasshub://d/GH001-DEMO-glasshub-presentoir` — même format que les étiquettes des
présentoirs réels.

## Afficher le QR

Le QR n’est pas affiché dans l’application (on ne peut pas scanner l’écran de son propre
téléphone) : affichez-le sur un **autre écran**.

- **Sur un ordinateur** : ouvrez cette page sur GitHub (le QR ci-dessus), l’image
  `docs/demo/qr-presentoir-demo.png`, ou `docs/demo/qr-presentoir-demo.html` dans un navigateur
  (grand QR, imprimable).
- **Imprimé** : imprimez `qr-presentoir-demo.html` (au moins 4 × 4 cm).

## Scanner

1. Connectez-vous à GlassHub Pro (compte boutique ou SNOWOLF).
2. Accueil → **Scanner**, ou Compte → **Scanner un présentoir**, puis visez le QR.
   L’appareil photo de l’iPhone fonctionne aussi : touchez « Ouvrir dans GlassHub Pro ».
3. L’application reconnaît le présentoir de démonstration **GH-001** et ouvre l’accueil du
   présentoir, avec le bandeau « Mode démonstration » et la pastille « GH-001 DÉMO ».

## Ce qui est réel, ce qui est simulé

| Réel (lu sur le serveur, lecture seule) | Simulé sur l’iPhone uniquement |
|---|---|
| Plan GlassHub 76 : cases et références AI | Stock de chaque case (≈ 75 % en stock, 15 % faible, 10 % en rupture) |
| Modèles compatibles, alertes « à vérifier » | Ventes, entrées, sorties, inventaires, seuils |
| Recherche par marque / modèle | Historique des mouvements |

- **Aucune donnée réelle n’est modifiée** : aucune fonction d’écriture du serveur n’est appelée
  pendant la démonstration (vérifié par `src/features/demo/__tests__/no-server-write.test.ts` et
  `e2e/demo-scan.cjs`, qui compare l’empreinte de la base avant et après).
- Les règles sont celles du serveur : vente impossible en rupture, quantités 1 à 100, motif
  obligatoire pour une sortie, pas de double vente.
- Les commandes (réelles, traitées par SNOWOLF) sont masquées pendant la démonstration.
- Rôles et droits inchangés : la vente n’est proposée que si votre compte a le droit de vendre.
- **Quitter** : bandeau « Quitter » ou pastille « GH-001 DÉMO » → « Quitter la démonstration ».
  Le stock et les ventes de démonstration sont effacés ; relancer l’application les efface aussi.

## QR inconnu

Un QR qui ne correspond à aucun présentoir GlassHub affiche « Ce QR code ne correspond à aucun
présentoir GlassHub connu… » et le bouton **Scanner à nouveau**. Le contenu d’un QR n’est jamais
ouvert comme une adresse ni exécuté : seul un code de présentoir au format attendu est lu, puis
vérifié par le serveur (ou reconnu comme le QR de démonstration exact).

## Régénérer le QR

```bash
npx tsx scripts/demo/generate-demo-qr.ts
```
