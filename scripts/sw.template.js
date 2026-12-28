// Opens Sabza without a connection. `scripts/build-sw.mjs` fills in the two values below and writes
// dist/sw.js. It keeps only the app's own public files, never anyone's plants, photos or login:
// those are in src/lib/data. Anything it doesn't handle goes to the network as usual.
const VERSION = '__VERSION__';
const FILES = __FILES__;

const PREFIX = 'sabza-app-';
const CACHE = PREFIX + VERSION;
/** On a poor connection, how long to wait for the newest version before opening the kept one. */
const PATIENCE_MS = 4000;

const address = (path) => new URL(path, self.location.origin).href;
const known = new Set(FILES.map(address));

async function fetchFile(path) {
  // These have a hash in their name, so a copy kept by the version before is the same file.
  const kept = /^\/(_expo|assets)\//.test(path) && (await caches.match(address(path)));
  if (kept) return kept;
  const response = await fetch(address(path), { cache: 'no-cache' });
  // A file that is gone comes back as the app's page, with status 200.
  const page = (response.headers.get('content-type') ?? '').includes('text/html');
  if (!response.ok || page !== (path === '/')) throw new Error(`Not the file asked for: ${path}`);
  if (path === '/') {
    // While a new version is being published, the page and this list can be from different ones.
    const scripts = [...(await response.clone().text()).matchAll(/<script src="([^"]+)"/g)];
    if (!scripts.length || scripts.some(([, src]) => !known.has(address(src))))
      throw new Error('The page is from another version');
  }
  return response;
}

// All or nothing. If a file fails, the browser tries again on a later visit.
// A new version waits until Sabza is closed, so an open page keeps the files it was built with.
self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const responses = await Promise.all(FILES.map(fetchFile));
      const cache = await caches.open(CACHE);
      await Promise.all(FILES.map((path, i) => cache.put(address(path), responses[i])));
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
      await Promise.all(old.map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

const keptPage = async () => (await caches.open(CACHE)).match(address('/'));

/** The newest version when there is a connection, or else the one kept here. */
async function openPage(request) {
  let timer;
  const network = fetch(request).then((response) => {
    if (response.status >= 500) throw new Error('The server has a problem');
    return response;
  });
  const slow = new Promise((resolve) => {
    timer = setTimeout(() => resolve(keptPage()), PATIENCE_MS);
  });
  try {
    return (await Promise.race([network, slow])) ?? (await network);
  } catch {
    return (await keptPage()) ?? Response.error();
  } finally {
    clearTimeout(timer);
  }
}

async function openFile(request) {
  return (await (await caches.open(CACHE)).match(request.url)) ?? fetch(request);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate') event.respondWith(openPage(request));
  else if (known.has(request.url)) event.respondWith(openFile(request));
});
