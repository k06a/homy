// ---------- Guard: no error of one system stops the game, no freeze goes unnoticed ----------
// Anton (2026-12-02) asked to catch every exception and show a window with the error, so he can report it. The game is ~70 systems ticked from one
// frame; before Guard one throw anywhere ended the frame loop (a frozen picture) and a hidden error could feed itself (build 392). So:
// - isolation: every per-frame entry point of a system (`tick`, `update`, `frame` of the modules on window.G, see `arm`) runs through
//   `run`: its error is caught, counted and written to the log, the caller and the rest of the frame go on. A system that fails on
//   every call (GUARD.burst errors in GUARD.win ms) rests for a while (2 s, 4 s … 60 s) and is then tried again: the game degrades
//   instead of dying, and a passing glitch heals by itself;
// - the loops: frame() and Bg.step (99_main.js) ask for their next beat whatever happens, errors outside any system (event handlers,
//   timers, promises) arrive through the window events;
// - freezes: a frame longer than GUARD.freeze ms is written with the system that took the time (the deepest slow one, `slow`); a
//   watchdog worker sees a main thread that stopped beating (an endless loop, a hang of the browser) and leaves a note in IndexedDB,
//   so the next start knows the last visit froze and where it was;
// - the report: one text with the build, the world code, where the player was, the device, every kind of error with its stack and
//   count, the freezes, the resting systems and the log (Log in 00_util.js). The error card (News mode 'err', 99_main.js) opens by
//   itself on the first error of a new kind and copies or shares it, with a picture of the moment (`grab`).
// Nothing here may throw or allocate much per call: `run` is two clock reads and a try.
if (typeof Error !== 'undefined' && !(Error.stackTraceLimit > 40)) Error.stackTraceLimit = 40;   // (ten calls are the engine's default: Guard.trace)
const GUARD = {
  meth: ['tick', 'update', 'frame'],             // the per-frame entry points that are guarded on every module of window.G
  skip: ['Render', 'Guard', 'Log', 'Game', 'News'],   // (Render.frame is the frame itself: frame() guards it as a whole)
  burst: 8, win: 3000,                            // this many errors within this many ms: the system rests
  back0: 2000, backMax: 60000, heal: 15000,       // the first rest, the longest; after this long with no error the rests start short again
  slow: 120, freeze: 700, rel: 4,                 // a call this slow is remembered for the frame; a frame this long (and rel times the usual
                                                  // frame, so a device that is slow all the time is not one long freeze) is a freeze
  stall: 4000, beat: 500,                         // the watchdog: no beat for this long while on screen = the main thread hangs
  kinds: 40,                                      // different errors kept for the report
};
const Guard = {
  sys: new Map(), errs: new Map(), frz: [], stack: [], slow: [], armed: [],
  ui: !IN_WORKER && !navigator.webdriver,         // the card opens by itself (headless tests switch it on where they check it)
  fT: 0, fMs: 0, fAvg: 0, visT: 0, beatT: 0, wd: null, png: null, grabQ: false, last: null, prev: null, shownT: -1e9,
  rec(name) { let r = this.sys.get(name); if (!r) this.sys.set(name, r = { name, n: 0, err: 0, ms: 0, max: 0, off: 0, back: 0, lastT: 0, probe: false, rests: 0, burst: [] }); return r; },
  // fn.apply(self, args) as system `name`: returns what fn returns, or undefined when it threw or rests
  run(name, fn, self, args) {
    const r = this.sys.get(name) || this.rec(name);
    let t = now();
    if (r.off) { if (t < r.off) return; r.off = 0; r.probe = true; }   // the rest is over: one try decides
    if (r.back && t - r.lastT > GUARD.heal) r.back = 0;
    const S = this.stack; S.push(name);
    try { const v = fn.apply(self, args); r.probe = false; return v; }
    catch (e) { this.fail(name, e, r); }
    finally {
      S.pop(); const ms = now() - t; r.n++; r.ms += ms; if (ms > r.max) r.max = ms;
      if (ms > GUARD.slow && this.slow.length < 32) this.slow.push([S.length ? S.join(' › ') + ' › ' + name : name, ms, S.length]);
    }
  },
  // obj[key] runs through run() from now on (its `this`, arguments and result stay)
  wrap(o, k, name) {
    const f = o && o[k]; if (typeof f !== 'function' || f.guarded) return false;
    // (the wrapper is named after the system, so a stack reads "at Object.Lamps.tick" even in the minified build)
    const G = this, g = { [name]: function () { return G.run(name, f, this, arguments); } }[name]; g.guarded = f; o[k] = g; return true;
  },
  // every module on window.G: its tick / update / frame are guarded (all of them are called as statements, their results unused)
  arm(all) {
    if (IN_WORKER) return;
    for (const n of Object.keys(all)) {
      const o = all[n]; if (!o || typeof o !== 'object' || GUARD.skip.includes(n)) continue;
      for (const k of GUARD.meth) if (Object.prototype.hasOwnProperty.call(o, k) && this.wrap(o, k, n + '.' + k)) this.armed.push(n + '.' + k);
    }
  },
  msg(e) { return e && e.message != null ? (e.name && e.name !== 'Error' ? e.name + ': ' : '') + e.message : String(e); },
  // the stack of an error for the report, down to the call that began it: the address of the page is cut from every line, the name of a file kept (the address took most
  // of the 1500 characters kept, so a report showed the ten innermost calls and never who asked: build 609, an error of the roads in
  // every frame with no word of what in the frame read them)
  trace(e) { return String(e && e.stack || '').replace(/\(?(?:https?|blob|file):[^\s)]*?([^\/\s):]*\.m?js)?:(\d+:\d+)\)?/g, '$1:$2').slice(0, 3000); },
  // an error of system `name` (or of the page: 'page', 'promise', 'frame', 'worker:…'): counted, logged, the card told
  fail(name, e, r) {
    try {
      const t = now(), ran = !!r; r = r || this.rec(name); r.err++; r.lastT = t;   // ran: it came from run(), which can leave the system out for a while
      const msg = this.msg(e).slice(0, 300), key = name + '|' + msg, wasm = typeof WebAssembly !== 'undefined' && e instanceof WebAssembly.RuntimeError;
      let E = this.errs.get(key), fresh = false;
      if (!E) {
        if (this.errs.size >= GUARD.kinds) this.errs.delete(this.errs.keys().next().value);
        E = { sys: name, msg, stack: this.trace(e), n: 0, t1: Date.now(), t2: 0, wasm, logT: -1e9, where: '' };
        try { E.where = this.where(); } catch (x) {}
        this.errs.set(key, E); fresh = true;
      }
      E.n++; E.t2 = Date.now(); this.last = E;
      if (t - E.logT > 1000) { E.logT = t; Log.add('err', `[${name}]${E.n > 1 ? ' ×' + E.n : ''}${wasm ? ' wasm trap' : ''} ${msg}${E.stack && E.n === 1 ? '\n' + E.stack.replace(msg, '').replace(/^\w*Error: ?\n?/, '') : ''}`); }
      // the circuit breaker: failing on every call, or failing again on the try after a rest. Only for what runs through run(): an error
      // reported from outside (the frame's own, a worker's, a promise's) has nothing that would rest (build 484 logged "[frame] rests
      // 60 s" 149 times in ten seconds while every frame went on failing)
      if (ran) { r.burst.push(t); while (r.burst.length && t - r.burst[0] > GUARD.win) r.burst.shift(); }
      if (ran && (r.probe || r.burst.length >= GUARD.burst)) {
        r.back = clamp(r.back * 2 || GUARD.back0, GUARD.back0, GUARD.backMax); r.off = t + r.back; r.burst.length = 0; r.rests++; r.probe = false;
        Log.add('warn', `[${name}] rests ${r.back / 1000} s (rest ${r.rests})`);
      }
      if (fresh && !IN_WORKER) { this.grabQ = true; this.show(E); }
      this.pill();
    } catch (x) {}
  },
  // the card: the first error of a new kind opens it (not more often than every 20 s; the ⚠️ button stays for the rest)
  show(E) {
    if (!this.ui) return;
    try {
      if (document.body.classList.contains('vr') || document.body.classList.contains('clean')) return;
      const t = now(); if (t - this.shownT < 20000 && !(News.mode === 'err' && News.root && !News.root.classList.contains('hidden'))) return;
      this.shownT = t; News.err(E);
    } catch (x) { setTimeout(() => this.show(E), 1500); }   // (News is not there yet at the very start)
  },
  // the ⚠️ button: errors of this visit, a tap opens the card
  pill() {
    if (IN_WORKER || !this.ui || !this.errs.size) return;
    try {
      let b = $('#gerr'); if (!b) { b = el('<button id="gerr" class="btn"></button>'); b.onclick = () => News.err(this.last); $('#ui').appendChild(b); }
      let n = 0; for (const E of this.errs.values()) n += E.n; b.textContent = '⚠️ ' + n;
    } catch (x) {}
  },
  // ---- frames: freezes and the beat of the watchdog ----
  begin() {
    const t = now(); this.slow.length = 0; this.stack.length = 0;
    if (this.hid && !document.hidden) { this.hid = false; this.visT = t; }   // the first frame after time away (dog())
    // a gap between frames that no frame explains: something outside the frames (an event, a timer, a load) held the thread
    if (this.fT && !document.hidden && t - this.visT > 1500) { const gap = t - this.fT - this.fMs; if (gap > Math.max(GUARD.freeze, GUARD.rel * this.fAvg) * 2) this.froze(gap, 'between frames' + (Log.lines.length ? ' (after: ' + this.lastUi() + ')' : '')); }
    this.fT = t; return t;
  },
  end(t0) {
    const t = now(), ms = this.fMs = t - t0, lim = Math.max(GUARD.freeze, GUARD.rel * this.fAvg);
    this.fAvg += (Math.min(ms, 2000) - this.fAvg) * (this.fAvg ? .05 : 1);
    if (ms > lim && !document.hidden && t - this.visT > 1500) {
      // the deepest of the slow calls that took most of the time: Town.update › Folk.update rather than Town.update
      let top = null; const mx = this.slow.reduce((m, s) => Math.max(m, s[1]), 0);
      for (const s of this.slow) if (s[1] >= mx * .7 && (!top || s[2] > top[2])) top = s;
      this.froze(ms, top ? `${top[0]} ${Math.round(top[1])} ms` : 'in the frame (no system over ' + GUARD.slow + ' ms: drawing)');
    }
    if (t - this.beatT > GUARD.beat) { this.beatT = t; this.beat(); }
  },
  lastUi() { for (let i = Log.lines.length - 1; i >= 0; i--) if (Log.lines[i][1] === 'ui') return Log.lines[i][2].slice(0, 80); return '?'; },
  froze(ms, what) {
    const F = this.frz, l = F[F.length - 1];
    if (l && l.what === what && Date.now() - l.t < 10000) { l.n++; l.ms = Math.max(l.ms, ms); }
    else { F.push({ t: Date.now(), ms, what, n: 1, where: this.where() }); if (F.length > 20) F.shift(); }
    Log.add('freeze', `${Math.round(ms)} ms: ${what}`);
  },
  // where the player is and what is on: one short line (for the watchdog and every error)
  where() {
    const p = [], q = f => { try { const v = f(); if (v) p.push(v); } catch (e) {} };
    q(() => Game.state); q(() => Walk.p && Game.state === 'walk' && `@${Walk.p.x | 0},${Walk.p.y | 0},${Walk.p.z | 0}`); q(() => Walk.ride && 'ride ' + Walk.ride.id);
    q(() => BigMap.on && 'bigmap'); q(() => VR.two && 'vr'); q(() => Net.role && 'net ' + Net.role + ' ' + Net.players.size);
    return p.join(' ');
  },
  // the watchdog: a worker of a few lines that the page tells "alive" twice a second. It cannot stop an endless loop (nothing can, in
  // JavaScript), but it sees one: no beat for GUARD.stall ms while the page is on screen is written to IndexedDB at once, and the page,
  // once it beats again, hears how long it stood. The note is gone when the page comes back, so a note found at start is a hang that
  // never ended (the page was killed or reloaded in it)
  dog() {
    if (IN_WORKER || this.wd || typeof Worker === 'undefined') return;
    // armed by the first beat (t = 0 until then): a slow start before the first frame is no hang
    const src = `let t=0,hid=false,c='',st=0;
const db=f=>{try{const q=indexedDB.open('hsh-guard',1);q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onsuccess=()=>{try{f(q.result.transaction('k','readwrite').objectStore('k'))}catch(e){}}}catch(e){}};
onmessage=e=>{const m=e.data,n=Date.now();if(m.h!=null)hid=m.h;if(m.c!=null)c=m.c;if(st){postMessage({stall:n-t,c});st=0;db(s=>s.delete('stall'))}t=n};
setInterval(()=>{const n=Date.now();if(t&&!hid&&!st&&n-t>${GUARD.stall}){st=1;db(s=>s.put({at:n,since:t,c},'stall'))}},1000);`;
    // Time away is no freeze. The page left the screen (this.hid) and no frame ran: the first frame back starts the quiet time itself
    // (begin()), since a phone's Safari runs that frame before it says "visible" (Anton, build 523: 12.3 s in another app were
    // reported as a freeze of 12753 ms between frames, written a moment before "shown")
    document.addEventListener('visibilitychange', () => { this.visT = now(); if (document.hidden) this.hid = true; const w = this.wd; if (w) try { w.postMessage({ h: document.hidden }); } catch (e) {} });
    addEventListener('pagehide', () => { this.hid = true; const w = this.wd; if (w) try { w.postMessage({ h: true }); } catch (e) {} });
    try {
      const w = this.wd = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = e => { const m = e.data; if (m && m.stall) this.froze(m.stall, 'the main thread stood (watchdog), last: ' + m.c); };   // (besides the frame's own record: this one also went to IndexedDB while it stood)
      w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); this.wd = null; };
    } catch (e) { this.wd = null; }
  },
  beat() { if (this.wd) try { this.wd.postMessage({ c: this.where() }); } catch (e) {} },
  // the note of a hang that never ended: read once at start, the crash card then says the last visit froze (and where)
  // (the watchdog of this visit starts only once the note is read: it writes to the same key; a crash card already open is drawn again)
  stale() {
    let go = () => { go = () => {}; this.dog(); };
    try {
      const q = indexedDB.open('hsh-guard', 1); q.onupgradeneeded = () => q.result.createObjectStore('k'); q.onerror = q.onblocked = () => go();
      q.onsuccess = () => { try { const s = q.result.transaction('k', 'readwrite').objectStore('k'), g = s.get('stall'); g.onerror = () => go(); g.onsuccess = () => { const v = g.result; if (v && v.at) { this.prev = v; s.delete('stall'); const C = Log.crash; if (C && Log.fresh && !Log.told && v.at >= (C.t0 || 0)) { C.why = 'freeze'; C.frz = v; store.set('logc', C); if (typeof News !== 'undefined' && News.mode === 'log' && News.lc) News.render(); } } go(); }; } catch (e) { go(); } };
    } catch (e) { go(); }
    setTimeout(() => go(), 10000);   // a storage that never answers still gets a watchdog
  },
  // the picture of the moment: taken right after a frame was drawn (the drawing buffer is only whole until the frame is shown)
  grab() {
    this.grabQ = false;
    try { canvas.toBlob(b => { if (b) this.png = b; }, 'image/jpeg', .85); } catch (e) {}
  },
  // a WebGL error flag left by a frame (an invalid call, out of memory): kept in the report, no card. Read only when a report is made:
  // the flag stays set until it is read, and gl.getError() waits for the GPU to finish everything queued (a sync point), so it is never
  // polled on a timer (build 434 did it every 2 s: 2 to 9 s stalls of the main thread on a software GPU, see tools/guard.page.mjs 4b)
  glCheck() { try { const e = gl.getError(); if (e) { const r = this.rec('gl'); r.err++; const k = 'gl|0x' + e.toString(16), E = this.errs.get(k); if (E) E.n++; else this.errs.set(k, { sys: 'gl', msg: 'WebGL error 0x' + e.toString(16), stack: '', n: 1, t1: Date.now(), t2: Date.now(), where: this.where(), logT: 0 }); } } catch (x) {} },
  init() {
    if (IN_WORKER) return;
    // errors outside any guarded system (handlers, timers) and rejected promises; muted errors of other origins carry nothing to report
    addEventListener('error', e => { if (e.message === 'Script error.' && !e.error) return; this.fail('page', e.error || new Error((e.message || 'error') + (e.lineno ? ' @' + e.lineno + ':' + e.colno : ''))); });
    addEventListener('unhandledrejection', e => this.fail('promise', e.reason instanceof Error ? e.reason : new Error(Log.str(e.reason))));
    this.stale();   // then the watchdog
  },
  // ---- the report: what Anton pastes back ----
  report() {
    this.glCheck();
    const L = [], d = t => { const x = new Date(t); return x.toLocaleDateString() + ' ' + x.toTimeString().slice(0, 8); }, q = f => { try { return f(); } catch (e) { return '?'; } };
    const up = Math.round((Date.now() - Log.t0) / 1000);
    L.push(`=== Homy error report · v${BUILD.n} · ${d(Date.now())} · up ${Math.floor(up / 60)}m${up % 60}s ===`);
    L.push('world: ' + q(() => Walk.w ? `seed ${Walk.w.seed} · code ${Walk.w.code || '?'} · ${JSON.stringify({ site: Walk.w.opt.site, biome: Walk.w.opt.biome, gw: Walk.w.opt.gw })}` : 'start screen, seed ' + UIStart.seed()));
    L.push('where: ' + q(() => this.where()));
    L.push('state: ' + q(() => Log.snap()));
    L.push('device: ' + (Log.dev || q(() => Log.device())));
    const E = [...this.errs.values()].sort((a, b) => b.t2 - a.t2);
    L.push('', `--- errors: ${E.length} kind(s) ---`);
    for (const e of E) L.push(`[${e.sys}] ×${e.n}${e.wasm ? ' wasm trap' : ''} first ${d(e.t1)}${e.n > 1 ? ' last ' + d(e.t2) : ''}${e.where ? ' · ' + e.where : ''}`, e.msg, ...(e.stack ? [e.stack.split('\n').filter(s => s && !s.includes(e.msg) && !/\bObject\.run \(|^run@/.test(s.trim())).slice(0, 12).map(s => '  ' + s.trim()).join('\n')] : []), '');
    if (this.frz.length) { L.push(`--- freezes: ${this.frz.length} ---`); for (const f of this.frz) L.push(`${d(f.t)} ${Math.round(f.ms)} ms${f.n > 1 ? ' ×' + f.n : ''}: ${f.what}${f.where ? ' · ' + f.where : ''}`); L.push(''); }
    if (this.prev) L.push(`--- the last visit hung (watchdog) at ${d(this.prev.at)} for good: ${this.prev.c || '?'} ---`, '');
    const S = [...this.sys.values()].filter(r => r.err || r.off || r.rests);
    if (S.length) { L.push('--- systems with errors ---'); const t = now(); for (const r of S) L.push(`${r.name}: ${r.err} errors in ${r.n} calls${r.off > t ? ` · resting ${Math.ceil((r.off - t) / 1000)} s` : ''}${r.rests ? ` · rested ${r.rests}×` : ''}`); L.push(''); }
    const slow = [...this.sys.values()].filter(r => r.max > 30).sort((a, b) => b.max - a.max).slice(0, 6);
    if (slow.length) L.push('slowest calls: ' + slow.map(r => `${r.name} ${Math.round(r.max)} ms`).join(' · '), '');
    L.push('--- log ---', ...(Log.lines || []).map(l => `+${(l[0] / 1000).toFixed(1)}s [${l[1]}]${l[3] > 1 ? ' ×' + l[3] : ''} ${l[2]}`));
    if (Log.crash && !Log.told) L.push('', '=== the last visit that broke off ===', Log.text(Log.crash));
    return L.join('\n');
  },
};
Guard.init();
