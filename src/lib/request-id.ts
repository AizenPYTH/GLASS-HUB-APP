import * as Crypto from 'expo-crypto';

/** Identifiant unique d'une action (vente, mouvement) : garantit qu'un renvoi réseau ne la compte pas deux fois. */
export function newRequestId(): string {
  return Crypto.randomUUID();
}
