// Written by tools/pwa.mjs. Don't edit it by hand.
const CACHE = 'hold-the-road-efe51be455d7';
const FILES = {
  "./": "sha256-mGmTFASpAD/zwq+bqi6LUCCFQ6XD0BI9FLNpOuf7NPQ=",
  "manifest.webmanifest": "sha256-jF3qG4XuTuvUc48JUJ+ukEbRmmYz1sQy7vljlvsW1jI=",
  "css/style.css": "sha256-Eo+xSaxLc81c9m553/X2GFwFxmX+/6sADsm7ytb6w9Y=",
  "fonts/lilita-one.woff2": "sha256-0lddT6NjJYCq/LzfaXiztX4US5DPW9nCyYGU8ouGlwQ=",
  "fonts/rubik.woff2": "sha256-aRzR2bTAzfMaHc8EJZyG+SyF5p9mIqureWTYHjaJBpE=",
  "icons/apple-touch-icon.png": "sha256-AgSLuP3bSX3c52FYCXlFh1+QJjV9ziGXRbCu0LdbTr8=",
  "icons/icon-192.png": "sha256-kvTuBZXHXupPPavGmIuclrtnCBDQdNsvciYyxCD5zYQ=",
  "icons/icon-512.png": "sha256-CznK+X/slkNZEQvXVU36xsKoTK9F4aUuto0JAQq+rvc=",
  "icons/maskable-512.png": "sha256-3IdA5CzGEG19GbJUbC43SGx52i1xJkkXshdvuMnBVPk=",
  "src/assists.js": "sha256-uFhAVHR8kfCa+zV+4eK3HaRoAHMHX/t+7OGbVMypOKY=",
  "src/audio.js": "sha256-F77qBv7QuJNBqyh+SVvgnPJAQOfUm+R7wAu4YpnprXU=",
  "src/boss.js": "sha256-ZHFcuU3TC8ydt6uW/Lwxj4WAObPPOqyTb6Ui80PnpIc=",
  "src/boss2.js": "sha256-Ma+6ohbL+f+R8XghvlKfUekgSaSN3D8RjOOgNFRmVKs=",
  "src/bosskit.js": "sha256-Au5g9lEjM+EjSXZGWIvcqUW2rZNI/J844ZIYQOAXtUY=",
  "src/data.js": "sha256-uUOq1PluZa45SPWkITjE48wMaesMWdZQsL9gifPl1TQ=",
  "src/dom.js": "sha256-verqbamvGveszZK3tnR4NeO4RLaA/g0a/y54/q8zLOM=",
  "src/gates.js": "sha256-Kbvio5bMmWxrKDpdrjHsKfm5DxBRm0ZWD3OdRwdKopA=",
  "src/gl.js": "sha256-iyrTcJjSvORiF1j4nj4p11FXuxHZDuqg2BUIJSf6C6Y=",
  "src/hazards.js": "sha256-D16ZPuYJTlKRgn2vAFAll6+fYyVm+yeLzBnQuDED0uk=",
  "src/icons.js": "sha256-4TGOGNa2uJex5UgPyheVQ63MeplibJK8pJO8cEQoEAc=",
  "src/main.js": "sha256-LrfiQiSvS2Lg2fWf+ut2Kq3+LwU2ZJvaV3AkBzpQr0Y=",
  "src/models.js": "sha256-ryyAALHHifpUcFdqdLQNPnLNZdeml6Fbfp6ybKdqcsM=",
  "src/models2.js": "sha256-HoqEkuVmPOZQiGw63p8oH3UsHTs13E1xeR8iQIELvSU=",
  "src/pwa.js": "sha256-HN0rSOgYeDAcM3J6T962Dllf4Zz7sAtymHrGKINUwmE=",
  "src/save.js": "sha256-KTdjhmYNDgRYIi1Q8dQ+qtdpM8oL4WikbpF8mYLXUDY=",
  "src/sim.js": "sha256-TX8kIUkmgMpr2BX36Aq78MmYDTrnB1nCk6rFk2rZ4aw=",
  "src/three.js": "sha256-xgF6/ELXO9hGEsDPW2aS8qxXjeRYklFPfexCDwxpC8o=",
  "src/trees.js": "sha256-GtRO7BINris1JQCTTUmhXnCb6nPohHlAAWG9/kuoec4=",
  "src/tricks.js": "sha256-+9qRebIEJ8qvOW0zZ1P8YIpaMPrF/uY1cORB/ymayQo=",
  "src/ui.js": "sha256-niNGNl7hQLI/q0uK6H6gvyHRsRCYjq20hYJnCx/fTGk=",
  "src/uitree.js": "sha256-qSpsjLWhzUAWRtohcXP+0iGfphxrtkwJWnNz9K9/fwY=",
  "src/view.js": "sha256-JFfui/W+JHAXmRclhX3dwfqS4v10vBy+3aJddlLksZ0=",
  "src/viewassist.js": "sha256-90X5LTUqFXHmWVDbV9GckadMCvMq0oEyz0BOszdg9l4=",
  "src/viewboss.js": "sha256-O3LzrY8kSSBKqkz0J9Sppe2ZUC0Eg/ulJ6qnTzwGf1U=",
  "src/viewboss2.js": "sha256-kwoZiW7Q6tWd8ioFsj+8xOUhQfv6IfXHrwCWdU56lMs=",
  "src/viewkit.js": "sha256-dcBhpLJdvTXEFrwKOEr2RgzNowyXg4k4PCVCvBwvyWs=",
  "src/viewtricks.js": "sha256-t+QnGJ8ZFCca66uDwLCha88/eAd2tIS6ddra54+8MrA=",
  "src/world.js": "sha256-g+kMXekXL8yJGzAct9ZgNAnDkbCilngK1UUsY6nv+ZM=",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.187.0/three.module.min.js": "sha256-IL4pFxsGjpPfv3k927TpQL8ORwU0vc+0h6eDphyfsEY=",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.187.0/three.core.min.js": "sha256-QeGcm1IZzG8ajXJgy7baTyx1szaUA/15iOQYARYpEQI="
};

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
