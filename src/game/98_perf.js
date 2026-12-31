// ---------- Perf: where every frame goes, per system, on any device and in the pipeline ----------
// One profiler for Anton's Mac, a phone and the CI runner: the same scripted scenarios (PERF_SCEN) and the same report, so a number measured
// on a device can be put next to the nightly one. Open the page with ?perf (a live overlay) or ?perf=drive,night (run those scenarios, then
// show the report with a Copy button); tools/perf.mjs runs them headless, A/B against another build, and keeps the history (docs/PERF.md).
//
// Systems are found, not listed: every method named like a per-frame entry (tick, update, draw, frame, step, …) of every object in G gets a
// clock when the profiler starts, plus the hot methods of Land and the GL uploads. A clock adds its own time (the time of the clocks inside it
// taken off) to its label, so the labels add up to the frame and a new system shows up by itself. What no clock covers is "dark" time; the
// test keeps it small (tools/perf.test.mjs). Off, the profiler costs one test per frame.
//
// Per frame: the CPU time of frame() and the interval between frames, the own time of each label, draws and triangles, the bytes uploaded to
// the GPU, the columns made synchronously on the main thread, whether the tile under the player is ready. Spikes: a frame over three times the
// running median (and 12 ms over it) is kept with the three labels that grew most. Budgets: PERF_BUDGET, the mean ms per frame a system may
// take at 60 fps; over-budget systems lead the report.
const PERF_HOOK = /^(tick|update|draw|draw3d|frame|step|work|hear|mind|keep|scene|casters|pick|third|eye|focus|begin|end|sky|main|bind|flyTick|meTick|trim|sample|compose|roads|plans|drawRoads|place|marks|over|under|roof)$/;
const PERF_LAND = ['update', 'gen', 'meshChunk', 'remesh', 'buildGroup', 'lodPlan', 'lodPlanU', 'lodPump', 'lodOne', 'lodTile', 'lodFeed', 'lodData', 'lightTick', 'populate', 'trim', 'extra', 'modPump', 'gotGen', 'drawPass', 'drawU', 'drawFurn', 'drawTransp', 'raycast', 'cool'];
// the parts of Town.update with clocks of their own: the whole traffic under one name said that it is dear and never what in it
const PERF_TOWN = ['stepRoute', 'placeRoute', 'giveWay', 'gather', 'meet', 'rdTraffic', 'spawnRoute', 'lots', 'roadIn', 'leave', 'roam', 'legOf', 'rdTold'];
// NOTHING IS BUILT ON THE MAIN THREAD (docs/ARCHITECTURE.md): the makers are found, not listed, as the systems are. A member whose name
// says that it makes (PERF_MADE) on any module of G and on the prototypes of the generator and of the land, and the members of the
// generator that make under a noun (PERF_TERR), are watched; a call that takes MADE_MS or more of its own (what the makers it
// called were charged with is not counted twice; a cached answer never takes that long) is a build on the page. PERF_BUILT: the per-frame entries that are builds in steps.
const PERF_MADE = /^_?(make|mk|build|bake|plan|grow|gen|mesh|lay|site|dsite|geoSite|cell|block|graph|pop|nav|raw|warm|body)([A-Z0-9_]\w*)?$/;
const PERF_TERR = ['spring', 'stream', 'cave', 'karst', 'nest', 'lair', 'rare', 'mill', 'lift', 'pen', 'form', 'fall', 'fallOn', 'waters', 'road', 'roadPlan', 'topo', 'pre'];
const PERF_BUILT = ['Settle.step', 'Land.lodData', 'Land.lodOne', 'Land.populate', 'Land.buildGroup', 'Land.remesh', 'Land.meshChunk', 'Land.gen'];
// Not builds, whatever their names say: the door to the workers (LodPool: a job sent, an answer taken), the upload of a far tile a
// worker made (Land.lodTile: the card is reached from the page only), the page's own buttons and panels (the DOM lives here).
const PERF_NOT = /^(LodPool\.|UIStart\.|Walk\.buildHud$|Land\.lodTile$|Land\.genFeed$)/;
const MADE_MS = 1, MADE_ST = 3;
const PERF_READ = /^(col|get|solid|occAt|peek|firm|rooted|read|spy|<anonymous>)$/;   // the frames of a read of a block itself (Perf.read)
// the mean ms a system may take per frame at 60 fps (16.7 ms: about 10 for the CPU, the rest for the browser and the GPU's own queue)
const PERF_BUDGET = { 'Land.gen': 0, 'Land.lightTick': 1, 'Land.update': 1, 'Land.lodPump': 1, 'Land.meshChunk': 1, 'Walk.update': 1.5, 'Walk.scene': 2.5, 'Walk.casters': .8, 'Shadow.update': .5, 'Town.update': 1, 'Town.draw': 1, 'BigMap.tick': 1, 'gl.upload': .8, '(dark)': .5, '(frame)': 10 };
const Perf = {
  on: false, run0: null, cur: null, hooked: false, gl: { b: 0, n: 0 }, stack: [], live: null,
  ls: [], sh: 0, ish: -1, dn: null, dt: null, skip: null, tag: 0, gn: new Float64Array(32), gt: new Float64Array(32),   // the clocks running, innermost last; inside the shadow pass; draws and triangles per label (the shadow pass: + N + 1; N: no clock)
  // put the clocks on (once); every label is one slot of the per-frame row
  hook() {
    if (this.hooked) return; this.hooked = true; this.lab = []; this.ix = new Map(); this.miss = [];
    if (typeof Land !== 'undefined') Land.spy = (L, cx, cz) => this.read(L, cx, cz);
    const G = (typeof window !== 'undefined' && window.G) || globalThis.G || {}, seen = new Set(), P = this;
    const wrap = (o, k, lab) => {
      const f = o[k]; if (typeof f !== 'function' || f.__perf || /^class /.test(Function.prototype.toString.call(f))) return;
      let i = this.ix.get(lab); if (i == null) { i = this.lab.length; this.lab.push(lab); this.ix.set(lab, i); }
      const g = function (...a) {
        if (!P.on) return f.apply(this, a);
        const st = P.stack, ls = P.ls, t0 = now(); st.push(0); ls.push(i); if (i === P.ish) P.sh++;
        try { return f.apply(this, a); } finally { const d = now() - t0, inner = st.pop(); ls.pop(); if (i === P.ish) P.sh--; P.row[i] += d - inner; if (st.length) st[st.length - 1] += d; }
      };
      g.__perf = f; try { o[k] = g; } catch (e) {}
    };
    for (const [name, o] of Object.entries(G)) {
      if (!o || typeof o !== 'object' || seen.has(o) || name === 'dbg' || name === 'Perf') continue; seen.add(o);
      for (const k of Object.keys(o)) if (PERF_HOOK.test(k)) wrap(o, k, name + '.' + k);
      const pr = Object.getPrototypeOf(o); if (pr && pr !== Object.prototype && !seen.has(pr)) for (const k of Object.keys(pr)) if (PERF_HOOK.test(k) && !Object.prototype.hasOwnProperty.call(o, k)) wrap(pr, k, name + '.' + k);   // BigMap inherits Minimap
    }
    if (typeof Land !== 'undefined') for (const k of PERF_LAND) { if (typeof Land.prototype[k] === 'function') wrap(Land.prototype, k, 'Land.' + k); else this.miss.push('Land.' + k); }
    if (typeof Town !== 'undefined') for (const k of PERF_TOWN) { if (typeof Town[k] === 'function') wrap(Town, k, 'Town.' + k); else this.miss.push('Town.' + k); }
    if (typeof Pilot !== 'undefined') wrap(Pilot, 'spend', 'Pilot.spend');
    if (typeof Render !== 'undefined') wrap(Render, 'frame', 'Render.frame');
    if (typeof LodPool !== 'undefined') wrap(LodPool, 'done', 'LodPool.done');
    // the makers (after the clocks: a per-frame entry that is a build in steps keeps its clock under the watch)
    const made = (o, k, lab) => {
      const f = o[k]; if (typeof f !== 'function' || /^class /.test(Function.prototype.toString.call(f))) return; if (f.__made) { this.mdN++; return; }
      const g = function (...a) {
        if (!P.mdOn) return f.apply(this, a);
        const st = P.bs, t0 = now(); st.push(0);
        try { return f.apply(this, a); } finally { const d = now() - t0, inner = st.pop(), own = d - inner, got = own >= MADE_MS; if (got) P.built(lab, own); if (st.length) st[st.length - 1] += got ? d : inner; }
      };
      g.__made = 1; if (f.__perf) g.__perf = f.__perf; try { o[k] = g; this.mdN++; } catch (e) {}
    };
    this.mdN = 0;
    const each = (name, o) => { for (const k of Object.keys(o)) if ((PERF_MADE.test(k) || PERF_BUILT.includes(name + '.' + k)) && !PERF_NOT.test(name + '.' + k)) made(o, k, name + '.' + k); };
    seen.clear();
    for (const [name, o] of Object.entries(G)) {
      if (!o || typeof o !== 'object' || seen.has(o) || name === 'dbg' || name === 'Perf') continue; seen.add(o); each(name, o);
      const pr = Object.getPrototypeOf(o); if (pr && pr !== Object.prototype && !seen.has(pr)) { seen.add(pr); each(name, pr); }
    }
    if (typeof Land !== 'undefined') each('Land', Land.prototype);
    if (typeof Terr !== 'undefined') { each('Terr', Terr.prototype); for (const k of PERF_TERR) { if (typeof Terr.prototype[k] === 'function') made(Terr.prototype, k, 'Terr.' + k); else this.miss.push('Terr.' + k); } }
    this.mdOn = true;
    // the GL uploads: their own label, and the bytes
    if (typeof gl !== 'undefined' && gl && gl.bufferData) {
      const ui = this.lab.length; this.lab.push('gl.upload'); this.ix.set('gl.upload', ui);
      // (a part of a texture taken out of a larger array, as the light sends its box: the part, not the array)
      const part = (x, a, k) => k === 'texSubImage3D' ? Math.min(x.byteLength, a[5] * a[6] * a[7] * 4) : k === 'texSubImage2D' ? Math.min(x.byteLength, a[4] * a[5] * 4) : x.byteLength;
      const bytes = (a, k) => { for (const x of a) if (x && typeof x === 'object' && x.byteLength != null) return part(x, a, k); return typeof a[1] === 'number' ? a[1] : 0; };
      for (const k of ['bufferData', 'bufferSubData', 'texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D']) {
        const f = gl[k]; if (typeof f !== 'function' || f.__perf) continue;
        const g = (...a) => { if (!P.on) return f.apply(gl, a); const st = P.stack, t0 = now(); try { return f.apply(gl, a); } finally { const d = now() - t0; P.row[ui] += d; if (st.length) st[st.length - 1] += d; P.gl.b += bytes(a, k); P.gl.n++; } };
        g.__perf = f; gl[k] = g;
      }
    }
    if (typeof gl !== 'undefined' && gl && gl.drawElements) this.hookDraw(gl);
    // how long a worker takes to answer a column or a far tile
    if (typeof LodPool !== 'undefined') {
      const L = LodPool, t0 = new Map();
      for (const k of ['gen', 'send']) { const f = L[k]; if (typeof f !== 'function' || f.__perf2) continue; const g = function (...a) { const r = f.apply(this, a); if (r && P.on) t0.set(L.seq, [now(), k]); return r; }; g.__perf2 = f; g.__perf = f.__perf; L[k] = g; }
      const d0 = L.done; L.done = function (w, m) { const s = m && t0.get(m.j); if (s) { t0.delete(m.j); if (P.cur) P.cur.pool[s[1]].push(now() - s[0]); } if (m && m.pl && P.cur) for (const k of m.pl) P.cur.pl.set(k, (P.cur.pl.get(k) || 0) + 1); return d0.call(this, w, m); }; L.done.__perf = d0.__perf || d0;
    }
    this.N = this.lab.length; this.row = new Float64Array(this.N); this.ish = this.ix.has('Walk.casters') ? this.ix.get('Walk.casters') : -1;
    this.dn = new Float64Array(2 * this.N + 2); this.dt = new Float64Array(2 * this.N + 2);
  },
  // A look past the loaded land: inside a frame a read of a column that is not loaded finds nothing and makes nothing (Land.look,
  // 32_land.js); each such column is written down with who read, the methods on the stack under the read, nearest first. That is where a
  // system feels for land that is not there yet: no cost, but worth knowing (it may keep what it read). rd: all since watch(), cur.rd:
  // those of the scenario measured now. A column made inside a frame outside every own scope is the fault (Land.fgen: 'read gens').
  // A build on the page: `lab` took d ms of its own. It is written down with the system whose clock was running (who),
  // whether a frame was being made (in a frame it is a freeze, outside one it still holds the thread the frame needs), and, for the
  // first few of a label, the stack. md: all since the clocks were put on (the start of the world is in it), cur.md: of the scenario.
  md: new Map(), bs: [], mdOn: false,
  built(lab, d) {
    if (typeof LodPool !== 'undefined' && !LodPool.ok) return;   // (no worker lives: the page is the only one who can build)
    const ls = this.ls, who = ls.length ? this.lab[ls[ls.length - 1]] : '(no clock)', fr = typeof Land !== 'undefined' && Land.fr ? 1 : 0;
    for (const M of [this.md, this.cur && this.cur.md]) if (M) {
      let e = M.get(lab); if (!e) M.set(lab, e = { n: 0, ms: 0, max: 0, off: 0, by: {}, st: [] });
      e.n++; e.max = Math.max(e.max, d); if (fr) e.ms += d; else e.off += d; e.by[who] = (e.by[who] || 0) + d;
      if (M === this.md && e.st.length < MADE_ST && d >= 4 * MADE_MS) e.st.push((new Error().stack || '').split('\n').slice(3, 12).map(l => l.replace(/^\s*at /, '').replace(/ \(.*$/, '')).join(' < '));
    }
  },
  // the builds of a store as a list, the heaviest first: [label, calls, ms in frames, ms outside frames, longest, who (the heaviest)]
  // why the picture is what it is: the state of the frame rate controller, for a report (which number holds the quality where it stands)
  ctl() {
    const Q = Quality, r2 = v => +(+v || 0).toFixed(2), f = v => v >= 99 ? null : r2(v);
    return { q: r2(Q.q), lock: Q.lock, hold: Q.min, target: r2(Q.target()), best: r2(Q.best), fps: r2(Q.fps), k: Q.k(), pk: Q.pk, rb: r2(Q.rb), near: r2(Q.mc), sb: Q.sb, cap: f(Q.cap), mcap: f(Q.mcap), rcap: Q.rcap >= 1e9 ? null : r2(Q.rcap), lim: r2(Q.lim), downs: Q.downs, wait: Math.round(Q.wait / 1000), mem: r2(Mem.over()), died: Mem.died ? 1 : 0, small: Mem.small() ? 1 : 0 };
  },
  madeList(M) { const r1 = v => +v.toFixed(1); return [...M].map(([k, e]) => [k, e.n, r1(e.ms), r1(e.off), r1(e.max), (Object.entries(e.by).sort((a, b) => b[1] - a[1])[0] || [''])[0]]).sort((a, b) => b[2] + b[3] - a[2] - a[3]); },
  rd: { n: 0, by: {} },
  watch() { this.hook(); this.rd = { n: 0, by: {}, st: [] }; return this.rd; },
  read(L, cx, cz) {
    if (typeof Walk === 'undefined' || L !== Walk.w) return;
    const who = (new Error().stack || '').split('\n').slice(1).map(l => { const m = /^\s*at (?:async )?(?:new )?(\S+)(?: \[as (\w+)\])? \(/.exec(l); return m ? m[2] || m[1].replace(/^.*\./, '') : ''; })
      .filter(n => n.length > 1 && !PERF_READ.test(n)).slice(0, 4).join(' < ') || '?';
    for (const R of [this.rd, this.cur && this.cur.rd]) if (R) { R.n++; R.by[who] = (R.by[who] || 0) + 1; }
    if (this.rd.st && this.rd.st.length < 6) this.rd.st.push(new Error().stack);   // (after watch(): the whole stacks of the first few, for whoever has to find the reader)
  },
  // The draw calls: whose they are. A draw belongs to the innermost system with a clock that is running (ls), and to the shadow pass
  // when the casters are being drawn (sh): draws and triangles per system, and the draws of a system can be left out (skip: Perf.gpu).
  // g: the WebGL context (a test: any object with these four methods)
  hookDraw(g) {
    const P = this, tri = (m, n) => m === 4 ? n / 3 : m === 5 || m === 6 ? Math.max(0, n - 2) : 0;
    const D = { drawElements: a => tri(a[0], a[1]), drawArrays: a => tri(a[0], a[2]), drawElementsInstanced: a => tri(a[0], a[1]) * a[4], drawArraysInstanced: a => tri(a[0], a[2]) * a[3] };
    for (const k in D) {
      const f = g[k], tn = D[k]; if (typeof f !== 'function' || f.__perf) continue;
      const h = (...a) => { if (!P.on) return f.apply(g, a); const ls = P.ls, i = (ls.length ? ls[ls.length - 1] : P.N) + (P.sh > 0 ? P.N + 1 : 0); const t = tn(a); P.dn[i]++; P.dt[i] += t; if (P.tag) { const j = P.tag + (P.sh > 0 ? 16 : 0); P.gn[j]++; P.gt[j] += t; } if (P.skip && P.skip[i]) return; return f.apply(g, a); };
      h.__perf = f; g[k] = h;
    }
  },
  // a measured stretch (a scenario, or the live overlay): rows of per-frame numbers
  begin(name) {
    this.hook(); this.on = true; this.stack.length = 0; this.ls.length = 0; this.sh = 0; this.tag = 0; this.dn.fill(0); this.dt.fill(0); this.gn.fill(0); this.gt.fill(0); this.row.fill(0);
    this.fg0 = typeof Walk !== 'undefined' && Walk.w && Walk.w.fgen || 0;
    this.cur = { name, t0: now(), rows: [], cpu: [], gap: [], draws: [], tris: [], up: [], gens: [], miss: 0, spikes: [], pool: { gen: [], send: [] }, pl: new Map(), lt: 0, med: [], rd: { n: 0, by: {} }, md: new Map() };
    return this.cur;
  },
  // the start and the end of frame() (99_main.js)
  fb(t) { if (!this.on) return; const c = this.cur; if (c) { if (c.lt) c.gap.push(t - c.lt); c.lt = t; } this.row.fill(0); this.gl.b = this.gl.n = 0; this.ft0 = now(); if (this.drive) this.drive(t); },
  fe() {
    if (!this.on) return; const c = this.cur; if (!c) return;
    const cpu = now() - this.ft0, row = Float32Array.from(this.row); let own = 0; for (let i = 0; i < this.N; i++) own += row[i];
    c.rows.push(row); c.cpu.push(cpu); c.draws.push(Stats.lastDraws); c.tris.push(Stats.lastTris); c.up.push(this.gl.b); c.dark = (c.dark || 0) + Math.max(0, cpu - own);
    const gi = this.ix.get('Land.gen'); c.gens.push(gi != null && row[gi] > 0 ? 1 : 0);
    const w = typeof Walk !== 'undefined' && Walk.w, p = Walk.p; if (w && w.inf && p && !w.noX && !w.fineReady(Math.floor(p.x / TILE), Math.floor(p.z / TILE))) c.miss++;   // (noX: no exact voxels are wanted, Land.aloft)
    // a spike: over three times the running median of the last 60 frames and 12 ms over it
    const m = c.med; m.push(cpu); if (m.length > 60) m.shift();
    if (m.length >= 20) { const s = m.slice().sort((a, b) => a - b), md = s[s.length >> 1]; if (cpu > 3 * md && cpu > md + 12) c.spikes.push({ f: c.cpu.length - 1, ms: +cpu.toFixed(1), med: +md.toFixed(1), up: this.gl.b, top: this.top(row, 3) }); }
    if (this.live) this.overlay();
  },
  top(row, n) { const ix = []; for (let i = 0; i < row.length; i++) if (row[i] > .05) ix.push(i); return ix.sort((a, b) => row[b] - row[a]).slice(0, n).map(i => [this.lab[i], +row[i].toFixed(2)]); },
  // the report of the stretch: frame times, per-label mean / p95 / max, budgets, spikes, streaming
  end() {
    const c = this.cur; this.cur = null; if (!this.live) this.on = false; if (!c) return null;
    const n = c.cpu.length, q = (a, f) => { if (!a.length) return 0; const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(s.length * f))]; }, mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0, r2 = v => +v.toFixed(2);
    const sys = {};
    for (let i = 0; i < this.N; i++) {
      let s = 0, mx = 0; const col = new Float64Array(n); for (let f = 0; f < n; f++) { const v = c.rows[f][i]; col[f] = v; s += v; if (v > mx) mx = v; }
      if (s / Math.max(1, n) < .01 && mx < 1) continue;
      const b = PERF_BUDGET[this.lab[i]]; sys[this.lab[i]] = { mean: r2(s / Math.max(1, n)), p95: r2(q(col, .95)), max: r2(mx), budget: b != null ? b : null };
    }
    const wall = now() - c.t0, dark = (c.dark || 0) / Math.max(1, n);
    sys['(dark)'] = { mean: r2(dark), budget: PERF_BUDGET['(dark)'] };
    const over = Object.entries(sys).filter(([k, v]) => v.budget != null && v.mean > v.budget).map(([k, v]) => [k, v.mean, v.budget]).sort((a, b) => b[1] - b[2] - (a[1] - a[2]));
    const pool = {}; for (const k in c.pool) { const a = c.pool[k]; pool[k] = { n: a.length, p50: r2(q(a, .5)), p95: r2(q(a, .95)) }; }
    return {
      name: c.name, build: typeof BUILD !== 'undefined' ? BUILD.n : 0, frames: n, sec: r2(wall / 1000), fps: r2(n / Math.max(.001, wall / 1000)),
      cpu: { mean: r2(mean(c.cpu)), p50: r2(q(c.cpu, .5)), p95: r2(q(c.cpu, .95)), p99: r2(q(c.cpu, .99)), max: r2(q(c.cpu, 1)) },
      gap: { p50: r2(q(c.gap, .5)), p95: r2(q(c.gap, .95)), max: r2(q(c.gap, 1)) },
      draws: Math.round(mean(c.draws)), tris: Math.round(mean(c.tris)), upMB: r2(c.up.reduce((a, b) => a + b, 0) / 1048576 / Math.max(.001, wall / 1000)),
      gens: c.gens.reduce((a, b) => a + b, 0), reads: Math.max(0, (typeof Walk !== 'undefined' && Walk.w && Walk.w.fgen || 0) - (this.fg0 || 0)), blind: c.rd.n, blindBy: Object.entries(c.rd.by).sort((a, b) => b[1] - a[1]).slice(0, 8), miss: r2(c.miss / Math.max(1, n)), slow: c.cpu.filter(x => x > 50).length, spikes: c.spikes.length, spikeList: c.spikes.slice(0, 12), dark: r2(dark),
      by: this.drawn(n), land: this.levels(n), mem: this.mem(),
      made: (L => ({ ms: r2(L.reduce((a, e) => a + e[2], 0)), off: r2(L.reduce((a, e) => a + e[3], 0)), n: L.reduce((a, e) => a + e[1], 0), list: L.slice(0, 16) }))(this.madeList(c.md)),   // builds on the page (Perf.built)
      plans: { towns: c.pl.size, made: [...c.pl.values()].reduce((a, b) => a + b, 0) },   // town plans the workers made: `made` over `towns` is how many times a town was planned (LodPool.plOut)
      over, sys, pool, ctl: typeof Quality !== 'undefined' ? this.ctl() : null, q: typeof Quality !== 'undefined' ? r2(Quality.cur()) : 0, px: typeof Render !== 'undefined' ? [Render.rt.w, Render.rt.h] : [0, 0],
    };
  },
  // whose the draw calls of the stretch were, per frame: [[system, draws, triangles], …], the most triangles first ('shadow …': in the
  // shadow pass; '(no clock)': drawn outside every clock)
  // The land by level of detail (Land.drawPass sets tag: 1 the exact voxels, 2 + k the far level k of cubes of 0.4 m × 2^k): draws and
  // triangles a frame, the shadow pass apart. A frame bound by the number of draw calls or by triangles is mended at different levels
  levels(frames) {
    const n = Math.max(1, frames), o = [];
    for (let j = 1; j < 32; j++) if (this.gn[j]) { const k = j & 15; o.push([(j > 15 ? 'shadow ' : '') + (k === 1 ? 'exact voxels' : +(.4 * Math.pow(2, k - 2)).toFixed(1) + ' m cubes'), +(this.gn[j] / n).toFixed(1), Math.round(this.gt[j] / n)]); }
    return o;
  },
  dname(i) { const N1 = this.N + 1, sh = i >= N1, k = sh ? i - N1 : i; return (sh ? 'shadow ' : '') + (k < this.N ? this.lab[k] : '(no clock)'); },
  drawn(frames) {
    const o = [], n = Math.max(1, frames); if (!this.dn) return o;
    for (let i = 0; i < this.dn.length; i++) if (this.dn[i]) o.push([this.dname(i), +(this.dn[i] / n).toFixed(1), Math.round(this.dt[i] / n)]);
    return o.sort((a, b) => b[2] - a[2] || b[1] - a[1]).slice(0, 16);
  },
  // The memory the game counts as its own (Mem, 00_util.js), MB: vertex buffers on the card (gpu), the textures of a fixed purpose by
  // name (tex: the light volume, the shadow maps, the horizon, the render targets), the voxel columns (world), the models kept (cpu), and
  // what the browser tells of the JS heap (heap: Chromium only, 0 elsewhere). all: the sum the budget is held against (the heap is not in it)
  mem() {
    if (typeof Mem === 'undefined') return null;
    const mb = v => +((v || 0) / 1048576).toFixed(1), tex = {}; for (const k in Mem.texs) if (Mem.texs[k]) tex[k] = mb(Mem.texs[k]);
    const w = typeof Walk !== 'undefined' && Walk.w; if (w && w.mem) Mem.world = w.mem();
    return { all: +Mem.mb().toFixed(1), gpu: mb(Mem.gpu), tex, world: mb(Mem.world), cpu: mb(Mem.cpu), heap: mb(Mem.heap()), budget: Math.round(Mem.budget) };
  },
  memLine(m) { return m ? `memory ${m.all} of ${m.budget} MB: buffers ${m.gpu} · textures ${Object.entries(m.tex).sort((a, b) => b[1] - a[1]).map(e => e[0] + ' ' + e[1]).join(', ') || 0} · columns ${m.world} · models ${m.cpu}` + (m.heap ? ` · JS heap ${m.heap} (outside the count)` : '') : ''; },
  // ---- what the drawing of each system costs on this device (?perf=gpu) ----
  // No browser tells how long the graphics card worked for one system, and a profile of the CPU does not see it. So a still frame (dt 0:
  // nothing moves, every frame is the same picture) is drawn many times: whole, with the draw calls of one system left out, with the
  // shadows off, at a quarter of the pixels; by turns, so the drift of the clock (heat, other work) cancels out. Each timed frame waits
  // for the card: its own timer where the browser has one (the card's time alone), else the wall time of the frame with one pixel read
  // back (the CPU's part of that frame is in it too: the cost of putting the calls together). The cost of a part is the median whole
  // frame less the median frame without it. What is left out is not in the depth either, so what stands behind it is shaded instead: the
  // cost of a part reads a little low. The game's own frames stand still meanwhile (hold, frameBody in 99_main.js).
  hold: false,
  async gpu(o) {
    o = o || {}; this.hook(); const P = this, SET = o.settle != null ? o.settle : 4, r2 = v => +v.toFixed(2);
    const tq = o.one || o.wall ? null : gl.getExtension('EXT_disjoint_timer_query_webgl2'), px = new Uint8Array(4), B = o.burst || 4, R = o.rep || (tq || o.one ? 12 : 8), med = a => { const s = a.filter(v => v >= 0).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
    const draw = o.draw || (() => Render.frame(1000, 0));   // (o.draw, o.one: a test's own frame and its own clock)
    // (waiting for the card: one pixel read back. Without the card's timer the card must be idle when the clock starts, or the timed
    // frame also pays for what the frames before it left in the queue, and the more of them there were the more it pays; then a few
    // frames in a row are timed and the mean is taken: the clock of a phone's browser has steps of 1 ms)
    const sync = o.sync || (() => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); });
    const one = o.one || (async () => {
      if (!tq) { sync(); const t0 = now(); for (let i = 0; i < B; i++) draw(); sync(); return (now() - t0) / B; }
      const q = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, q); draw(); gl.endQuery(tq.TIME_ELAPSED_EXT); sync();
      let k = 0; while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && k++ < 400) await this.sleep(1);
      const g = gl.getParameter(tq.GPU_DISJOINT_EXT) ? -1 : gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); return g;   // (-1: the timer was disturbed, the frame does not count)
    });
    this.say(`gpu · ${o.view || ''}: measuring, about half a minute…`);
    const pix0 = Render.pixel, sh0 = Shadow.on, AIR = [Shaft, Glare, Tone], air0 = AIR.map(a => a.on), back = () => { P.skip = null; Shadow.on = sh0; Render.pixel = pix0; AIR.forEach((a, i) => { a.on = air0[i]; }); }, live0 = this.live; this.live = null; this.hold = true; let res = null;
    try {
      // whose the draws of this picture are
      this.begin('gpu'); for (let i = 0; i < 6; i++) draw(); this.dn.fill(0); this.dt.fill(0); this.gn.fill(0); this.gt.fill(0); for (let i = 0; i < 4; i++) draw();
      const land = this.levels(4), w = Render.rt.w, h = Render.rt.h;   // (the picture's size as the parts are counted: the last turn may end on the quarter picture)
      const parts = []; let D = 0, T = 0; for (let i = 0; i < this.dn.length; i++) if (this.dn[i]) { parts.push({ i, name: this.dname(i), draws: this.dn[i] / 4, tris: this.dt[i] / 4 }); D += this.dn[i] / 4; T += this.dt[i] / 4; }
      parts.sort((a, b) => b.tris - a.tris || b.draws - a.draws);
      const V = [{ name: 'the whole frame', set() {} }];
      for (const p of parts.filter(p => p.tris >= T * .01 || p.draws >= D * .03).slice(0, o.parts || 10)) V.push({ name: p.name, p, set() { P.skip = new Uint8Array(P.dn.length); P.skip[p.i] = 1; } });
      V.push({ name: 'shadows (the maps and their reading)', set() { Shadow.on = false; } });
      AIR.forEach((a, i) => { if (air0[i]) V.push({ name: ['the light in the air', 'the bloom', 'the tone of the hour'][i], set() { a.on = false; } }); });
      V.push({ name: 'the pixels (shading, post, fill)', k: 4 / 3, set() { Render.pixel = pix0 / 2; } });   // a quarter of them drawn: three quarters of the pixels' cost gone
      // (a change of the picture's size or of the shadows makes the card remake things over the next frames, targets and shadow maps, one
      // map a frame: those frames are drawn before the settling ones, for the part that changed it and for the part after it)
      const t = V.map(() => []), REDO = o.redo != null ? o.redo : 8, key = () => Render.pixel + ' ' + Shadow.on; let was = key();
      for (let r = 0; r < R; r++) for (let k = 0; k < V.length; k++) {
        const v = (k + r) % V.length; back(); V[v].set();
        const n = SET + (key() !== was ? REDO : 0); was = key();
        for (let i = 0; i < n; i++) draw(); t[v].push(await one());
      }
      const full = med(t[0]), noise = med(t[0].filter(v => v >= 0).map(v => Math.abs(v - full))), rows = [];
      for (let v = 1; v < V.length; v++) { const p = V[v].p; rows.push({ part: V[v].name, ms: r2((full - med(t[v])) * (V[v].k || 1)), draws: p ? Math.round(p.draws) : null, tris: p ? Math.round(p.tris) : null }); }
      rows.sort((a, b) => b.ms - a.ms);
      // (the picture handed back as it was found and drawn once: the targets are at their own size again before anything reads the memory)
      back(); draw();
      res = { view: o.view || '', w, h, q: r2(Quality.cur()), timer: !!tq, rep: R, full: r2(full), noise: r2(noise), draws: Math.round(D), tris: Math.round(T), rows, land,
        parts: parts.map(p => [p.name, Math.round(p.draws), Math.round(p.tris)]) };
    } finally { back(); this.hold = false; this.end(); this.live = live0; if (live0) this.begin('live'); Shadow.off(); }
    const pad = (v, n) => String(v).padStart(n);
    this.say(`gpu · ${res.view}: ${res.w}×${res.h}, quality ${res.q}, ${res.timer ? "the card's own timer" : `wall time of a frame (no timer here: the CPU of the frame is in it; the mean of ${B} in a row on an idle card)`}, median of ${R}\n` +
      `${'the whole frame'.padEnd(38)} ${pad(res.full.toFixed(2), 7)} ms  ± ${res.noise}   ${res.draws} draws, ${res.tris} triangles\n` +
      res.rows.map(r => `${r.part.padEnd(38)} ${pad(r.ms.toFixed(2), 7)} ms ${pad(Math.round(r.ms / Math.max(.001, res.full) * 100), 4)}%` + (r.draws != null ? `   ${r.draws} draws, ${r.tris} triangles` : '')).join('\n') +
      (res.land.length ? '\nthe land by level: ' + res.land.map(l => `${l[0]} ${Math.round(l[1])} draws ${l[2]} triangles`).join(' · ') : ''));
    return res;
  },
  // ---- scenarios ----
  sleep: ms => new Promise(r => setTimeout(r, ms)),
  async until(f, ms) { const t = now(); while (!f()) { if (now() - t > ms) return false; await this.sleep(100); } return true; },
  // the player as a free camera (no vehicle, flying, nothing pulls it)
  put(x, y, z, yaw, pitch) {
    const W = Walk, p = W.p; if (W.ride && typeof Drive !== 'undefined') { Drive.exit(true); Drive.end(); } if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');
    p.x = x; p.y = y; p.z = z; p.vy = 0; if (yaw != null) p.yaw = yaw; if (pitch != null) p.pitch = pitch;
  },
  // the land around has been made (or ms passed)
  async settle(ms) { const w = Walk.w; await this.until(() => w._idle, ms || 30000); await this.sleep(500); },
  ground(x, z) { const T = Walk.w.T; return Math.max(T.at(x, z), Math.max(T.pool || 0, WL)); },
  // into the world of the scenarios, from the start screen (o.seed: another world). A run begins when the game has started (Game.up), never
  // after a number of seconds: while a saved world is being opened there is neither a world nor a start screen, and how long that takes is
  // the device's own. A world that was open is the world of the run (the report says so: its numbers are of that place)
  BOOT: 180000,
  async start(o) {
    // A RUN IS NEVER SILENT (docs/ARCHITECTURE.md): what it waits for is on the screen from its first second
    if (!Game.up) this.say('waiting for the game to start…');
    if (!await this.until(() => Game.up, this.BOOT)) throw new Error(`the game has not started in ${Math.round(this.BOOT / 1000)} s (does a question on the screen wait for an answer?)`);
    if (Game.state === 'walk') { if (this.page) this.say('the run goes on in the world that was open, not in the scenarios\' own: its numbers are of this place'); return; }
    if (!UIStart.demo) throw new Error('the game has started without a world and without a start screen');
    Object.assign(P, PERF_HOME); UIStart.setSeed(o && o.seed || PERF_SEED); this.say('loading the library…');
    await this.until(() => Lib.done && Lib.loaded >= Lib.total, 240000); await this.sleep(2000); Game.play(); await this.until(() => !!Walk.w, 60000); await this.sleep(3000);
  },
  // run the scenarios by name; o.sec — seconds to measure each (default: the scenario's own); returns the reports
  async run(names, o) {
    o = o || {};
    names = (names && names.length ? names : Object.keys(PERF_SCEN).filter(n => !PERF_SCEN[n].bench)).filter(n => PERF_SCEN[n]);   // (a bench runs when it is asked for by name)
    this.busy = names.join(', ');
    try { return await this.run1(names, o); } finally { this.busy = ''; }
  },
  async run1(names, o) {
    const out = [];
    await this.start(o);
    const W = Walk, home = { x: W.p.x, y: W.p.y, z: W.p.z, yaw: W.p.yaw };
    for (const n of names) {
      const S = PERF_SCEN[n]; this.say(`${n}: setting up…`);
      let st = null; try { st = await S.setup(home, o); } catch (e) { st = { skip: String(e && e.message || e) }; }
      if (st && st.skip) { this.say(`${n}: skipped (${st.skip})`); out.push({ name: n, skip: st.skip }); continue; }
      if (S.bench) { out.push(Object.assign({ name: n, bench: 1, build: typeof BUILD !== 'undefined' ? BUILD.n : 0 }, await S.run(st, o))); continue; }   // its own frames and its own report
      const t0 = now(), sec = o.sec || S.sec; this.drive = S.step ? t => S.step(st, (t - t0) / 1000) : null;
      this.begin(n); await this.sleep(sec * 1000);
      if (S.wait) await this.until(() => S.wait(st), 60000);
      const r = this.end(); this.drive = null; if (S.done) S.done(st); r.note = st && st.note || ''; if (S.extra) Object.assign(r, S.extra(st)); if (S.fill) r.fill = 1;
      out.push(r); this.say(this.line(r));
    }
    this.put(home.x, home.y, home.z, home.yaw, 0); W.night = false; this.say(this.memLine(this.mem()));
    return out;
  },
  line(r) { return r.skip ? `${r.name}: skipped` : `${r.name.padEnd(7)} ${String(r.fps).padStart(6)} fps · CPU p50 ${r.cpu.p50} p95 ${r.cpu.p95} max ${r.cpu.max} ms · ${r.spikes} spikes · miss ${(r.miss * 100).toFixed(0)}% · sync gens ${r.gens}${r.reads ? ` · READ GENS ${r.reads}` : ''}${r.blind ? ` · blind reads ${r.blind} (${r.blindBy.slice(0, 3).map(e => e[0] + ' ×' + e[1]).join(', ')})` : ''} · ${r.made && r.made.n ? `BUILDS ON THE PAGE ${r.made.n}: ${r.made.ms} ms in frames, ${r.made.off} ms beside (${r.made.list.slice(0, 4).map(e => e[0] + ' ' + (e[2] + e[3]).toFixed(0)).join(', ')})` : 'no builds on the page'} · up ${r.upMB} MB/s · ${r.draws} draws · over: ${r.over.slice(0, 3).map(o => o[0] + ' ' + o[1]).join(', ') || 'none'}`; },
  // ---- on a device: ?perf (live) or ?perf=a,b (scenarios) ----
  out: null, log: [],
  // what 📋 copies: the lines on the screen and the numbers; while a run goes on it says so (the numbers come with its end)
  busy: '',
  copyText() { return this.log.join('\n') + '\n' + (this.busy ? `(still running: ${this.busy}. This report is not whole yet, copy it again after the line "done")` : JSON.stringify(this.last || null)); },
  // A run that broke off says so at the next start: the page keeps, for this tab, what the run was at (its names, its last line, how
  // many times the page came again). A page the browser killed and loaded again would begin the run anew and die at the same place
  // for ever, showing nothing: after PERF_AGAIN such starts the run is not begun and the screen says where it broke off.
  mark(o) { try { if (o) sessionStorage.setItem('hsh.perf', JSON.stringify(o)); else sessionStorage.removeItem('hsh.perf'); } catch (e) {} },
  marked() { try { return JSON.parse(sessionStorage.getItem('hsh.perf') || 'null'); } catch (e) { return null; } },
  // names — what the address asks for; gives false when the run is not to be begun again
  resume(names) {
    const key = names.join(','), m = this.marked(), n = m && m.key === key ? m.n : 0; this.run0 = null;
    if (n) this.say(`the page was loaded again in the middle of this run (${n} time${n > 1 ? 's' : ''}): it broke off at "${m.at || 'the start'}"` + (Mem.died ? ' · the last visit ended without a goodbye: most likely the browser took the page for its memory' : ''));
    if (n >= PERF_AGAIN) { this.mark(null); this.say('the run is not begun again: 📋 copies these lines; open the address once more to try again'); return false; }
    this.run0 = { key, n: n + 1, at: n ? m.at : '' };
    this.mark(this.run0); return true;
  },
  say(t) {
    this.log.push(t); console.log('[perf] ' + t); if (this.run0) { this.run0.at = t.slice(0, 120); this.mark(this.run0); }
    if (IN_WORKER || !this.page) return;
    if (!this.out) { this.out = document.createElement('div'); this.out.style.cssText = 'position:fixed;left:0;top:0;right:0;max-height:70vh;overflow:auto;z-index:99999;background:rgba(0,0,0,.8);color:#9f9;font:11px/1.35 monospace;padding:6px;white-space:pre-wrap;pointer-events:auto;-webkit-user-select:text;user-select:text'; document.body.appendChild(this.out); }
    this.out.innerHTML = '<button id="perfcp" style="float:right">📋</button>' + esc(this.log.join('\n')); $('#perfcp', this.out).onclick = () => { try { navigator.clipboard.writeText(this.copyText()); } catch (e) {} };
  },
  // the world being made in the workers: how many there are, what waits (columns asked, columns out, far tiles to hand out, far tiles out),
  // how long a job takes from the page's question to the answer (p50 / p95 ms over the last second), what the workers spent in all so far
  poolLine(r) {
    const w = Walk.w, P = LodPool, g = r.pool.gen, s = r.pool.send; if (!w) return '';
    return `workers ${P.ok ? P.ws.length : 0} · columns wait ${w.gneed ? w.gneed.size : 0} out ${w.gpend.size} ${g.n ? g.p50 + '/' + g.p95 + ' ms' : ''} · far tiles todo ${w.ltodo.length} out ${w.lpend.size} ${s.n ? s.p50 + '/' + s.p95 + ' ms' : ''} · made ${w.genN} cols ${(w.genMs / 1000).toFixed(1)} s, ${P.cnt} tiles ${(P.ms / 1000).toFixed(1)} s` +
      (r.plans && r.plans.made ? ` · town plans ${r.plans.made} of ${r.plans.towns} towns` : '') +
      (w.jq ? `\nqueue ${w.jq.size} jobs (${w.dirty.n.size} columns to mesh) · made ${w.jq.st.run}, late ${w.jq.st.late} · cancelled ${w.jq.st.cut} here, ${P.cutN || 0} at the workers · ${w.hereN} columns made here` : '');
  },
  // live: the last second, per system
  overlay() {
    const c = this.cur, t = now(); if (t - (this.lt || 0) < 1000 || !c || c.cpu.length < 3) return;   // 3: a software renderer (headless, old phones) makes a few frames a second this.lt = t;
    const r = this.end(); this.begin('live'); this.log = []; this.page = 1;
    this.say(`${r.fps} fps · CPU p50 ${r.cpu.p50} p95 ${r.cpu.p95} ms · dark ${r.dark} · ${r.draws} draws · up ${r.upMB} MB/s · miss ${(r.miss * 100).toFixed(0)}%` + (GpuT.x ? ` · GPU ${GpuT.ms.toFixed(1)} ms` : '') + '\n' + this.poolLine(r) + '\n' +
      Object.entries(r.sys).sort((a, b) => b[1].mean - a[1].mean).slice(0, 14).map(([k, v]) => `${k.padEnd(22)} ${v.mean.toFixed(2).padStart(6)} ${String(v.p95 != null ? v.p95.toFixed(2) : '').padStart(6)}${v.budget != null && v.mean > v.budget ? '  ⚠️ > ' + v.budget : ''}`).join('\n'));
  },
};
// the world the scenarios run in: a town house (a town, roads, a tunnel within reach, see tools/shots/333.mjs)
const PERF_AGAIN = 2;   // a run asked for in the address is begun again this many times after the page came anew in its middle
const PERF_SEED = 20261139, PERF_HOME = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
// Each scenario: setup(home) → state (or { skip }), step(state, s) every frame (s: seconds since the start), sec to measure.
// The movement follows the real clock: a slow device sees the same path in fewer frames, as a player would.
const PERF_SCEN = {
  // standing in the street of the home town: what a still frame costs
  idle: { sec: 8, async setup(h) { Perf.put(h.x, h.y + 4, h.z, h.yaw, -.05); await Perf.settle(150000); return {}; } },   // (a world still loading is not idle: on a slow machine 30 s were too few, and the builds of its far tiles were most of the frame time)
  // the town at night with its lamps, windows and traffic, the camera turning round once over the street
  night: { sec: 10, async setup(h) { Walk.night = true; Perf.put(h.x, h.y + 40, h.z, 0, -.25); await Perf.settle(); return { h }; },
    step(s, t) { Walk.p.yaw = t / 10 * TAU; }, done() { Walk.night = false; } },
  // a car at 216 km/h (300 cells a second) straight across the land at the height of a driver: the near world must keep up
  drive: { sec: 12, async setup(h) { Perf.put(h.x, Perf.ground(h.x, h.z) + 9, h.z, HALF_PI, -.08); await Perf.settle(15000); return { x: h.x, z: h.z }; },
    step(s, t) { const x = s.x + 300 * t, p = Walk.p; p.x = x; p.z = s.z; p.y = Perf.ground(x, s.z) + 9; p.vy = 0; p.yaw = HALF_PI; } },
  // flying 120 m over the land at 100 m/s: the far levels must keep up. fill: fresh land comes into view all the time, and a build whose far
  // tiles keep up draws more of it in the same seconds (up to build 442 the far tiles of a flight starved behind columns: fewer draws)
  flight: { sec: 12, fill: 1, async setup(h) { const a = .7; Perf.put(h.x, Perf.ground(h.x, h.z) + 600, h.z, a, -.3); await Perf.settle(15000); return { x: h.x, z: h.z, a }; },
    step(s, t) { const d = 500 * t, x = s.x + Math.sin(s.a) * d, z = s.z + Math.cos(s.a) * d, p = Walk.p; p.x = x; p.z = z; p.y = Math.max(p.y - 1, Perf.ground(x, z) + 450); p.vy = 0; } },
  // through the nearest long road tunnel at 90 km/h, lit by its own lamps
  tunnel: { sec: 12, async setup(h) {
      const T = Walk.w.T, L = typeof Tunnel !== 'undefined' ? Tunnel.find(T, h.x, h.z, 9000).filter(o => o.t.L >= 160).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z)) : [];
      if (!L.length) return { skip: 'no tunnel in reach' };
      const { r, t } = L[0], i0 = Math.max(0, t.i0 - 20), i1 = Math.min(r.n - 1, t.i1 + 20), pts = []; for (let i = i0; i <= i1; i++) pts.push([r.px[i], r.pz[i], r.hy[i]]);
      const at = d => { const k = Math.min(pts.length - 2, Math.floor(d / RD_STEP)), f = clamp(d / RD_STEP - k, 0, 1), a = pts[k], b = pts[k + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, Math.atan2(b[0] - a[0], b[1] - a[1])]; };
      const a = at(0); Perf.put(a[0], a[2] + 9, a[1], a[3], -.05); await Perf.settle(20000);
      return { at, len: (pts.length - 1) * RD_STEP, note: `tunnel ${t.L} cells at ${Math.round(L[0].x)},${Math.round(L[0].z)}` };
    },
    step(s, t) { const a = s.at(Math.min(s.len, 125 * t)), p = Walk.p; p.x = a[0]; p.z = a[1]; p.y = a[2] + 9; p.vy = 0; p.yaw = a[3]; } },
  // a taxi ride to a town far away: the real car on the real roads, the player on its back seat
  taxi: { sec: 15, async setup(h) {
      const T = Walk.w.T, W = Walk, p = W.p; Perf.put(h.x, h.y, h.z, h.yaw, 0); W.act('fly');
      let best = null; if (Settle.on) for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const s = Settle.cell(T, Math.floor(h.x / ST_G) + gx, Math.floor(h.z / ST_G) + gz).s, d = s && Math.hypot(s.x - h.x, s.z - h.z); if (s && s.kind && d > 2500 && (!best || d < best[0])) best = [d, s]; }
      if (!best) return { skip: 'no far town' };
      const L0 = Law.harm; Law.harm = () => false;
      await Perf.until(() => Town.it('car_taxi'), 30000);
      if (!Taxi.call(best[1].x, best[1].z)) { Law.harm = L0; return { skip: 'no taxi: ' + (Taxi.why() || 'refused') }; }
      if (!await Perf.until(() => Taxi.st === 2, 120000)) { const st = Taxi.st; Taxi.cancel(); Taxi.reset(); Law.harm = L0; return { skip: 'the taxi did not come in 2 min (stage ' + st + ')' }; }
      const c = Taxi.car, u = c.units[0], [a, b] = Drive.seatAB(u, 2), [x, z] = Drive.world(u, a, Math.sign(b) * (u.wid / 2 + 1.5));
      p.x = x; p.z = z; p.y = c.y + 1; p.fly = false; await Perf.sleep(300); Drive.near = Drive.find(p); W.act('ride');
      if (!await Perf.until(() => Taxi.st === 3 && W.ride, 10000)) { Law.harm = L0; return { skip: 'could not get in' }; }
      return { L0, note: `to ${best[1].name || 'a town'} ${Math.round(best[0])} cells away` };
    },
    done(s) { Law.harm = s.L0; if (Walk.ride) { Drive.exit(true); Drive.end(); } Taxi.cancel(); } },
  // A fresh part of the world (Anton, 2026-12-02: a long wait with nothing on screen, a guest over a canyon): the camera jumps 12 km away, 24 m over
  // the land, looking down, and stands. Measured: seconds until the tile under it has exact voxels (near), until the 3×3 around has them
  // (view) and until the land has nothing left to make (all), and the time the workers spent on columns and far tiles. Nothing here asks the
  // terrain on the main thread (Perf.ground would plan the region here): the height comes from the first column that arrives.
  // fill: the world fills in while it is measured, so a faster build draws more (draws, triangles, uploads do not gate here)
  cold: { sec: 4, fill: 1, async setup(h, o) {
      const d = 60000, a = ((o && o.seed || PERF_SEED) % 628) / 100, x = Math.round(h.x + Math.cos(a) * d), z = Math.round(h.z + Math.sin(a) * d);
      Perf.put(x, LG + 120, z, a, -.6); const w = Walk.w, P = LodPool, t0 = now(), s = { t0, x, z, ms0: P.ms, n0: P.cnt, g0: w.genMs, gn0: w.genN, near: 0, view: 0, all: 0 };
      s.tick = () => { const tx = Math.floor(x / TILE), tz = Math.floor(z / TILE), t = (now() - t0) / 1000;
        if (!s.near && w.fineReady(tx, tz)) s.near = t;
        if (!s.view) { let ok = true; for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) if (!w.fineReady(tx + i, tz + j)) { ok = false; break; } if (ok) s.view = t; }
        if (!s.all && s.view && w._idle && !w.lpend.size && !w.gpend.size) s.all = t; };
      return s;
    },
    step(s) { s.tick(); const p = Walk.p; p.x = s.x; p.z = s.z; p.vy = 0; },
    wait(s) { s.tick(); return s.all > 0; },
    extra(s) { const P = LodPool; return { ready: { near: +s.near.toFixed(2), view: +s.view.toFixed(2), all: +s.all.toFixed(2) }, work: { lodMs: Math.round(P.ms - s.ms0), lodN: P.cnt - s.n0, genMs: Math.round(Walk.w.genMs - s.g0), genN: Walk.w.genN - s.gn0 } }; } },
  // What the drawing of each system costs on this device (Perf.gpu), in two pictures: the street of the home town, and the land from
  // above with the far levels in view. Only by name (?perf=gpu, SCEN=gpu): it drives its own frames (o.gpu.views: only these of the two)
  gpu: { bench: 1, async setup(h) { return { h }; },
    async run(s, o) {
      const views = {}, lk = Quality.lock; Quality.lock = Quality.cur();
      try { for (const [vn, y, pitch] of [['street', 4, -.05], ['above', 60, -.3]]) { if (o && o.gpu && o.gpu.views && !o.gpu.views.includes(vn)) continue; Perf.put(s.h.x, s.h.y + y, s.h.z, s.h.yaw, pitch); Perf.say(`gpu · ${vn}: waiting for the land around…`); await Perf.settle(); views[vn] = await Perf.gpu(Object.assign({ view: vn }, o && o.gpu)); } }
      finally { Quality.lock = lk; }
      return { views, mem: Perf.mem() };
    } },
  // the big map dragged one screen a second at a middle zoom (see tools/map.prof.mjs for the full set)
  map: { sec: 8, async setup(h) { Perf.put(h.x, h.y + 4, h.z, h.yaw, 0); const B = BigMap; if (!B.on) B.toggle(); B.follow = false; B.cx = h.x; B.cz = h.z; B.zt = 8; B.setZ(8); B.moved = true; await Perf.sleep(8000); return {}; },
    step(s, t) { const B = BigMap; if (s.lt != null) { B.cx += B.vw / B.k * B.z * (t - s.lt); B.moved = true; } s.lt = t; }, done() { if (BigMap.on) BigMap.toggle(); } },
};
if (!IN_WORKER && /[?&]perf\b/.test(location.search)) setTimeout(() => {
  const m = /[?&]perf=([\w,]+)/.exec(location.search); Perf.page = 1;
  if (!m) { const go = () => { if (Game.state === 'walk') { Perf.live = 1; Perf.begin('live'); } else setTimeout(go, 1000); }; go(); return; }
  const names = m[1].split(','), end = () => { Perf.run0 = null; Perf.mark(null); }; if (!Perf.resume(names)) return;
  Perf.run(names).then(r => { Perf.last = r; end(); Perf.say('done · 📋 copies the whole report'); }).catch(e => { end(); Perf.say('error: ' + (e && e.message || e) + '\n' + (e && e.stack || '')); });   // (the words first: a stack of Safari does not carry them)
}, 0);   // (0: after the whole script, Game is declared below; the run itself waits for the game, see Perf.start)
