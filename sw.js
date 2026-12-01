// Homy service worker: keeps one whole, checked copy of the game page, so that
//   - an update is on the device before the game offers it: the "Update" button works with no network at all;
//   - the game starts with no network.
// It holds a single entry, the newest build that was downloaded in full and whose bytes match the SHA-256 written in
// version.json. A download that fails, stops half way or brings another page (a deploy in progress, a Wi-Fi sign-in page)
// changes nothing: the copy kept before stays, and the game is told that nothing new is ready.
// The game asks for a download with GET sw-stage (see News.stage in src/game/99_main.js) and gets the build held and the outcome of
// the last attempt (shown in the ☰ menu); the page itself is served from the copy.
// This file changes rarely and is not part of the build: the browser compares it with the server on every visit.
const STORE = 'homy-app', KEY = new URL('app', self.location).href, BASE = new URL('./', self.location).pathname;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const buildOf = t => { const m = /const BUILD=\{"n":(\d+)/.exec(t); return m ? +m[1] : 0; };
// the build number of the copy we hold (0 = none)
async function have() { const r = await (await caches.open(STORE)).match(KEY); return r ? +r.headers.get('x-build') || 0 : 0; }

// Bring the copy up to the build the server offers. Resolves to the build number held afterwards; never throws, never hangs
// (every request has a time limit: a connection that stalls after the laptop slept must not block every later check).
// The outcome of the last attempt is kept with the copy (key 'last'), so the game can say why no update is offered.
let busy = null;
function stage() { return busy || (busy = pull().catch(e => note({ why: 'err', e: String(e && (e.name || e)).slice(0, 80) }).then(() => have().catch(() => 0))).finally(() => { busy = null; })); }
const LAST = new URL('last', self.location).href;
async function note(o) { try { await (await caches.open(STORE)).put(LAST, new Response(JSON.stringify({ t: Date.now(), ...o }), { headers: { 'content-type': 'application/json' } })); } catch (e) {} }
async function last() { try { const r = await (await caches.open(STORE)).match(LAST); return r ? await r.json() : null; } catch (e) { return null; } }
// fetch with a time limit for the whole answer, body included
async function get(u, o, ms, read) {
  const c = new AbortController(), k = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(u, { ...o, signal: c.signal }); return { r, body: r.ok ? await read(r) : null }; } finally { clearTimeout(k); }
}
async function pull() {
  const had = await have();
  let v; try { v = (await get('version.json?' + Date.now(), { cache: 'no-store' }, 20000, r => r.json())).body; } catch (e) { await note({ why: 'net', had }); return had; }
  if (!v || !(v.n > had)) { await note({ why: 'same', srv: v ? v.n : 0, had }); return had; }
  // the page past the HTTP cache (revalidated with the server), read to the end before anything is stored
  let r, buf; try { ({ r, body: buf } = await get('./', { cache: 'no-cache' }, 180000, r => r.arrayBuffer())); } catch (e) { await note({ why: 'net', srv: v.n, had }); return had; }
  if (!r.ok) { await note({ why: 'http', code: r.status, srv: v.n, had }); return had; }
  const text = new TextDecoder().decode(buf), b = buildOf(text);
  // another build (the CDN still gives the page before the last deploy, or a sign-in page) or a page cut short
  if (b !== v.n) { await note({ why: 'build', page: b, srv: v.n, had }); return had; }
  if (!/<\/html>\s*$/.test(text)) { await note({ why: 'cut', srv: v.n, had }); return had; }
  if (v.h ? hex(await crypto.subtle.digest('SHA-256', buf)) !== v.h : buf.byteLength < 100000) { await note({ why: 'hash', srv: v.n, had }); return had; }   // not the bytes that were published
  try { await (await caches.open(STORE)).put(KEY, new Response(buf, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-build': String(v.n) } })); }
  catch (e) { await note({ why: 'store', e: String(e && (e.name || e)).slice(0, 80), srv: v.n, had }); return had; }   // no room on the device
  await note({ why: 'ok', srv: v.n, had: v.n });
  return v.n;
}

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(stage()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (u.origin !== self.location.origin || q.method !== 'GET') return;
  if (u.pathname === BASE + 'sw-stage') return e.respondWith(stage().then(async n => new Response(JSON.stringify({ sw: 1, n, last: await last() }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })));
  if (q.mode !== 'navigate' || (u.pathname !== BASE && u.pathname !== BASE + 'index.html')) return;
  // the page: our copy when there is one (and a look at the server afterwards, so the next visit is fresh even if the page
  // that runs never asks), the network otherwise
  e.respondWith(caches.open(STORE).then(c => c.match(KEY)).then(hit => { if (!hit) return fetch(q); e.waitUntil(stage()); return hit; }, () => fetch(q)));
});
