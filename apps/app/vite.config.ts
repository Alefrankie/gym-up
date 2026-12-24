import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// `TAURI_DEV_HOST` is set by `tauri android dev` so a physical device can reach the dev server.
const host = process.env.TAURI_DEV_HOST;
// `DEV_API_PROXY` serves a remote API under /api so a phone on the LAN/Tailscale avoids CORS.
const apiProxy = process.env.DEV_API_PROXY;

export default defineConfig({
  // SvelteKit 3 takes its options here (svelte.config.js is no longer supported).
  // Static SPA (ADR-027): no SSR; the same build is the web app and the Tauri webview content.
  plugins: [sveltekit({ adapter: adapter({ fallback: 'index.html' }) })],
  clearScreen: false,
  // Published as TypeScript source: the dependency optimizer cannot parse it and takes the dev server down.
  optimizeDeps: { exclude: ['runonweb'] },
  preview: {
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    proxy: apiProxy ? { '/api': { target: apiProxy, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') } } : undefined,
  },
  server: {
    // Built files and the Android project are not sources: after a build, watching them kept a core or more busy.
    watch: { ignored: ['**/build/**', '**/src-tauri/**'] },
    port: 5173,
    strictPort: true,
    allowedHosts: apiProxy ? true : undefined,
    host: host || false,
    proxy: apiProxy ? { '/api': { target: apiProxy, changeOrigin: true, rewrite: (p) => p.replace(/^\/api/, '') } } : undefined,
    hmr: host ? { protocol: 'ws', host, port: 5174 } : undefined,
  },
});
