import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { KeyValueStorage } from './AuthTypes';

/** SecureStore values should stay under ~2 KB; a Supabase session is bigger, so it is split. */
const CHUNK_SIZE = 1800;

/**
 * Keychain (iOS) / Keystore (Android) storage for session tokens, split into chunks when large.
 * On web (preview only) it falls back to localStorage, which is not secure; web is not a
 * supported customer platform for the mobile apps.
 */
export function createSecureStorage(): KeyValueStorage {
  if (Platform.OS === 'web') {
    const ls = typeof globalThis.localStorage === 'undefined' ? undefined : globalThis.localStorage;
    return {
      getItem: async (k) => ls?.getItem(k) ?? null,
      setItem: async (k, v) => ls?.setItem(k, v),
      removeItem: async (k) => ls?.removeItem(k),
    };
  }
  return createChunkedStorage({
    get: (k) => SecureStore.getItemAsync(k),
    set: (k, v) => SecureStore.setItemAsync(k, v),
    remove: (k) => SecureStore.deleteItemAsync(k),
  });
}

interface RawStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

/** Stores `key.n` = number of chunks and `key.0`, `key.1`, ... Exported for tests. */
export function createChunkedStorage(raw: RawStore, chunkSize = CHUNK_SIZE): KeyValueStorage {
  // SecureStore keys may contain only letters, digits, ".", "-" and "_".
  const safe = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

  async function removeChunks(key: string) {
    const count = Number(await raw.get(`${key}.n`)) || 0;
    await Promise.all(Array.from({ length: count }, (_, i) => raw.remove(`${key}.${i}`)));
    await raw.remove(`${key}.n`);
  }

  return {
    async getItem(k) {
      const key = safe(k);
      const count = Number(await raw.get(`${key}.n`)) || 0;
      if (count === 0) return null;
      const parts = await Promise.all(Array.from({ length: count }, (_, i) => raw.get(`${key}.${i}`)));
      return parts.some((p) => p === null) ? null : parts.join('');
    },
    async setItem(k, value) {
      const key = safe(k);
      await removeChunks(key);
      const count = Math.max(1, Math.ceil(value.length / chunkSize));
      for (let i = 0; i < count; i++) await raw.set(`${key}.${i}`, value.slice(i * chunkSize, (i + 1) * chunkSize));
      await raw.set(`${key}.n`, String(count));
    },
    async removeItem(k) {
      await removeChunks(safe(k));
    },
  };
}
