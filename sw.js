// Opens the game with or without the internet. js/update.js does the storing.
// The page comes fresh whenever the internet answers in time, so a new version shows the first time it is opened.
const STORE = 'svs-files', SAVED = './?saved';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

const late = ms => new Promise((_, no) => setTimeout(() => no(new Error('too slow')), ms));
async function oldCopy(request) {                              // copies made by versions before 26 December 2026
  for (const name of await caches.keys()) {
    const hit = name.startsWith('sparks-') && await (await caches.open(name)).match(request, { ignoreSearch: true });
    if (hit) return hit;
  }
}
async function page(request) {
  const saved = await (await caches.open(STORE)).match(SAVED) || await oldCopy('./');
  if (saved && request.url.endsWith('?saved')) return saved;
  try {
    const fresh = await Promise.race([fetch('./', { cache: 'no-cache' }), ...(saved ? [late(4000)] : [])]);
    if (fresh.ok || !saved) return fresh;
  } catch (e) { if (!saved) throw e; }
  return saved;
}
async function file(request) {
  const store = await caches.open(STORE), any = () => store.match(request, { ignoreSearch: true });
  if (!new URL(request.url).search) return await oldCopy(request) || await any() || fetch(request);     // a page from an older version
  const hit = await store.match(request);
  if (hit) return hit;
  // a picture from another version is better than none; a script from another version isn't
  try { return await fetch(request); } catch (e) { const other = request.destination !== 'script' && (await any() || await oldCopy(request)); if (other) return other; throw e; }
}
self.addEventListener('fetch', e => {
  const { method, url, mode, cache } = e.request, home = new URL('./', self.location).href;
  if (method !== 'GET' || !url.startsWith(home) || cache === 'no-store') return;
  if (mode !== 'navigate') return e.respondWith(file(e.request));
  if (['', 'index.html'].includes(url.slice(home.length).split(/[?#]/)[0])) e.respondWith(page(e.request));
});
