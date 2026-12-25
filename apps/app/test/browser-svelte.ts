import type { Environment } from 'vitest/runtime';

/**
 * Node, with the modules compiled as for the browser. In Vitest's own `node` environment Svelte compiles for the
 * server, where `$state` is a plain value: a change the screen would never hear of still passes the tests.
 */
export default {
  name: 'browser-svelte',
  viteEnvironment: 'client',
  setup: () => ({ teardown() {} }),
} satisfies Environment;
