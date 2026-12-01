// Homy service worker: keeps one whole, checked copy of the game page, so that
//   - an update is on the device before the game offers it: the "Update" button works with no network at all;
//   - the game starts with no network.
// It holds a single entry, the newest build that was downloaded in full and whose bytes match the SHA-256 written in
// version.json. A download that fails, stops half way or brings another page (a deploy in progress, a Wi-Fi sign-in page)
// changes nothing: the copy kept before stays, and the game is told that nothing new is ready.
// The game asks for a download with GET sw-stage (see News.stage in src/game/99_main.js); the page itself is served from the copy.
// This file changes rarely and is not part of the build: the browser compares it with the server on every visit.
const STORE = 'homy-app', KEY = new URL('app', self.location).href, BASE = new URL('./', self.location).pathname;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const buildOf = t => { const m = /const BUILD=\{"n":(\d+)/.exec(t); return m ? +m[1] : 0; };
// the build number of the copy we hold (0 = none)
async function have() { const r = await (await caches.open(STORE)).match(KEY); return r ? +r.headers.get('x-build') || 0 : 0; }

// Bring the copy up to the build the server offers. Resolves to the build number held afterwards; never throws.
let busy = null;
function stage() { return busy || (busy = pull().catch(() => have().catch(() => 0)).finally(() => { busy = null; })); }
async function pull() {
  const had = await have();
  const v = await (await fetch('version.json?' + Date.now(), { cache: 'no-store' })).json();
  if (!v || !(v.n > had)) return had;
  // the page past the HTTP cache (revalidated with the server), read to the end before anything is stored
  const r = await fetch('./', { cache: 'no-cache' }); if (!r.ok) return had;
  const buf = await r.arrayBuffer(), text = new TextDecoder().decode(buf);
  if (buildOf(text) !== v.n || !/<\/html>\s*$/.test(text)) return had;                       // another build or a cut page
  if (v.h ? hex(await crypto.subtle.digest('SHA-256', buf)) !== v.h : buf.byteLength < 100000) return had;   // not the bytes that were published
  await (await caches.open(STORE)).put(KEY, new Response(buf, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-build': String(v.n) } }));
  return v.n;
}

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(stage()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (u.origin !== self.location.origin || q.method !== 'GET') return;
  if (u.pathname === BASE + 'sw-stage') return e.respondWith(stage().then(n => new Response(JSON.stringify({ sw: 1, n }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })));
  if (q.mode !== 'navigate' || (u.pathname !== BASE && u.pathname !== BASE + 'index.html')) return;
  // the page: our copy when there is one (and a look at the server afterwards, so the next visit is fresh even if the page
  // that runs never asks), the network otherwise
  e.respondWith(caches.open(STORE).then(c => c.match(KEY)).then(hit => { if (!hit) return fetch(q); e.waitUntil(stage()); return hit; }, () => fetch(q)));
});
