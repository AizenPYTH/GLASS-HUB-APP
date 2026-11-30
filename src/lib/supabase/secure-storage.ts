import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Stockage de la session Supabase dans le trousseau iOS (Keychain) / Keystore Android.
 *
 * Le jeton de session peut dépasser la taille recommandée d'une entrée SecureStore (2 048 octets) :
 * la valeur est donc découpée en fragments. Les entrées sont liées à cet appareil
 * (« THIS_DEVICE_ONLY ») : une sauvegarde restaurée sur un autre téléphone ne reprend pas la session.
 *
 * Sur le web (aperçu de développement uniquement), on utilise localStorage.
 */
const CHUNK_SIZE = 1800;
const options: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

const countKey = (key: string) => `${key}.chunks`;
const chunkKey = (key: string, index: number) => `${key}.${index}`;

async function removeChunks(key: string, fromIndex = 0) {
  const raw = await SecureStore.getItemAsync(countKey(key), options);
  const count = raw ? Number.parseInt(raw, 10) : 0;
  for (let index = fromIndex; index < count; index += 1) {
    await SecureStore.deleteItemAsync(chunkKey(key, index), options);
  }
}

const nativeStorage = {
  async getItem(key: string): Promise<string | null> {
    const raw = await SecureStore.getItemAsync(countKey(key), options);
    if (!raw) return null;
    const count = Number.parseInt(raw, 10);
    const parts: string[] = [];
    for (let index = 0; index < count; index += 1) {
      const part = await SecureStore.getItemAsync(chunkKey(key, index), options);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const parts = value.match(new RegExp(`[\\s\\S]{1,${CHUNK_SIZE}}`, 'g')) ?? [''];
    await removeChunks(key, parts.length);
    for (let index = 0; index < parts.length; index += 1) {
      await SecureStore.setItemAsync(chunkKey(key, index), parts[index] ?? '', options);
    }
    await SecureStore.setItemAsync(countKey(key), String(parts.length), options);
  },
  async removeItem(key: string): Promise<void> {
    await removeChunks(key);
    await SecureStore.deleteItemAsync(countKey(key), options);
  },
};

const webStorage = {
  async getItem(key: string) {
    return globalThis.localStorage?.getItem(key) ?? null;
  },
  async setItem(key: string, value: string) {
    globalThis.localStorage?.setItem(key, value);
  },
  async removeItem(key: string) {
    globalThis.localStorage?.removeItem(key);
  },
};

export const secureStorage = Platform.OS === 'web' ? webStorage : nativeStorage;
