# 0019 — Tiret automatique, présentoir plein à l’ouverture, envoi de l’invitation

- **Statut** : accepté (04/12/2026)
- **Besoin** (retour du premier test) : saisir les codes sans se soucier du tiret ; trouver un
  présentoir plein en entrant pour la première fois ; envoyer l’invitation directement par e-mail,
  WhatsApp, Snapchat…

## Décisions

1. **Saisie des codes** (code boutique et code d’activation) : majuscules automatiques, tiret
   ajouté tout seul après le 4ᵉ caractère, espaces et signes retirés, 8 caractères au plus.
   L’effacement n’est jamais bloqué. Les codes s’affichent partout sous la même forme
   (`7KQ2-9XMB`). Le serveur accepte toujours toutes les formes.
2. **Présentoir plein à l’ouverture** : à la première connexion du **responsable**, tant que la
   boutique n’a encore **aucune activité de stock** (vente, entrée, sortie, ajustement,
   réception), chaque case de ses présentoirs en service est complétée jusqu’à **10 vitres**
   (capacité d’une case). Chaque complément est un mouvement tracé au nom du responsable
   (« initial » si le présentoir était vide de tout mouvement, sinon « adjustment »), et
   l’opération est journalisée (`stock.opening_filled`). Un salarié ne déclenche rien ; une case
   au-delà de 10 n’est jamais réduite ; un présentoir retiré n’est jamais touché ; une boutique
   qui a déjà vendu n’est jamais modifiée.
3. **Envoi de l’invitation** : WhatsApp, SMS et e-mail en un geste (l’application s’ouvre avec le
   message prérempli : `wa.me`, `sms:`, `mailto:`), et « Autres applications » (Snapchat,
   Messenger, AirDrop…) par le partage de l’iPhone. Aucun service d’envoi tiers, aucun coût : la
   personne choisit le destinataire et envoie elle-même. Si l’application n’est pas disponible, le
   partage de l’iPhone prend le relais.

## Conséquences

- Migration `20261204110000_stock_plein_ouverture.sql` (fonction `complete_first_login`
  remplacée, aucune donnée modifiée) ; tests pgTAP 08 (15 contrôles).
- Migration appliquée sur le serveur SNOWOLF le 04/12/2026 (autres boutiques inchangées, vérifié
  par empreinte du stock). La boutique de test, dont le responsable s’était déjà connecté, a été
  complétée à 10 vitres par case à la demande de SNOWOLF (ajustements tracés et journalisés).
- Le tiret et l’envoi direct demandent un nouveau build ; le présentoir plein ne dépend que du
  serveur (aucun build nécessaire une fois la migration appliquée).
