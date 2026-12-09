import { askConfirm } from '#lib/confirm.svelte';
import { tn } from '#lib/i18n';
import { goto } from '$app/navigation';
import { userSchema, type UserDto } from '@gym-up/contracts';
import { api, ApiRequestError, NetworkError } from '#lib/api/client';
import { cachedGet, clearCache } from '#lib/offline/cache';
import { kv } from '#lib/offline/idb';
import { clearAllSessions } from '#lib/offline/workout-session';
import { sync } from '#lib/offline/sync.svelte';
import { onSessionExpired, tokenStore } from '#lib/api/token';

const ME_KEY = 'cache:/auth/me';
const AUTH_ROUTES = ['/login', '/register'];

/** Current user, loaded once per app start. `undefined` while loading, `null` when signed out. */
class Session {
  user = $state<UserDto | null | undefined>(undefined);

  constructor() {
    // The server rejected the stored token while the app was open (expired or revoked session).
    // Unsent changes and cached reads stay: they go out after the same person signs in again.
    onSessionExpired(() => {
      this.user = null;
      if (typeof location !== 'undefined' && !AUTH_ROUTES.includes(location.pathname)) {
        void goto('/login', { replace: true });
      }
    });
  }

  /** After login or register: remember the user, and cache it so the app also opens with no signal. */
  async set(user: UserDto): Promise<void> {
    this.user = user;
    await kv.set(ME_KEY, { data: user, at: Date.now() });
  }

  /**
   * Stores a session returned by login or register. Local data left by a different account (cached reads,
   * unsent changes, open workouts) is never shown or sent under this one: it is discarded, after asking
   * when there are unsent changes. Returns false when the person keeps that data; the new session is closed.
   */
  async start(token: string, user: UserDto): Promise<boolean> {
    const previous = await kv.get<{ data?: { id?: unknown } }>(ME_KEY);
    const previousId = previous?.data?.id;
    if (typeof previousId === 'string' && previousId !== user.id) {
      await sync.refresh();
      if (sync.pending > 0 && !(await askConfirm(tn('auth.otherAccountPending', sync.pending)))) {
        await api('/auth/logout', { method: 'POST', token, timeoutMs: 4000 }).catch(() => {});
        return false;
      }
      await this.discardLocalData();
    }
    tokenStore.set(token);
    await this.set(user);
    // Changes held back by an expired session go out now instead of at the next periodic retry.
    void sync.kick(true);
    return true;
  }

  /** Loads the user for the stored token; sends the user to /login when there is none. */
  async require(): Promise<UserDto | null> {
    if (this.user) return this.user;
    if (!tokenStore.get()) {
      this.user = null;
      await goto('/login', { replace: true });
      return null;
    }
    try {
      // The cached user keeps the app usable with no signal; a 401 still sends the user to /login.
      this.user = (await cachedGet('/auth/me', userSchema)).data;
      return this.user;
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 401) {
        this.user = null;
        await goto('/login', { replace: true });
        return null;
      }
      if (e instanceof NetworkError) {
        // No signal and nothing cached yet (first launch offline): there is no user to show.
        this.user = null;
        await goto('/login', { replace: true });
        return null;
      }
      throw e;
    }
  }

  async signOut(): Promise<void> {
    if (sync.pending > 0 && !await askConfirm(tn('auth.logoutPending', sync.pending))) {
      return;
    }
    try {
      await api('/auth/logout', { method: 'POST', timeoutMs: 4000 });
    } catch {
      /* the token is discarded locally either way */
    }
    tokenStore.clear();
    await this.discardLocalData();
    this.user = null;
    await goto('/login', { replace: true });
  }

  /** Cached reads, open workouts and unsent changes of the account that used this device. */
  private async discardLocalData(): Promise<void> {
    await clearCache();
    await clearAllSessions();
    await sync.outbox.discardAll();
    await sync.refresh();
  }
}

export const session = new Session();
