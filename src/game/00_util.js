// ---------- the same code also runs inside worker threads (see LodPool in 32_land.js) ----------
// A worker has no page, no canvas and no graphics. There everything of the page is replaced by one "hole": an object that
// accepts any call and any property and stands for 0 in arithmetic. The game code loads as usual, nothing is drawn, and
// the worker only answers requests to build far tiles from the same deterministic generators.
const IN_WORKER = typeof document === 'undefined';
// The day and night cycle in real seconds (the clock itself is Walk.dayT): the sun crosses the sky in 18 minutes (7:00 → 21:00), the moon
// in 6 minutes (21:00 → 7:00). HOUR_S is how long a game hour lasts by day; everything timed in game hours (walking speeds of the
// residents, the ferry) is derived from it, so changing the length of the day here keeps their real pace.
// The gravity of the world, cells/s² (a cell is 20 cm: 12.4 m/s², a little more than the Earth's, for the feel of a jump). Whatever
// falls, jumps, flies as a ball, hangs as a rope or leans in a turn of a board reads this one number (the law of falling: 71_drop.js).
const GRAV = 62, NAVI_CARW = 3;
const DAY_S = 1080, NIGHT_S = 360, CYC_S = DAY_S + NIGHT_S, HOUR_S = DAY_S / 14;
if (IN_WORKER) {
  const g = globalThis, hole = new Proxy(function () {}, {
    get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === Symbol.iterator ? function* () {} : k === 'then' ? undefined : k === 'length' || k === 'size' || k === 'live' ? 0 : hole,
    apply: () => hole, construct: () => hole, set: () => true, has: () => false, deleteProperty: () => true,
  });
  for (const k of ['document', 'window', 'navigator', 'localStorage', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'AudioContext', 'webkitAudioContext', 'Image', 'history', 'screen', 'visualViewport', 'ResizeObserver', 'alert', 'confirm', 'getComputedStyle', 'DeviceOrientationEvent', 'DeviceMotionEvent', 'MutationObserver', 'location', 'XRWebGLLayer', 'XRRigidTransform']) if (!(k in g)) g[k] = hole;
  if (g._wk) {
    const ext = 'gl canvas Blade compile Stats FS_MAIN PM M_BLOCK Mesh QMesh Camera Render Horizon Sky Shadow Splash Smoke SMOKE Shade SHADE Vis VIS SimState Sfx SFX_FURN Music Babble LightVol LIGHT_GAP '
      + 'Quality Mouse Walk PW Build Drop Lock Dm Nav Occ Sim Spawn Aqua Etho Fauna FAUNA_SAY Flock FLOCK_DT FLOCK_DOG _turnF Legend Nest Night Aim Kin Minimap BigMap '
      + 'Navi Pilot PILOT_TR Plan RS Vcls VCLS Veh Movers Town TOWN_EMO TOWN_COL TOWN_NAMES TOWN_VEH RdFar Save GEN VR Life Ppl Feed posed Legs Grip Side Airway Ferry '
      + 'Boat Flood Wet Hull Helm Lift Hoist HOIST HOIST_RUN HOIST_PH Mill Plane Rent Ball BALL Bear Crash Dent Drive Glide Kick Hitch Hover Jam Radio Horn Roll Rotor Sit Susp Use Arm Art Bascule Shut '
      + 'Boom BoomCore Camp Caravan Evt Fair Fest Finds Fire Fix Fp Grass GRASS Ice IceVan Jet Lamps Law LAW Leash Me Mind PlazaLife Post Quake Relax Slip Taxi Till Train '
      + 'Ufo Who Catalog Favs Net Voice Pal UIStart P Perf Game News setLang OWN_U CRASH_DUST DRIVE_STEP LIFE_DOGS FEST_AT _turn LIFE_FUR SIM BALL_G '
      + 'FarLayer LIGHT_REACH PH EYE Cars ROUND SKY CRASH SUSP YARD WATER NB multi timed frame bench lastT Bg';
    for (const k of ext.split(' ')) if (!(k in g)) g[k] = hole;
  }
  for (const k of ['innerWidth', 'innerHeight', 'devicePixelRatio']) if (!(k in g)) g[k] = 1;
  if (!g.addEventListener) g.addEventListener = () => {};
}
// the text of this very script: worker threads strip client-only sections via wkSrc(SELF_SRC) before spawning
const SELF_SRC = (typeof self !== 'undefined' && self.SELF_SRC) || (!IN_WORKER && document.currentScript ? document.currentScript.textContent : '');
const wkSrc = s => 'self._wk=1;' + s.replace(/try\{self\._w0&&self\._w0\(\)\}catch\([^)]*\)\{\}[\s\S]*?try\{self\._w1&&self\._w1\(\)\}catch\([^)]*\)\{\}/g, '');
const SELF_WK_SRC = () => SELF_SRC ? wkSrc(SELF_SRC) : '';
let ITEM_EN = {}, SLOT_EN = {}, ITEM_DEFS = [];
const madeId = (L, id) => { if (L && L.made) { if (L.nat[id]) L.clash = (L.clash | 0) + 1; else L.made[id] = 1; } return id; };
function wasmBytes(s) {
  if (s.slice(0, 7) === 'AGFzbQE') {
    const b = atob(s), n = b.length, u = new Uint8Array(n);
    for (let i = 0; i < n; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  const A = "!#$%&'()*+,-./0123456789:;=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~";
  const T = new Int16Array(128).fill(-1); for (let i = 0; i < 91; i++) T[A.charCodeAt(i)] = i;
  const n = s.length, u = new Uint8Array(n); let o = 0, v = -1, b = 0, k = 0;
  for (let i = 0; i < n; i++) {
    const c = s.charCodeAt(i), d = c < 128 ? T[c] : -1; if (d < 0) continue;
    if (v < 0) v = d;
    else { v += d * 91; b |= v << k; k += (v & 8191) > 88 ? 13 : 14; do { u[o++] = b & 255; b >>= 8; k -= 8; } while (k > 7); v = -1; }
  }
  if (v > -1) u[o++] = (b | (v << k)) & 255;
  return u.slice(0, o);
}
// ---------- utilities ----------
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lmod = (a, n) => (a % n + n) % n;   // the remainder that is never negative
const lerp = (a, b, t) => a + (b - a) * t;
// Apple iOS CAMediaTimingFunctionEaseInEaseOut: cubic-bezier(.42, 0, .58, 1), solved by Newton's method
function iosEase(u) {
  u = clamp(u, 0, 1); let t = u;
  for (let i = 0; i < 6; i++) {
    const m = 1 - t, x = 1.26 * t * m * m + 1.74 * t * t * m + t * t * t - u;
    const d = 1.26 * m * m + .96 * t * m + 1.26 * t * t;
    if (Math.abs(x) < 1e-5 || d < 1e-6) break;
    t = clamp(t - x / d, 0, 1);
  }
  return t * t * (3 - 2 * t);
}
const TAU = Math.PI * 2, HALF_PI = Math.PI / 2;
const _wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
// Sine, cosine and arctangent from + − × ÷ and floor alone, so the Rust core (wasm/src/world.rs) gives the very same bits: Math.sin and
// Math.atan2 differ in the last bits between engines. For what must come out the same on both sides (where rubble lands); error below
// 1e-7 (dsin, dcos) and 1e-5 (datan2)
function dsin(x) {
  let r = x - Math.floor(x / TAU + .5) * TAU;   // -π … π
  if (r > HALF_PI) r = Math.PI - r; else if (r < -HALF_PI) r = -Math.PI - r;
  const q = r * r;
  return r * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 + q * (-1 / 39916800))))));
}
function dcos(x) { return dsin(x + HALF_PI); }
function datan2(y, x) {
  const ax = Math.abs(x), ay = Math.abs(y), mx = ax > ay ? ax : ay; if (mx === 0) return 0;
  const z = (ax > ay ? ay : ax) / mx, q = z * z;
  let r = z * (.999866 + q * (-.3302995 + q * (.180141 + q * (-.085133 + q * .0208351))));
  if (ay > ax) r = HALF_PI - r; if (x < 0) r = Math.PI - r; return y < 0 ? -r : r;
}
const now = () => performance.now();

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// a handy wrapper around the PRNG
function RNG(seed) {
  const r = mulberry(seed);
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  r.range = (a, b) => a + r() * (b - a);
  r.shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };
  return r;
}
const hex2rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const rgb2hex = (r, g, b) => '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);

// Can a finger move what is under it? True when the touched element or anything it stands in really scrolls right now: its overflow
// lets it (auto or scroll, along either axis) and it holds more than it shows; a field of text counts too (the caret and the
// selection follow the finger). The page stops every other touch move (99_main.js) so that the game, not the browser, has the
// gesture. Asked of the element and never of a list of panels: a panel that overflows scrolls with no line of its own anywhere.
function scrollsAt(t, cs = getComputedStyle) {
  for (let e = t; e && e.nodeType === 1; e = e.parentElement) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) return true;
    const s = cs(e), can = v => v === 'auto' || v === 'scroll';
    if (can(s.overflowY) && e.scrollHeight > e.clientHeight + 1 || can(s.overflowX) && e.scrollWidth > e.clientWidth + 1) return true;
  }
  return false;
}
function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// A piece of work written as a generator of steps (it stops where a frame may take the thread back), run to its end at once → what
// it returns. The one body serves both: who cannot wait runs it whole, the queue of jobs runs it a few steps a frame (29_jobs.js;
// Settle.planG, Weave.frontG)
const runG = g => { let r; while (!(r = g.next()).done); return r.value; };
const store = {
  get(k, d) { if (IN_WORKER) return d;   // a worker has no storage: the default, never the "hole" (which reads as 0 and broke new Set(store.get(…)))
    try { const v = localStorage.getItem('hsh.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  ro: 0,   // 1: a page that keeps nothing (98_film.js): what it would write is dropped
  set(k, v) { if (this.ro) return true; try { localStorage.setItem('hsh.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem('hsh.' + k); } catch (e) {} },
};

// ---------- Log: what happened on this device, kept for after a crash ----------
// A phone browser has no console at hand, and a page killed for memory leaves nothing behind. So the page keeps the last
// lines of its own story in localStorage: errors (with stacks), rejected promises, console output, a lost graphics context,
// worker failures, taps on the HUD (`crumb`), plus a snapshot of the state every 2 s (what was on screen, memory, quality).
// The next start moves the story of a visit that ended without a goodbye (see Mem.init) to `logc` and offers it (News 'log'
// card: show, copy, share); ☰ → System → 🧾 shows it until it was copied or shared, or a newer build ended a visit well. Nothing here may throw or block: every write is
// capped, repeated lines fold into one with a count, storage is written at most every 2 s (at once for an error).
const Log = {
  N: 160, t0: Date.now(), lines: [], ctx: '', dev: '', gl: false, dirty: false, end: '', crash: null, fresh: false, told: false,
  add(k, s) {
    if (IN_WORKER) return;
    s = String(s == null ? '' : s).slice(0, k === 'err' ? 1500 : 400);
    const L = this.lines, l = L[L.length - 1];
    if (l && l[1] === k && l[2] === s) { l[3] = (l[3] || 1) + 1; l[0] = Date.now() - this.t0; }
    else { L.push([Date.now() - this.t0, k, s]); if (L.length > this.N) L.splice(0, L.length - this.N); }
    this.dirty = true; if (k === 'err' || k === 'gl' || k === 'worker') this.save();
  },
  crumb(s) { this.add('ui', s); },
  // one line from anything (an Error with its stack, an event, an object)
  str(v) {
    if (v && v.stack) return (v.message && !String(v.stack).includes(v.message) ? v.message + '\n' : '') + v.stack;
    if (v && typeof v === 'object') { try { return JSON.stringify(v).slice(0, 400); } catch (e) { return String(v); } }
    return String(v);
  },
  // wd: the code of the world last played in (the place of a report can be visited again only in its world)
  wd: '', world() { try { const w = Walk.w; if (w && w.code) this.wd = Save.code(w) || w.code; } catch (e) {} return this.wd; },
  // how: the way this visit began (a visit that ends seconds after it began is judged by what was in the tab before it): the kind of
  // navigation, which page of this tab it is, and how long after the last record of the visit before it, with that visit's end
  how: '', born(prev, now, nav, nth) {
    const e = prev && prev.ts ? ` · ${Math.max(0, Math.round((now - prev.ts) / 1000))} s after v${prev.n} (${prev.end === 'bye' ? 'closed normally' : prev.end === 'lost' ? 'graphics context lost' : 'no goodbye'})` : prev ? '' : ' · first visit';
    return `${nav || '?'} · page ${nth} of this tab${e}`;
  },
  rec() { return { n: BUILD.n, t0: this.t0, ts: Date.now(), end: this.end, ctx: this.ctx, dev: this.dev, wd: this.world(), how: this.how, lines: this.lines }; },
  save() { if (IN_WORKER) return; this.dirty = false; if (!store.set('log', this.rec())) { this.lines.splice(0, this.lines.length >> 1); store.set('log', this.rec()); } },
  // the state right now, one line (each part guarded: the modules may not exist yet, or be half way)
  snap() {
    const p = [], q = f => { try { const v = f(); if (v) p.push(v); } catch (e) {} };
    q(() => Game.state); q(() => Walk.p && Game.state === 'walk' && `@${Walk.p.x | 0},${Walk.p.y | 0},${Walk.p.z | 0}`);
    q(() => BigMap.on && 'bigmap z' + (+BigMap.z).toFixed(2)); q(() => Walk.ride && 'ride'); q(() => VR.two && 'vr'); q(() => Net.role && 'net ' + Net.role);
    q(() => `Q${Quality.cur().toFixed(1)}` + (Quality.pk ? ` res 1/${Quality.pk}` : '')); q(() => `${Math.round(Mem.mb())}/${Math.round(Mem.budget)} MB (gpu ${Math.round(Mem.gpu / 1048576)} cpu ${Math.round(Mem.cpu / 1048576)} tex ${Math.round(Mem.tex / 1048576)} world ${Math.round(Mem.world / 1048576)})`);
    q(() => performance.memory && `heap ${Math.round(performance.memory.usedJSHeapSize / 1048576)}/${Math.round(performance.memory.jsHeapSizeLimit / 1048576)} MB`);
    q(() => Render.rt && `${Render.rt.w}×${Render.rt.h}`); q(() => document.hidden && 'hidden');
    return new Date().toTimeString().slice(0, 8) + ' ' + p.join(' · ');
  },
  device() {
    const n = navigator, p = [n.userAgent];
    try { p.push(`${screen.width}×${screen.height} @${devicePixelRatio} view ${innerWidth}×${innerHeight}`, 'lang ' + (n.language || '?')); } catch (e) {}
    if (n.deviceMemory) p.push('deviceMemory ' + n.deviceMemory + ' GB'); if (n.hardwareConcurrency) p.push(n.hardwareConcurrency + ' cores');
    try { if (matchMedia('(display-mode: standalone)').matches || n.standalone) p.push('home screen app'); } catch (e) {}
    try { const x = gl.getExtension('WEBGL_debug_renderer_info'); p.push('GL ' + (x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) + ', max tex ' + gl.getParameter(gl.MAX_TEXTURE_SIZE)); } catch (e) {}
    return p.join(' · ');
  },
  init() { if (!IN_WORKER) try { this.start(); } catch (e) {} },   // the log must never stop the game
  start() {
    const prev = store.get('log', null);
    // the last visit ended without a goodbye (killed, crashed) or by a lost graphics context: its story is the crash log
    if (prev && prev.lines && (Mem.gone || prev.end === 'lost')) { prev.why = prev.end === 'lost' ? 'gl' : 'gone'; prev.at = Date.now(); store.set('logc', prev); this.fresh = true; }
    this.crash = store.get('logc', null);
    // The story of a crash is told until it was handed over (copied or shared: sent) or a newer build ended a visit well. A crash that
    // was reported, or that a later build no longer has, is not told again with every report (the freeze of build 481 headed the
    // reports of 484 and 485)
    if (this.crash && !this.fresh && prev && prev.n > this.crash.n && prev.end === 'bye') { this.crash = null; store.del('logc'); }
    let nav = '', nth = 1; try { const e = performance.getEntriesByType('navigation')[0]; nav = e && e.type || ''; } catch (e) {}
    try { nth = (+sessionStorage.getItem('hsh.nth') || 0) + 1; sessionStorage.setItem('hsh.nth', String(nth)); } catch (e) {}
    this.how = this.born(prev, Date.now(), nav, nth);
    this.dev = this.device(); this.ctx = this.snap(); this.save();
    const C = console;
    for (const k of ['error', 'warn', 'log', 'info']) { const f = C[k]; if (typeof f === 'function') C[k] = function () { try { Log.add(k === 'error' ? 'cerr' : k, [...arguments].map(v => Log.str(v)).join(' ')); } catch (e) {} return f.apply(this, arguments); }; }
    // (Chrome's stack starts with "Error: message" again, Safari's has only the frames)
    addEventListener('error', e => { const x = e.error, st = x && x.stack ? String(x.stack).replace(x.name + ': ' + x.message + '\n', '') : ''; this.add('err', (e.message || 'error') + (e.filename ? ` @ ${e.filename.split('/').pop().slice(0, 40)}:${e.lineno}:${e.colno}` : '') + (st ? '\n' + st : '')); }, true);
    addEventListener('unhandledrejection', e => this.add('err', 'promise: ' + this.str(e.reason)));
    addEventListener('pagehide', () => { if (!this.end) this.end = 'bye'; this.ctx = this.snap(); this.save(); });
    addEventListener('pageshow', () => { if (this.end === 'bye') this.end = ''; });
    document.addEventListener('visibilitychange', () => { this.add('vis', document.hidden ? 'hidden' : 'shown'); this.ctx = this.snap(); this.save(); });
    setInterval(() => { if (!this.gl) { this.dev = this.device(); this.gl = /GL /.test(this.dev); } this.ctx = this.snap(); this.save(); }, 2000);
  },
  // a lost graphics context: written at once, the reload that follows must not hide it
  lost() { this.add('gl', 'webglcontextlost · ' + this.snap()); this.end = 'lost'; this.save(); },
  // the whole text of a log, for the eyes and for sharing
  text(r) {
    if (!r) return '';
    const d = t => { const x = new Date(t); return x.toLocaleDateString() + ' ' + x.toTimeString().slice(0, 8); };
    const why = r.why === 'freeze' ? 'froze for good (watchdog)' + (r.frz ? ': ' + r.frz.c : '') : r.why === 'gl' ? 'graphics context lost' : r.why === 'gone' ? 'ended without a goodbye (killed or crashed)' : r.end === 'bye' ? 'closed normally' : 'running';
    return [`Homy v${r.n} · ${d(r.t0)} · ${why}`, r.dev || '', 'last: ' + (r.ctx || '?')].concat(r.wd ? ['world: ' + r.wd] : [], r.how ? ['start: ' + r.how] : [], [''])
      .concat((r.lines || []).map(l => `+${(l[0] / 1000).toFixed(1)}s [${l[1]}]${l[3] > 1 ? ' ×' + l[3] : ''} ${l[2]}`)).join('\n');
  },
  // handed over: no later report tells it again; the card that shows it keeps it until this visit ends
  sent() { if (this.crash && !this.told) { this.told = true; store.del('logc'); } },
  all() { return (this.crash && !this.told ? '=== CRASH ===\n' + this.text(this.crash) + '\n\n' : '') + '=== NOW ===\n' + this.text((this.ctx = this.snap(), this.rec())); },
};

let toastT = 0;
function toast(msg, ms) {
  let t = $('#toast');
  if (!t) { t = el('<div id="toast" class="toast"></div>'); $('#ui').appendChild(t); }
  t.textContent = msg; t.classList.remove('hidden'); // (a marked string: the observer shows it in the current language)
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms || 1800);
}

// ---------- Mem: how much memory the game may take on this device ----------
// A browser gives a page no way to ask how much memory is left, and a phone simply kills a page that takes too much
// (the page "reloads by itself"). So the game counts its own big things (vertex buffers on the graphics card, voxel
// chunks, drawn models of the catalog, render targets) and keeps their sum under a budget:
// - the budget starts from the kind of device (a phone, a tablet, a computer; the memory the browser reports, where it does);
// - a page that died without saying goodbye (killed for memory, the graphics context lost) starts again with a
//   smaller budget: `lvl` counts such deaths and each one takes 35% off. A new build of the game forgives one of them;
// - Quality reads `over()` every second and lowers the one quality number while the sum is above the budget, and the
//   catalog and the world free what they do not show (Lib.trim, Land.update).
const MEM_BASE = { page: 20, worker: 17 };   // MB a thread holds besides the parts of 97_mem.js (see there)
// The bottom of the budget, MB. A page that died starts lighter (Mem.lvl), and the quality is what gives the memory back: the picture
// and how far the land is made. What no quality gives back stands under it: the light volume 31 MB, the shadow map 10, the horizon 7 to
// 28, a worker with its copy of the game 45, the columns under the feet. Measured on a phone (tools/mem.test.mjs, part ladder): at 165 MB
// the quality still settles at 2 or more with its worker; at 110 and 90 MB (the old third and fourth rungs) it fell to 0 and stayed
// there, the worker was gone, every column was made on the page, and the page died as before. A rung under the bottom takes the picture
// and gives nothing.
const MEM_FLOOR = 165, MEM_STEP = .65, MEM_GOOD = 600, MEM_WAITS = 6;
const MEM_ALL = 1.2;   // the whole count of a device (the picture and the land, JavaScript, the workers) may be this many budgets (Mem.over)
const Mem = {
  gpu: 0, cpu: 0, tex: 0, world: 0, lvl: 0,   // world — the voxel columns of the world the player is in (Land.mem, refreshed once a second)
  died: false, budget: 1024, phone: false,
  init() {
    if (IN_WORKER) return;
    const ua = navigator.userAgent || '', pad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), phone = /iPhone|iPod|Android.*Mobile|Mobile.*Firefox/.test(ua), mob = phone || pad || /Android/.test(ua), dm = navigator.deviceMemory || 0;
    this.phone = phone; this.mob = mob;
    let base = phone ? 260 : mob ? 420 : 2048;
    if (dm) base = mob ? clamp(dm * 70, 140, 480) : clamp(dm * 400, 500, 3200);   // deviceMemory tops out at 8 GB, so a computer gets room to grow
    // "I am alive" is written in two places: for this tab alone (it survives the reload the browser does after it has killed
    // the page) and for all tabs with the time (a tab closed after the crash; a fresh time means another tab of the game is open)
    const tab = { get() { try { return sessionStorage.getItem('hsh.run'); } catch (e) { return null; } }, set(v) { try { v ? sessionStorage.setItem('hsh.run', v) : sessionStorage.removeItem('hsh.run'); } catch (e) {} } };
    const st = this.st = store.get('mem', null) || { lvl: 0, n: BUILD.n }, all = +store.get('run', 0) || 0, run = tab.get() || (all && Date.now() - all > 8000);
    // The ladder has a bottom where a step still helps (MEM_FLOOR), and no rung under it: this.top is the deepest level of this device.
    // A level stored deeper (by a build without the bottom) is brought up to it. What this start makes of the stored level: turn().
    const top = this.top = this.rungs(base);
    this.gone = !!run;   // (Log keeps the story of such a visit, tests included)
    this.died = !!run && !navigator.webdriver;   // the last visit ended without a goodbye
    this.turn(st, top, this.died, BUILD.n);
    this.lvl = st.lvl; store.set('mem', st); store.del('run'); tab.set(null); this.tab = tab;
    this.budget = this.at(base, this.lvl);
    // "I am alive" while the page is on screen; taken away on every ordinary way out
    const beat = () => { if (!document.hidden && !this.bye) { store.set('run', Date.now()); tab.set('1'); } };
    // ... and every beat on screen is 3 s of play without a death: the time that gives a level back (turn()), kept once in 30 s and on the way out
    let nb = 0; setInterval(() => { beat(); if (!document.hidden && !this.bye && this.owes(st)) { st.t = (st.t || 0) + 3; if (++nb % 10 === 0) store.set('mem', st); } }, 3000); beat();
    const out = () => { store.del('run'); tab.set(null); if (this.owes(st)) store.set('mem', st); };
    addEventListener('pagehide', () => { this.bye = true; out(); }); addEventListener('beforeunload', () => { this.bye = true; out(); });
    addEventListener('pageshow', () => { this.bye = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden) out(); else beat(); });
  },
  // The budget of a device (base, MB) after lvl deaths: a third less a death, down to MEM_FLOOR and no further (a device whose base is
  // under it keeps its base). rungs(): the deepest level that still changes the number.
  at(base, lvl) { return Math.max(Math.min(base, MEM_FLOOR), base * Math.pow(MEM_STEP, lvl)); },
  rungs(base) { let n = 0; while (n < 6 && this.at(base, n) > Math.min(base, MEM_FLOOR)) n++; return n; },
  // The way back up. What a start makes of the stored state st = { lvl, n: the build, t: seconds of play on screen with no death since the
  // level last changed (over any number of visits), up: the last change gave a level back, k: how many times the wait was doubled }:
  // a death takes a level; a new build gives one back; wait(st) seconds of play without a death give one back too. A death that follows
  // a level given back doubles the wait (up to MEM_WAITS times), a level that held for its wait halves it again: a device that has no room
  // for its base budget tries it rarely, a device that died of something else is back at it within minutes of play.
  wait(st) { return MEM_GOOD * Math.pow(2, clamp(st.k || 0, 0, MEM_WAITS)); },
  owes(st) { return st.lvl > 0 || !!st.up || st.k > 0; },   // is there anything the time counts towards
  turn(st, top, died, n) {
    st.lvl = Math.min(st.lvl || 0, top); st.t = st.t || 0; st.k = st.k || 0; const was = st.up;
    if (st.n !== n) { if (st.lvl > 0) { st.lvl--; st.up = 1; st.t = 0; } st.n = n; }
    if (died) { st.lvl = Math.min(top, st.lvl + 1); if (was) st.k = Math.min(MEM_WAITS, st.k + 1); st.up = 0; st.t = 0; }
    else if (st.t >= this.wait(st)) { if (st.up) st.k = Math.max(0, st.k - 1); if (st.lvl > 0) { st.lvl--; st.up = 1; } else st.up = 0; st.t = 0; }
    return st;
  },
  // a death the page saw coming (the graphics context is lost): counted here, so the next start is lighter
  fail() { const st = this.st || { lvl: 0, n: BUILD.n }; st.lvl = Math.min(this.top, st.lvl + 1); if (st.up) st.k = Math.min(MEM_WAITS, (st.k || 0) + 1); st.up = 0; st.t = 0; st.n = BUILD.n; store.set('mem', st); this.bye = true; store.del('run'); if (this.tab) this.tab.set(null); },
  // textures of a fixed purpose (render targets, shadow maps): each reports its size under a name
  texs: {}, setTex(k, n) { this.tex += n - (this.texs[k] || 0); this.texs[k] = n; },
  mb() { return (this.gpu + this.cpu + this.tex + this.world) / 1048576; },
  // What the browser itself tells of the page's memory, bytes (0 = it tells nothing). heap: the JS heap, Chromium only. page: the whole
  // page with its workers (performance.measureUserAgentSpecificMemory), only on a cross-origin isolated page; a measurement takes the
  // browser seconds, so measure() asks and the answer is there for the next look. No browser tells the memory of the graphics card:
  // that part is the game's own count (mb) against its budget.
  page: 0,
  heap() { const m = self.performance && performance.memory; return m && m.usedJSHeapSize || 0; },
  measure() {
    if (this.meas || !self.crossOriginIsolated || !performance.measureUserAgentSpecificMemory) return;
    this.meas = true; performance.measureUserAgentSpecificMemory().then(r => { this.page = r.bytes || 0; this.meas = false; }, () => { this.meas = false; });
  },
  // ONE BUDGET FOR ALL THREADS. A worker's caches follow the reach of the view just as the page's buffers do, so its land has a part
  // of the same budget (share, bytes: WK_CAP in 32_land.js) and trims itself to it (LodPool.wtrim). What the workers hold beyond
  // their shares (wover, from their answers to LodPool.ask) weighs on over() like anything of the page: the quality takes the reach
  // down, and the reach is what fills a worker. A worker inside its share weighs nothing here, as before.
  wover: 0,
  share() { return Math.min(WK_CAP.max, WK_CAP.part * this.budget) * 1048576; },
  // THE BUDGET SEES THE WHOLE COUNT. budget bounds what the quality gives back (mb: the picture, the reach of the land). The system
  // ends a page for everything it holds, and the rest (js: what JavaScript keeps on the page, wk: the worker threads) moved between
  // 30 and 130 MB in one visit of a phone while mb stood inside its budget: both visits ended seconds after the sum of all three had
  // passed 335 MB, with mb at 246 and 248 of 260. So the whole count has a bound of its own, MEM_ALL budgets, and over() is the
  // fuller of the two. more: bytes a step about to be taken would add.
  whole() { return this.mb() + (this.js + this.wk) / 1048576; },
  over(more = 0) { const m = more / 1048576; return Math.max((this.mb() + m + this.wover / 1048576) / this.budget, (this.whole() + m) / (this.budget * MEM_ALL)); },
  small() { return this.budget < 400; },
  // ---- what JavaScript itself holds: the part of the page's memory the sum above leaves out ----
  // mb() is what the quality can give back (the picture, the reach of the land). The plans of the towns, the caches of the terrain and
  // the roads, the lots of the street, the kernels and, most of all, the worker threads (each a second copy of the game with caches of
  // its own) are memory too, and a phone kills the page for them just the same: measured on a phone's profile, 130 MB at the start and
  // 210 MB after 25 minutes of travel that mb() never saw. No browser but Chromium tells a page its heap, and none tells it of a worker,
  // so this is a count of our own: every module that keeps something says what it weighs (reg, 97_mem.js), a worker answers with its
  // own sum when asked (LodPool.ask), and tools/leak.test.mjs holds the count against what the browser says. js and wk do not steer the
  // quality (a constant in the sum would only blunt over()); they bound the caches (LodPool.renew), stand in the Memory row of the menu
  // and go into the log, so a report of a page that died names who was big.
  parts: [], jsv: {}, js: 0, jsN: 0, jsT: -1e9, round: 5000, wk: 0, wks: [],
  reg(name, fn, every = 0) { this.parts.push([name, fn, every * 1000, -1e9]); },   // every: a part that walks much is weighed no more often than that, seconds
  // the log keeps the whole picture once a minute and whenever it has grown by a tenth: the last such line of a page that died says
  // what it held (the game's sum of its budget, JavaScript by part, the workers)
  note(t) {
    const all = this.mb() + (this.js + this.wk) / 1048576; if (t - (this.noteT || 0) < 60000 && all < (this.noteV || 0) * 1.1) return; this.noteT = t; this.noteV = all;
    Log.add('mem', `game ${Math.round(this.mb())}/${Math.round(this.budget)} js ${Math.round(this.js / 1048576)} (${this.heavy(4).join(', ')}) workers ${Math.round(this.wk / 1048576)}${typeof LodPool !== 'undefined' && LodPool.ws ? ' ×' + LodPool.ws.length + (LodPool.ws[0] && LodPool.ws[0].mtop ? ' (' + LodPool.ws[0].mtop.slice(0, 3).join(', ') + ')' : '') : ''}`);
  },
  // The page calls this every frame, and the count keeps a pace of its own: its readers (the Memory row of the menu, the line of the
  // log) read once in five seconds, so a round over all the parts takes `round` ms, one part at a time (no frame pays for the whole
  // count, and a frame between two parts pays one comparison). The first round goes a part a frame: the count is whole right after a
  // start. Weighed a part a frame, the parts that walk what they weigh (lots, tiles, plans) were 1-6% of the frame's work and megabytes
  // of garbage a second (tools/memcount.test.mjs). A worker counts all of them when it is asked (all).
  step(force, t = now()) {
    const P = this.parts; if (!P.length) return; if (!force) { if (this.jsN >= P.length && t - this.jsT < this.round / P.length) return; this.jsT = t; }
    const p = P[this.jsN++ % P.length], k = p[0]; if (!force && t - p[3] < p[2]) return; p[3] = t;
    let v = 0; try { v = +p[1]() || 0; } catch (e) { v = 0; } this.js += v - (this.jsv[k] || 0); this.jsv[k] = v;
  },
  all() { for (let i = 0; i < this.parts.length; i++) this.step(true); return this.js; },
  // for a test or a hunt: the terrain's count key by key, KB (the biggest)
  dbg() { const o = []; for (const L of this.lands()) for (const k of Object.keys(L.T)) { const v = Math.round(this.est({ [k]: L.T[k] }, 3) / 1024); if (v > 200) o.push([k, v]); } return o.sort((a, b) => b[1] - a[1]).slice(0, 14).map(e => e.join(' ')).join(', '); },
  heavy(n) { return Object.entries(this.jsv).filter(e => e[1] >= 524288).sort((a, b) => b[1] - a[1]).slice(0, n).map(e => e[0] + ' ' + Math.round(e[1] / 1048576)); },
  // What a thing weighs, bytes: the buffers of the typed arrays reachable from it within `depth` steps (each buffer once) and an
  // estimate of the objects on the way (a header and 8 bytes a field or an element). At most `max` things are looked at, and a land,
  // a terrain or a dense world met on the way (`mbig` on their prototypes) is somebody else's to count.
  weigh(o, depth = 3, max = 2000, seen) {
    if (!seen) seen = new Set(); let n = 0; const st = [o, depth];
    while (st.length && max-- > 0) {
      const d = st.pop(), v = st.pop(); if (v === null || typeof v !== 'object') continue;
      if (ArrayBuffer.isView(v) || v instanceof ArrayBuffer) { const b = v.buffer || v; if (!seen.has(b)) { seen.add(b); n += b.byteLength; } continue; }
      if (seen.has(v) || (v.mbig === true && v !== o)) continue; seen.add(v);
      if (v instanceof Map) { n += 48 + v.size * 40; if (d > 0) for (const x of v.values()) { if (x !== null && typeof x === 'object') st.push(x, d - 1); } }
      else if (v instanceof Set) { n += 48 + v.size * 24; if (d > 0) for (const x of v) { if (x !== null && typeof x === 'object') st.push(x, d - 1); } }
      else if (Array.isArray(v)) { n += 16 + v.length * 8; if (d > 0) for (let i = 0; i < v.length; i++) { const x = v[i]; if (x !== null && typeof x === 'object') st.push(x, d - 1); } }
      else {
        if (v.buffer instanceof ArrayBuffer) { if (!seen.has(v.buffer)) { seen.add(v.buffer); n += v.buffer.byteLength; } continue; }   // a WebAssembly.Memory
        let ks; try { ks = Object.keys(v); } catch (e) { continue; } n += 24 + ks.length * 8;
        if (d > 0) for (let i = 0; i < ks.length; i++) { const ds = Object.getOwnPropertyDescriptor(v, ks[i]), x = ds && ds.value; if (x !== null && typeof x === 'object') st.push(x, d - 1); else if (typeof x === 'string') n += x.length; }
      }
    }
    return n;
  },
  // The caches a module hangs on itself (the terrain: forty maps that grow with the land seen), weighed without walking them: for
  // every map, set and array of the object its size × the average weight of a dozen entries taken evenly, typed arrays as they are,
  // a plain object of such (the road net) the same way one step down. skip: the keys counted elsewhere. seen: what is weighed already
  // (Mem.weigh's set) and so counts for nothing here: a sample that reaches a thing many entries share (a port → its settlement →
  // the ground record of the town, 200 KB) was multiplied by the size of its map, and the terrain of a worker read 37 MB too much
  // for one look, enough to renew its lands for nothing (LodPool.renew) and to weigh on the quality (Mem.over).
  est(o, depth = 3, skip, lvl = 0, seen) {
    let n = 0; if (!o) return 0;
    for (const k of Object.keys(o)) {
      if (skip && skip.includes(k)) continue; const v = o[k]; if (v === null || typeof v !== 'object' || v.mbig === true) continue;
      if (ArrayBuffer.isView(v)) { n += v.byteLength; continue; }
      const map = v instanceof Map, set = v instanceof Set, arr = Array.isArray(v), sz = map || set ? v.size : arr ? v.length : -1;
      if (sz < 0) { if (lvl < 1 && Object.getPrototypeOf(v) === Object.prototype) n += this.est(v, depth, null, lvl + 1, seen); continue; }
      n += 48 + sz * (map ? 40 : set ? 24 : 8); if (!sz) continue;
      const every = Math.max(1, Math.floor(sz / 12)); let i = 0, w = 0, m = 0;
      for (const x of (map ? v.values() : v)) { if (i++ % every === 0 && m < 12) { m++; if (x !== null && typeof x === 'object') w += this.weigh(x, depth, 300, seen); else if (typeof x === 'string') w += x.length; } }
      n += sz * w / m;
    }
    return n;
  },
};
Mem.init();
Log.init();

// ---------- 4x4 matrices (column-major) ----------
const M4T = new Float32Array(16);
const M4 = {
  create() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; },
  persp(o, fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2); o.fill(0);
    o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o;
  },
  mul(o, a, b) {
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      M4T[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      M4T[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      M4T[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      M4T[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    o.set(M4T); return o;
  },
  // view matrix: eye + unit look vector, up = +Y
  view(o, ex, ey, ez, fx, fy, fz) {
    let sx = -fz, sz = fx; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl;
    const ux = -sz * fy, uy = sz * fx - sx * fz, uz = sx * fy;
    o[0] = sx; o[4] = 0; o[8] = sz; o[12] = -(sx * ex + sz * ez);
    o[1] = ux; o[5] = uy; o[9] = uz; o[13] = -(ux * ex + uy * ey + uz * ez);
    o[2] = -fx; o[6] = -fy; o[10] = -fz; o[14] = fx * ex + fy * ey + fz * ez;
    o[3] = 0; o[7] = 0; o[11] = 0; o[15] = 1; return o;
  },
  // transform a point (w=1)
  tp(m, x, y, z) {
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w, (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, (m[2] * x + m[6] * y + m[10] * z + m[14]) / w, w];
  },
};

// ---------- UI language ----------
// 27 languages (the same set as in k06a/pickit). Russian and English live in the code as tr('ру', 'en') pairs; the other 25 are
// packs keyed by the English text (i18n/<id>.json in the repository), packed into the bundle and unpacked when the language is chosen (a missing key shows English).
// tr() does not return the final text: it returns a *marked* string that carries both source texts and the arguments.
// The marked string is turned into the current language as late as possible: loc() does it, and everything that lands
// in the DOM is passed through loc() by an observer (see I18N.watch). So a text kept in a constant, in a person's plan
// or in a save follows the language switch by itself, and the world never depends on the language.
// A template may hold: {0} an argument · {0|-1|х} the argument without its last letter plus an ending ·
// {0#one|few|many|other} a plural form picked by the number in the argument (the forms the language has, in CLDR order;
// # inside a form is the number) · {g:he|she} a form by the gender set with sexed().
const LANGS = [['en', 'English'], ['zh', '中文'], ['hi', 'हिन्दी'], ['es', 'Español'], ['ar', 'العربية'], ['fr', 'Français'], ['bn', 'বাংলা'], ['pt', 'Português'], ['ru', 'Русский'],
  ['uk', 'Українська'], ['be', 'Беларуская'], ['id', 'Bahasa Indonesia'], ['ur', 'اردو'], ['de', 'Deutsch'], ['ja', '日本語'], ['mr', 'मराठी'], ['te', 'తెలుగు'], ['tr', 'Türkçe'], ['ta', 'தமிழ்'],
  ['vi', 'Tiếng Việt'], ['ko', '한국어'], ['fa', 'فارسی'], ['it', 'Italiano'], ['sw', 'Kiswahili'], ['pa', 'ਪੰਜਾਬੀ'], ['th', 'ไทย'], ['fil', 'Filipino']];
const LANG_RTL = { ar: 1, ur: 1, fa: 1 };
const TS = '⁣', TA = '⁢', TE = '⁡', TR = '⁤'; // invisible: message start, argument, end, the Russian text
const tr = (ru, en, ...a) => { if (typeof ru === 'string' && ru[0] === TS && !a.length) return ru; let s = TS + en + TR + ru; for (const x of a) s += TA + x; return s + TE; };
const trI = (idx, ...a) => { let s = TS + TR + TR + idx; for (const x of a) s += TA + x; return s + TE; };
const trk = tr; // the same for texts that are not literals: their keys come from data the build knows (items, materials)
// a count of bytes as the player reads it, one way for everything that shows one (traffic of playing together, the size of a saved world)
function fmtBytes(n) { return n < 1e3 ? tr('{0} Б', '{0} B', Math.round(n)) : n < 1e6 ? tr('{0} КБ', '{0} KB', Math.round(n / 1e3)) : n < 1e9 ? tr('{0} МБ', '{0} MB', (n / 1e6).toFixed(n < 1e7 ? 1 : 0)) : tr('{0} ГБ', '{0} GB', (n / 1e9).toFixed(n < 1e10 ? 2 : 1)); }
const sexed = (sex, s) => TS + (sex === 'f' ? '♀' : '♂') + TA + s + TE; // sets the gender for {g:…} forms inside s
const I18N = {
  lang: 'en', pack: null, subs: [], src: new WeakMap(), asrc: new WeakMap(), pr: null, _ln: {},
  pick() {
    const s = store.get('lang'); if (LANGS.some(l => l[0] === s)) return s;
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    for (const tag of (nav && nav.languages && nav.languages.length ? nav.languages : [nav && nav.language || 'en'])) {
      let b = String(tag || '').toLowerCase().split(/[-_]/)[0]; if (b === 'tl') b = 'fil'; if (b === 'kk') b = 'ru';
      if (LANGS.some(l => l[0] === b)) return b;
    }
    return 'en';
  },
  // plural form of the current language for n: the index among the categories the language has
  form(n, forms) {
    let k = forms.length - 1;
    try {
      if (!this.pr) { const r = new Intl.PluralRules(this.lang), c = r.resolvedOptions().pluralCategories; this.pr = [r, ['zero', 'one', 'two', 'few', 'many', 'other'].filter(x => c.includes(x))]; }
      k = this.pr[1].indexOf(this.pr[0].select(Math.abs(+n) || 0));
    } catch (e) {}
    return forms[Math.min(k < 0 ? forms.length - 1 : k, forms.length - 1)];
  },
  // unpacked lines of a stage ('k', 'ru', or the active language), kept lazily on demand
  lines(id) {
    if (this._ln[id]) return this._ln[id];
    if (typeof Unz === 'undefined' || !Unz.chain(id)) return null;
    try {
      const S = Unz.session(false), b = Unz.text(id, S); if (!b) return null;
      const td = new TextDecoder(), arr = td.decode(b).split('\n');
      if (!this._ln.k && S.texts.k) this._ln.k = td.decode(S.texts.k).split('\n');
      if (id === 'k' || id === 'ru' || id === this.lang) this._ln[id] = arr;
      return arr;
    } catch (e) { console.error(e); return null; }
  },
  // the English text of a marked string, the same in every language: what data calls a part (a vehicle's lamps are its slots named
  // 'Headlights', 79_lamps.js) is asked here and never compared as text: the built game carries a number in place of the two texts
  en(s) { if (typeof s !== 'string' || s[0] !== TS) return s; const e = s.indexOf(TR); if (s[e + 1] !== TR) return s.slice(1, e); const k = this.lines('k'), t = k && k[parseInt(s.slice(e + 2))]; return t == null ? '' : t; },
  // template of entry idx in the current language (safe fallback when packs are absent in workers)
  byIdx(idx) {
    const l = this.lang;
    if (l === 'ru') { const r = this.lines('ru'); if (r && r[idx] != null) return r[idx]; }
    const k = this.lines('k'), en = k && k[idx] != null ? k[idx] : '';
    if (l === 'en' || l === 'ru') return en;
    const a = this._ln[l]; if (a && a[idx] != null) return a[idx];
    if (this.pack && this.pack[en] != null) return this.pack[en];
    if (typeof Unz !== 'undefined' && Unz.chain(l)) { const u = this.lines(l); if (u && u[idx] != null) return u[idx]; }
    return en;
  },
  // fill arguments, plurals and gender forms into a template string
  fmt(t, args, g) {
    if (t.indexOf('{') < 0) return t;
    return t.replace(/\{(\d|g)(?:([|#:])([^{}]*))?\}/g, (m, k, op, rest) => {
      if (k === 'g') { const f = (rest || '').split('|'); return (g === 'f' ? f[1] : f[0]) || ''; }
      const v = loc(args[+k] == null ? '' : args[+k], g);
      if (op === '#') return this.form(v, rest.split('|')).replace(/#/g, v);
      if (op === '|') { const f = rest.split('|'); return v.slice(0, v.length + (+f[0] || 0)) + (f[1] || ''); }
      return v;
    });
  },
  // one message: the template of the current language with the arguments put in
  msg(en, ru, args, g) {
    if (en === '♂' || en === '♀') return loc(args[0] || '', en === '♀' ? 'f' : 'm');
    let t = this.lang === 'ru' ? ru : en;
    if (this.pack && this.lang !== 'en' && this.lang !== 'ru') { const p = this.pack[en]; if (p != null) t = p; }
    return this.fmt(t, args, g);
  },
  // watches a part of the page: every text and tooltip that carries marked strings is shown in the current language
  node(n) {
    const v = n.nodeValue; if (v.indexOf(TS) >= 0) { this.src.set(n, v); n.nodeValue = loc(v); } else if (this.src.has(n) && v !== loc(this.src.get(n))) this.src.delete(n);
  },
  attrs(e) {
    for (const a of ['title', 'placeholder', 'aria-label']) {
      const v = e.getAttribute(a); if (v == null) continue; let m = this.asrc.get(e);
      if (v.indexOf(TS) >= 0) { if (!m) this.asrc.set(e, m = {}); m[a] = v; e.setAttribute(a, loc(v)); }
    }
  },
  tree(root) {
    if (root.nodeType === 3) return this.node(root); if (root.nodeType !== 1) return;
    const w = document.createTreeWalker(root, 5); let n = root;
    do { if (n.nodeType === 3) this.node(n); else if (n.attributes.length) this.attrs(n); } while ((n = w.nextNode()));
  },
  watch(root) {
    this.tree(root);
    new MutationObserver(recs => { for (const r of recs) { if (r.type === 'characterData') this.node(r.target); else if (r.type === 'attributes') this.attrs(r.target); else for (const n of r.addedNodes) this.tree(n); } })
      .observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label'] });
  },
  // the whole page again, after the language has changed
  refresh() {
    const w = document.createTreeWalker(document.body, 5); let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { const s = this.src.get(n); if (s != null) n.nodeValue = loc(s); }
      else { const m = this.asrc.get(n); if (m) for (const a in m) n.setAttribute(a, loc(m[a])); }
    }
  },
  apply() {
    const d = document.documentElement; d.lang = this.lang; d.classList.toggle('rtl', !!LANG_RTL[this.lang]);
    this.pr = null; this.refresh(); for (const f of this.subs) { try { f(this.lang); } catch (e) { console.error(e); } }
  },
  // a language pack: the copy kept in the browser shows at once; after a new build it is unpacked again from the bundle
  // (LANGZ at the end of the page, see build/pack.mjs and 05_unpack.js: every language is inside the file, so the switch works offline)
  load(l) {
    if (l === 'en' || l === 'ru') return Promise.resolve(null);
    const c = store.get('i18n'); let have = null;
    if (c && c.l === l && c.d) { have = c.d; if (c.n === BUILD.n) return Promise.resolve(have); }
    return new Promise(res => Unz.ready(() => setTimeout(() => { let d = have; try { d = this.unpack(l) || have; store.set('i18n', { l, n: BUILD.n, d }); } catch (e) { console.error(e); } res(d); }, 0), l));
  },
  // { English: translation } of a language; S — an unpacking session to share between several calls (Unz.session)
  unpack(l, S) {
    if (typeof Unz === 'undefined' || !Unz.chain(l) || l === 'k') return null;
    const own = !S; S = S || Unz.session(false);
    const td = new TextDecoder(), keys = this._ln.k || (this._ln.k = td.decode(Unz.text('k', S)).split('\n'));
    const lines = td.decode(Unz.text(l, S)).split('\n'), d = {};
    if (lines.length !== keys.length) throw new Error('language pack ' + l + ': ' + lines.length + ' lines for ' + keys.length + ' texts');
    if (own && (l === 'ru' || l === this.lang)) this._ln[l] = lines;
    keys.forEach((en, i) => { d[en] = lines[i]; });
    return d;
  },
  set(l, keep) {
    if (!LANGS.some(x => x[0] === l)) l = 'en';
    if (!keep) store.set('lang', l);
    for (const k in this._ln) if (k !== 'k' && k !== 'ru' && k !== l) delete this._ln[k];
    const c = store.get('i18n');
    this.lang = l; this.pack = c && c.l === l ? c.d : null; this.apply();
    return this.load(l).then(d => { if (this.lang === l && d && d !== this.pack) { this.pack = d; this.apply(); } });
  },
  // the language control: one native list (the same in the game menu and on the creation screen)
  select() { return `<select class="langsel" data-lang="1">${LANGS.map(l => `<option value="${l[0]}"${l[0] === this.lang ? ' selected' : ''}>${l[1]}</option>`).join('')}</select>`; },
};
// marked string → text in the current language (g — the gender for {g:…} forms)
function loc(s, g) {
  if (typeof s !== 'string' || s.indexOf(TS) < 0) return s;
  let o = '', i = 0; const n = s.length;
  while (i < n) {
    const a = s.indexOf(TS, i); if (a < 0) { o += s.slice(i); break; }
    o += s.slice(i, a);
    // the message runs up to its own end mark; nested messages sit inside the arguments
    let d = 1, j = a + 1, p = j; const parts = [];
    for (; j < n && d; j++) { const c = s[j]; if (c === TS) d++; else if (c === TE) { if (!--d) parts.push(s.slice(p, j)); } else if (c === TA && d === 1) { parts.push(s.slice(p, j)); p = j + 1; } }
    if (d) parts.push(s.slice(p));
    const p0 = parts[0];
    if (p0[0] === TR && p0[1] === TR) o += I18N.fmt(I18N.byIdx(+p0.slice(2)), parts.slice(1), g);
    else { const h = p0.split(TR); o += I18N.msg(h[0], h[1] == null ? h[0] : h[1], parts.slice(1), g); }
    i = j;
  }
  return o;
}
I18N.lang = I18N.pick(); { const c = store.get('i18n'); if (c && c.l === I18N.lang) I18N.pack = c.d; }
document.documentElement.lang = I18N.lang; document.documentElement.classList.toggle('rtl', !!LANG_RTL[I18N.lang]);
I18N.watch(document.body);
addEventListener('change', e => { const t = e.target; if (t && t.dataset && t.dataset.lang && t.tagName === 'SELECT') setLang(t.value); });
// how far the segment p → q lies from the rectangle (0: it touches it)
function segBox(px, pz, qx, qz, x0, z0, x1, z1) {
  const dx = qx - px, dz = qz - pz, l2 = dx * dx + dz * dz; let a = 0, b = 1;   // the part of it inside (Liang and Barsky 1984)
  if (dx) { const u = (x0 - px) / dx, v = (x1 - px) / dx; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } else if (px < x0 || px > x1) a = 2;
  if (dz) { const u = (z0 - pz) / dz, v = (z1 - pz) / dz; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } else if (pz < z0 || pz > z1) a = 2;
  if (a <= b) return 0;
  // (apart, the nearest pair has an end of the segment or a corner of the rectangle in it)
  const box = (x, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)), seg = (x, z) => { const t = l2 ? clamp(((x - px) * dx + (z - pz) * dz) / l2, 0, 1) : 0; return Math.hypot(x - px - t * dx, z - pz - t * dz); };
  return Math.min(box(px, pz), box(qx, qz), seg(x0, z0), seg(x1, z0), seg(x0, z1), seg(x1, z1));
}
