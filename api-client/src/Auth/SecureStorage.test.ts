import { describe, expect, it, vi } from 'vitest';

vi.mock('expo-secure-store', () => ({}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));

const { createChunkedStorage } = await import('./SecureStorage');

function rawMap() {
  const map = new Map<string, string>();
  return {
    map,
    raw: {
      get: async (k: string) => map.get(k) ?? null,
      set: async (k: string, v: string) => void map.set(k, v),
      remove: async (k: string) => void map.delete(k),
    },
  };
}

describe('chunked secure storage', () => {
  it('round-trips a value larger than one chunk', async () => {
    const { raw, map } = rawMap();
    const store = createChunkedStorage(raw, 10);
    const value = 'x'.repeat(25) + 'end';
    await store.setItem('sb-127-auth-token', value);
    expect(map.get('sb-127-auth-token.n')).toBe('3');
    expect(await store.getItem('sb-127-auth-token')).toBe(value);
  });

  it('removes old chunks when a shorter value is saved, and on remove', async () => {
    const { raw, map } = rawMap();
    const store = createChunkedStorage(raw, 10);
    await store.setItem('k', 'a'.repeat(30));
    await store.setItem('k', 'short');
    expect([...map.keys()].sort()).toEqual(['k.0', 'k.n']);
    await store.removeItem('k');
    expect(map.size).toBe(0);
    expect(await store.getItem('k')).toBeNull();
  });

  it('makes keys safe for SecureStore', async () => {
    const { raw, map } = rawMap();
    const store = createChunkedStorage(raw, 10);
    await store.setItem('sb:auth/token', 'v');
    expect(map.has('sb_auth_token.0')).toBe(true);
  });
});
