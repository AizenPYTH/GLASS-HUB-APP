import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Boutique et identifiant retenus sur CET appareil (aucun mot de passe) : à la reconnexion, le
 * code boutique et l'identifiant sont déjà remplis.
 */
const KEY = 'glasshub.remembered-login';

export type Remembered = { shopCode?: string; shopName?: string; loginId?: string };

export async function readRemembered(): Promise<Remembered> {
  try {
    const raw =
      Platform.OS === 'web'
        ? globalThis.localStorage?.getItem(KEY)
        : await SecureStore.getItemAsync(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== 'object') return {};
    const value = parsed as Record<string, unknown>;
    const text = (key: string) =>
      typeof value[key] === 'string' ? (value[key] as string) : undefined;
    return { shopCode: text('shopCode'), shopName: text('shopName'), loginId: text('loginId') };
  } catch {
    return {};
  }
}

export async function remember(update: Remembered): Promise<void> {
  try {
    const next = JSON.stringify({ ...(await readRemembered()), ...update });
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, next);
    else await SecureStore.setItemAsync(KEY, next);
  } catch {
    // Confort seulement : rien de grave si l'appareil refuse.
  }
}
