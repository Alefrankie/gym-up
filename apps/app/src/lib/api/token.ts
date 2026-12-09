// Session token storage. ADR-027 open question 3 decides the Tauri secure store;
// this web/dev fallback sits behind a small interface so the backing store can change.

const KEY = 'gymup.token';

export interface TokenStore {
  get(): string | null;
  set(token: string): void;
  clear(): void;
}

export const tokenStore: TokenStore = {
  get() {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      localStorage.setItem(KEY, token);
    } catch {
      /* storage unavailable: the session lasts for this page only */
    }
  },
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  },
};

const expiredListeners = new Set<() => void>();

/** Runs `listener` when the server rejects the stored token (401). Returns the unsubscribe function. */
export function onSessionExpired(listener: () => void): () => void {
  expiredListeners.add(listener);
  return () => expiredListeners.delete(listener);
}

/**
 * The server answered 401 to a request sent with `sentToken`. Forgets the token and tells the listeners,
 * unless the stored token already changed (a late answer to a request sent before a new login).
 */
export function rejectToken(sentToken: string | null): void {
  if (!sentToken || tokenStore.get() !== sentToken) return;
  tokenStore.clear();
  for (const listener of expiredListeners) listener();
}
