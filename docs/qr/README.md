# QR code des présentoirs

Un seul QR, **identique pour tous les présentoirs** : il contient `glasshub://connexion` et ouvre la
connexion dans l’application GlassHub Pro (ADR 0014). Il n’identifie aucun présentoir et ne donne
accès à rien sans identifiant.

| Fichier | Usage |
|---|---|
| `qr-presentoir.png` | Étiquette prête à imprimer (avec « Scannez ce QR code avec l’application GlassHub Pro ») |
| `qr-connexion-seul.png` | QR seul |
| `qr-connexion.svg` | QR vectoriel, pour une impression nette à toute taille |

Contenu vérifié par un décodeur indépendant. Il se scanne depuis l’application (bouton « Scanner le
QR code ») ; scanné avec l’appareil photo de l’iPhone, il n’ouvre l’application que si elle est
déjà installée (un nom de domaine sera nécessaire pour renvoyer vers l’App Store).
