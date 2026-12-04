import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Page « Invitez votre équipe » : proposée UNE fois, juste après la première connexion du
 * responsable. Simple repère sur l'appareil (aucune donnée sensible) ; elle ne bloque jamais
 * l'accès : l'invitation reste disponible dans Compte → Équipe.
 */
const key = (userId: string) => `glasshub.team-onboarding.${userId}`;

async function read(name: string) {
  return Platform.OS === 'web'
    ? (globalThis.localStorage?.getItem(name) ?? null)
    : SecureStore.getItemAsync(name);
}

export async function markTeamOnboarding(userId: string): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(key(userId), 'pending');
    else await SecureStore.setItemAsync(key(userId), 'pending');
  } catch {
    // Confort seulement : sans ce repère, la page n'est simplement pas proposée.
  }
}

/** Vrai une seule fois (le repère est effacé à la lecture). */
export async function takeTeamOnboarding(userId: string): Promise<boolean> {
  try {
    if ((await read(key(userId))) !== 'pending') return false;
    if (Platform.OS === 'web') globalThis.localStorage?.removeItem(key(userId));
    else await SecureStore.deleteItemAsync(key(userId));
    return true;
  } catch {
    return false;
  }
}
