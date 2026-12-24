// Web app only: the Android build bundles its files and never registers this worker (DR-0043).
// `scripts/precache.mjs` replaces both values after each build, so every release installs a new worker.
const VERSION = '__VERSION__';
const PRECACHE = [/* __PRECACHE__ */];

const PREFIX = 'gym-up-shell-';
const CACHE_NAME = `${PREFIX}${VERSION}`;
const SHELL = '/';

// The host answers an unknown path with index.html and a 200, so a file that no longer exists looks like a page.
// Stored under a script's name it would break the app for good.
const isFile = (response) => response.ok && !(response.headers.get('content-type') ?? '').includes('text/html');

/** Files asked for at once: the install must not take the whole connection from the screen being used. */
const AT_ONCE = 8;
/** Without a limit, one answer that never comes would leave the install half done for good. */
const FILE_TIMEOUT_MS = 20_000;

async function save(cache, path) {
  const response = (await caches.match(path)) ?? (await fetch(path, { signal: AbortSignal.timeout(FILE_TIMEOUT_MS) }));
  if (!isFile(response)) throw new Error(`Could not save ${path}`);
  await cache.put(path, response);
}

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  // File names carry their hash: what an earlier version, or an install cut short, already saved is copied instead
  // of downloaded again.
  const waiting = [...PRECACHE];
  const next = async () => {
    for (let path = waiting.shift(); path; path = waiting.shift()) {
      const file = path;
      await save(cache, file).catch(() => save(cache, file));
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, next));
  // Last, so a saved page always has its files.
  const page = await fetch(SHELL, { cache: 'no-cache', signal: AbortSignal.timeout(FILE_TIMEOUT_MS) });
  if (!page.ok) throw new Error('Could not save the app page');
  await cache.put(SHELL, page);
}

/** Keeps the previous version: a tab still open on it may load one of its screens. */
async function dropOldVersions() {
  const old = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE_NAME);
  let previous = null;
  // Oldest first. The page is saved last, so a copy without it is a download that never finished.
  for (const key of old) if (await (await caches.open(key)).match(SHELL)) previous = key;
  await Promise.all(old.filter((key) => key !== previous).map((key) => caches.delete(key)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    dropOldVersions().then(() => self.clients.claim()),
  );
});

/** The saved page at once, whatever the signal; a new release takes over on the next open. */
async function openApp(request) {
  const cache = await caches.open(CACHE_NAME);
  return (await cache.match(SHELL)) ?? fetch(request);
}

async function openFile(event) {
  const saved = await caches.match(event.request);
  if (saved) return saved;
  const response = await fetch(event.request);
  if (isFile(response)) {
    // Copied before the page starts reading it; a response already being read cannot be copied.
    const copy = response.clone();
    event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)));
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // A path with an extension is a file (the APK download), not a screen.
    if (!/\.\w+$/.test(url.pathname)) event.respondWith(openApp(request));
  } else if (url.pathname.startsWith('/_app/immutable/')) {
    event.respondWith(openFile(event));
  }
});
