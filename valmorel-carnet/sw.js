/* Garde tout sur le téléphone pour ouvrir sans réseau. */
const V = 'carnet-6b31e9b9';
const BASE = ['./', 'index.html', 'css/v7.css?v=6b31e9b9', 'js/v7.js?v=6b31e9b9', 'manifest.webmanifest', 'icon.svg', 'data/m7.json', 'data/s7.enc', 'pp/jules.webp', 'pp/sofian.webp', 'pp/repas.webp', 'repas.html'].concat(["files/x01-my4vyiyg.enc","files/x02-my4vyiyg.enc","files/x03-my4vyiyg.enc","files/x04-my4vyiyg.enc","files/x05-my4vyiyg.enc","files/x06-my4vyiyg.enc","files/x07-my4vyiyg.enc","files/x08-my4vyiyg.enc","files/x09-my4vyiyg.enc","files/x10-my4vyiyg.enc","files/x11-my4vyiyg.enc","files/x12-my4vyiyg.enc","files/x13-my4vyiyg.enc","files/x14-my4vyiyg.enc","files/x15-my6nopji.enc","files/x16-my6nopji.enc","files/x17-my4vyiyg.enc","files/x18-my4vyiyg.enc","files/x19-my4vyiyg.enc","files/x20-my4vyiyg.enc","files/x21-my4vyiyg.enc","files/x22-my4vyiyg.enc","files/x23-my4vyiyg.enc","files/x24-my4vyiyg.enc","files/x25-my4vyiyg.enc","files/x26-my4vyiyg.enc"]);
self.addEventListener('install', e => e.waitUntil(caches.open(V)
  .then(c => Promise.all(BASE.map(u => fetch(u, { cache: 'reload' }).then(r => { if (!r.ok) throw new Error(u); return c.put(u, r); }))))
  .then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('carnet') && k !== V).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const fixe = /\.enc$/.test(new URL(r.url).pathname) && r.url.indexOf('/files/') > 0;
  const reseau = () => fetch(r.url, { cache: 'no-cache' }).then(rep => { if (rep.ok) { const k = rep.clone(); caches.open(V).then(c => c.put(r, k)); } return rep; });
  e.respondWith(fixe
    ? caches.match(r).then(m => m || reseau())
    : reseau().catch(() => caches.match(r).then(m => m || caches.match(r, { ignoreSearch: true }))));
});
