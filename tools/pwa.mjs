// Writes sw.js: the list of files the installed game keeps for offline play, each with its checksum.
// It reads what is staged in git, not the folder, so the checksums fit the commit even if files are being edited meanwhile.
// `npm run deploy` stages, runs this and publishes. Without it, installed copies won't see a change.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const sum = (bytes) => 'sha256-' + createHash('sha256').update(bytes).digest('base64');
const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 1e8 });
const staged = git('ls-files').toString().trim().split('\n').sort();
const inside = (dir, end) => staged.filter((f) => f.startsWith(dir) && f.endsWith(end));
const read = (f) => git('show', ':' + f);

const files = {};
const html = read('index.html').toString();
for (const f of ['index.html', 'manifest.webmanifest', ...inside('css/', '.css'), ...inside('fonts/', '.woff2'), ...inside('icons/', '.png'), ...inside('src/', '.js')]) {
  files[f === 'index.html' ? './' : f] = sum(read(f));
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
