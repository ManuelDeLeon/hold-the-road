// Installing and playing offline, on the public site only: not on claude.ai, and on localhost only with ?pwa,
// so that work in progress is never served from a cache.
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && !window.claude && (!local || location.search === '?pwa')) {
  addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });
      // A new version takes over while the game is in the background, so it is there at the next start.
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) reg.waiting?.postMessage('take over');
        else reg.update().catch(() => {});
      });
      // Asks the browser not to clear the saved progress when space runs low.
      navigator.storage?.persist?.().catch(() => {});
    } catch { /* the game works without it */ }
  });
}
