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
// The game's own code and compressed blocks: every unattributed <script> plus the Homy payload scripts, in order (build/build.mjs writes its SHA-256 as hc).
// Some antivirus programs and proxies put a script tag of their own into every page they pass on; the page is then not the bytes
// that were published (h), but the game in it is (hc), and that is what a browser would run on a plain reload anyway.
const core = t => { let s = '', m; const re = /<script(?:\s+id="(?:homy_(?:blob|boot)|dz-langz[^"]*)"[^>]*)?>([\s\S]*?)<\/script>/g; while ((m = re.exec(t))) s += m[1] + '\n'; return s; };
const sha = async b => hex(await crypto.subtle.digest('SHA-256', b));
const wait = ms => new Promise(r => setTimeout(r, ms));
// what differs in a page that did not match: its size against the published one and the scripts it loads from elsewhere
const odd = (t, buf, v) => ({ len: buf.byteLength, vlen: v.len || 0, src: [...t.matchAll(/<script[^>]*\ssrc=["']?([^"' >]+)/gi)].map(m => m[1].slice(0, 60)).slice(0, 3) });
async function pull() {
  const had = await have();
  let v; try { v = (await get('version.json?' + Date.now(), { cache: 'no-store' }, 20000, r => r.json())).body; } catch (e) { await note({ why: 'net', had }); return had; }
  if (!v || !(v.n > had)) { await note({ why: 'same', srv: v ? v.n : 0, had }); return had; }
  // Right after a deploy the CDN gives the new version.json with the page of the deploy before, or a page that is still on its
  // way: such a page is asked for again a few times, further apart each time, past every cache, before this check gives up
  // (the game checks again in 45 s anyway).
  let fail = null, seen = '';
  for (const pause of [0, 4000, 12000, 30000]) {
    if (pause) await wait(pause);
    // the page past the HTTP cache (revalidated with the server; later tries take it anew), read to the end before anything is stored
    let r, buf; try { ({ r, body: buf } = await get('./', { cache: pause ? 'reload' : 'no-cache' }, 180000, r => r.arrayBuffer())); } catch (e) { fail = { why: 'net' }; continue; }
    if (!r.ok) { fail = { why: 'http', code: r.status }; if (r.status < 500) break; continue; }
    const text = new TextDecoder().decode(buf), b = buildOf(text);
    // another build (the CDN still gives the page before the last deploy, or a sign-in page) or a page cut short
    if (b !== v.n) { fail = { why: 'build', page: b }; continue; }
    if (!/<\/html>\s*$/.test(text)) { fail = { why: 'cut' }; continue; }
    // the bytes that were published, or (a script put into the page on the way) the game's own code that was published
    // Two downloads in a row that bring the very same bytes of the right build are what this device gets from the server
    // (a reload would show the same page), not a transfer that broke on the way: they are kept too, or one change on the way
    // that the checks above miss would keep the device on its old copy for good.
    let how = 'ok';
    const hb = await sha(buf);
    if (v.h ? hb !== v.h : buf.byteLength < 100000) {
      if (v.hc && await sha(new TextEncoder().encode(core(text))) === v.hc) how = 'core';
      else if (seen === hb) how = 'twice';
      else { seen = hb; fail = { why: 'hash', ...odd(text, buf, v) }; continue; }
      fail = odd(text, buf, v);
    }
    try { await (await caches.open(STORE)).put(KEY, new Response(buf, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-build': String(v.n) } })); }
    catch (e) { await note({ why: 'store', e: String(e && (e.name || e)).slice(0, 80), srv: v.n, had }); return had; }   // no room on the device
    await note({ why: how, srv: v.n, had: v.n, ...(how !== 'ok' ? fail : {}) });
    return v.n;
  }
  await note({ ...fail, srv: v.n, had });
  return had;
}

// the same answer with the headers of an isolated page (COOP same-origin, COEP require-corp): the way of coi-serviceworker
const iso = (r, on) => {
  if (!on || !r || !r.status) return r;
  const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp');
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
};

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(stage()); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url); if (u.origin !== self.location.origin || q.method !== 'GET') return;
  if (u.pathname === BASE + 'sw-stage') return e.respondWith(stage().then(async n => new Response(JSON.stringify({ sw: 1, n, last: await last() }), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })));
  if (q.mode !== 'navigate' || (u.pathname !== BASE && u.pathname !== BASE + 'index.html')) return;
  // the page: our copy when there is one (and a look at the server afterwards, so the next visit is fresh even if the page
  // that runs never asks), the network otherwise
  // The page is cross-origin isolated (docs/ARCHITECTURE.md "Threads for the kernels: the page is isolated"): it is given the two
  // headers GitHub Pages cannot send itself, so it has SharedArrayBuffer and WASM threads. ?coi=0 gives the page as the server
  // sends it (the way back if a device or a resource of another origin ever fails on an isolated page).
  const on = u.searchParams.get('coi') !== '0';
  e.respondWith(caches.open(STORE).then(c => c.match(KEY)).then(hit => { if (!hit) return fetch(q).then(r => iso(r, on)); e.waitUntil(stage()); return iso(hit, on); }, () => fetch(q)));
});
