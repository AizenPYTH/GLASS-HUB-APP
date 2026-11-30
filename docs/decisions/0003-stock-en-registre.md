# 0003 — Stock tenu sous forme de registre

- **Statut** : accepté (30/11/2026)
- **Décision** : chaque variation de stock est un mouvement définitif (`stock_movements`, modification
  et suppression interdites par trigger). Le solde (`stock_levels`) est mis à jour dans la même
  transaction, avec verrouillage de la ligne.
- **Règles validées par SNOWOLF** : vente bloquée si le stock est insuffisant ; le stock n’augmente qu’à
  la réception confirmée d’une commande ; le stock appartient au réparateur après achat.
- **Anti-doublon** : chaque action envoie un identifiant unique (`client_request_id`, contrainte
  d’unicité) : un renvoi réseau ou un double appui n’est jamais compté deux fois. Depuis la correction
  F2 (voir [0008](0008-corrections-revue-f1-f6.md)), le contrôle se fait sous verrou et dans le
  périmètre de l’action.
- **Conséquences** : historique complet et auditable ; une erreur se corrige par un mouvement
  inverse (entrée, sortie ou inventaire, avec motif obligatoire).
