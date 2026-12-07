import { describe, it, expect, beforeEach } from 'vitest';
import { TokenStorage } from './TokenStorage';

const createMemoryStorage = (): Storage => {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
};

describe('TokenStorage', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it('stores and retrieves access and refresh tokens', () => {
    TokenStorage.setTokens('access-123', 'refresh-456');
    expect(TokenStorage.getAccessToken()).toBe('access-123');
    expect(TokenStorage.getRefreshToken()).toBe('refresh-456');
  });

  it('clears tokens cleanly', () => {
    TokenStorage.setTokens('access-123', 'refresh-456');
    TokenStorage.clear();
    expect(TokenStorage.getAccessToken()).toBeNull();
    expect(TokenStorage.getRefreshToken()).toBeNull();
  });
});
