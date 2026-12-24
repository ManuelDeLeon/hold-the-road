// Writes sw.js: the list of files the installed game keeps for offline play, each with its checksum.
// Run it after any change to the game (`npm run deploy` does), or installed copies won't see the change.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const sum = (bytes) => 'sha256-' + createHash('sha256').update(bytes).digest('base64');
const inside = (dir, end) => readdirSync(new URL(dir, root)).filter((f) => f.endsWith(end)).sort().map((f) => dir + f);

const files = {};
const html = readFileSync(new URL('index.html', root), 'utf8');
for (const f of ['index.html', 'manifest.webmanifest', ...inside('css/', '.css'), ...inside('fonts/', '.woff2'), ...inside('icons/', '.png'), ...inside('src/', '.js')]) {
  files[f === 'index.html' ? './' : f] = sum(readFileSync(new URL(f, root)));
}
for (const [, url] of html.matchAll(/rel="modulepreload" href="(https:[^"]+)"/g)) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  files[url] = sum(Buffer.from(await res.arrayBuffer()));
}
const version = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 12);

writeFileSync(new URL('sw.js', root), `// Written by tools/pwa.mjs. Don't edit it by hand.
const CACHE = 'hold-the-road-${version}';
const FILES = ${JSON.stringify(files, null, 2)};

// Every file has to match its checksum, so a half-published update is never kept; the browser tries again later.
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await Promise.all(Object.entries(FILES).map(async ([url, integrity]) => {
    const res = await fetch(url, { cache: 'reload', integrity, mode: 'cors', credentials: 'omit' });
    if (!res.ok) throw new Error(url + ': ' + res.status);
    await cache.put(url, res);
  }));
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('hold-the-road-') && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => { if (e.data === 'take over') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url), home = new URL('./', self.location).href;
  const start = e.request.mode === 'navigate' && [home, home + 'index.html'].includes(url.origin + url.pathname);
  e.respondWith((async () => {
    const kept = await (await caches.open(CACHE)).match(start ? home : e.request, { ignoreVary: true });
    return kept || fetch(e.request);
  })());
});
`);
console.log(`sw.js: ${Object.keys(files).length} files, version ${version}`);
