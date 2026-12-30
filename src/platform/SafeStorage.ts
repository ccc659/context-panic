export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SafeStorageAPI {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  getJSON<T>(key: string, fallback: T): T;
  setJSON<T>(key: string, value: T): void;
  isUsingFallback(): boolean;
}

function getDefaultBrowserStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Incognito / restricted WebView throws SecurityError on property access
  }
  return null;
}

export function createSafeStorage(backend?: StorageLike | null): SafeStorageAPI {
  const memoryFallback = new Map<string, string>();
  let fallbackActive = false;

  const resolveBackend = (): StorageLike | null => {
    if (fallbackActive) return null;
    if (backend !== undefined) return backend;
    return getDefaultBrowserStorage();
  };

  return {
    get(key: string): string | null {
      const storage = resolveBackend();
      if (storage) {
        try {
          const val = storage.getItem(key);
          if (val !== null) return val;
        } catch {
          fallbackActive = true;
        }
      }
      return memoryFallback.has(key) ? (memoryFallback.get(key) ?? null) : null;
    },

    set(key: string, value: string): void {
      memoryFallback.set(key, value);
      const storage = resolveBackend();
      if (storage) {
        try {
          storage.setItem(key, value);
        } catch {
          fallbackActive = true;
        }
      }
    },

    remove(key: string): void {
      memoryFallback.delete(key);
      const storage = resolveBackend();
      if (storage) {
        try {
          storage.removeItem(key);
        } catch {
          fallbackActive = true;
        }
      }
    },

    getJSON<T>(key: string, fallback: T): T {
      const raw = this.get(key);
      if (raw === null) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },

    setJSON<T>(key: string, value: T): void {
      try {
        this.set(key, JSON.stringify(value));
      } catch {
        // Ignore unserializable payloads safely
      }
    },

    isUsingFallback(): boolean {
      return fallbackActive || resolveBackend() === null;
    },
  };
}

export const safeStorage: SafeStorageAPI = createSafeStorage();
