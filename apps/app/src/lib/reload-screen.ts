import { writable } from 'svelte/store';

/** Changes when the open screen must start over; the root layout keys the screen on it. */
export const screenAttempt = writable(0);

/** Mounts the open screen again, so it asks for its data as if just opened. The rest of the app stays as it is. */
export const reloadScreen = () => screenAttempt.update((n) => n + 1);
