import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/** Dernières recherches de CET appareil (6 au plus, sans donnée sensible). */
const KEY = 'glasshub.recent-searches';
const MAX = 6;

async function read(): Promise<string[]> {
  try {
    const raw =
      Platform.OS === 'web'
        ? globalThis.localStorage?.getItem(KEY)
        : await SecureStore.getItemAsync(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string').slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

async function write(values: string[]) {
  try {
    const raw = JSON.stringify(values);
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, raw);
    else await SecureStore.setItemAsync(KEY, raw);
  } catch {
    // Confort seulement : une écriture impossible ne gêne pas la recherche.
  }
}

/** Ajoute une recherche en tête (sans doublon, insensible à la casse). */
export function withRecent(list: readonly string[], query: string): string[] {
  const value = query.trim();
  if (value.length < 2) return [...list];
  return [value, ...list.filter((item) => item.toLowerCase() !== value.toLowerCase())].slice(
    0,
    MAX,
  );
}

export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    let mounted = true;
    void read().then((values) => mounted && setRecent(values));
    return () => {
      mounted = false;
    };
  }, []);
  function remember(query: string) {
    const next = withRecent(recent, query);
    setRecent(next);
    void write(next);
  }
  function clear() {
    setRecent([]);
    void write([]);
  }
  return { recent, remember, clear };
}
