import { vi } from 'vitest';

// SvelteKit's router needs a window as soon as it is imported; no test navigates for real.
vi.mock('$app/navigation', () => ({ goto: async () => {}, beforeNavigate: () => {} }));
