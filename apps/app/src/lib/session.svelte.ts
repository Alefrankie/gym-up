import { askConfirm } from '#lib/confirm.svelte';
import { tn } from '#lib/i18n';
import { goto } from '$app/navigation';
import { userSchema, type UserDto } from '@gym-up/contracts';
import { api, ApiRequestError, NetworkError } from '#lib/api/client';
import { clearCache } from '#lib/offline/cache';
import { kv } from '#lib/offline/idb';
import { clearAllSessions } from '#lib/offline/workout-session';
import { clearRecipeDrafts } from '#lib/offline/recipe-draft';
import { clearWaitingPhotos, sendWaitingPhotos, waitingPhotos } from '#lib/offline/photo-queue';
import { sync } from '#lib/offline/sync.svelte';
import { onSessionExpired, tokenStore } from '#lib/api/token';

const ME_KEY = 'cache:/auth/me';
const AUTH_ROUTES = ['/login', '/register'];

/** Current user, loaded once per app start. `undefined` while loading, `null` when signed out. */
class Session {
  user = $state<UserDto | null | undefined>(undefined);
  /** Screen that was open when the server ended the session: login says why it is asking, and goes back there. */
  endedAt = $state<string | null>(null);

  constructor() {
    // The server rejected the stored token while the app was open (expired or revoked session).
    // Unsent changes and cached reads stay: they go out after the same person signs in again.
    onSessionExpired(() => {
      this.user = null;
      if (typeof location !== 'undefined' && !AUTH_ROUTES.includes(location.pathname)) {
        this.endedAt = location.pathname + location.search;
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
      const unsent = sync.pending + (await waitingPhotos()).length;
      if (unsent > 0 && !(await askConfirm(tn('auth.otherAccountPending', unsent)))) {
        await api('/auth/logout', { method: 'POST', token, timeoutMs: 4000 }).catch(() => {});
        return false;
      }
      await this.discardLocalData();
      // That screen may belong to the other account.
      this.endedAt = null;
    }
    tokenStore.set(token);
    await this.set(user);
    // Changes held back by an expired session go out now instead of at the next periodic retry.
    void sync.kick(true);
    void sendWaitingPhotos().catch(() => {});
    return true;
  }

  /**
   * Loads the user for the stored token; sends the user to /login when there is none. The saved copy opens the screen
   * at once and is checked with the server behind it: with a weak signal nobody waits for that answer.
   */
  async require(): Promise<UserDto | null> {
    if (this.user) return this.user;
    if (!tokenStore.get()) {
      this.user = null;
      await goto('/login', { replace: true });
      return null;
    }
    try {
      const saved = userSchema.safeParse((await kv.get<{ data?: unknown }>(ME_KEY))?.data);
      // Another caller may have finished while the saved copy was being read.
      if (this.user) return this.user;
      if (saved.success) {
        this.user = saved.data;
        // A 401 signs out through onSessionExpired; with no signal the saved copy stays.
        void this.refresh().catch(() => {});
        return this.user;
      }
      const user = await api('/auth/me', { schema: userSchema });
      await this.set(user);
      return user;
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

  /** Brings the user up to date, unless the session or the profile changed while the answer was on its way. */
  private async refresh(): Promise<void> {
    const token = tokenStore.get();
    const shown = this.user;
    const user = await api('/auth/me', { schema: userSchema });
    if (tokenStore.get() !== token || this.user !== shown) return;
    if (JSON.stringify(user) !== JSON.stringify(shown)) await this.set(user);
  }

  async signOut(): Promise<void> {
    const unsent = sync.pending + (await waitingPhotos()).length;
    if (unsent > 0 && !await askConfirm(tn('auth.logoutPending', unsent))) {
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
    this.endedAt = null;
    await goto('/login', { replace: true });
  }

  /** Cached reads, open workouts and unsent changes of the account that used this device. */
  private async discardLocalData(): Promise<void> {
    await clearCache();
    await clearAllSessions();
    await clearRecipeDrafts();
    await clearWaitingPhotos();
    await sync.outbox.discardAll();
    await sync.refresh();
  }
}

export const session = new Session();
