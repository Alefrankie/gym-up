import { MAX_SET_SECONDS } from '@gym-up/contracts';
import { vibrateRestEnd } from '#lib/notify';
import { clock } from '#lib/timed';
import { restTimer } from './rest.svelte';

const KEY = 'gymup.set-clock';

interface Running {
  /** Stable id of the set's row: it survives reordering. */
  row: string;
  startedAt: number;
  target: number;
}

/**
 * The stopwatch of a set done by time (DR-0016): it counts up, so holding longer than planned is seen and saved. It lives
 * outside any screen and follows the wall clock, and is kept on the device: a reload or a locked screen loses nothing.
 */
class SetClock {
  seconds = $state(0);
  #run = $state.raw<Running | null>(null);
  #interval: ReturnType<typeof setInterval> | undefined;
  #reached = false;
  #lock: { release(): Promise<void> } | null = null;

  constructor() {
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => this.#wake());
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Running | null;
      // Older than the longest set there is: it was forgotten, not held.
      if (saved?.row && Date.now() - saved.startedAt < MAX_SET_SECONDS * 1000) this.#begin(saved);
      else if (saved) this.#save(null);
    } catch {
      /* private mode, or not a clock */
    }
  }

  /** Row id of the set being timed. */
  get row(): string | null {
    return this.#run?.row ?? null;
  }

  get target(): number {
    return this.#run?.target ?? 0;
  }

  /** 0..1 towards the planned time. */
  get progress(): number {
    return this.target ? Math.min(1, this.seconds / this.target) : 0;
  }

  get reached(): boolean {
    return this.target > 0 && this.seconds >= this.target;
  }

  get label(): string {
    return clock(this.seconds);
  }

  start(row: string, target: number) {
    restTimer.skip();
    const run = { row, target, startedAt: Date.now() };
    this.#save(run);
    this.#begin(run);
  }

  /** Ends the clock and gives the time held, at least a second. */
  stop(): number {
    this.#tick();
    const held = Math.min(MAX_SET_SECONDS, Math.max(1, this.seconds));
    this.cancel();
    return held;
  }

  cancel() {
    if (!this.#run) return;
    clearInterval(this.#interval);
    this.#run = null;
    this.seconds = 0;
    this.#save(null);
    this.#wake();
  }

  #begin(run: Running) {
    clearInterval(this.#interval);
    this.#run = run;
    this.seconds = this.#elapsed();
    // Reopened past the target: that moment has gone, no late buzz.
    this.#reached = this.reached;
    this.#interval = setInterval(() => this.#tick(), 250);
    this.#wake();
  }

  #elapsed(): number {
    // A device clock moved back must not show a negative time.
    return this.#run ? Math.max(0, Math.floor((Date.now() - this.#run.startedAt) / 1000)) : 0;
  }

  #tick() {
    if (!this.#run) return;
    this.seconds = this.#elapsed();
    if (this.reached && !this.#reached) {
      this.#reached = true;
      vibrateRestEnd();
    }
  }

  #save(run: Running | null) {
    try {
      if (run) localStorage.setItem(KEY, JSON.stringify(run));
      else localStorage.removeItem(KEY);
    } catch {
      /* private mode: it runs until the app closes */
    }
  }

  /** The phone lies on the floor during a plank: its screen stays on. Not on a long run, for the battery. */
  #wake() {
    const wanted = !!this.#run && this.target <= 300 && typeof document !== 'undefined' && document.visibilityState === 'visible';
    if (!wanted) {
      void this.#lock?.release().catch(() => {});
      this.#lock = null;
    } else if (!this.#lock && typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      navigator.wakeLock.request('screen').then(
        (lock) => {
          // Stopped while the phone was answering.
          if (!this.#run) return void lock.release().catch(() => {});
          this.#lock = lock;
        },
        () => {},
      );
    }
  }
}

export const setClock = new SetClock();
