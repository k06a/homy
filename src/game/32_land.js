// ---------- endless world: sparse chunk columns (16×16 in plan, 24 chunks high) ----------
// Near the player there are real 20 cm blocks (they can be changed), further away simplified tiles from the same landscape function,
// and further still the fog. The lot with the house (a dense World) is stitched in at the origin.
const TILE = 64,   // a tile of exact voxels: 64 cells (12.8 m)
  FOG_MIN = 500, FOG_MAX = 5000,                         // view distance: 100 m .. 1 km
  LW = 160, LH = 128;
const HZ_UP = 16;   // how far over the highest thing of the world a tile is taken to reach when the plan asks if the horizon hides it (Land.hzPast)
const LODN = 8, LODT = 32, LODKEEP = 2;   // far levels: cubes of 2, 4 … 256 cells (0.4 … 51 m), 32×32 cubes in a tile
// (LODKEEP: how many times the tiles of its own ring a level may keep past the ring while their coarser tiles are on the way, Land.lodPlan)
const MODQ = { calm: 1500, max: 4000 };   // a far tile over an edit is built again when its edits have stopped for calm ms, at the latest max ms after the first of them
const ckey = (cx, cz) => (cx + 32768) * 65536 + (cz + 32768);
const _pad = new Uint16Array(PADN), _hs = new Int16Array(18 * 18), _hf = new Float32Array(18 * 18), _shc = new Float32Array(18 * 18), _sc = new Uint16Array(256), _ss = new Uint16Array(256), _rc = new Uint8Array(256), _mf = new Float32Array(18 * 18 * 2), _fl = new Uint8Array(18 * 18), _pl = new Int16Array(18 * 18), _wl = new Uint8Array(18 * 18), _rk = new Uint8Array(18 * 18), _bi = new Uint8Array(18 * 18), _sd = new Uint8Array(18 * 18), _se = new Uint8Array(18 * 18), _lf = new Uint8Array(18 * 18), _fq = new Float32Array(18 * 18), _rd = new Uint8Array(18 * 18), _rl = new Float32Array(18 * 18), _rt = new Float32Array(18 * 18), _rb = new Float32Array(18 * 18);
// Where people built something wild plants keep out: for every cell of a column, the height below which nature writes nothing
// (a road with the clearance for a bus, a bridge deck, a walkway). 0 — the cell is free.
const _kp = new Int16Array(256), KEEP = 34, _cl = new Int16Array(256);   // _cl: the height from which nature writes nothing (the surfaces of a runway, 38_air.js AIR_OL)
// the decks over each cell of the column with their roads (Terr.dk, 35_span.js) and whether the road under the cell lies on the ground
const _dk = new Array(18 * 18).fill(null), _rg = new Uint8Array(18 * 18), _rm = new Float32Array(18 * 18);
// the railway of a cell (35_track.js): the loop and how far across from its rails (99: none), also under a level crossing
const _rr = new Array(18 * 18).fill(null), _rrl = new Float32Array(18 * 18);
const _rtn = new Float32Array(18 * 18), _rtl = new Float32Array(18 * 18), _rtt = new Float32Array(18 * 18), _rtr = new Array(18 * 18).fill(null);   // a railway tunnel under the cell: the track height (0: none), across, along, the loop
const _lq = new QuadBuf(), _lt = new QuadBuf();
// the coarse grid of lodTrees (32×32 cubes, the whole height): leaf voxels and their id, wood voxels, their id and their extent inside the cube
const _tc = new Uint16Array(32 * 32 * 256), _ti = new Uint16Array(32 * 32 * 256), _tb = new Uint8Array(32 * 32 * 256), _tw = new Uint16Array(32 * 32 * 256), _tx = new Uint8Array(32 * 32 * 256 * 4);

// ---------- far tiles on several cores ----------
// A far tile is a pure function of the seed and of the place, so it can be built anywhere. A pool of worker threads runs
// the same game code without a page (see IN_WORKER in 00_util.js), each with its own copy of the generators, and sends
// back the finished vertices as a transferable buffer: nothing is copied and the main thread only uploads it.
// The number of workers follows the cores of the device and leaves room for the game itself and the browser.
// Without workers (an old browser, a failure inside one) the tiles are built on the main thread as before.
const _mj = [0, 0, 0, 0];
// columns of exact voxels made in the workers: how many each may have in hand, how near (cells) a column is made here when they are all busy
const GENW = { on: true, per: 12, urg: 4, near: 40, tap: null, here: 0, no: 0 };   // per: columns in hand per worker (it makes the most urgent job first, see LODW)
// far tiles in the workers: hands of their own (per, apart from the columns), and how soon one is due (seconds after it reaches the worker).
// A worker makes the job whose time is up first, columns (due Land.due seconds after they came) and far tiles alike. Up to build 441 a
// far tile went out only to a worker with fewer than 6 jobs of any kind (columns take up to 12) and waited there behind every column:
// on the move, where columns ahead keep coming, the far tiles of a fresh region never came (holes in the far rings, and the dithered
// border of the next ring hanging over them as see-through curtains: Anton over a canyon, 2026-12-02). tools/gen/workers.mjs
// A far tile that would fill a hole (no coarser tile covers its place) is due soon; one that only refines a place a coarser tile already
// shows is due late: columns the player is about to reach go first (a drive at 60 m/s missed the exact land under the car in 58% of the
// frames when every far tile was due soon), and the land fills in coarse first, then finer, as the levels are meant to.
// lh: how many of a worker's hands late tiles may take. Six late tiles waiting in a worker behind the columns held every hand, and the
// tiles over holes could not go out at all (a fresh canyon with one worker: the 0.4 and 0.8 m levels came after 40 s)
// fast: the hands for far tiles while the player moves faster than LEAD.v0 (the exact land ahead goes first: on one worker at 60 m/s six
// hands of far tiles left the exact land under the car missing in a fifth of the frames instead of 3%)
const LODW = { per: 6, fast: 3, lh: 2, due: .5, far: .5, late: 3 };
// the plan of a settlement (Land.townAsk): how near its disc the systems of the frame ask for it (cells), how far ahead of that it is
// asked for at rest (cells, any way the player may turn) and along the way the player moves (seconds of the speed; TOWN_FAST: the speed,
// cells a second, of a car on a road: from it up nothing is asked for to the sides of the way, and at twice that nothing ahead), its share of what
// is left of a frame's budget, and how much further off than it is asked for a plan not yet begun is dropped (cells: a jump, a flight
// away); ms of a frame at least for a plan that is due (the player can be there now: a frame a little longer, not a town that is not there)
const TOWN_NEAR = 300, TOWN_AHEAD = 600, TOWN_LEAD = 8, TOWN_FAST = 100, TOWN_SHARE = .5, TOWN_GONE = 800, TOWN_RUSH = 6;
// LOOK: what the camera sees is made first. A far tile or a column outside the view is due later (out: its place in the plan, as if it
// were that many times farther; turn: seconds added to its deadline at a worker, the time a head takes to turn and the eye to settle),
// so it waits while there is seen work, and comes to the front by itself when there is none (deadlines are absolute: nothing starves).
// The plan is made anew when the view has turned by deg degrees or the eye has moved by eye voxels, not more often than every s.
const LOOK = { out: 4, turn: 1, deg: 12, eye: 24, every: .2 };
const HERE_WAIT = { step: .05, max: 30 };   // a column of the page waits for the ground it reads (Land.tryCol): tried again every step s, made here after max s
const JOB_OVER = 3;   // a job that is due now (within LODW.due) may take the frame this many budgets over its budget (JobQ.run)
const HERE_AHEAD = 12;   // columns of this thread's own that are due late (LODW.late) asked ahead as jobs: the rest of those wait in the plan's list, which changes with the player. One due sooner is always asked
const AL_UP = 60;   // cells over the natural ground that buildings and trees may reach (Land.aloft)
// Exact voxels on the move: they must be built before the player gets there. The wanted tiles are the 3×3 around the player, the 3×3
// around every point of the way ahead for t seconds (at most max cells, from the speed v0 up), and the exact ring; every column is made
// in the order of the time left until the player can be near it (Land.due): distance / (vref + the speed towards it), so ahead comes
// first when moving fast and the nearest first when standing. jump: a faster change of place is a teleport, not a speed.
const LEAD = { t: 1.2, max: 192, v0: 12, vref: 40, jump: 3000 };   // here, no: columns made here because the workers were busy, because a worker may not make them
// A known way the player is carried along (a taxi ride: Land.road = { l: a Navi line, s: where along it, D: how far ahead the driver
// needs the blocks, t: when it was said }, renewed every frame by the driver): the columns along it (a band of side across, so a
// sidestep is covered) are made as data only (no meshes: far ahead the far levels draw it) in the order the car gets there, and kept
// until it has passed. The driver looks for walls and brakes for missing land over its whole stopping distance, far beyond the
// 3×3 and the exact ring (RIDE). step: cells between the points of the way, side: cells to each side, every: cells moved before the band is renewed.
const RIDE = { step: 16, side: 16, every: 32, old: 1000 };
// What a worker may hold for the land: `part` of the device's budget and no more than `max` MB (Mem.share); `rest`: the least seconds
// between two renewals (LodPool.renew); a pool with no work for `idle` seconds that holds over `low` of its share is renewed too, where the budget is over `tight` full;
// `nap`: seconds a page with a large budget is hidden before its workers rest (LodPool.nap; a small budget: at once).
const WK_CAP = { part: .25, max: 110, rest: 120, idle: 30, low: .3, tight: .7, nap: 20 };
// THE POOL OUTLIVES ITS FAILURES (the way of a supervisor: Erlang/OTP restarts a failed child, Kubernetes waits longer before every
// restart of a container that keeps failing and forgets it once it has run well). Two kinds of failure, two answers:
//   · a question failed (LodPool.serve threw in a worker): the failure belongs to that question alone (LodPool.bad). The worker lives,
//     its other jobs go on, and what was asked is settled its own way: a column and a far tile are made by the page, a question
//     about memory is asked again at its next turn.
//   · the workers themselves are gone (a script error in a worker, a message that could not be sent, a worker that could not take the
//     land): the pool is taken down and started again (LodPool.fail, LodPool.use). The lands are told anew and their jobs asked again;
//     the page makes the land alone only in between. Before the first new start it waits t0 seconds, twice as long after every failure
//     that follows (max at most); a pool that ran calm seconds without one starts from t0 again.
// Up to build 538 any error from a worker ended the pool for the whole visit: a mistake in the answer about memory, five seconds into
// every game, left the page to make the whole view alone (islands of land in the sky, the land under a flight seconds late).
const POOLW = { t0: 1, max: 30, calm: 60 };
const WK_MB = 45;   // what one worker costs, MB (its heap, buffers and thread after the cold scenario, tools/wcost.bench.mjs)
const LodPool = {
  ws: null, ok: false, seq: 0, nid: 0, jobs: new Map(), ms: 0, cnt: 0, reT: 0, back: 0, upT: 0, downs: 0,
  // How many workers: the cores (half of them, less one for the page) and the memory. A worker is a second copy of the game and of its
  // caches, so it is counted at what it holds, measured in headless Chromium after the cold scenario (tools/wcost.bench.mjs): its JS heap
  // and buffers 29 MB with the caches of a small device (it takes its page's budget with the land, so Mem.small holds there too), 25 to
  // 40 MB with full ones (the code, then the towns' plans, roads, railways and street lots it made). The workers may take up to a third of
  // the budget on top of it. Up to build 483 a worker was counted as 400 MB: a phone (budget 140 to 480 MB) got none and made every
  // column, far tile and town plan on its main thread (an iPhone emulated with the CPU 4× slower: the 3×3 around the camera after 39.8 s,
  // the whole land not within the scenario; with one worker 11.0 s and 52.6 s, and the page held no more memory). A page that died for
  // memory starts with a smaller budget (Mem.lvl): an iPhone keeps its worker after one death (260 → 169 MB) and has none after two.
  count(hc, mb) { return Math.min(clamp((hc >> 1) - 1, 1, 6), Math.floor(mb / 3 / WK_MB)); },
  init() {
    this.ws = [];
    if (IN_WORKER || !SELF_SRC || typeof Worker === 'undefined' || store.get('nowork', 0)) return;
    try {
      const n = this.count(navigator.hardwareConcurrency || 4, Mem.budget); if (n < 1) return;
      const url = URL.createObjectURL(new Blob([wkSrc(SELF_SRC)], { type: 'text/javascript' }));
      for (let i = 0; i < n; i++) { const w = new Worker(url); w.busy = 0; w.gb = 0; w.lb = 0; w.ll = 0; w.onmessage = e => this.done(w, e.data); w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); Log.add('worker', 'far tiles: ' + (e && e.message || 'error') + (e && e.lineno ? ' @' + e.lineno : '')); Guard.fail('worker:far tiles', new Error((e && e.message || 'error') + (e && e.lineno ? ' @' + e.lineno : ''))); this.fail(); }; this.ws.push(w); }
      this.ok = true; this.upT = now();
    } catch (e) { Log.add('worker', 'far tiles: ' + Log.str(e)); this.fail(); }
  },
  // the workers are gone: everything asked of them is let go (the lands ask again, of the page until the pool is back) and the next
  // start is set (POOLW)
  fail() {
    this.ok = false; if (!IN_WORKER) Crash.jobs.clear(); for (const w of this.ws || []) try { w.terminate(); } catch (e) {} this.ws = []; this.jobs.clear();
    if (IN_WORKER) return;
    for (const L of Mem.lands()) if (L.pid) this.forget(L);
    Facts.ask.clear(); Facts.n = {}; Mem.wk = 0;
    const t = now(); this.back = this.upT && t - this.upT > POOLW.calm * 1000 ? POOLW.t0 : Math.min(POOLW.max, this.back ? this.back * 2 : POOLW.t0); this.reT = t + this.back * 1000; this.downs++;
    Log.add('worker', `far tiles: the workers are down, started again in ${this.back} s`);
  },
  // THE WORKERS REST WITH THE PAGE. A page nobody looks at, whose world stands still (no shared world to keep going: Bg in
  // 99_main.js), makes no land, and a phone's system ends the hidden pages that hold the most. The workers are the part of the page
  // that can be had again for nothing: each a copy of the game with caches of its own and the garbage of whatever it made last,
  // which a suspended page never collects. So they are ended when the page is hidden (after WK_CAP.nap seconds where the budget
  // is large and the timers of a hidden page still run; at once on a small budget, where the system suspends the page within
  // seconds) and started by the first land that needs them when it is shown again (use): the lands are told anew and ask again
  // what was on its way, as after any restart of the pool. Not a failure: no wait before the start, nothing in the report but a
  // line of the log. Not while a job is out that a restart would lose for good (jobsHeld). → were they ended
  nap() {
    if (IN_WORKER || !this.ok || !this.ws.length || this.jobsHeld()) return false;
    this.ok = false; for (const w of this.ws) try { w.terminate(); } catch (e) {} this.ws = []; this.jobs.clear();
    for (const L of Mem.lands()) if (L.pid) this.forget(L);
    Facts.ask.clear(); Facts.n = {}; Mem.wk = Mem.wover = 0; this.reT = now(); this.naps = (this.naps || 0) + 1;
    Log.add('mem', 'the workers rest while the page is hidden'); return true;
  },
  // a land is no longer known to the workers: nothing of it is on its way from them
  forget(L) { StShare.end(L); FarShare.end(L); L.pid = 0; L._bpend = null; L.lpend.clear(); L.gpend.clear(); L.gneed.clear(); L.gmaps.clear(); L.lready.length = 0; },
  // A question failed in a worker (m.q: what was asked). The report gets it; the pool and the worker stay (POOLW).
  bad(w, m) {
    console.warn('far tile worker: ' + m.err); Guard.fail('worker:far tiles', Object.assign(new Error(String(m.err).split('\n')[0]), { stack: String(m.err) }));
    const q = m.q, J = this.jobs.get(m.j);
    if (q === 'land') { this.fail(); return; }   // a worker without the land answers nothing: all of them anew
    if (q === 'mem') { w.memQ = 0; return; }
    if (q === 'gen') { if (J) this.done(w, { j: m.j, gen: 1, bad: 'failed: ' + m.err, at: 0, add: null, told: 1 }); return; }   // the page makes the column (Land.gbad)
    if (q === 'lod') {   // the page makes the tile (Land.lbad)
      if (!J) return; w.busy--; w.lb--; this.jobs.delete(m.j); if (J.late) w.ll--;
      if (J.L.lpend.get(J.id) === m.j) { J.L.lpend.delete(J.id); J.L.lbad.add(J.id); J.L.lloc.push([J.k, J.tx, J.tz]); J.L.lodFeed(); }
      return;
    }
    if (q === 'st') { this.jobs.delete(m.j); return; }
    if (q === 'fall') { if (Crash.jobs.delete(m.j)) w.busy--; return; }
    if (q === 'ship' || q === 'fact' || q === 'rdh' || q === 'ffk') w.busy = Math.max(0, w.busy - 1);   // (each catches its own failures in serve: only for what they do not)
  },
  // may this land use the pool: every endless land. RULE: the world of the start-screen preview is made the way the world of the game
  // is, by the same workers. Up to build 609 it was left to the page (it is small and changes all the time), so everything the
  // generator learned to do landed in the frames of the start screen: the same world took 6.1 s of the page at build 357 and 10 s at
  // build 609, with frames of up to 1.4 s.
  use(L) {
    if (!this.ws) this.init();
    else if (!this.ok && this.reT && now() >= this.reT && !(document.hidden && !Bg.want())) { this.reT = 0; this.init(); if (this.ok) Log.add('worker', 'far tiles: ' + this.ws.length + ' workers started again'); }
    if (!this.ok || !L.inf) return false;
    if (!L.pid) {
      const m = L.meta, sp = m.spawn, msg = { t: 'land', mb: Mem.budget, st: StShare.all(L.T), fr: FarShare.all(L.T), id: L.pid = ++this.nid, seed: L.seed, opt: L.opt, pal: L.pal.slice(1), sx: L.lot.sx, sz: L.lot.sz, meta: { ox: m.ox, oz: m.oz, nf: m.nf, fh: m.fh, box: m.box, trees: m.trees, flora: m.flora || null, outs: m.outs || null, spawn: { x: sp.x, y: sp.y - L.ly, z: sp.z, yaw: sp.yaw } } };
      L.wpal = L.pal.length; if (L.opt.hole) FarCache.end(); else FarCache.begin(msg); msg.fc = FarCache.on ? 1 : 0;   // (the worlds of the start-screen cards are not kept: leafing through seeds would push the tiles of the player's own world out of the cache)
      StShare.begin(L); FarShare.begin(L);
      try { for (const w of this.ws) w.postMessage(msg); } catch (e) { this.fail(); return false; }
    }
    return true;
  },
  land(id) { for (const L of Mem.lands()) if (L.pid === id) return L; return null; },   // the land of the page the workers know under a number
  drop(L) { if (!L.pid || !this.ok) return; for (const w of this.ws) w.postMessage({ t: 'drop', id: L.pid }); this.forget(L); },
  // a column of exact voxels for a worker to generate (Land.gen there, from the seed alone); false when every worker has enough columns in hand
  // p: how soon the page needs it (seconds, Land.due): a worker makes the most urgent column it holds next, before any far tile
  // urgent: a column the player is about to stand on takes one of the few hands kept for such (GENW.urg): it never waits in the page
  // behind the hands full of columns due later, and the page never makes it itself for that reason
  gen(L, cx, cz, p, urgent) {
    const per = GENW.per + (urgent ? GENW.urg : 0); let b = null; for (const w of this.ws) if (w.gb < per && (!b || w.gb < b.gb)) b = w;
    if (!b) return false;
    const j = ++this.seq, k = ckey(cx, cz); this.jobs.set(j, { L, pid: L.pid, g: k, cx, cz, T: Farm.T, w: b, p: p || 0 }); L.gpend.set(k, j); b.busy++; b.gb++;
    b.postMessage({ t: 'gen', id: L.pid, j, cx, cz, T: Farm.T, K: Wx.k(), p: p || 0 });   // T: the world clock the fields are drawn for (79_farm.js)
    return true;
  },
  // low-priority background baseline column generation for surface relaxation (never stalls the frame)
  baseGen(L, cx, cz) {
    if (!this.ok || !this.ws) return false;
    let b = null;
    for (const w of this.ws) if (w.gb < GENW.per && (!b || w.gb < b.gb)) b = w;
    if (!b) return false;
    const j = ++this.seq, k = ckey(cx, cz);
    this.jobs.set(j, { L, pid: L.pid, g: k, cx, cz, T: Farm.T, w: b, p: 30, base: 1 });
    b.busy++; b.gb++;
    b.postMessage({ t: 'gen', id: L.pid, j, cx, cz, T: Farm.T, K: Wx.k(), p: 30 });
    return true;
  },
  // hand a tile to the worker with the fewest far tiles in hand; false when all of them have enough (a few each: a slow frame must not
  // leave a worker idle). Its columns do not count: they have hands of their own (LODW)
  // p: how soon it is due (Land.lodDue). Returns 1 when it went out, 0 when no worker has a free hand, 2 when the free hands are not for
  // late tiles (LODW.lh)
  send(L, t, id, p) {
    if (p == null) p = L.lodDue(t[0], t[1], t[2]);
    const late = p >= LODW.late, per = L.vs > LEAD.v0 ? LODW.fast : LODW.per; let b = null, any = false;
    for (const w of this.ws) if (w.lb < per) { any = true; if ((!late || w.ll < LODW.lh) && (!b || w.lb < b.lb)) b = w; }
    if (!b) return any ? 2 : 0;
    const j = ++this.seq, c = FarCache.want(L, t); this.jobs.set(j, { L, id, k: t[0], tx: t[1], tz: t[2], late, w: b, p, c }); L.lpend.set(id, j); b.busy++; b.lb++; if (late) b.ll++;
    b.postMessage({ t: 'lod', id: L.pid, j, k: t[0], tx: t[1], tz: t[2], f: L.rayK(t[0]), p, c });   // c: the key to keep the tile under (FarCache), '' when it is not to be kept
    return 1;
  },
  // CANCEL AND NEW DEADLINES (29_jobs.js). A column or a far tile out at a worker that nobody wants any more (the player went away, a
  // teleport, the plan changed) is cancelled there: if it has not begun, the worker drops it and answers with its number (done → gave),
  // and the hand it held is free for what is wanted now; if it has begun, its answer comes and is judged as ever (gotGen, lodPump). Up
  // to build 533 a worker made everything it had been handed in the order of the deadlines of the moment each was asked: after a
  // jump to another place it first made the up to 18 jobs of the place left behind, each of them thrown away on arrival.
  // aim: the deadline of a job out at a worker moves with the reason for it (the player turned or sped up). The messages of a frame
  // go out together (flush).
  cut(j) { const J = this.jobs.get(j); if (!J || J.cut || !J.w) return false; J.cut = 1; (J.w.xq || (J.w.xq = [])).push(j); this.xn = (this.xn || 0) + 1; return true; },
  aim(j, p) { const J = this.jobs.get(j); if (!J || J.cut || !J.w) return false; if (Math.abs(p - J.p) < Math.max(.1, J.p * .25)) return false; J.p = p; (J.w.pq || (J.w.pq = [])).push(j, p); return true; },
  flush() { if (!this.ok) return; for (const w of this.ws) { try { if (w.xq && w.xq.length) w.postMessage({ t: 'x', j: w.xq }); if (w.pq && w.pq.length) w.postMessage({ t: 'p', a: w.pq }); } catch (e) {} w.xq = w.pq = null; } },
  // the worker dropped these jobs before it began them
  gave(w, list) {
    const Ls = new Set();
    for (const j of list) {
      const J = this.jobs.get(j); if (!J) continue; this.jobs.delete(j); w.busy--; this.cutN = (this.cutN || 0) + 1; Ls.add(J.L);
      if (J.g != null) { w.gb--; if (J.L.gpend.get(J.g) === j) { J.L.gpend.delete(J.g); J.L.gneed.delete(J.g); } }
      else { w.lb--; if (J.late) w.ll--; if (J.L.lpend.get(J.id) === j) J.L.lpend.delete(J.id); }
    }
    for (const L of Ls) if (L.pid) { L.genFeed(); L.lodFeed(); }
  },
  // a job of the gravity kernel (77_fall.js) for the least busy worker; 0 when there is none
  fall(m, tr) {
    if (!this.ok || !this.ws || !this.ws.length) return 0; let b = this.ws[0]; for (const w of this.ws) if (w.busy < b.busy) b = w;
    m.t = 'fall'; m.j = ++this.seq; try { b.postMessage(m, tr); } catch (e) { return 0; } b.busy++; return m.j;
  },
  // a question about the lava of an eruption (79_lava.js): always the first worker, which keeps the simulation between questions
  lava(m) {
    if (!this.ok || !this.ws || !this.ws.length) return 0;
    m.t = 'lava'; m.j = ++this.seq; try { this.ws[0].postMessage(m); } catch (e) { return 0; } return m.j;
  },
  // the volcano is gone from around the player: the first worker lets its simulation and the memory of its kernel go
  // a ship model (77_ship.js) baked and meshed in the least busy worker: the biggest take seconds of a slow main thread; 0 when there is no worker
  ship(id, n) {
    if (!this.ok || !this.ws || !this.ws.length) return 0; let b = this.ws[0]; for (const w of this.ws) if (w.busy < b.busy) b = w;
    const j = ++this.seq; try { b.postMessage({ t: 'ship', j, id, n }); } catch (e) { return 0; } b.busy++; return j;
  },
  // a fact of the seed about a cell (Facts below: what sails from the port of a settlement cell, the chairlift of a cell of the ski
  // grid), worked out by a worker, always the last one (what it found on the way stays with its land, and the first keeps the lava);
  // 0 when there is none
  fact(L, kind, gx, gz, due) {
    if (!this.ok || !this.ws || !this.ws.length || !L.pid) return 0; const b = this.ws[this.ws.length - 1];
    const j = ++this.seq; try { b.postMessage({ t: 'fact', k: kind, id: L.pid, j, gx, gz, p: due == null ? L.dueAll() : due }); } catch (e) { return 0; } b.busy++; return j;   // (due after the land: nobody waits to see a fact, unless its kind says when it is seen)
  },
  // the heights of a road far away (74_town_far.js: the cars on it are drawn at them), worked out in the least busy worker; 0 when there is none
  roadH(L, r) {
    if (!this.ok || !this.ws || !this.ws.length || !L.pid) return 0; let b = this.ws[0]; for (const w of this.ws) if (w.busy < b.busy) b = w;
    const j = ++this.seq; try { b.postMessage({ t: 'rdh', id: L.pid, j, key: r.key, b: [r.x0, r.z0, r.x1, r.z1], p: 2 }); } catch (e) { return 0; } b.busy++; return j;
  },
  // a question of the farmers at the wheel (79_farm_folk.js: the village of a block of fields, or a village itself), worked out in the least busy worker; 0 when there is none
  farmFolk(L, k, a, b, c) {
    if (!this.ok || !this.ws || !this.ws.length || !L.pid) return 0; let w = this.ws[0]; for (const x of this.ws) if (x.busy < w.busy) w = x;
    const j = ++this.seq; try { w.postMessage({ t: 'ffk', id: L.pid, j, k, a, b, c, p: 1 }); } catch (e) { return 0; } w.busy++; return j;
  },
  // every worker is asked what it holds (97_mem.js; the answer comes between two of its jobs): Mem.wk is their sum
  ask() { if (!this.ok) { Mem.wk = 0; return; } for (const w of this.ws) if (!w.memQ) { w.memQ = 1; try { w.postMessage({ t: 'mem', j: 0 }); } catch (e) {} } },
  // THE BOUND OF A WORKER. Its caches follow the land it has made (the plans and the woven records of every town in reach of the road
  // planner, the road net, the terrain caches, the lots): each is bounded or small for one region, and together they grow with the way
  // travelled (measured on a phone's one worker: 73 MB at the start, 112 MB after 25 minutes of flights, the far map and a taxi). When
  // what the workers hold for the lands passes WK_CAP MB a worker, the lands are dropped there and told again (drop + use: the page
  // sends the settlements it knows with the land, so the region is not planned anew): everything of the old land goes at once, so no
  // cache is left pointing at a half of it. The jobs in flight are asked again by the land (lpend, gpend). No sooner than WK_CAP.rest s
  // after the last time, so a region that needs more than the cap does not renew for ever.
  // This is the last resort, not the bound: up to build 579 it was the only one, the cap was a constant (45 MB on a phone) and a long
  // view needed more (the ground records and the road buckets of 12 km around: 73 to 107 MB), so the worker of a phone at quality 13.5
  // was renewed every WK_CAP.rest seconds for ever, planned the region anew each time and stood at 110 MB and more in between. The
  // caches that follow the view are now trimmed by last use after every piece of work (wtrim), and the cap is a part of the budget.
  renew() {
    if (!this.ok || !this.ws.length) return; let n = 0; for (const w of this.ws) n += w.mland || 0;
    // NOT IN USE, GIVEN BACK. A worker's caches serve the land it is making. With the view complete and the player standing there is
    // nothing to make, and what the worker read on the way (60 to 80 MB by its own count on a phone with a long view, 200 to 350 MB
    // by the browser's, most of it garbage its idle thread does not collect) would stay for as long as the player stands. So a pool
    // that has had no work for WK_CAP.idle seconds and holds over WK_CAP.low of its share is renewed as well: measured, 53 MB by the
    // browser's count afterwards. The next step of the player plans the region again in a worker, from the settlements the page sends.
    // ONLY WHERE MEMORY IS SHORT. A renewal is paid for by whoever needs the land next: the region is planned anew, and the columns
    // and far tiles asked in those seconds come late (a blast set off right after one left the animals that fled waiting in the air
    // for their ground). So an idle pool is renewed only while the budget is over WK_CAP.tight full (Mem.over), where the other
    // price is the page itself; a device with room keeps its workers warm.
    const cap = Mem.share() * this.ws.length, t = now(), idle = !this.jobs.size && t - (this.jobT || 0) > WK_CAP.idle * 1000 && n > cap * WK_CAP.low && Mem.over() > WK_CAP.tight;
    if ((n <= cap && !idle) || t - (this.renT || 0) < WK_CAP.rest * 1000 || this.jobsHeld()) return;
    this.renT = t; this.renN = (this.renN || 0) + 1; Log.add('mem', `workers hold ${Math.round(n / 1048576)} MB for the land: renewed${n <= cap ? ' (nothing to make)' : ''}`);
    for (const L of Mem.lands()) if (L.pid) { this.drop(L); this.use(L); }
    Facts.ask.clear(); Facts.n = {};   // the facts asked of the old land are asked anew (their answers come back for a land that is gone)
    for (const w of this.ws) w.mland = 0; Mem.wover = 0;
  },
  // jobs that a drop would lose for good (a gravity region, a ship model): not while one is out
  jobsHeld() { for (const j of this.jobs.values()) if (!j.L) return true; return Crash.jobs.size > 0; },
  lavaFree() { if (this.ok && this.ws && this.ws.length) try { this.ws[0].postMessage({ t: 'lava', free: 1 }); } catch (e) {} },
  done(w, m) {
    if (!m.mem) this.jobT = now();   // (the last time a worker had something to say: renew)
    if (m.x) return this.gave(w, m.x);
    if (m.st) { const J = this.jobs.get(m.j); if (J && J.L.pid) StShare.got(J.L, m.st, w); }
    if (m.fr) { const J = this.jobs.get(m.j); if (J && J.L.pid) FarShare.got(J.L, m.fr, w); }
    if (m.stj) { this.jobs.delete(m.j); return; }   // (not counted in busy: far tiles are handed out meanwhile, they wait behind these in the worker)
    if (m.mem) { if (m.dbg) w.mdbg = m.dbg; w.mem = m.js + m.cpu; w.mland = m.land; w.mtop = m.top; w.mheld = m.held; w.memQ = 0; let n = 0, ov = 0; const sh = Mem.share(); for (const o of this.ws) { n += o.mem || 0; ov += Math.max(0, (o.mland || 0) - sh); } Mem.wk = n; Mem.wover = ov; this.renew(); return; }
    if (m.lava) { Lava.got(m); return; }
    if (m.ship) { w.busy--; Ships.got(m); return; }
    if (m.fact) { w.busy--; Facts.took(m); return; }
    if (m.rdh) { w.busy--; RdFar.got(m); return; }
    if (m.ffk) { w.busy--; FarmFolk.got(m); return; }
    if (m.fall) { w.busy--; Crash.solved(m.j, m.fall); return; }
    if (m.err) { this.bad(w, m); return; }
    if (m.gen) {
      w.busy--; w.gb--;
      const J = this.jobs.get(m.j);
      if (J) {
        this.jobs.delete(m.j);
        if (J.pid === J.L.pid) { if (J.base) J.L.gotBase(J, m, w); else J.L.gotGen(J, m, w); }
        J.L.genFeed();
      }
      return;
    }
    w.busy--; w.lb--; const j = this.jobs.get(m.j); if (!j) return; this.jobs.delete(m.j); if (j.late) w.ll--;
    if (m.gone || j.L.lpend.get(j.id) !== m.j) return;   // the land is gone (the tile stays in lpend until lodPump takes it)
    if (m.c) FarCache.note(j.c, m.d); j.L.lready.push({ k: j.k, tx: j.tx, tz: j.tz, d: m.d, j: m.j }); j.L.lodMs += m.ms; this.ms += m.ms; this.cnt++; j.L.lodFeed();
  },
  // inside a worker: the lands it was told about and the answers. RULE: one Land per world per thread. Far tiles, columns and lava of a
  // world all go through the same Land, so the plans its Terr keeps (roads, towns, railways, airports: the most of what a new region
  // costs) are made once per thread. Two Lands of one world in one worker (one for the far tiles, one for the columns, as up to build 393)
  // planned every region twice: a worker spent 9 to 22% more in all and its columns took 1.2 to 1.8 times longer (tools/genbench.mjs).
  // The land starts with the palette of the page in the page's order; the colours the worker makes later (columns and far tiles alike)
  // go to the page with the next column (the page maps them onto its own ids). Far tiles hold colours, not ids, so the palette is theirs to share.
  lands: new Map(),
  gland(id) { return this.lands.get(id) || null; },
  wfree(L) { Settle.forget(L); if (Lava.wk && Lava.wk.T === L.T) { Lava.wk = null; LavaW.free(); } },
  // the lands this thread still holds through its global lists though the page has dropped them (0 is the rule; tools/leak.test.mjs)
  held() { const live = new Set(this.lands.values()), old = new Set(); for (const s of Settle.lru) if (s.plan && s.plan.L && !live.has(s.plan.L)) old.add(s.plan.L); if (Lava.wk && ![...live].some(L => L.T === Lava.wk.T)) old.add(Lava.wk.T); return old.size; },
  // THE SHARE OF A THREAD. After every piece of work the caches that follow the view (the ground records of the settlements, the
  // buckets of the road cells) are brought back inside their parts of what this thread may hold for the land (Mem.share: a part of
  // the device's budget, sent with the land). By last use and by weight, never by age alone: a worker reads all of a long view
  // inside any age, and what it needs for the next tile is what it read for the last one. Both are pure functions of the seed, so
  // a thing let go is made again the same (tools/wkmem.test.mjs part `same`). Two sums looked at: nothing is walked while they fit.
  wtrim() { const sh = Mem.share(); for (const L of this.lands.values()) { Settle.fit(L.T, sh * ST_KEEP.part); Roads.fit(L.T, sh * RD_KEEP.part); } },
  serve(m) { Settle.now = performance.now() / 1000; const r = this.serve1(m); if (m.t !== 'land' && m.t !== 'drop' && m.t !== 'mem') this.wtrim(); return r; },
  serve1(m) {
    if (m.t === 'land') { if (m.fc) FarCache.wopen(); if (m.mb) Mem.budget = m.mb; StShare.pre = m.st || null; const pal = m.pal || [], L = new Land(m.seed, { pal: [null], sx: m.sx, sz: m.sz, meta: m.meta }, pal, m.opt); L.meta.outs = m.meta.outs; L.gsent = pal.length + 1; StShare.pre = null; L.T._stOut = StShare.on ? StShare.since(L.T, m.st) : null; FarShare.put(L.T, m.fr); L.T._frOut = FarShare.on ? [] : null; this.lands.set(m.id, L); return null; }   // gsent: the colours the page knows
    if (m.t === 'gen') {   // a column of exact voxels; bad: the page makes it itself (a colour the page does not have yet, the lava of a volcano, a failure)
      const L = this.gland(m.id), t0 = now(); let col = null;
      let why = !L ? 'land' : !L.lot.blk && L.lotCol(m.cx, m.cz) ? 'lot' : '';   // the blocks of the home lot are the page's (Land.lotCol)
      if (!why) { try { Farm.T = m.T || 0; Wx.kw = m.K || 0; col = L.gen(m.cx, m.cz); } catch (e) { col = null; why = 'failed: ' + String(e && e.stack || e); }   /* (that column alone: up to build 538 the land of the worker made no column ever after, and no report said so) */ if (col && col.vq) { col = null; why = 'volcano'; } }
      const at = L ? L.gsent : 0, add = L && L.pal.length > at ? L.pal.slice(at) : null; if (add) L.gsent = L.pal.length;   // new colours go with the answer, also with a bad one
      if (!col) return { j: m.j, gen: 1, bad: why, at, add, st: L ? StShare.take(L.T) : null, fr: L ? FarShare.take(L.T) : null };
      const tr = []; for (const a of col.ch) if (typeof a !== 'number') tr.push(a.buffer);
      return { j: m.j, gen: 1, ch: col.ch, at, add, ms: now() - t0, tr, st: StShare.take(L.T), fr: FarShare.take(L.T) };
    }
    // the land is gone from the page: nothing global of this thread may keep it either (the rule of Land.free). The plans of its towns
    // hold it (P.L) and the flow of its volcano holds its terrain: without this a worker kept the whole world it had made for as long
    // as those lists did not turn over (measured on a phone's one worker: +8 MB of heap and +19 MB of buffers per world left)
    if (m.t === 'drop') { const L = this.lands.get(m.id); this.lands.delete(m.id); if (L) this.wfree(L); return null; }
    if (m.t === 'mem') { for (const L of this.lands.values()) Settle.trim(L.T, performance.now() / 1000); this.wtrim(); return { j: m.j, mem: 1, js: Mem.all(), cpu: Mem.cpu, land: (Mem.jsv.terrain || 0) + (Mem.jsv.lots || 0) + (Mem.jsv.plans || 0), top: Mem.heavy(5), lands: this.lands.size, held: this.held(), dbg: m.dbg ? Mem.dbg() : null }; }
    if (m.t === 'stc') { const L = this.gland(m.id); if (L) StShare.put(L.T, m.c); return null; }
    if (m.t === 'frc') { const L = this.gland(m.id); if (L) FarShare.put(L.T, m.c); return null; }
    if (m.t === 'st') { const L = this.gland(m.id); if (L) for (const c of m.cells) { try { Settle.cell(L.T, c[0], c[1]); } catch (e) {} } return { j: m.j, stj: 1, st: L ? StShare.take(L.T) : null }; }
    if (m.t === 'lava' && m.free) { Lava.wk = null; LavaW.free(); return null; }
    if (m.t === 'lava') { try { return Lava.serve(this.lands.get(m.id), m); } catch (e) { Lava.wk = null; return { j: m.j, lava: 1, err: String(e && e.stack || e) }; } }
    if (m.t === 'ship') { try { return Ships.serve(m); } catch (e) { return { j: m.j, ship: 1, err: String(e && e.stack || e) }; } }
    if (m.t === 'fact') { const a = { j: m.j, fact: 1, k: m.k, id: m.id, gx: m.gx, gz: m.gz, r: null }; try { const L = this.gland(m.id); if (L) a.r = Facts.kinds[m.k].make(L.T, m.gx, m.gz); else a.gone = 1; } catch (e) { a.err = String(e && e.stack || e); } return a; }
    if (m.t === 'ffk') { let v = null; const L = this.gland(m.id); try { if (L) v = FarmFolk.answer(L, m); } catch (e) { v = null; } return { j: m.j, ffk: 1, id: m.id, k: m.k, v, gone: L ? 0 : 1 }; }   // (a failure: no farmers known there)
    if (m.t === 'rdh') {   // (a failure is an answer with no heights: the page asks no more for that road)
      // (with the islands of its roundabouts, which the lanes go round: both come from the plans of its junctions, Xing.isl1)
      let hy = null, isl = null; try { const L = this.gland(m.id), b = m.b, r = L && Roads.list(L.T, b[0], b[1], b[2], b[3], 0).find(r => r.key === m.key); if (r) { isl = Xing.isl1(L.T, L.T._rn || Roads.init(L.T), r).map(s => Object.assign({}, s)); hy = Float32Array.from(Roads.hy(L.T, r)); } } catch (e) { hy = null; }
      return { j: m.j, rdh: 1, key: m.key, hy, isl: hy ? isl : null, tr: hy ? [hy.buffer] : [], gone: this.gland(m.id) ? 0 : 1 };   // gone: the land was dropped meanwhile (asked again, not a road without heights)
    }
    if (m.t === 'fall') { const r = Fall.solve(m.g, m.nx, m.ny, m.nz, m.hit); return { j: m.j, fall: r, tr: [r.idx.buffer, r.comp.buffer, r.att.buffer] }; }
    const L = this.lands.get(m.id); if (!L) return { j: m.j, gone: 1 };   // dropped while the tile waited in the list (a drop is answered at once)
    const st = 2 << m.k, t0 = now(), d = L.lodData(m.tx, m.tz, LODT * st, st, Math.max(1, st >> 1), m.f);
    return { j: m.j, d, c: m.c ? FarCache.wput(d, m.c) : 0, ms: now() - t0, st: StShare.take(L.T), fr: FarShare.take(L.T) };   // (kept before its buffers leave this thread with the answer)
  },
};
// ---------- Facts: what the seed says of a cell the page holds no land of, worked out by a worker ----------
// What sails from the sea port of a settlement cell, the chairlift of a cell of the ski grid: pure functions of the seed with plain data
// for an answer, and finding one means reading the ground of whole regions (Terr.at there makes the roads and the town plans of a
// region the thread holds none of: up to 0.45 s for one read). Anton, build 484, reported a frame of half a second in Ships.update, and
// every new game began with a second in Lift.update. So a system of the page that needs such a fact inside a frame asks here: a worker
// works it out (the kind's make, LodPool.fact) and the page takes the answer (took). Until then the fact is not known and the system
// goes on without it: a ship or a chair is there a moment later, as its model is. A few of a kind are asked at a time. Without workers
// the page works out one fact a scan of the system that asks (begin). Both threads run the same make, so the answers are the same.
const FACT_ASK = 3;   // facts of a kind asked of the workers at a time
const Facts = {
  // name → { make(T, gx, gz) → plain data, or null where there is nothing; take(T, gx, gz, r): the page's own generator learns a worker's
  // answer; peek(T, gx, gz): what the page's own generator knows already (undefined: nothing: it made the land there itself, or a tool asked it) }
  kinds: {},
  w: null, got: new Map(), ask: new Map(), n: {}, own: 0,
  kind(name, make, take, peek, due) { this.kinds[name] = { make, take: take || null, peek: peek || null, due: due || null }; },   // due(L, gx, gz): seconds until the fact is seen (a kind that is drawn); without it a fact waits for the land
  reset(w) { this.w = w; this.got = new Map(); this.ask = new Map(); this.n = {}; this.own = 0; },
  key(kind, gx, gz, L) { return kind + ' ' + gx + ' ' + gz + (L && L !== this.w ? ' @' + L.pid : ''); },   // (L: a fact of another land than the game's, the start screen's: kept under the land's number)
  drop(kind, gx, gz, L) { this.got.delete(this.key(kind, gx, gz, L)); },   // a fact its asker keeps a copy of is let go
  has(kind, gx, gz) { return this.got.has(this.key(kind, gx, gz)); },
  of(kind) { const o = [], p = kind + ' '; for (const [k, r] of this.got) if (r && k.startsWith(p)) o.push(r); return o; },
  // a system begins a scan: where no worker works, the page may work out one fact in it
  begin() { this.own = 1; },
  // how many cells of the settlement grid lie between a cell and the place its land is made around (a fact next to it is due at once)
  by(L, gx, gz) { return Math.max(Math.abs(gx - Math.floor(L.px / ST_G)), Math.abs(gz - Math.floor(L.pz / ST_G))); },
  // → the fact of cell gx,gz (null: nothing there), or undefined while it is not known
  get(kind, gx, gz, L0, due) {
    if (L0 && L0 !== this.w && L0.inf && !L0.pid) LodPool.use(L0);   // (its number first: the key of another land's fact holds it)
    const L = L0 || this.w, own = L === this.w, G = this.got, k = this.key(kind, gx, gz, L), r = G.get(k); if (r !== undefined) return r;
    const A = this.ask, K = this.kinds[kind]; if (!L || !L.inf) return undefined;
    if (K.peek) { const q = K.peek(L.T, gx, gz); if (q !== undefined) { G.set(k, q); return q; } }
    const pool = LodPool.use(L);   // (the workers are started by whoever needs them first)
    if (!pool && A.size) { A.clear(); this.n = {}; }   // the workers are gone: what they were asked is asked anew
    if (A.has(k)) return undefined;
    const j = !pool ? 0 : (this.n[kind] | 0) < FACT_ASK ? LodPool.fact(L, kind, gx, gz, due != null ? due : K.due ? K.due(L, gx, gz) : null) : -1;
    if (j > 0) { A.set(k, j); this.n[kind] = (this.n[kind] | 0) + 1; }
    if (j || this.own <= 0) return undefined;
    this.own--; const v = K.make(L.T, gx, gz); if (own) return this.put(kind, gx, gz, v); G.set(k, v === undefined ? null : v); return G.get(k);
  },
  put(kind, gx, gz, r) {
    if (r === undefined) r = null; if (this.got.size > 4000) this.got.clear();   // (a long journey: the oldest are asked again when somebody comes back)
    this.got.set(this.key(kind, gx, gz), r); const t = this.kinds[kind].take; if (t) t(this.w.T, gx, gz, r, this.w); return r;
  },
  // a worker's answer (an answer for a world that is gone, or asked twice, is dropped). A failure there has a name in the report and
  // leaves the cell with nothing: the page does not try the same thing in a frame
  took(m) {
    const L = this.w, own = !!L && m.id === L.pid, k = m.k + ' ' + m.gx + ' ' + m.gz + (own ? '' : ' @' + m.id); if (this.ask.get(k) !== m.j) return; this.ask.delete(k); this.n[m.k]--;
    if (m.err || m.gone) { Guard.fail('Facts.' + m.k, Object.assign(new Error('the ' + m.k + ' of cell ' + m.gx + ',' + m.gz + ': ' + String(m.err || 'no answer').split('\n')[0]), { stack: String(m.err || '') })); this.got.set(k, null); return; }
    if (own) return this.put(m.k, m.gx, m.gz, m.r);
    // a fact of another land (the world of the start-screen preview) is taken in by that land's own generator too
    this.got.set(k, m.r === undefined ? null : m.r); const t = this.kinds[m.k].take, L2 = t && LodPool.land(m.id); if (L2) t(L2.T, m.gx, m.gz, m.r, L2);
  },
};
// The depth field of the sea (Sea.fill, 23_sea.js) in blocks: the fine field and the coarse one. A block within the rings of waves
// is water under the eye: due at once, the nearest first. Past them it only waits to scroll in, and is due after the land as any fact.
const seaDue = X => (L, gx, gz) => { const B = SEA_B * X, d = Math.max(0, Math.hypot((gx + .5) * B - Sea.cx, (gz + .5) * B - Sea.cz) - B); return d > Sea.R ? L.dueAll() : LODW.due + (LODW.late - LODW.due) * d / Sea.R; };
Facts.kind('sea', (T, gx, gz) => Sea.block(T, SEA_TX, gx, gz), null, null, seaDue(SEA_TX));
Facts.kind('sea4', (T, gx, gz) => Sea.block(T, SEA_TX2, gx, gz), null, null, seaDue(SEA_TX2));
// The ground record of a settlement as a fact of the seed (Settle.rec, Settle.warm: 34_settle.js). The player's own cell and its neighbours are the ground
// under the feet and the wheels: due as the land beside the player is; the cells beyond wait for the land, as any fact does.
Facts.kind('grd', (T, gx, gz) => Settle.rec(T, gx, gz), (T, gx, gz, r, L) => Settle.put(T, gx, gz, r, L), null, (L, gx, gz) => Facts.by(L, gx, gz) <= 1 ? LODW.due : L.dueAll());
// A cell of the road net (Roads.pack, Roads.take, Roads.warm: 35_roads.js): what Terr.at lays the land by, due like the ground records.
Facts.kind('rdc', (T, gx, gz) => Roads.ok(T) ? Roads.pack(T, Roads.cell(T, T._rn || Roads.init(T), gx, gz)) : null, (T, gx, gz, r, L) => { if (r) { Facts.drop('rdc', gx, gz, L); Roads.take(T, gx, gz, r); } }, null, (L, gx, gz) => Facts.by(L, gx, gz) <= 1 ? LODW.due : L.dueAll());
// ---------- the settlements of a world, made once for all the threads ----------
// Every thread that makes land plans the region around it first: the roads of a settlement cell need the towns of the cells around
// (Roads.cell → Settle.cell over some 24 × 24 cells, 7.7 km a side), and each town looks for its place (Settle.look: tens of points of the
// terrain). Measured (Anton, 2026-12-02, a guest over a canyon: a long wait with nothing on screen): the first column of a fresh region waited 2 s,
// 60% of it in Settle.site of 567 cells, and every worker did the same 2 s again. A cell is a pure function of the seed and its place, so
// it is made once and copied:
//  · every cell a thread makes (Settle.cell → T._stOut) rides to the page on that thread's next answer; the page keeps it in its own land
//    (the main thread then never plans it either) and sends it to the other workers ('stc'), which put it into their map before they need it;
//  · when the player enters a settlement cell, the cells around it that nobody has yet are handed out to the workers in small jobs ('st'),
//    nearest first, ahead of columns and far tiles in their queues: the region is planned by all of them at once instead of by each alone.
// A cell that has not arrived when a thread needs it is made there, as before: the order of the messages never changes the world.
const ST_WARM = 12, ST_JOB = 4;   // the cells around the player's cell to plan ahead (the reach of the road planner), cells per job
const StShare = {
  on: true,
  pre: null,
  begin(L) { L.stK = new Set(); L.stA = new Set(); L.stAt = null; if (this.on) { L.T._stOut = []; if (L.T._stm) for (const k of L.T._stm.keys()) L.stK.add(k); } },
  // the cells a land has (sent with 'land', so a worker starts with the plans the page made while it built the home), and the cells a new
  // worker land made itself while it was built, beyond those (they go back on its first answer)
  all(T) { return this.on && T._stm ? [...T._stm].map(([k, c]) => [k, c.o || Settle.copy(c)]) : null; },
  since(T, had) { const h = new Set((had || []).map(e => e[0])), o = []; if (T._stm) for (const [k, c] of T._stm) if (!h.has(k)) o.push([k, c.o || Settle.copy(c)]); return o; },
  end(L) { L.stK = L.stA = null; L.T._stOut = null; },
  take(T) { const o = T._stOut; if (!o || !o.length) return null; T._stOut = []; return o; },
  put(T, list) { const M = T._stm || (T._stm = new Map()); for (const [k, c] of list) if (!M.has(k)) M.set(k, c); },
  // cells from a worker (w) or from the page itself (w null): keep, and pass on to the workers that do not have them
  got(L, list, w) {
    if (!L.stK) return; const fresh = [];
    for (const e of list) if (!L.stK.has(e[0])) { L.stK.add(e[0]); fresh.push(e); }
    if (!fresh.length) return;
    if (w) this.put(L.T, fresh);
    for (const o of LodPool.ws) if (o !== w) try { o.postMessage({ t: 'stc', id: L.pid, c: fresh }); } catch (e) {}
  },
  // every frame of a land that uses the pool: the page's own new cells go out, and the cells around the player are asked for once
  tick(L, px, pz) {
    if (!L.stK || !this.on) return;
    const own = this.take(L.T); if (own) this.got(L, own, null);
    const gx = Math.floor(px / ST_G), gz = Math.floor(pz / ST_G), at = gx + ',' + gz; if (L.stAt === at) return; L.stAt = at;
    const want = [];
    for (let dz = -ST_WARM; dz <= ST_WARM; dz++) for (let dx = -ST_WARM; dx <= ST_WARM; dx++) {
      const k = (gx + dx + 32768) * 65536 + (gz + dz + 32768); if (L.stK.has(k) || L.stA.has(k) || L.T._stm && L.T._stm.has(k)) continue;
      L.stA.add(k); want.push([gx + dx, gz + dz, Math.max(Math.abs(dx), Math.abs(dz)) * 100 + Math.hypot(dx, dz)]);
    }
    want.sort((a, b) => a[2] - b[2]);
    const W = LodPool.ws; for (let i = 0, n = 0; i < want.length; i += ST_JOB, n++) {
      const w = W[n % W.length], j = ++LodPool.seq; LodPool.jobs.set(j, { L, st: 1 });
      try { w.postMessage({ t: 'st', id: L.pid, j, cells: want.slice(i, i + ST_JOB).map(c => [c[0], c[1]]) }); } catch (e) { LodPool.jobs.delete(j); }
    }
  },
};
// ---------- the far look of the towns, made once for all the threads (docs/WORLDGEN.md phase 6) ----------
// The far tiles of cubes of 8 cells and more draw a town from its record (Settle.far: the surface on a 4-cell lattice, the building
// volumes, the wall), not from its plan. A record is plain data with colours as [material, hex], so it goes between threads as it is. Like
// the settlement cells (StShare): the record a thread makes rides to the page on its next answer, the page keeps it and sends it to the
// other workers ('frc'). Without this every worker whose far tiles touched a town planned the whole town for them (a city: 0.6 s each).
// A record that has not arrived when a thread needs it is made there: the order of the messages never changes the tiles (tools/farrec.test.mjs).
const FarShare = {
  on: true,
  all(T) { return this.on && T._fr && T._fr.size ? [...T._fr] : null; },
  begin(L) { L.frK = new Set(); if (this.on) { L.T._frOut = []; if (L.T._fr) for (const k of L.T._fr.keys()) L.frK.add(k); } },
  end(L) { L.frK = null; L.T._frOut = null; },
  take(T) { const o = T._frOut; if (!o || !o.length) return null; T._frOut = []; return o; },
  put(T, list) { if (!list) return; const M = T._fr || (T._fr = new Map()), n = 2 * Settle.farKeep(); for (const [k, r] of list) if (!M.has(k)) M.set(k, r); for (const q of M.keys()) { if (M.size <= n) break; M.delete(q); } },
  // records from a worker (w) or the page's own (w null): keep, pass on to the workers that do not have them
  got(L, list, w) {
    if (!L.frK) return; const fresh = [];
    for (const e of list) if (!L.frK.has(e[0])) { L.frK.add(e[0]); fresh.push(e); }
    if (!fresh.length) return;
    if (w) this.put(L.T, fresh);
    for (const o of LodPool.ws) if (o !== w) try { o.postMessage({ t: 'frc', id: L.pid, c: fresh }); } catch (e) {}
  },
  // every frame of a land that uses the pool: the page's own records go out. (Handing the towns around out ahead, one job per town, was
  // measured and dropped: planned before the tiles asked for them, they cost more than the duplicates they saved; tools/farshare.bench.mjs)
  tick(L) { if (L.frK && this.on) { const own = this.take(L.T); if (own) this.got(L, own, null); } },
};
// ---------- far tiles kept between visits ----------
// A far tile from a worker depends only on the seed, the options of the world, the lot and the build of the game, so it is
// kept in IndexedDB and the next visit (a reload, the same world again) takes it from there instead of building it: the
// horizon is back in a moment and the cores stay free. Only tiles from the workers are kept: edited tiles and lava
// are built on this thread and never come from here. One namespace per world and build; the least recently used worlds
// go first when the cache grows over its size (smaller on a phone, and never more than a tenth of the room left for the game).
// Where the browser has storage buckets (Chromium), the cache lives in a bucket of its own that is not persisted: the browser may
// clear it whenever the disk is short without touching the saves (Save.keep asks for those to be persisted). Losing it costs
// nothing but building the tiles again. Elsewhere it shares the storage of the saves and only its own cap keeps it small.
// Nothing that moves is ever in it: the people, animals and cars are drawn over the land every frame.
const FarCache = {
  p: null, pk: null, on: false, ns: '', have: null, q: [], rd: 0, hit: 0, put0: 0, b: 0, room: 0, out: new Set(),   // out: the reads on their way (the numbers lpend holds)
  // the IndexedDB of the cache: the one of its own bucket, else the page's (and the old cache of the page goes once the bucket is there)
  idb() {
    const sb = typeof navigator !== 'undefined' && navigator.storageBuckets;
    if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then(e => { if (e && e.quota) this.room = Math.max(0, e.quota - (e.usage || 0)); }).catch(() => {});
    if (!sb) return Promise.resolve(indexedDB);
    return sb.open('far', { persisted: false, durability: 'relaxed' }).then(b => {
      if (!IN_WORKER && !store.get('farcB', 0)) { store.set('farcB', 1); store.set('farc', []); try { indexedDB.deleteDatabase('hsh-far'); } catch (e) {} }   // moved into the bucket: the old copy goes
      return b.indexedDB;
    }).catch(() => indexedDB);
  },
  db() {   // (closed: the browser cleared the bucket, the tiles are built again)
    return this.p || (this.p = this.idb().then(f => new Promise((res, rej) => { const r = f.open('hsh-far', 1); r.onupgradeneeded = () => r.result.createObjectStore('t'); r.onsuccess = () => { r.result.onclose = () => { this.p = this.pk = null; this.have = this.h = null; }; res(r.result); }; r.onerror = () => rej(r.error); }))
      .catch(() => { this.on = false; return null; }));
  },
  cap() { const c = (Mem.phone || Mem.budget < 600 ? 64 : 256) * 1048576; return this.room ? Math.max(8 * 1048576, Math.min(c, this.room * .1)) : c; },
  range(ns) { return IDBKeyRange.bound(ns + '|', ns + '|\uffff'); },
  // a world starts using the pool: its namespace, room for it, and the list of tiles kept for it (until that list is read,
  // every tile goes to the workers as before: the cache never makes the horizon wait)
  end() { this.on = false; for (const r of this.q) { this.rd--; this.out.delete(r.j); } this.q.length = 0; },   // (reads not started yet: they are not coming, and must not count as on their way for ever)
  begin(msg) {
    this.end();
    if (IN_WORKER || typeof indexedDB === 'undefined' || store.get('nofarc', 0)) return;
    const s = JSON.stringify([BUILD.n, GEN, msg.seed, msg.opt, msg.sx, msg.sz, msg.meta]); let h1 = 0x811c9dc5, h2 = 0x1234567;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 + c, 2246822519) ^ (h2 >>> 13); }
    const ns = this.ns = (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36), all = store.get('farc', []), cur = all.find(e => e.ns === ns) || { ns, b: 0 };
    let tot = cur.b; const keep = [cur], gone = [];
    for (const e of all) if (e.ns !== ns) { if (tot + e.b <= this.cap() * .75) { keep.push(e); tot += e.b; } else gone.push(e.ns); }
    this.b = cur.b; store.set('farc', keep); this.on = true;
    this.pre().then(all => {
      if (this.ns !== ns) return;
      this.have = all;   // the keys of all worlds: a key holds its namespace
      if (gone.length) { for (const k of all) if (gone.includes(k.slice(0, k.indexOf('|')))) all.delete(k); }
      if (gone.length) this.db().then(db => { try { const o = db.transaction('t', 'readwrite').objectStore('t'); for (const g of gone) o.delete(this.range(g)); } catch (e) {} });
    });
  },
  // the keys of every kept tile, read once as the page starts (a short list of strings), so a world knows its kept tiles
  // the moment it starts, before the first far tile is planned
  pre() {
    return this.pk || (this.pk = typeof indexedDB === 'undefined' || IN_WORKER ? Promise.resolve(new Set()) : this.db().then(db => db ? new Promise(res => { try { const q = db.transaction('t', 'readonly').objectStore('t').getAllKeys(); q.onsuccess = () => res(new Set(q.result)); q.onerror = () => res(new Set()); } catch (e) { res(new Set()); } }) : new Set()));
  },
  key(k, tx, tz, f) { return this.ns + '|' + k + ',' + tx + ',' + tz + ',' + (f || 0); },
  // is the tile kept; then it is read instead of built
  kept(L, t) { return this.on && !!this.have && this.have.has(this.key(t[0], t[1], t[2], L.rayK(t[0]))); },
  // read a kept tile; meanwhile it counts as handed out (lpend), so the plan does not ask twice. The reads of one frame
  // go in one transaction
  ask(L, t, id) {
    const j = ++LodPool.seq; L.lpend.set(id, j); this.rd++; this.out.add(j);
    if (this.q.push({ L, t, id, j, key: this.key(t[0], t[1], t[2], L.rayK(t[0])) }) > 1) return;
    setTimeout(() => this.db().then(db => {
      const Q = this.q.splice(0), back = (r, d) => {
        this.rd--; this.out.delete(r.j); const L = r.L; if (L.lpend.get(r.id) !== r.j) return;
        if (d && d.x0 != null) { this.hit++; L.lready.push({ k: r.t[0], tx: r.t[1], tz: r.t[2], d, j: r.j }); } else { L.lpend.delete(r.id); if (this.have) this.have.delete(r.key); L.ltodo.push(r.t); }
        L.lodFeed();
      };
      try { const o = db.transaction('t', 'readonly').objectStore('t'); for (const r of Q) { const g = o.get(r.key); g.onsuccess = () => back(r, g.result); g.onerror = () => back(r, null); } }
      catch (e) { for (const r of Q) back(r, null); }
    }), 0);
  },
  // RULE: the thread that made a thing stores it. Writing a tile into the store copies its buffers, and that copy was 1.1 to 1.8% of the
  // page's time in a ride or a flight while every tile was written by the page (up to build 569). The page only decides (want: the
  // key to keep a tile under, '' when the store is full or has it) and counts (note); the worker that built the tile writes it
  // (wput), before the buffers leave it with the answer. A worker opens the store as it is told of a land (wopen); a tile made before
  // the store is open is not kept (its answer says so, c: 0) and is built again another day.
  want(L, t) { if (!this.on || this.b > this.cap() * .75) return ''; const key = this.key(t[0], t[1], t[2], L.rayK(t[0])); return this.have && this.have.has(key) ? '' : key; },
  note(key, d) {
    this.b += (d.buf ? d.buf.byteLength : 0) + (d.sbuf ? d.sbuf.byteLength : 0) + (d.gbuf ? d.gbuf.byteLength : 0) + 64; this.put0++; if (this.have) this.have.add(key);
    if (!(this.put0 & 31)) this.save();
  },
  h: null, wn: 0,   // inside a worker: the open store, the tiles written
  wopen() { if (!this.h && typeof indexedDB !== 'undefined') this.db().then(db => { this.h = db; }); },
  wput(d, key) { const db = this.h; if (!db) return 0; try { db.transaction('t', 'readwrite').objectStore('t').put(d, key); this.wn++; return 1; } catch (e) { return 0; } },
  save() { const L = store.get('farc', []), e = L.find(e => e.ns === this.ns); if (e) { e.b = this.b; store.set('farc', L); } },
};
const LAND_BUILT = new Set(['asph', 'walk', 'line', 'curb', 'metal', 'glow', 'wall', 'roof', 'plank', 'rail']);   // the land's own ids that are man-made
// a block id that belongs to a tree (bark, moss on the bark: wood and grass by material)
const treeId = (L, id) => { if (L.nat) L.nat[id] = 2; return id; };
// a block type people made the ground of (the surface of a street, a lane, a square of a settlement): said by whoever lays it, once,
// where the type is made. A type nature has under one of its names stays nature's (counted in L.clash: the two must not share a type)
const madeId = (L, id) => { if (L.made) { if (L.nat[id]) L.clash = (L.clash | 0) + 1; else L.made[id] = 1; } return id; };
// The chunks of the land waiting to be meshed: a set as ever (key of the column * 32 + the chunk), and with it one job per column in
// the land's queue (29_jobs.js), so they are meshed in the order they are due and a column that left takes its job with it. A chunk of
// a column that is drawn already (an edit) is due at once; the chunks of a column still loading are due when the player can be there.
class LandDirty extends Set {
  constructor(L) { super(); this.L = L; this.n = new Map(); }
  add(v) { if (!super.has(v)) { super.add(v); const k = Math.floor(v / 32), n = this.n.get(k) | 0; this.n.set(k, n + 1); if (!n) this.L.meshAsk(k); } return this; }
  delete(v) { if (!super.delete(v)) return false; const k = Math.floor(v / 32), n = (this.n.get(k) | 0) - 1; if (n > 0) this.n.set(k, n); else { this.n.delete(k); this.L.jq.cut(Jobs.key(JOB.mesh, 0, Math.floor(k / 65536) - 32768, k % 65536 - 32768)); } return true; }
  clear() { for (const k of this.n.keys()) this.L.jq.cut(Jobs.key(JOB.mesh, 0, Math.floor(k / 65536) - 32768, k % 65536 - 32768)); this.n.clear(); super.clear(); }
}
class Land {
  constructor(seed, lot, pal, opt) {
    this.opt = opt || {}; this.seed = seed | 0; this.sy = LSY; this.lot = lot; this.ly = LG - GY; this.inf = true;
    this.twin = null;   // who holds a copy of these cells and is told of every write to them (set, clear, occPut): the blasts in the core (79_boom.js)
    this.pal = [null]; this.palKey = new Map();
    this.pr = new Uint8Array(65536); this.pg = new Uint8Array(65536); this.pb = new Uint8Array(65536); this.pm = new Uint8Array(65536); this.transp = new Uint8Array(65536); this.soft = new Uint8Array(65536); this.plant = new Uint8Array(65536); this.shroom = new Uint8Array(65536); this.shp = new Uint16Array(65536); this.nshp = 0;
    this.wave = new Uint8Array(65536);   // water ids: 8..11 — a lake by depth, 12..15 — the sea (goes to the shader in the "wind" byte); 32.. running lava; 64.. the program of a neon tube (19_neon.js)
    const pr = this.pr, pg = this.pg, pb = this.pb, pm = this.pm, sf = this.soft, wv = this.wave;
    this._fill = (id, u8, b) => { u8[b + 8] = pr[id]; u8[b + 9] = pg[id]; u8[b + 10] = pb[id]; u8[b + 13] = pm[id]; u8[b + 14] = 255; u8[b + 15] = sf[id] || wv[id]; };
    if (pal) for (const p of pal) this.bid(p[0], p[1]);     // palette from the save, in the same order
    const b = (m, c) => this.bid(m, c);
    this.B = {
      stone: b(MAT.stone, '#7d7a76'), dirt: b(MAT.dirt, '#7a5a3c'), grass: b(MAT.grass, '#62b046'), fgrass: b(MAT.grass, '#4b9238'), rock: b(MAT.stone, '#8f8b85'), snow: b(MAT.plain, '#f2f5f9'),
      sand: b(MAT.sand, '#e0d0a0'), water: b(MAT.water, '#3fa9d8'), asph: b(MAT.concrete, '#4b4d52'), walk: b(MAT.tile, '#c9c4b8'), line: b(MAT.plain, '#f1eee2'), curb: b(MAT.concrete, '#8c8c88'),
      bark: b(MAT.wood, '#5a3d28'), bark2: b(MAT.wood, '#e6e2d6'), leaf: [b(MAT.leaves, '#3f8a3a'), b(MAT.leaves, '#4f9a3c'), b(MAT.leaves, '#2f6b3a'), b(MAT.leaves, '#6bb04a'), b(MAT.leaves, '#f4a6c8')],
      flower: ['#e43b44', '#feae34', '#fee761', '#f77bba', '#ffffff', '#b55088'].map(c => b(MAT.petal, c)), stem: b(MAT.leaves, '#3f8f3a'), tuft: b(MAT.leaves, '#57a03e'), cap: b(MAT.plain, '#d83a3a'), dot: b(MAT.plain, '#f6f1e6'),
      metal: b(MAT.metal, '#3a3a40'), glow: b(MAT.glow, '#ffe9a8'), wall: b(MAT.plain, '#e9e2d2'), roof: b(MAT.roof, '#6d4038'),
      // biomes
      tgrass: b(MAT.grass, '#3fa83c'), agrass: b(MAT.grass, '#9aa843'), pgrass: b(MAT.grass, '#86c765'), sgrass: b(MAT.grass, '#b3a94a'), wgrass: b(MAT.grass, '#4f7a3c'), myc: b(MAT.grass, '#8f6aa0'),
      sstone: b(MAT.stone, '#c9b27a'), mud: b(MAT.dirt, '#5a4a38'), ice: b(MAT.marble, '#cfe8f4'), swater: b(MAT.water, '#4f8f6a'), cactus: b(MAT.plain, '#4a8a48'), dry: b(MAT.leaves, '#8a6a3a'), dry2: b(MAT.leaves, '#a8a04a'),
      aleaf: [b(MAT.leaves, '#d9772b'), b(MAT.leaves, '#c8502c'), b(MAT.leaves, '#e2a33a')], pleaf: b(MAT.leaves, '#f7b9d2'), tleaf: [b(MAT.leaves, '#2f8a3a'), b(MAT.leaves, '#48a040')], wleaf: [b(MAT.leaves, '#4a7a3a'), b(MAT.leaves, '#6a8f44')],
      sleaf: b(MAT.leaves, '#7f9a3c'), snowleaf: b(MAT.leaves, '#eef3f7'), pbark: b(MAT.wood, '#8a6a44'), cap3: [b(MAT.plain, '#d83a3a'), b(MAT.plain, '#a8683a'), b(MAT.plain, '#9a5ab8')], gill: b(MAT.plain, '#e9dcc0'),
      plank: b(MAT.wood, '#a47b52'), rail: b(MAT.wood, '#6e4a2e'),
      // animal homes and landscape details
      hole: b(MAT.plain, '#17120e'), twig: b(MAT.wood, '#7a5a34'), dead: b(MAT.wood, '#8c8274'), hive: b(MAT.plain, '#e2aa30'), hive2: b(MAT.plain, '#a8741c'), hay: b(MAT.plain, '#d9bb55'),
      cat: b(MAT.petal, '#6b4423'), reed: b(MAT.leaves, '#86a84e'), lily: b(MAT.leaves, '#58a84a'), kelp: b(MAT.leaves, '#2c6e4c'), shell: b(MAT.plain, '#f2b8a8'), pump: b(MAT.plain, '#e2842a'), gcap: b(MAT.glow, '#8fe8d8'), bone: b(MAT.plain, '#ece6d6'),
      // water by depth (0 — the very edge … 3 — deep): lakes and the sea; the shader draws lapping edges and surf on them
      lake: ['#6cc6e0', '#52b6dc', '#3fa9d8', '#3293c6'].map(c => b(MAT.water, c)), sea: ['#74d0dc', '#55bcd8', '#3ea6d2', '#2f8cc0'].map(c => b(MAT.water, c)),
    };
    // layers of a rock face (added after everything else: the order of the palette is part of the saves)
    { const B = this.B, d = b(MAT.stone, '#6c6862'), w = b(MAT.stone, '#9b9080'), l = b(MAT.stone, '#a6a29a'); B.strata = [B.rock, B.rock, w, B.stone, B.rock, d, B.rock, l, B.stone, B.rock, w, d]; }
    // plants that glow at night: 0 cyan, 1 green, 2 blue, 3 violet, 4 pink, 5 amber, 6 ice, 7 moss
    this.B.bio = ['#58f0d8', '#8cff6a', '#6fa8ff', '#c078ff', '#ff7ad0', '#ffc24a', '#bfe8ff', '#3fae58'].map(c => b(MAT.biolum, c)); this.B.gcap = this.B.bio[0];
    for (let i = 0; i < 4; i++) { this.wave[this.B.lake[i]] = 8 + i; this.wave[this.B.sea[i]] = 12 + i; }
    const B = this.B; B.bg = [B.grass, B.snow, B.sand, B.tgrass, B.agrass, B.pgrass, B.sgrass, B.wgrass, B.myc];   // grass per biome
    // what nature made (nat 1: the ground, rocks, water, plants; 2: a part of a tree, wood included): the builders (79_fix.js) never mend
    // a tree, and they clear a fallen one only where it touches something built
    this.made = new Uint8Array(65536);   // (made ground: madeId above)
    this.nat = new Uint8Array(65536); for (const k in B) if (!LAND_BUILT.has(k)) for (const id of [].concat(B[k])) this.nat[id] = 1;
    for (const id of [B.bark, B.bark2, B.pbark, B.twig, B.dead, B.hive, B.hive2]) this.nat[id] = 2;   // (a wild bees' nest hangs in a tree)
    this.lotMap = new Uint16Array(lot.pal.length); for (let i = 1; i < lot.pal.length; i++) this.lotMap[i] = this.bid(lot.pal[i][0], lot.pal[i][1]);
    this.T = new Terr(this.seed, lot.sx, lot.sz, this.opt);
    this.cols = new Map(); this.rmiss = 0; this.fgen = 0; this.hereN = 0; this.tjn = 0; this.heldN = 0; this.heldOut = 0; this.rwant = null; this.vcam = null; this.lplanT = 0; this.meshWait = 0; this.jn = 0; this.mneed = new Set(); this.mk = -1; this.sg = 0; this.tick = 0; this.lastCol = null; this.jq = new JobQ(); this.dirty = new LandDirty(this);
    this.groups = new Map(); this.gdirty = new Set(); this.fb = new Map(); this.fdirty = new Set(); this.fgone = new Set(); this.occs = new Map();   // fgone — furniture batches freed because they are far away, occs — the cells taken by furniture in columns that are not loaded
    this.insts = []; this.occ = true; this.ltDirty = true; this.ltBox = null; this.ltT = 0; this.ltG = 0; this.lv = null; this.lods = []; for (let k = 0; k < LODN; k++) this.lods.push(new Map()); this.lodC = (this.opt && this.opt.hole) ? 46 : 96;
    this.ltodo = []; this.lpend = new Map(); this.gpend = new Map(); this.gneed = new Set(); this.gwait = new Set(); this.gbad = new Set(); this.lbad = new Set(); this.gmaps = new Map(); this.wpal = 0; this.genMs = 0; this.genN = 0; this.lready = []; this.lloc = []; this.rin = 1; this.rinT = 0; this.pid = 0; this.lplan = null;
    this.lodMs = 0; this.lodCnt = 0;   // lodMs, lodCnt — time spent building far tiles and their number (for measurements)
    this.queue = []; this.ft = null; this.px = 0; this.py = LG; this.pz = 0;
    // fogR — the view distance (set by Quality); lods — the far levels, see lodR
    this.fogR = clamp(store.get('fog', 900), FOG_MIN, FOG_MAX); this.xt = []; this.xkeep = null; this.xtick = 0; this.xpx = this.xpz = 0; this.lead = new Set(); this.held = new Set(); this.rway = new Map(); this.road = null; this.wayN = 0; this.wl = null; this.ws = 0; this.want = []; this.qT = 0; this.lk = 0; this.vT = null; this.vx = this.vz = this.vs = 0; this.xdrop = false; this.fx = 0; this.fz = 1; this._idle = false;   // xN — how many tiles of exact voxels beyond the 3×3 (set by Quality)
    this.slots = new Map(); this.popped = new Set(); this.slru = []; this.popT = 0;   // neighbours' and shops' lots along the street
    this.relot(lot);
  }
  // another lot of the same size in the same place (the start screen changes the house or the lot and keeps the world around)
  relot(lot) {
    this.lot = lot; this.lotMap = new Uint16Array(lot.pal.length); for (let i = 1; i < lot.pal.length; i++) this.lotMap[i] = this.bid(lot.pal[i][0], lot.pal[i][1]);
    const m = lot.meta, sp = m.spawn;
    this.meta = { ox: m.ox, oz: m.oz, ly: this.ly, rooms: m.rooms, nf: m.nf, fh: m.fh, furn: 1, box: m.box || null, trees: m.trees || null, flora: m.flora && m.flora.length ? m.flora.map(t => Object.assign({}, t, { y: LG, R: Math.ceil(Sp.reach(t.sp, t.H)) })) : null, spawn: { x: sp.x, y: sp.y + this.ly, z: sp.z, yaw: sp.yaw } };
  }
  // ---- block access ----
  // A read never makes land. A column that is not loaded yet used to be made on the spot, on this thread, by whoever read a block of
  // it: 3 to 30 ms of a frame taken from the player by a lamp looking for a roof, a driver feeling for a wall, a walker asking for the
  // floor ahead. Who reads changes from run to run, so the rule is the land's own and holds by construction:
  //   · inside a frame of the game (Land.fr, set by frame() of 99_main.js) a read (get, solid, occAt, raycast) of a column that is not
  //     loaded finds nothing: air, no thing, the end of the ray. Every system sees a loaded column or nothing, and none can make one;
  //   · the land itself makes columns: its stream, mesher and light (update, remesh, lightTick are own scopes), every write of a block
  //     (put, set: what is put there has to be kept) and whoever asks for the column itself (col, own). What a thing takes (occPut) is
  //     kept without the column (occOf);
  //   · the player's own body may: its physics on foot (Walk.hitTest) and at the wheel (Drive.update) open an own scope (w.sg);
  //   · outside a frame (the game being set up, a tool, a generator test, the console) a read makes the column, as ever.
  // A system that has to know that it sees nothing asks: has, hasBox (would a read here see the land), peek, firm. One that keeps what it
  // reads (a walking grid, a plan) must ask, or it keeps a picture of nothing (Life.buildGrid).
  // rmiss counts the columns looked at and not there, and Land.spy hears of each (98_perf.js names the readers: where a system looks
  // past the loaded land); fgen counts the columns made inside a frame outside every own scope (somebody calling col directly): the
  // scenarios report it as 'read gens' and tools/readgen.test.mjs holds it at none.
  own(cx, cz) { this.sg++; try { return this.col(cx, cz); } finally { this.sg--; } }
  // the column for a read: the loaded one, or null inside a frame where it is not loaded (see above)
  look(cx, cz) {
    const l = this.lastCol; if (l && l.cx === cx && l.cz === cz) return l;   // (the column just read: whoever feels the world cell by cell reads one column many times running)
    if (Land.fr && !this.sg) { const k = ckey(cx, cz); if (!this.cols.has(k)) { if (k !== this.mk) { this.mk = k; this.rmiss++; if (Land.spy) Land.spy(this, cx, cz); } return null; } }
    return this.col(cx, cz);
  }
  // would a read of this cell see the land (loaded, or made by the read); of every cell of a box
  has(x, z) { if (!Land.fr || this.sg) return true; const l = this.lastCol, cx = x >> 4, cz = z >> 4; return !!l && l.cx === cx && l.cz === cz || this.cols.has(ckey(cx, cz)); }
  hasBox(x0, z0, x1, z1) { if (!Land.fr || this.sg) return true; for (let cz = z0 >> 4; cz <= z1 >> 4; cz++) for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) if (!this.cols.has(ckey(cx, cz))) return false; return true; }
  // the block of a cell and is it solid where the land is seen, air where it is not (the same as get and solid inside a frame; by their names
  // they say that the caller knows it)
  peek(x, y, z) { return this.has(x, z) ? this.get(x, y, z) : 0; }
  firm(x, y, z) { return this.has(x, z) && this.solid(x, y, z); }
  col(cx, cz) {
    const l = this.lastCol; if (l && l.cx === cx && l.cz === cz) return l;
    const k = ckey(cx, cz); let c = this.cols.get(k); if (!c) { if (Land.fr && !this.sg) this.fgen++; c = this.gen(cx, cz); this.cols.set(k, c); if (this.occs.size) { const o = this.occs.get(k); if (o) { c.occ = o; this.occs.delete(k); } } if (Grass.byCol.size) Grass.got(this, c); }
    c.t = this.tick; return this.lastCol = c;
  }
  // ---- packed columns (32_cold.js): c.z holds the chunks while c.ch is null, a number for a chunk of one block, minus the handle for a packed one.
  // Every read goes through the kernels of 32_vox.js, which take the bricks of a column in either form (c.ch || c.z); only a write and the
  // mesher spread a column out (raw), and cool() packs it again
  freeze(c) { const z = new Int32Array(LNCY); for (let cy = 0; cy < LNCY; cy++) { const a = c.ch[cy]; z[cy] = typeof a === 'number' ? a : -Cold.pack(a); } c.z = z; c.ch = null; }
  thaw(c) { const z = c.z, ch = new Array(LNCY); for (let cy = 0; cy < LNCY; cy++) { const v = z[cy]; ch[cy] = v >= 0 ? v : Cold.take(-v); } c.ch = ch; c.z = null; c.t = c.wt = this.tick; }
  // the column spread out, for who writes its blocks or copies whole bricks of it (the mesher); wt: the frame it was last needed so
  raw(c) { if (c.z) this.thaw(c); else c.wt = this.tick; return c; }
  cfree(c) { if (c.z) { for (const v of c.z) if (v < 0) Cold.free(-v); c.z = null; } }
  // pack the columns nothing wrote into for COLD.age frames, near the player and far away alike (a read does not need the cells spread
  // out, a mesh stays drawn without them; a write or a new mesh of the column or of a neighbour spreads them again); above COLD.max the
  // oldest packed columns nobody has edited are dropped (the generator makes them again)
  cool() {
    const t = this.tick, t0 = now(); if (this.px == null) return;
    for (const c of this.cols.values()) {
      if (c.z) continue; if (c.wt === undefined) { c.wt = t; continue; } if (t - c.wt < COLD.age) continue;
      this.freeze(c); if (now() - t0 > COLD.ms) break;
    }
    if (Cold.bytes() > COLD.max) {
      const old = [...this.cols.values()].filter(c => c.z && !c.mod && !c.mesh && !(this.held.size && this.held.has(ckey(c.cx >> 2, c.cz >> 2)))).sort((a, b) => a.t - b.t);
      for (const c of old) { if (Cold.bytes() < COLD.max * .8) break; this.cfree(c); if (c.occ) this.occs.set(c.key, c.occ); this.cols.delete(c.key); }
    }
  }
  // ---- a region of blocks (32_vox.js) ----
  // The blocks of a box into dst (dst[(y - y0) * nz * nx + (z - z0) * nx + (x - x0)]); returns how many of its columns are not loaded.
  // Reading a region never makes land, inside a frame or outside: a column that is not there reads as air and is counted, and who needs
  // the land asks for it first (own). No module walks the bricks of a column (col.ch) by itself: tools/split.test.mjs counts the ones
  // that still do (`bricks`), and the number only goes down.
  box(dst, x0, y0, z0, nx, ny, nz, o0, rx, rxz) {
    const cols = this.cols, t = this.tick;
    return Vox.box((cx, cz) => { const c = cols.get(ckey(cx, cz)); if (!c) return null; c.t = t; return c.ch || c.z; }, dst, x0, y0, z0, nx, ny, nz, o0, rx, rxz);
  }
  // ---- one column of the tree, for who holds it (c from cols, own or base; packed or spread out, a read is the same): o = (z & 15) << 4 | (x & 15)
  cell(c, o, y) { return Vox.at(c.ch || c.z, o, y); }
  // a block put into a cell and nothing more: who writes says what it changed (set does it all: the edit mark, the mesh, the light, the net)
  poke(c, o, y, id) { Vox.put(this.raw(c).ch, o, y, id); }
  // the one block the brick cy of a column is made of (0: air), or -1 when it holds cells of its own
  one(c, cy) { return Vox.uni(c.ch || c.z, cy); }
  // a whole brick, read only (a number or 4096 ids: of a packed column a copy made for the asker; who writes cells asks arr); made of one block; folded back to a
  // number when all its cells became one block (the water does both, a chunk at a time)
  brick(c, cy) { const a = Vox.brick(c.ch || c.z, cy); return typeof a === 'number' && a < 0 ? Cold.peek(-a) : a; }
  fillBrick(c, cy, id) { Vox.fill(this.raw(c).ch, cy, id); }
  fold(c, cy) { return Vox.fold(this.raw(c).ch, cy); }
  // the highest cell at o that is not air, from y down (-1: none)
  topOf(c, o, y) { return Vox.top(c.ch || c.z, o, y); }
  // ---- the base: the column as the seed makes it, whatever was changed there since (docs/VOXTREE.md, two sources). A few are kept:
  // the builders, the police and a crane ask about the same place again and again. Never put into cols, never edited.
  peekBase(cx, cz) {
    const k = ckey(cx, cz), c = this.cols.get(k);
    if (c && c._base) return c._base;
    const g = this.bc && this.bc.get(k);
    if (g) { if (c && c.mod) c._base = g; return g; }
    return null;
  }
  hasBase(c) { return !!(c && (c._base || this.peekBase(c.cx, c.cz))); }
  putBase(cx, cz, g) {
    const k = ckey(cx, cz), B = this.bc || (this.bc = new Map());
    B.delete(k); if (B.size >= 16) B.delete(B.keys().next().value); B.set(k, g);
    const c = this.cols.get(k); if (c && c.mod) c._base = g;
    return g;
  }
  askBase(cx, cz) {
    if (this.peekBase(cx, cz)) return true;
    const k = ckey(cx, cz);
    if (this._bpend != null) return false;
    if (this.genOk(cx, cz, k) && LodPool.baseGen(this, cx, cz)) { this._bpend = k; return false; }
    if (this.jq && typeof Jobs !== 'undefined') {
      this._bpend = k;
      const t = this.jnow();
      this.jq.put(Jobs.key(JOB.here, 1, cx, cz), t + 20, undefined, JOB_WHO.held, t);
    }
    return false;
  }
  base(cx, cz) { return this.peekBase(cx, cz) || this.putBase(cx, cz, this.gen(cx, cz)); }
  // the block the seed puts in a cell
  baseAt(x, y, z) { return Vox.at(this.base(x >> 4, z >> 4).ch, (z & 15) << 4 | (x & 15), y); }
  // is the brick cy of a column as the seed makes it; back(c, cy): it is so again (the builders finished there): the edit mark goes
  asBase(c, cy) { return Vox.same((c.ch || c.z)[cy], (c._base || this.base(c.cx, c.cz)).ch[cy]); }
  back(c, cy) {
    const b = (c._base || this.base(c.cx, c.cz)).ch[cy];
    this.raw(c).ch[cy] = typeof b === 'number' ? b : b.slice();
    c.mod &= ~(1 << cy);
    if (!c.mod) { c._base = null; if (this.modC) this.modC.delete(ckey(c.cx, c.cz)); }
    this.ltCol(c, cy);
  }
  // the edited bricks of the world, for a save: fn(cx, cz, cy, brick) with the brick as a number or 4096 ids (a packed column is read,
  // not thawed); brickIn: a saved brick put back, marked edited
  edits(fn) { for (const c of this.cols.values()) if (c.mod) for (let cy = 0; cy < LNCY; cy++) if (c.mod >> cy & 1) fn(c.cx, c.cz, cy, c.z ? (c.z[cy] >= 0 ? c.z[cy] : Cold.peek(-c.z[cy])) : c.ch[cy]); }
  brickIn(cx, cz, cy, b) { const col = this.raw(this.own(cx, cz)); col.ch[cy] = typeof b === 'number' ? b : new Uint16Array(b); if (!col.mod) this.modMark(cx, cz); col.mod |= 1 << cy; this.ltCol(col, cy); }
  inb(x, y, z) { return y >= 0 && y < LSY; }
  // rebuild a column from the generator in place, when a layer of the world has changed under it (a fire); only the chunks that differ are meshed again.
  // Columns the player has edited are left as they are
  regen(cx, cz) {
    const k = ckey(cx, cz), c = this.cols.get(k); if (this.bc) this.bc.delete(k); if (!c || c.mod) return false; if (c.z) this.thaw(c); const n = this.gen(cx, cz).ch; let ch = 0; c.fT = Farm.T;
    for (let cy = 0; cy < LNCY; cy++) { const a = c.ch[cy], b = n[cy]; let same = a === b; if (!same && typeof a !== 'number' && typeof b !== 'number') { same = true; for (let i = 0; i < 4096; i++) if (a[i] !== b[i]) { same = false; break; } } if (!same) { c.ch[cy] = b; ch++; if (c.mesh) this.dirty.add(k * 32 + cy); } }
    if (ch) c.sv = (c.sv | 0) + 1;   // the sea reads its blocks again (Sea.mask)
    if (ch && Grass.byCol.size) Grass.got(this, c);
    return ch > 0;
  }
  get(x, y, z) { if (y < 0 || y >= LSY) return 0; const cx = x >> 4, cz = z >> 4, l = this.lastCol, col = l && l.cx === cx && l.cz === cz ? l : this.look(cx, cz); if (!col) return 0; const c = (col.ch || col.z)[y >> 4]; return typeof c === 'number' ? c >= 0 ? c : Cold.at(-c, (y & 15) << 8 | (z & 15) << 4 | (x & 15)) : c[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; }
  arr(col, cy) { if (col.z) this.thaw(col); else col.wt = this.tick; let a = col.ch[cy]; if (typeof a === 'number') { const v = a; a = col.ch[cy] = new Uint16Array(4096); if (v) a.fill(v); } return a; }
  put(x, y, z, id) { if (y < 0 || y >= LSY) return; const col = this.own(x >> 4, z >> 4); this.arr(col, y >> 4)[(y & 15) << 8 | (z & 15) << 4 | (x & 15)] = id; }
  set(x, y, z, id) {
    if (y < 0 || y >= LSY) return false;
    if (Net.ro && !Net.mute && !Net.det && this === Walk.w && Net.deny()) return false;   // a guest who may only look (81_net.js)
    const col = this.own(x >> 4, z >> 4), cy = y >> 4; if (!(col.mod & 1 << cy) && Grass.byCol.size) Grass.lift(this, col, cy);   // flattened grass stands up again first (79_grass.js)
    const A = this.arr(col, cy), ai = (y & 15) << 8 | (z & 15) << 4 | (x & 15), o = A[ai]; A[ai] = id; col.sv = (col.sv | 0) + 1; if (!col.mod) this.modMark(x >> 4, z >> 4); col.mod |= 1 << cy;
    this.ltAt(x, y, z, x + 1, y + 1, z + 1); this.modEdit(x, z); if (typeof Relax !== 'undefined') Relax.touch(x, z);
    if (this.twin) this.twin.put(this, x, y, z, id);   // whoever holds a copy of these cells is told (the blasts in the core, 79_boom.js)
    if (this._icf && (this._icf[o] | this._icf[id])) Ice.on(this, x, y, z, o, id);   // the ice of a lake cracked, opened or froze again (79_ice.js)
    if (this.ed && this.ed.length < 8192) this.ed.push(x, z);   // the walkers learn about it (Nav.edits)
    if (!id) Flood.near(this, x, y, z);   // water beside it runs in (77_flood.js)
    if (o && o !== id && this.transp[o] !== 2 && (!id || this.transp[id] === 2)) Bear.lost(this, x, y, z, o);   // and what it held may come down (78_bear.js)
    else if (this.pm[id] === MAT.water) Flood.hang(this, x, y, z);   // and water put over a hole falls
    if (Net.role && !Net.mute && !Net.det && this === Walk.w && Net.live()) Net.blk(x, y, z, id);   // playing together: the edit goes to the other players (81_net.js)
    for (let cz = (z - 1) >> 4; cz <= (z + 1) >> 4; cz++) for (let cx = (x - 1) >> 4; cx <= (x + 1) >> 4; cx++) { const k = ckey(cx, cz); for (let c = (y - 1) >> 4; c <= (y + 1) >> 4; c++) if (c >= 0 && c < LNCY) this.dirty.add(k * 32 + c); }
    return true;
  }
  // many cells (x, y, z, id, … — the ids are not read) to air at once, as set(x, y, z, 0) for each in that order: the bookkeeping
  // that is the same for a whole chunk or column (far tiles, meshing) is done once for it (a blast: tens of thousands of cells).
  // The water is told once the whole hole is there (it runs in from the rim of the hole, not from a cell inside it that the next
  // cell of the same edit takes away); later: the caller tells it, when its hole is cleared in several goes (Flood.holed)
  clear(cells, later) {
    if (Net.ro && !Net.mute && !Net.det && this === Walk.w && Net.deny()) return;
    const net = Net.role && !Net.mute && !Net.det && this === Walk.w && Net.live(), cols = new Set(), D = this.dirty, gv = Bear.hears(this), tw = this.twin; let lc = null, lk = 0;
    for (let i = 0; i < cells.length; i += 4) {
      const x = cells[i], y = cells[i + 1], z = cells[i + 2]; if (y < 0 || y >= LSY) continue;
      const k = ckey(x >> 4, z >> 4), col = k === lk && lc ? lc : (lk = k, lc = this.own(x >> 4, z >> 4)), cy = y >> 4;
      if (!(col.mod & 1 << cy) && Grass.byCol.size) Grass.lift(this, col, cy);
      const A = this.arr(col, cy), ai = (y & 15) << 8 | (z & 15) << 4 | (x & 15), o = A[ai]; A[ai] = 0; col.sv = (col.sv | 0) + 1; if (!col.mod) this.modMark(x >> 4, z >> 4); col.mod |= 1 << cy;
      if (this._icf && this._icf[o]) Ice.on(this, x, y, z, o, 0);
      if (tw) tw.put(this, x, y, z, 0);
      if (gv && o && this.transp[o] !== 2) Bear.note(x, y, z, o);   // what it held may come down (78_bear.js)
      if (!cols.has(k)) { cols.add(k); this.modEdit(x, z); }
      if (this.ed && this.ed.length < 8192) this.ed.push(x, z);
      if (net) Net.blk(x, y, z, 0);
      this.ltAt(x, y, z, x + 1, y + 1, z + 1);
      const X = x & 15, Y = y & 15, Z = z & 15;
      if (X && X < 15 && Y && Y < 15 && Z && Z < 15) { D.add(k * 32 + cy); continue; }   // inside its chunk: only that one is meshed again
      for (let cz = (z - 1) >> 4; cz <= (z + 1) >> 4; cz++) for (let cx = (x - 1) >> 4; cx <= (x + 1) >> 4; cx++) { const q = ckey(cx, cz); for (let c = (y - 1) >> 4; c <= (y + 1) >> 4; c++) if (c >= 0 && c < LNCY) D.add(q * 32 + c); }
    }
    if (!later) Flood.holed(this, cells, 0, cells.length);
  }
  // Edits seen from afar. Far tiles come from the seed, so a tile whose ground holds edited columns (modC) is built on this
  // thread with the real blocks laid over the generated heights (lodData), and an edit rebuilds the far tiles it falls in:
  // each tile once its own edits have stopped for MODQ.calm, and at the latest MODQ.max after its first edit not shown yet,
  // so a place that keeps changing (rubble still landing, water running, crews at work) is seen changing from afar too.
  // Edits are sparse: a few tiles, the rest of the world pays nothing.
  modMark(cx, cz) {
    const C = this.modC || (this.modC = new Set()); if (C.has(ckey(cx, cz))) return; C.add(ckey(cx, cz));
    const T = this.modT || (this.modT = Array.from({ length: LODN }, () => new Set()));
    for (let k = 0; k < LODN; k++) { const sz = LODT * (2 << k); T[k].add(ckey(Math.floor(cx * 16 / sz), Math.floor(cz * 16 / sz))); }
  }
  modEdit(x, z) {
    if (!this.inf || !this.modT) return; const Q = this.modQ || (this.modQ = new Map()), t = now();
    for (let k = 0; k < LODN; k++) { const sz = LODT * (2 << k), tx = Math.floor(x / sz), tz = Math.floor(z / sz), id = k + ckey(tx, tz) * 8, q = Q.get(id); if (q) q[4] = t; else Q.set(id, [k, tx, tz, t, t]); }
  }
  // one waiting rebuild per call (a frame), the tile that has waited longest of those that are due; the old tile stays drawn until
  // the new one replaces it. A tile that is not shown waits for nothing: it is built from the real blocks when it is asked for (modT)
  modPump() {
    const Q = this.modQ; if (!Q || !Q.size) return false; const t = now(); let due = null, id = 0;
    for (const [i, q] of Q) { if (t - q[4] < MODQ.calm && t - q[3] < MODQ.max) continue; if (!this.lods[q[0]].has(ckey(q[1], q[2]))) Q.delete(i); else if (!due || q[3] < due[3]) { due = q; id = i; } }
    if (!due) return false; Q.delete(id); const m = this.lods[due[0]], key = ckey(due[1], due[2]), old = m.get(key), st = 2 << due[0];
    m.set(key, this.buildLod(due[1], due[2], LODT * st, st, Math.max(1, st >> 1), due[0])); old.mesh.free(); return true;
  }
  // the real blocks of edited columns over the generated heights of a far tile: each sample point inside an edited column
  // takes the top of that column there (the water on top as water, the ground under it as the ground) and is marked in ed; es takes
  // the keys of those columns. On the levels that draw every tree in its own cubes (step ≤ 4) the leaves are not the ground: a crown
  // is drawn by Land.lodTrees where the real blocks still have it, and under it the ground shows (it was a green pillar down to the grass)
  modLay(X0, Z0, step, quant, N, hs, hf, sf, wsf, wls, ed, es) {
    const C = this.modC; if (!C || !C.size) return; const x0 = X0 - step, z0 = Z0 - step, x1 = x0 + N * step, z1 = z0 + N * step, lv = step <= 4;
    for (const key of C) {
      const c = this.cols.get(key); if (!c || !c.mod) continue; const cx = c.cx * 16, cz = c.cz * 16; if (cx + 16 <= x0 || cx >= x1 || cz + 16 <= z0 || cz >= z1) continue;
      const ch = this.modCh(key), at = (x, y, z) => { const a = ch[y >> 4]; return typeof a === 'number' ? a : a[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; };
      if (es) es.add(key);
      const i0 = Math.max(0, Math.ceil((cx - x0 - step / 2) / step)), i1 = Math.min(N - 1, Math.floor((cx + 15 - x0 - step / 2) / step));
      const k0 = Math.max(0, Math.ceil((cz - z0 - step / 2) / step)), k1 = Math.min(N - 1, Math.floor((cz + 15 - z0 - step / 2) / step));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const x = Math.floor(x0 + i * step + step / 2), z = Math.floor(z0 + k * step + step / 2), q = k * N + i; let y = LSY - 1, id = 0, w = 0, wl = 0;
        for (; y > 0; y--) { id = at(x, y, z); if (!id) continue; const m = this.pm[id]; if (m === MAT.water && !w) { w = id; wl = y + 1; continue; } if (lv && m === MAT.leaves) continue; break; }
        hs[q] = Math.floor(y / quant) * quant; hf[q] = y; sf[q] = id || sf[q]; wsf[q] = w; if (w) wls[q] = wl; if (ed) ed[q] = 1;
      }
    }
  }
  // the real blocks of an edited column as a far tile reads them: where they lie, a packed column is read and not thawed (null: the
  // column was not edited, or is not in memory). Kept for the one tile being built (Land.lodData)
  modCh(key) {
    const M = this._mch || (this._mch = new Map()); let ch = M.get(key);
    if (ch === undefined) { const c = this.modC && this.modC.has(key) ? this.cols.get(key) : null; ch = c && c.mod ? c.z ? Array.from(c.z, v => v >= 0 ? v : Cold.peek(-v)) : c.ch : null; M.set(key, ch); }
    return ch;
  }
  modAt(x, y, z) { const ch = this.modCh(ckey(x >> 4, z >> 4)); if (!ch || y < 0 || y >= LSY) return 0; const a = ch[y >> 4]; return typeof a === 'number' ? a : a[(y & 15) << 8 | (z & 15) << 4 | (x & 15)]; }
  occAt(x, y, z) { if (y < 0 || y >= LSY) return 0; const col = this.look(x >> 4, z >> 4); if (!col) return 0; const o = col.occ && col.occ[y >> 4]; return o ? o[(y & 15) << 8 | (z & 15) << 4 | (x & 15)] : 0; }
  // What the things take of a column is the land's own record, not a part of the column's blocks: for a column that is not loaded it is
  // kept in occs and handed to the column when it comes (col, the answer of a worker in took). So a thing put where no land is loaded,
  // or taken away from there, makes no land: the furniture of a saved game used to make the 50 columns of the house in one frame of a
  // game resumed far from home (0.7 s), and a thing taken away from a column that had been dropped left its cells taken for good.
  // → the cells of column cx,cz (an array of LNCY chunks) or null where nothing is taken; make: begin the record
  occOf(cx, cz, make) {
    const l = this.lastCol, k = ckey(cx, cz), c = l && l.cx === cx && l.cz === cz ? l : this.cols.get(k);
    if (c) return c.occ || (make ? c.occ = new Array(LNCY).fill(null) : null);
    let o = this.occs.get(k); if (!o && make) this.occs.set(k, o = new Array(LNCY).fill(null)); return o || null;
  }
  // the cell is taken by thing v (0: by none). was given: only a cell that holds it is written (a thing taken away frees its own cells,
  // not those another has taken since). → was it written
  occPut(x, y, z, v, was) {
    if (y < 0 || y >= LSY) return false; const o = this.occOf(x >> 4, z >> 4, v !== 0); if (!o) return false;
    const cy = y >> 4, i = (y & 15) << 8 | (z & 15) << 4 | (x & 15); let a = o[cy]; if (!a) { if (!v) return false; a = o[cy] = new Uint16Array(4096); }
    if (was !== undefined && a[i] !== was) return false; a[i] = v; if (this.twin) this.twin.occ(this, x, y, z, v); return true;
  }
  solid(x, y, z) { if (y < 0) return true; if (y >= LSY) return false; const id = this.get(x, y, z); if (id && this.transp[id] < 2) return this.plant[id] ? !(this.veh || this.rooted(x, y, z)) : !(this.veh && this.shroom[id] === 1 && Grass.small(this, x, y, z)); return this.occAt(x, y, z) !== 0; }
  // veh: 1 while vehicles move (Town.update, Town.ahead, Crash.scan): no plant and no small mushroom is an obstacle to them, a car lays
  // down reeds and crops at any speed (Grass.roll) and knocks small mushrooms down (Grass.knock)
  // a low plant standing on the ground (a chain of plants down to something solid that is not a plant): bodies and wheels go through it
  // (79_grass.js); one hanging in the air or on top of a bush stays solid
  // a plant that is no support: plants all the way down to the ground, or to nothing (a leaf hanging beside a stalk, the middle of a
  // sunflower head, a stalk whose foot a wheel laid down, reeds taller than GRASS.up). Only one resting on a bush or a crown (soft) is as solid as what holds it
  rooted(x, y, z) { for (let k = 1; k <= GRASS.up; k++) { const b = this.get(x, y - k, z); if (!this.plant[b]) return !this.soft[b]; } return true; }
  initOcc() {}
  // what a sound meets in this cell (15_sfx.js): 0 air, material + 1, SFX_FURN furniture. Never generates a column: land that is not there yet is air
  ac(x, y, z) {
    if (y < 0) return MAT.dirt + 1; if (y >= LSY) return 0; const col = this.cols.get(ckey(x >> 4, z >> 4)); if (!col) return 0;
    const i = (y & 15) << 8 | (z & 15) << 4 | (x & 15), id = Vox.at(col.ch || col.z, i & 255, y); if (id) return this.pm[id] + 1;
    const o = col.occ && col.occ[y >> 4]; return o && o[i] ? SFX_FURN : 0;
  }
  markAll() {}
  canPlace(it, x, y, z, r, ignore, h) {
    let ok = true; const walk = it.meta.walk;
    maskCells(it, r, (i, j, k) => { const X = x + i, Y = y + j, Z = z + k; if (Y < 0 || Y >= LSY) { ok = false; return; } const id = this.get(X, Y, Z); if (id && this.transp[id] !== 2) ok = false; else if (!walk) { const o = this.occAt(X, Y, Z); if (o && o !== ignore) ok = false; } }, h);
    return ok;
  }
  addInst(inst) {
    if (Net.ro && !Net.mute && !Net.det && this === Walk.w && Net.deny()) return -1;
    let idx = this.insts.indexOf(null); if (idx < 0) { idx = this.insts.length; this.insts.push(inst); } else this.insts[idx] = inst;
    if (!inst.it.meta.walk) maskCells(inst.it, inst.r, (i, j, k) => { this.occPut(inst.x + i, inst.y + j, inst.z + k, idx + 1); if (!j && this.ed && this.ed.length < 8192) this.ed.push(inst.x + i, inst.z + k); }, inst.h);
    if (inst.mats.indexOf(MAT.glow) >= 0) this.ltInst(inst);
    inst.fk = this.fkey(inst); this.fdirty.add(inst.fk);
    if (Net.role && !Net.mute && this === Walk.w && Net.live()) Net.inst(1, inst);
    if (inst.tmp) Dwell.back(this, inst);   // a piece of town furniture put back (an undo)
    return idx;
  }
  removeInst(inst) {
    const idx = this.insts.indexOf(inst); if (idx < 0) return;
    if (Net.ro && !Net.mute && !Net.det && this === Walk.w && Net.deny()) return;
    if (Net.role && !Net.mute && this === Walk.w && Net.live()) Net.inst(0, inst);
    if (!inst.it.meta.walk) maskCells(inst.it, inst.r, (i, j, k) => { if (this.occPut(inst.x + i, inst.y + j, inst.z + k, 0, idx + 1) && this.ed && this.ed.length < 8192) this.ed.push(inst.x + i, inst.z + k); }, inst.h);
    this.insts[idx] = null; this.fdirty.add(inst.fk); if (inst.mats.indexOf(MAT.glow) >= 0) this.ltInst(inst);
    if (inst.tmp) Dwell.took(this, inst);   // town furniture taken away by the player stays away (49_dwell.js)
  }
  fkey(inst) { return ckey(inst.x >> 5, inst.z >> 5); }
  forg(key) { return [(Math.floor(key / 65536) - 32768) * 32, (key % 65536 - 32768) * 32]; }
  // how far the player is from the group of a furniture batch (0 inside it): a batch is built and kept up to 1000 cells (trim, drawFurn)
  ffar(key) { const o = this.forg(key), px = this.px, pz = this.pz; return Math.hypot(Math.max(o[0] - px, 0, px - o[0] - 32), Math.max(o[1] - pz, 0, pz - o[1] - 32)); }
  raycast(ox, oy, oz, dx, dy, dz, maxT, skipInst) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
    let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity, ty = dy ? (dy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity, tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    let lx = NaN, lz = NaN;   // (the column the ray is in: one that is not loaded ends it — a look never makes land, see col)
    for (let i = 0; i < 2000 && t <= maxT; i++) {
      if (y >= 0 && y < LSY) {
        if (x >> 4 !== lx || z >> 4 !== lz) { lx = x >> 4; lz = z >> 4; if (Land.fr && !this.sg && !this.cols.has(ckey(lx, lz))) return null; }
        const id = this.get(x, y, z); if (id && this.transp[id] !== 2) return { x, y, z, nx, ny, nz, t, id, inst: 0 };
        const o = this.occAt(x, y, z); if (o && o !== skipInst) return { x, y, z, nx, ny, nz, t, id: 0, inst: o };
      }
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; } else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; } else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }

  // ---- town: lots along the street (neighbours' houses and shops), each one deterministic from its slot number ----
  // the building tradition of the street: most neighbours build in it, so a street reads as one place; it follows the seed and the nature at home
  streetG() { return this._sg || (this._sg = pickGroup(this.T.biome(88, 60), hash2(7, 13, this.seed + 300))[0]); }
  slot(i) {
    let s = this.slots.get(i); if (s) return s;
    const h = k => hash2(i, k, this.seed + 300), sd = (h(3) * 1e9) | 0;
    // two slots down the street from home there is always a grocery store: neighbours run their errands there
    // next door there are always houses, and near home shops are rare: the street reads as a row of different neighbours
    if (h(1) < (Math.abs(i) < 2 ? 0 : Math.abs(i) < 10 ? .12 : .3) || i === 2) { const kind = i === 2 ? 'grocery' : SHOP_KINDS[Math.floor(h(2) * SHOP_KINDS.length)], x0 = i * SLOT + 28; s = { i, shop: kind, seed: sd, sx: 120, x0, box: { x0: x0 + 20, z0: 30, x1: x0 + 101, z1: 91, h: 19, rh: 1, wm: MAT.plain, wc: SHOPS[kind].wall, rm: MAT.concrete, rc: '#8d8f92' } }; }
    else {
      // every neighbour is different: the size of the house (70–340 m², small ones are more common), its wings, the depth of the garden
      const P2 = { floors: 1 + Math.floor(h(4) * 2.6), beds: 1 + Math.floor(h(5) * 4), baths: 1 + Math.floor(h(6) * 2), garage: h(7) < .25 ? 1 : 0, garden: [0, 1, 1, 2][Math.floor(h(11) * 4)], area: Math.round(70 * Math.pow(2, h(10) * h(10) * 2.3)), wings: 1, maxZ: SLOT - 4, pool: h(8) < .35 ? 1 : 0, trees: 1, flowers: 1, terrace: 1, fence: h(9) < .5 ? 1 : 2, roof: 'any', style: 'any', furnish: 1, type: h(12) < .7 ? this.streetG() : 'any', biome: BIOMES[this.T.biome(i * SLOT + 88, 60)], gh: (this.T.gw | 0) >= BALC_GW ? BALC_GH : (this.T.gw | 0) >= CHAIN_GW ? CHAIN_GH : (this.T.gw | 0) >= HFIN_GW ? HFIN_GH : GFLOOR.gh, gl: GFLOOR.gl, found: Haunt.ep(0, this.T.gw | 0) };   // the neighbours build by the house rules of the world's gw (a later gh they take gets a gw step here: HFIN_GW, the finish of 36_detail.js)
      let plan = genPlan(P2, sd, i & 3);
      if (20 + plan.wl + plan.W + 1 + plan.wr + 20 + (plan.garage ? 18 : 0) > SLOT - 4 || 32 + plan.D + 1 + plan.wb + 12 > SLOT - 4) { P2.wings = 0; plan = genPlan(P2, sd, i & 3); }   // the wings do not fit the lot
      // a house too big for its slot gets another storey, then fewer square metres, no garage, fewer bedrooms
      for (let t = 0; t < 8 && (20 + plan.wl + plan.W + 1 + plan.wr + 20 + (plan.garage ? 18 : 0) > SLOT - 4 || 32 + plan.D + 1 + plan.wb + 12 > SLOT - 4); t++) { if (P2.floors < 3 && t < 2) P2.floors++; else if (P2.beds > 1 && t >= 4) P2.beds--; else P2.area = Math.round(P2.area * .8); if (t === 3) P2.garage = 0; plan = genPlan(P2, sd, i & 3); }
      const hx = 20 + plan.wl, sx = hx + plan.W + 1 + plan.wr + 20 + (plan.garage ? 18 : 0), x0 = i * SLOT + ((SLOT - sx) >> 1), flat = plan.roof === 'flat';
      s = { i, shop: null, P: P2, plan, sx, x0, hx, box: { x0: x0 + hx, z0: 32, x1: x0 + hx + 1 + plan.W, z1: 33 + plan.D, h: plan.F * fhOf(plan), rh: flat ? 2 : 5, wm: STYLES[plan.style].mat, wc: plan.wallColor, rm: flat ? MAT.concrete : plan.roofMat || MAT.roof, rc: flat ? '#8d8f92' : plan.roofColor } };
    }
    // where neighbours come out of and go into: the front door of a house (see buildHouse: the house starts at x 20, z 32) or the shop entrance
    s.door = s.shop ? { x: s.x0 + 60, z: 28, shop: s.shop } : { x: s.x0 + s.hx + s.plan.door.x + s.plan.door.w / 2, z: 31, shop: null };
    s.w = null; s.pop = this.popped.has(i); this.slots.set(i, s); return s;
  }
  // dense world of a lot (built on first access, the last few are kept)
  slotWorld(s) {
    if (!s.w) {
      const w = s.shop ? buildShop(s.seed, s.shop, !this.T.noRoad, Haunt.ep(0, this.T.gw | 0)) : buildHouse(s.plan, s.P);
      if (s.shop) furnishShop(w); else furnishWorld(w, s.P);
      s.w = Runs.of(w.blk, w.sx, w.sy, w.sz); s.w.insts = w.insts;   // (what is kept of it: the blocks as runs and the furniture; the dense world goes)
      if (!s.flora) s.flora = (w.meta && w.meta.flora || []).map(t => Object.assign({}, t, { x: t.x + s.x0, y: LG, R: Math.ceil(Sp.reach(t.sp, t.H)) }));
      s.map = new Uint16Array(w.pal.length); for (let i = 1; i < w.pal.length; i++) s.map[i] = this.bid(w.pal[i][0], w.pal[i][1]);
      this.slru.push(s); if (this.slru.length > (Mem.small() ? 3 : 6)) { const o = this.slru.shift(); o.w = null; o.map = null; }
    }
    return s.w;
  }
  // The look of a neighbour's lot from a little way off (the near ring of far tiles and the start-screen preview): its real shape
  // at 40 cm steps instead of one box. Per 2×2 column the topmost run of blocks, split by colour: roofs with their slopes, walls, wings,
  // trees and fences come out right, rooms stay hollow. Computed once per lot from its dense world: [x, z, w, y0, y1, id] × n
  slotSky(s) {
    if (s.sky) return s.sky;
    const w = this.slotWorld(s), m = s.map, out = [], sx = w.sx, sz = w.sz, sy = w.sy;
    const at = (x, y, z) => { let v = Runs.at(w, x, y, z); if (!v && x + 1 < sx) v = Runs.at(w, x + 1, y, z); if (!v && z + 1 < sz) { v = Runs.at(w, x, y, z + 1); if (!v && x + 1 < sx) v = Runs.at(w, x + 1, y, z + 1); } return v; };
    for (let z = 0; z < sz; z += 2) { let run = null;
      for (let x = 0; x < sx; x += 2) {
        let y = sy - 1; while (y >= GY && !at(x, y, z)) y--;
        if (y < GY) { run = null; continue; }
        const y1 = y + 1, id = m[at(x, y, z)]; let y0 = y, id2 = 0; while (y0 > GY && (id2 = m[at(x, y0 - 1, z)]) === id) y0--;
        if (run && run[3] === y0 && run[4] === y1 && run[5] === id && run[0] + run[2] === x) run[2] += 2; else out.push(run = [x, z, 2, y0, y1, id]);
        // one more run below the top one (a wall under the eaves, a trunk under the crown)
        if (y0 > GY && id2) { let y2 = y0 - 1; while (y2 > GY && m[at(x, y2 - 1, z)] === id2) y2--; out.push([x, z, 2, y2, y0, id2]); run = null; }
      } }
    return s.sky = out;
  }
  // the lot's furniture moves into the world once: first its columns are loaded (a couple per frame), then everything is placed at once
  // the furniture of the neighbours' lots near the player. A lot whose tiles the loading does not keep waits: its world may exist only
  // for the look of a far tile (slotSky), and making its columns here would only feed them to the next unloading
  populate() {
    const ft = this.ft; if (!ft) return;
    const kept = (cx, cz) => { const a = cx >> 2, b = cz >> 2; return Math.abs(a - ft[0]) <= 2 && Math.abs(b - ft[1]) <= 2 || !!this.xkeep && this.xkeep.has(ckey(a, b)) || this.lead.has(ckey(a, b)); };
    for (const s of this.slru) {
      if (s.pop || !s.w) continue;
      const cx0 = s.x0 >> 4, cx1 = (s.x0 + s.sx - 1) >> 4, cz1 = (s.w.sz - 1) >> 4;
      if (!kept(cx0, 0) || !kept(cx1, 0) || !kept(cx0, cz1) || !kept(cx1, cz1)) continue;
      let gen = 0;
      for (let cz = 0; cz <= (s.w.sz - 1) >> 4; cz++) for (let cx = s.x0 >> 4; cx <= (s.x0 + s.sx - 1) >> 4; cx++) if (!this.cols.has(ckey(cx, cz))) { this.hereAsk(cx, cz, LODW.due + gen * .05, 0, JOB_WHO.near); gen++; }   // (the columns of a lot are this thread's: jobs of the land's queue, never made on the spot)
      if (gen) return;
      // (the furniture of a lot follows from the seed on every device: it is not sent, and what another player has already taken away stays away)
      Net.mute++; try { for (const i of s.w.insts) if (i && !(Net.gone.size && Net.gone.has(Net.ik(i.id, i.x + s.x0, i.y + this.ly, i.z, i.r, i.h)))) this.addInst(makeInst(i.it, i.x + s.x0, i.y + this.ly, i.z, i.r, i.slots, i.vo, i.h)); } finally { Net.mute--; }
      s.pop = true; this.popped.add(s.i); if (typeof Save !== 'undefined') Save.touch();
      return;
    }
  }

  // blocks of the landforms (31_terrforms.js), made on first use so that the palettes of old worlds keep their order
  rfx() {
    return this._rf || (this._rf = { red: ['#b5673f', '#c8794a', '#a4552f', '#d9a066', '#b5673f', '#8f4a2c', '#c8794a', '#e0b47a', '#a4552f', '#c8794a', '#d9a066', '#8f4a2c'].map(c => this.bid(MAT.stone, c)),
      bas: ['#3a3836', '#2e2c2b', '#45413e'].map(c => this.bid(MAT.stone, c)), ash: this.bid(MAT.sand, '#5d5754'), lava: this.bid(MAT.lava, '#ff6a1e'), cool: this.bid(MAT.stone, '#241f1e'),
      crys: ['#c58bff', '#7fe8ff', '#ffd27a'].map(c => this.bid(MAT.glow, c)), steam: 0 });
  }
  // running lava: one block per way it runs and how fast (code = direction 0..8 + 9 × speed 0..3, see LavaSim.pic); the shader moves its pattern
  lavaId(code) {
    const R = this.rfx(), L = R.lv || (R.lv = []); if (L[code]) return L[code];
    const id = L[code] = this.bid(MAT.lava, '#ff6a' + (0x1e + code).toString(16).padStart(2, '0')); this.wave[id] = 32 + code; return id;
  }
  steam() { const R = this.rfx(); return R.steam || (R.steam = this.bid(MAT.plain, '#f2f5f7')); }   // made apart from the rest: the palettes of worlds saved before it keep their order
  // surface block (and this._u — the layer below): biome b, mountains m, forest f, height h, slope sl; rk — rock, sd — beach;
  // lf — the ground of a landform (1 red rock, 2 basalt, 3 ash, 4 a lava flow: hot — the lava is running, otherwise it has cooled)
  // the ground a trail of the woods is trodden into (the grass of a biome, the floor of a wood) and the earth it is trodden to
  trod(s) { const B = this.B; return s === B.grass || s === B.fgrass || s === B.dirt || s === B.tgrass || s === B.agrass || s === B.pgrass || s === B.sgrass || s === B.wgrass; }
  trail() { return this._trl || (this._trl = this.bid(MAT.dirt, '#8f7250')); }
  surf(x, z, h, sl, b, m, f, rk, sd, lod, lf, hot) {
    const B = this.B; let s, u = B.dirt;
    if (lf) { const R = this.rfx();
      if (lf === 4) {
        if (hot) {
          const clumping = hash2(x, z, 73);
          if (clumping < 0.38) { this._u = R.lava; return R.bas[(clumping * 7 | 0) % 3]; } // floating basalt crust over molten lava!
          return this._u = R.lava;
        }
        return this._u = R.cool;
      }
      if (lf === 2) return this._u = R.bas[(hash2(x >> 1, z >> 1, 31) * 3) | 0];
      if (lf === 3) { this._u = R.bas[0]; return R.ash; }
      if (rk) return this._u = R.red[1]; }
    if (rk) s = u = B.rock;
    else if (sd || h <= WL + 1) { if (b === 1 && h >= WL) s = B.snow; else s = u = b === 7 && !sd ? B.mud : B.sand; }
    else if (m > .22 && (sl >= 2 || h > LG + 110)) { s = h > LG + (b === 1 ? 40 : MELT_H) && sl < 3 ? B.snow : B.rock; u = B.stone; }
    else if (b === 0) s = f > .45 ? (!lod && hash2(x, z, 77) < .12 ? B.dirt : B.fgrass) : B.grass;
    else if (b === 2) { s = B.sand; u = B.sstone; }
    else s = B.bg[b];
    if (!this._nc && (s === B.grass || s === B.agrass || s === B.pgrass)) { const c = this.T.crop(x, z, b, m, f); if (c) s = !lod ? Farm.ground(this, x, z, c) : this.ffx().g[c]; }   // a field (at its stage of the farming year, 79_farm.js)
    this._u = u; return s;
  }
  // The ground of a far cube in the colour most of its area has: fields are smaller than the coarse cubes (from 32 m on;
  // measured: none changes at 8 and 16 m, 2% of grass cubes at 32 m, 9% at 64 m), and the one
  // point in the middle of a cube would pick a field at random (a far patchwork that changes from level to level). Four
  // points of its quarters vote, the middle breaks a tie; the height and the biome stay those of the middle.
  surfMaj(x, z, h, step, s0) {
    const T = this.T, d = step / 4, a = _mj; let best = s0, bn = 1;
    for (let i = 0; i < 4; i++) a[i] = this.surf(x + (i & 1 ? d : -d), z + (i & 2 ? d : -d), h, h > LG + 60 ? 2 : 0, T.b, T.m, T.f, T.rk, T.sand, 1, T.lf, false);
    for (let i = 0; i < 4; i++) { let n = 0; for (let j = 0; j < 4; j++) if (a[j] === a[i]) n++; if (n > bn || n === bn && a[i] === s0) { bn = n; best = a[i]; } }
    return best;
  }
  // blocks of the fields, the tall grass and the floor of a thicket, made on first use
  // the tall grass of a meadow at x, z as a far cube of the given step sees it: the colour of its tops, or 0
  // where the cube stays bare ground. The same noise and the same share of covered cells as the exact grass in gen (mg): a cube is
  // grass as often as the grass covers that place, picked by the cube's own hash, so a meadow keeps its look and its patches from afar
  lodGrass(x, z, s, step, FF) {
    const B = this.B; if (s !== B.grass && s !== B.sgrass && s !== B.pgrass && s !== B.agrass && s !== B.tgrass) return 0;
    const mg = vnoise(x / 23, z / 23, this.seed + 311) - .56; if (mg <= 0) return 0;
    const a = Math.floor(x / step), b = Math.floor(z / step); if (hash2(a, b, this.seed + 4243) >= Math.min(.9, mg * 2.4)) return 0;
    return s === B.sgrass ? B.dry2 : s === B.agrass ? FF.dryg : hash2(a, b, this.seed + 4244) < .34 ? FF.tall : FF.tall2;
  }
  ffx() {
    if (this._ff) return this._ff; const b = (m, c) => this.bid(m, c), lv = c => this.bid(MAT.leaves, c), g = [0, b(MAT.grass, '#cdb04c'), b(MAT.grass, '#86a84a'), b(MAT.grass, '#a89a3e'), b(MAT.grass, '#8f84a8'), b(MAT.dirt, '#6e5238'), b(MAT.grass, '#74b34c')];
    return this._ff = { g, k: new Map(g.map((id, i) => [id, i])), wheat: lv('#e2c35a'), ear: lv('#f0d77a'), rye: lv('#9dbb50'), rear: lv('#c9cf6a'), sun: b(MAT.petal, '#f2c21e'), sunc: b(MAT.plain, '#5a3d20'), lav: lv('#6f8a5a'), lavf: b(MAT.petal, '#8a6fd0'),
      ridge: b(MAT.dirt, '#5c4430'), hay: b(MAT.plain, '#d9bb55'), moss: b(MAT.grass, '#4a7a34'), tall: lv('#6fae4a'), tall2: lv('#8fc75a'), dryg: lv('#b8a84a') };
  }
  // What glows at night besides the plants of B.bio (worlds since BIO_GW; made apart from the rest: the palettes of worlds saved before it
  // keep their order): moss — the glowing moss and lichen of cave walls, coral — of the sea bed (rigid crusts, MAT.gmoss), bead — beads
  // of light on hanging strands (HANG_BLK, 30_world.js: they sway with the strand they hang on)
  gfx() {
    if (this._gf) return this._gf; const m = c => this.bid(MAT.gmoss, c);
    const G = this._gf = { moss: ['#4ae8b0', '#7dff8a', '#58c8ff', '#b890ff'].map(m), coral: ['#ff8ab8', '#ffb05a', '#b48cff', '#5ae0e8'].map(m), bead: HANG_HEX.map(c => this.bid(MAT.biolum, c)) };
    for (const k in G) for (const id of G[k]) this.nat[id] = 1;
    return G;
  }
  // The bed of the sea glows (since BIO_GW): gardens of sea anemones (a foot of coral, tentacles that sway), heads of coral two cells across
  // and sea pens, one kind to a patch of 8 cells and one colour to 16; thick under a night garden (g = Terr.glow), in sparse patches
  // elsewhere. Every cell decides for itself from hashes of its place, so columns agree; a few cells of water stay over a head of coral
  // (it is rigid: a keel must not find it). True when the cell is taken.
  seabed(x, z, h, dep, r, sd, g, GF, put) {
    const pn = vnoise(x / 13, z / 13, sd) + g * .3 - (g > 0 ? .5 : .7); if (pn <= 0) return false;
    const kd = (hash2(x >> 3, z >> 3, sd + 1) * 3) | 0, ci = (hash2(x >> 4, z >> 4, sd + 2) * 4) | 0, B = this.B.bio;
    if (kd === 0) { if (r >= Math.min(.12, pn * .5)) return false; const t = B[[4, 5, 3, 0][ci]]; put(x, h, z, GF.coral[ci]); put(x, h + 1, z, t); if (r < .03) put(x, h + 2, z, t); return true; }
    if (kd === 1) { const u = hash2(x >> 1, z >> 1, sd + 3); if (u >= Math.min(.3, pn * 1.2) || dep < 5) return false; const n = Math.min(dep - 3, 1 + ((u * 97) & 1) + (r < .3 ? 1 : 0)); for (let y = 0; y < n; y++) put(x, h + y, z, GF.coral[ci]); return true; }
    if (r >= Math.min(.07, pn * .3)) return false; const n = Math.min(dep - 1, 2 + (r * 1000 & 3)); for (let y = 0; y < n; y++) put(x, h + y, z, B[y === n - 1 ? 6 : 2]); return true;
  }
  // colours of giant and ordinary trees per biome (the same up close and on the far tiles)
  gbark(t) { return t.b === 0 && t.kind ? this.B.bark2 : this.B.bark; }
  gleaf(t) { const B = this.B, i = (t.seed >>> 3) % 3; return t.b === 4 ? B.aleaf[i] : t.b === 5 ? (i ? B.leaf[4] : B.pleaf) : t.b === 3 ? B.tleaf[i & 1] : t.b === 8 ? B.cap3[i] : t.kind ? B.leaf[3] : B.leaf[i]; }
  sleaf(t) { const B = this.B, b = t.b, k = t.k; if (t.sp) return Sp.ids(this, t).lf[0]; return t.palm || b === 3 ? B.tleaf[k & 1] : b === 2 ? B.cactus : b === 1 ? B.leaf[2] : b === 6 ? B.dry2 : b === 7 ? B.wleaf[0] : b === 8 ? B.cap3[k % 3] : b === 4 ? B.aleaf[k % 3] : b === 5 ? B.leaf[4] : B.leaf[k === 3 ? 3 : k === 4 ? 2 : k % 2]; }

  // water block by depth: a lighter band at the edge, darker in the deep
  wid(sea, dep) { return (sea ? this.B.sea : this.B.lake)[dep <= 1 ? 0 : dep <= 3 ? 1 : dep <= 8 ? 2 : 3]; }
  // ---- homes of wild animals (Terr.lairs): small structures of blocks. gh(x, z) — ground height inside the column ----
  // kp(x, z, y): the hollow of a burrow, a den or a cave is kept free up to y, so the plants drawn after it
  // (undergrowth, flowers) do not hang in it at the height of the ground outside
  lairDraw(l, X0, Z0, X1, Z1, put, gh, kp) {
    const B = this.B, R = l.r || 14, y = l.y, k = l.kind, sd = l.seed, dc = [1, 0, -1, 0][l.d], ds = [0, 1, 0, -1][l.d], top = l.top;
    for (let z = Math.max(Z0, l.z - R); z <= Math.min(Z1, l.z + R); z++) for (let x = Math.max(X0, l.x - R); x <= Math.min(X1, l.x + R); x++) {
      const dx = x - l.x, dz = z - l.z, u = dx * dc + dz * ds, v = dz * dc - dx * ds, av = Math.abs(v), au = Math.abs(u), d = Math.hypot(dx, dz), g = gh(x, z), n = hash2(x, z, sd);
      const fill = (y0, y1, id, soft) => { for (let Y = y0; Y < y1; Y++) put(x, Y, z, id, soft); if (kp && !id) kp(x, z, y1); };
      const mound = (r, hg, id, cap) => { if (d >= r) return; const t = y + Math.round(hg * (1 - d * d / (r * r))); fill(Math.min(g, y), t, id); if (cap && t > g) put(x, t - 1, z, cap); };
      const nest = (r, Y) => { if (d < r) put(x, Y, z, B.twig); if (d >= r - 1.2 && d < r) put(x, Y + 1, z, B.twig); else if (d < 1.2 && n < .7) put(x, Y + 1, z, B.dot); };
      const reed = () => { if (g < WL - 3) return; const t = Math.max(g, WL) + 3 + (n * 1000 & 7); fill(g, t, B.reed); if ((n * 100 & 7) < 3) fill(t, t + 2, B.cat); };
      if (k === 'burrow') {
        // an organic warren: low natural mound, excavated ramp dipping under slope, cozy bedding chamber
        mound(5.5, 2.6, n < .4 ? B.bg[l.b] : B.dirt, B.bg[l.b]);
        if (av <= 1 && u >= -1 && u <= 5) {
          const fl = y - Math.floor(Math.max(0, u) * 0.5);
          fill(fl, y + 2, 0);
          if (u === -1 && n < .5) put(x, fl, z, B.dirt);
        }
        if (u >= 3 && u <= 6 && av <= 2) {
          const fl = y - 2;
          fill(fl, fl + 2, 0);
          put(x, fl - 1, z, n < .6 ? B.hay : B.dry);
        }
        if (Math.hypot(u - 4, v - 3.2) < 1.3) fill(y - 1, y + 2, 0); // secondary escape hole
      } else if (k === 'den') {
        // predator den sheltered under tree roots and stone overhang
        mound(8.2, 3.8, B.dirt, B.bg[l.b]);
        if (av <= 3 && u >= -1 && u <= 3) put(x, y + 3, z, n < .5 ? B.bark : B.stone);
        if (av <= 1 && u >= -2 && u <= 4) {
          const fl = y - Math.floor(Math.max(0, u) * 0.6);
          fill(fl, y + 3, 0);
        }
        if (u >= 3 && u <= 7 && av <= 2.5) {
          const fl = y - 2;
          fill(fl, fl + 3, 0);
          put(x, fl - 1, z, n < .7 ? B.aleaf[n * 6 | 0] : B.dry);
          if (n > .91 && u === 5 && av === 1) put(x, fl, z, B.bone);
        }
      }
      else if (k === 'cave') {
        mound(11.5, 11, n < .45 ? B.rock : B.stone, l.b === 1 ? B.snow : n < .25 ? B.tuft : 0);
        const hh = 8 - (av === 4 ? 3 : av === 3 ? 1 : 0); if (av <= 4 && u >= -3) fill(y, y + hh, 0); else if (av <= 4 && u === -4) fill(y, y + hh, B.hole);
      }
      else if (k === 'hoard') {   // a dragon's cave: a crag with a wide high mouth, a heap of gold and bones on its floor
        mound(23.5, 22, n < .45 ? B.rock : B.stone, l.b === 1 ? B.snow : n < .2 ? B.tuft : 0);
        const hh = 16 - (av >= 10 ? 6 : av === 9 ? 3 : av === 8 ? 1 : 0); if (av <= 10 && u >= -9) fill(y, y + hh, 0); else if (av <= 10 && u === -10) fill(y, y + hh, B.hole);
        const gd = Math.hypot(u + 4, v * .7); if (gd < 6.5 && av <= 9) { const t = y + Math.round(3.6 * (1 - gd * gd / 42)); for (let Y = y; Y < t; Y++) put(x, Y, z, n < .62 ? B.hive : n < .9 ? B.hay : B.glow); if (n > .97) put(x, t, z, B.bone); }
        else if (av <= 9 && u >= 5 && u <= 16 && n < .04) put(x, y, z, B.bone);
      }
      else if (k === 'glade') {   // a unicorn's glade: soft grass in a ring of white and pink flowers
        if (d >= 5.2 && d < 7 && n < .55) { put(x, g, z, B.stem, true); put(x, g + 1, z, B.flower[n < .3 ? 4 : 3], true); }
        else if (d < 4.2) { if (kp) kp(x, z, g + 1); if (n < .08) put(x, g, z, B.flower[4], true); }
      }
      else if (k === 'hive') { if (d < 1.5) fill(g, y + 3, B.bark); if (au <= 1 && av <= 1) { for (let Y = y + 3; Y < y + 7; Y++) put(x, Y, z, Y & 1 ? B.hive : B.hive2); if (!au && !av) put(x, y + 7, z, B.hive2); if (u === 1 && !av) put(x, y + 4, z, B.hole); } }
      else if (k === 'hollow') { if (d < 2.6) { fill(g, y + 8 + (n * 3 | 0), B.bark); if (u === 2 && !av) fill(y + 3, y + 5, B.hole); } else if (d < 3.4 && n < .3) fill(g, y + 1, B.bark); }
      else if (k === 'leafpile') { if (d < 3.2) fill(Math.min(g, y), y + Math.round(2.6 * (1 - d * d / 10.2)), n < .5 ? B.aleaf[n * 6 | 0] : B.dry, true); }
      else if (k === 'shed') {
        if (au === 4 && av === 5) fill(g, y + 12, B.rail); else if (u === -4 && av < 5) fill(g, y + 11, B.plank);
        if (au <= 5 && av <= 6) put(x, y + 12 + (u > 1 ? 1 : 0), z, B.roof);
        if (u >= -3 && u <= -2 && av <= 3) fill(g, y + 2 + (n < .5 ? 1 : 0), B.hay); else if (u === 2 && av <= 2) fill(g, y + 1, B.plank);
      }
      else if (k === 'coop') {
        if (au <= 3 && av <= 3) { if (au === 3 && av === 3) fill(g, y + 2, B.rail); fill(y + 2, y + 7, B.plank); if (u === 3 && !av) fill(y + 2, y + 4, B.hole); }
        if (au <= 4 && av <= 4) fill(y + 7, y + 8 + Math.min(3, 4 - au), B.roof);
        if (!av && (u === 4 || u === 5)) put(x, y + 5 - u, z, B.plank);
      }
      else if (k === 'snag') { if (!dx && !dz) fill(g, top, B.dead); else if (!av && (u === 1 || u === 2)) put(x, y + 5, z, B.dead); else if (!au && v === -1) put(x, y + 8, z, B.dead); nest(2.7, top); }
      else if (k === 'eyrie') { if (d < 4.6) fill(g, y + Math.round((top - y) * Math.min(1, (4.6 - d) / 2.4)), n < .5 ? B.rock : B.stone); nest(3.7, top); }
      else if (k === 'rocknest') { mound(4.2, 3, n < .5 ? B.rock : B.stone); nest(2.5, top); }
      else if (k === 'reednest') { if (d >= 1.4 && d < 2.7) put(x, g, z, B.hay); else if (d < 1 && g >= WL) put(x, g, z, B.dot); else if (d >= 3.5 && d < 7.5 && n < .16) reed(); }
      else if (k === 'reeds') { if (d < 7.5 && n < .2) reed(); }
      else if (k === 'sandnest') { if (d >= 1.6 && d < 3) put(x, g, z, B.sand); else if (d < 1.6 && n < .6) put(x, g, z, B.dot); }
      else if (k === 'crabs') { if (d < 6 && g >= WL) { if (n < .045) put(x, g - 1, z, B.hole); else if (n < .1) put(x, g, z, B.sand); } }
      else if (k === 'rookery') { for (let i = 0; i < 5; i++) { const dd = i < 4 ? Math.hypot(dx - Math.round(Math.cos(i * 1.6 + 1) * 5), dz - Math.round(Math.sin(i * 1.6 + 1) * 5)) : d; if (dd >= 1 && dd < 2.3) put(x, g, z, B.stone); else if (dd < 1) put(x, g, z, B.dot); } }
      else if (k === 'bed') { if (dx * dx + dz * dz * 1.6 < 22 && n < .55) put(x, g, z, B.dry, true); }
      else if (k === 'oasis') {   // camels by a spring in the desert: a level hollow, a pool, green grass round it, palms (below)
        const rr = 7.5 + n * 1.2; if (d >= rr) continue;
        if (g > y) fill(y, g, 0); else if (g < y) fill(g, y, B.bg[l.b]);
        if (d < 2.6) { put(x, y - 1, z, this.wid(false, 3)); put(x, y - 2, z, this.wid(false, 3)); if (kp) kp(x, z, y + 1); }   // nothing wild grows on the water
        else if (d < 3.8) { put(x, y - 1, z, this.wid(false, 1)); if (kp) kp(x, z, y + 1); }
        else if (d < 5.6 + n) { put(x, y - 1, z, B.bg[0]); if (n < .3) put(x, y, z, B.tuft, true); else if (n > .93) { put(x, y, z, B.reed); put(x, y + 1, z, B.reed); } }
      }
    }
    // the palms of an oasis: curved trunks and a fan of leaves (the shape of the beach palm, see trees)
    if (k === 'oasis') for (let i = 0; i < 2 + (sd & 1); i++) {
      const a = (sd >>> 4 & 255) / 40.7 + i * 2.3, X0p = Math.round(l.x + Math.cos(a) * 4.6), Z0p = Math.round(l.z + Math.sin(a) * 4.6), hh = 11 + (sd >>> (8 + i * 2) & 3) * 2, lean = .25;
      if (X0p < X0 - 8 || X0p > X1 + 8 || Z0p < Z0 - 8 || Z0p > Z1 + 8) continue;
      let X = X0p, Z = Z0p;
      for (let Y = 0; Y <= hh; Y++) { X = Math.round(X0p + Math.cos(a) * lean * Y * Y / hh); Z = Math.round(Z0p + Math.sin(a) * lean * Y * Y / hh); if (X >= X0 && X <= X1 && Z >= Z0 && Z <= Z1) put(X, y + Y, Z, B.pbark); }
      for (let j = 0; j < 7; j++) { const b = j / 7 * TAU + a, L = 5 + (j & 1) * 2; for (let q = 1; q <= L; q++) { const yy = y + hh + 1 - Math.round(q * q * .1), px = X + Math.round(Math.cos(b) * q), pz = Z + Math.round(Math.sin(b) * q); if (px >= X0 && px <= X1 && pz >= Z0 && pz <= Z1) put(px, yy, pz, B.tleaf[j & 1], true); } }
      if (X >= X0 && X <= X1 && Z >= Z0 && Z <= Z1) put(X, y + hh + 1, Z, B.tleaf[0], true);
    }
  }
  // ---- landscape props (Terr.props) ----
  propDraw(p, X0, Z0, X1, Z1, put, gh) {
    const B = this.B, R = 8, y = p.y, k = p.kind, sd = p.seed, dc = [1, 0, -1, 0][p.d], ds = [0, 1, 0, -1][p.d], b = p.b, pr = p.r;
    const leaf = b === 4 ? B.aleaf[sd & 1] : b === 5 ? B.pleaf : b === 3 ? B.tleaf[1] : B.leaf[1];
    for (let z = Math.max(Z0, p.z - R); z <= Math.min(Z1, p.z + R); z++) for (let x = Math.max(X0, p.x - R); x <= Math.min(X1, p.x + R); x++) {
      const dx = x - p.x, dz = z - p.z, u = dx * dc + dz * ds, v = dz * dc - dx * ds, d = Math.hypot(dx, dz), g = gh(x, z), n = hash2(x, z, sd);
      const fill = (y0, y1, id, soft) => { for (let Y = y0; Y < y1; Y++) put(x, Y, z, id, soft); };
      const blob = (r, cy, ry, id, cap) => { const q = 1 - d * d / (r * r); if (q <= 0) return; const hh = Math.sqrt(q) * ry, t = Math.round(cy + hh); fill(Math.min(g, Math.round(cy - hh)), t, id); if (cap && n < .5) put(x, t, z, cap, true); else if (cap === B.snow) put(x, t - 1, z, cap); };
      if (k === 'log' || k === 'driftwood') {
        const L = 4 + Math.floor(pr * 4), th = k === 'log' ? 2 : 1, id = k === 'log' ? B.bark : B.dead;
        if (Math.abs(u) <= L && v >= 0 && v < th) { fill(Math.min(g, y), y + th, id); if (k === 'log' && n < .28) put(x, y + th, z, b === 8 ? B.cap3[1] : B.tuft, true); }
        else if (k === 'driftwood' && u === 2 && v === 1) fill(g, y + 3, id);
      }
      else if (k === 'stump') { if (d < 2) fill(g, y + 2 + (n < .4 ? 1 : 0), B.bark); else if (d < 3 && n < .25) fill(g, y + 1, B.bark); }
      else if (k === 'bush') { const q = 1 - d * d / 9; if (q > 0) { const t = y + Math.round(Math.sqrt(q) * 3.4); for (let Y = g; Y < t; Y++) put(x, Y, z, hash2(x + Y * 7, z, sd) < .09 ? (sd & 2 ? B.cap : B.flower[5]) : leaf, true); } }
      else if (k === 'boulder') { const r = 2 + pr * 2.6; blob(r, y + r * .25, r * .75, n < .5 ? B.rock : B.stone, b === 1 ? B.snow : b === 0 || b === 3 || b === 5 || b === 7 ? B.tuft : 0); }
      else if (k === 'searock') { const r = 2.5 + pr * 2.5; blob(r, WL - 1, WL - y + 1 + pr * 3, n < .5 ? B.rock : B.stone, 0); }
      else if (k === 'patch') { if (d < 5.5 && n < .2 && g >= y - 2) { put(x, g, z, B.stem, true); put(x, g + 1, z, B.flower[(sd >>> 4) % 6], true); } }
      else if (k === 'spire') { const r = 1.8 + pr * 1.4, hh = 4 + pr * 6; if (d < r) fill(g, y + Math.round(hh * (1 - d / r) + 1), b === 6 ? B.mud : B.sstone); }
      else if (k === 'ice') { for (let i = 0; i < 3; i++) { const ox = Math.round(Math.cos(i * 2.1 + pr * 6) * 2.2), oz = Math.round(Math.sin(i * 2.1 + pr * 6) * 2.2), dd = Math.max(Math.abs(dx - ox), Math.abs(dz - oz)); if (dd <= 1) fill(g, y + (dd ? 2 : 5) + (i * 2 + (pr * 8 | 0)) % 5, B.ice); } }
      else if (k === 'drift') { const q = 1 - d * d / 36; if (q > 0) fill(g, y + Math.round(q * 2.5), B.snow); }
      else if (k === 'pumpkin') { for (let i = 0; i < 3; i++) { const ox = Math.round(Math.cos(i * 2.3 + pr * 6) * 3), oz = Math.round(Math.sin(i * 2.3 + pr * 6) * 3), ex = dx - ox, ez = dz - oz; if (ex >= 0 && ex < 2 && ez >= 0 && ez < 2) { fill(g, g + 2, B.pump); if (!ex && !ez) put(x, g + 2, z, B.stem); } } }
      else if (k === 'lantern') { const m = Math.max(Math.abs(dx), Math.abs(dz)); if (!m) { fill(g, y + 4, B.stone); put(x, y + 4, z, B.glow); fill(y + 5, y + 7, B.stone); } else if (m === 1) { put(x, y + 3, z, B.stone); put(x, y + 5, z, B.stone); if (dx && dz) put(x, y + 4, z, B.stone); if (g <= y) put(x, g, z, B.stone); } }
      else if (k === 'shrooms') { for (let i = 0; i < 5; i++) { const ox = Math.round(Math.cos(i * 1.9 + pr * 6) * (2 + i % 3 * 1.5)), oz = Math.round(Math.sin(i * 1.9 + pr * 6) * (2 + i % 3 * 1.5)), m = Math.max(Math.abs(dx - ox), Math.abs(dz - oz)), hh = 1 + (i & 1); if (!m) { fill(g, g + hh, B.dot); put(x, g + hh, z, B.gcap); } else if (m === 1 && i % 3 === 0) put(x, g + hh, z, B.gcap, true); } }
      else if (k === 'bones') { if (v === 0 && Math.abs(u) <= 3) put(x, g, z, B.bone, true); else if ((u === -2 || u === 0 || u === 2) && Math.abs(v) <= 2) { put(x, g, z, B.bone, true); if (Math.abs(v) === 2) put(x, g + 1, z, B.bone, true); if (Math.abs(v) === 1) put(x, g + 2, z, B.bone, true); } }
    }
  }

  // ---- column generation ----
  gen(cx, cz) {
    const T = this.T, B = this.B, X0 = cx * 16, Z0 = cz * 16, lot = this.lot; Farm.geo(T);   // (the way of the machines over the fields of this world's version)
    const col = { cx, cz, key: ckey(cx, cz), ch: new Array(LNCY), occ: null, mod: 0, mesh: null, todo: 0, ready: false, fT: Farm.T };
    let hmin = 1e9, hmax = -1e9, wet = false, pmax = 0, wmax = 0, vol = null, lq0 = 9, lq1 = 0, nrb = 0, ntn = 0;
    T.colBegin(X0 - 1, Z0 - 1, X0 + 16, Z0 + 16);
    try {
      for (let k = 0; k < 18; k++) for (let i = 0; i < 18; i++) {
        const q = k * 18 + i, hv = T.at(X0 + i - 1, Z0 + k - 1), h = Math.floor(hv);
        _hs[q] = h; _hf[q] = hv; _mf[q * 2] = T.m; _mf[q * 2 + 1] = T.f; _fl[q] = T.flat > .999 ? 1 : 0; _pl[q] = T.pool; _wl[q] = WL; _rk[q] = T.rk; _bi[q] = T.b; _sd[q] = T.sand; _se[q] = T.sea;
        _lf[q] = T.lf; _fq[q] = T.lq; _rd[q] = T.rd; _rl[q] = T.rdl; _rt[q] = T.rdt; _rm[q] = T.rd && T.rdr && T.gw >= SPB_GW ? Roads.px(T.rdr, T.rdt) : 0; _rb[q] = T.rdb; _dk[q] = T.dk; _rg[q] = T.rdg;
        _rrl[q] = T.rrl; _rr[q] = T.rd === 7 ? T.rdr : T.rrl < 50 ? T.rrr : null; _rtn[q] = T.rtn; if (T.rtn) { _rtl[q] = T.rtl; _rtt[q] = T.rtt; _rtr[q] = T.rtr; } if (T.rdb || T.dk) nrb++;
        _tn[q] = T.tn; if (T.tn) { _tnl[q] = T.tnl; _tnt[q] = T.tnt; _tnc[q] = T.tnc; _tnr[q] = T.tnr; ntn++; }
        if (T.lq > .01) { vol = T.vq; if (T.lq < lq0) lq0 = T.lq; if (T.lq > lq1) lq1 = T.lq; }
        if (i > 0 && i < 17 && k > 0 && k < 17) { if (h < hmin) hmin = h; if (h > hmax) hmax = h; if (h < WL) { wet = true; if (WL > wmax) wmax = WL; } if (T.pool > pmax) pmax = T.pool; }
      }
    } finally { T.colEnd(); }
    const snow = new Uint8Array(256);   // a layer of snow on the roads of a snowy land (cleared by a snowplough, 79_till.js)
    let top = Math.max(hmax + 1, wmax, pmax); const reach = vol ? Volc.reach(vol) : 1; if (vol) { col.vq = vol; col.lq0 = lq0; col.lq1 = lq1; }   // lava flows of a volcano cross the column: how far down they run now
    // the surface of every cell of the column
    const surf = new Uint16Array(256), under = new Uint16Array(256), lk = T.link, lkx = lk && X0 + 15 >= lk.x - lk.w && X0 < lk.x + lk.w && Z0 <= ROAD.z0 && Z0 + 15 >= lk.z1;   // the road to town crosses this column
    // the trails of the woods and meadows that cross the column (33_species.js Wood): trodden earth, nothing wild on it or low over it
    const trl = T.gw >= WOOD_GW ? Wood.near(T, X0, Z0, X0 + 15, Z0 + 15, 3, []) : null, tw = trl && trl.length ? WOOD.tw : 0;
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const q = (k + 1) * 18 + i + 1, h = _hs[q], x = X0 + i, z = Z0 + k; WL = _wl[q];
      const sl = Math.max(Math.abs(h - _hs[q - 1]), Math.abs(h - _hs[q + 1]), Math.abs(h - _hs[q - 18]), Math.abs(h - _hs[q + 18]));
      let s, u, rk, rd = 1, tr = 0; _rc[k * 16 + i] = 0;
      const rs = _fl[q] ? T.road(x, z) : 0;   // the street: asphalt, sidewalks, markings or the bare earth of a track
      if (_fl[q] && z >= ROAD.side0 && z <= ROAD.side1 && lkx && z < ROAD.z0 && x >= lk.x - lk.w && x < lk.x + lk.w) { u = B.stone; s = B.asph; }   // the junction with the road to town
      else if (rs === 1 && lkx && z >= ROAD.z0 && z <= ROAD.z1 && (z > ROAD.c + .5 ? x === lk.x - lk.w - 3 || x === lk.x - lk.w - 4 : z < ROAD.c - .5 && (x === lk.x + lk.w + 3 || x === lk.x + lk.w + 4))) { u = B.stone; s = B.line; }   // stop lines at the traffic lights
      else if (rs) { s = rs === 1 ? B.asph : rs === 2 ? B.walk : rs === 3 ? B.curb : rs === 4 ? B.line : B.dirt; u = rs === 5 ? B.dirt : B.stone; }
      else if (lkx && z < ROAD.side0 && z >= lk.z1 && x >= lk.x - lk.w && x < lk.x + lk.w) {   // the road to town: a dashed centre line and solid edge lines
        const d = x - lk.x; u = B.stone; _rc[k * 16 + i] = 1; s = (d === 0 || d === -1) && ((z % 20) + 20) % 20 < 10 && z < ROAD.side0 - 24 || d === lk.w - 2 || d === 1 - lk.w || d < -1 && d > 1 - lk.w && (z === ROAD.side0 - 21 || z === ROAD.side0 - 22) ? B.line : B.asph;
      } else if (_rd[q] === 7 && _rg[q]) {   // a railway (35_track.js): ballast, sleepers, the platform of a station
        const P = Rail.pal(this); rk = Rail.surf(_rr[q], _rl[q], _rt[q], x, z); s = rk === 1 ? P.slp : rk === 2 ? P.plat : rk === 3 ? P.edge : rk === 4 ? P.bal2 : P.bal; u = B.stone; rd = 0;
      } else if (_rd[q] && _rg[q] && (rk = Roads.surf(_rd[q], _rl[q], _rt[q], x, z, _rm[q])) < 4) {   // the road network (35_roads.js)
        s = rk === 0 ? B.asph : rk === 1 ? B.line : rk === 2 ? B.curb : B.dirt; u = rk === 3 ? B.dirt : B.stone; if (_rd[q] !== 5) _rc[k * 16 + i] = 1;
        if (Math.abs(Math.abs(_rrl[q]) - RL_RAIL) < .5) s = Rail.pal(this).rail;   // a level crossing: the rails lie flush in the road
      } else { rd = 0; const lf = _lf[q]; if (lf === 1 && sl >= 3 && !_rk[q] && !_fl[q]) _rk[q] = 1; this._nc = _fl[q] || _pl[q]; s = this.surf(x, z, h, sl, _bi[q], _mf[q * 2], _mf[q * 2 + 1], _rk[q], _sd[q], 0, lf, lf === 4 && _fq[q] <= reach); u = this._u; if (rk === 4 && T.gw >= SPD_GW) { _rc[k * 16 + i] = 1; rd = 1; }
        if (tw && !rd && this.trod(s) && Wood.dist(trl, x + .5, z + .5) < tw + hash2(x, z, 78) * .8) { tr = 1; s = this.trail(); } }   // the grass between the ruts of a track is part of the road since SPD_GW: a ramp, and under the same cell of snow as the ruts in winter (no stairs up the middle of a track)
      if (rd && _bi[q] === 1 && !_pl[q] && _hs[q] >= WL) snow[k * 16 + i] = 1;
      surf[k * 16 + i] = s; under[k * 16 + i] = u; _kp[k * 16 + i] = s === B.asph || s === B.line || rs || _rd[q] || _rb[q] ? Math.max(h, _rb[q]) + (_rd[q] === 5 && !_rb[q] ? 14 : KEEP) : tr ? h + 14 : 0;   // nothing wild on a road or over it up to the height of a bus
    }
    // the top cell of a road that climbs is cut to its slope (10_shape.js): the corners from the heights of the land around it
    // (the cell of the lowest corner, which may be a cell lower or higher than the floor of its own height); where the road is level all round
    // the cell (the street, a town pad, the flat ends of the road to town; even when that level is not a whole cell) it stays as it was
    // nothing wild stands in the water of a waterfall (worlds since FALL_GW): a boulder or a trunk in the channel on the ledge left it
    // dry behind itself, the water is laid only into empty space (tools/falls.test.mjs)
    if (T.gw >= FALL_GW) { const wf = T.fallNear(X0 + 8, Z0 + 8);   // (LSY: nothing wild at any height, and the cave behind the fall still goes in under the channel)
      if (wf && X0 + 15 >= wf.x - 5 && X0 <= wf.x + 5) for (let z = Math.max(Z0, wf.z - 2); z <= Math.min(Z0 + 15, wf.z + FALL_D - 1); z++) for (let x = Math.max(X0, wf.x - 5); x <= Math.min(X0 + 15, wf.x + 5); x++) _kp[(z - Z0) << 4 | (x - X0)] = LSY; }
    _sc.fill(0); _ss.fill(0); const sram = T.gw >= SHSNOW_GW;
    for (let o = 0; o < 256; o++) {
      // (a road under snow kept whole cells before SHSNOW_GW: its snow was a whole cell too, and a winter world had no ramps. Since then
      // the snow on a ramp is a shaped block of snow one cell over the road, with the ramp's corners: its top is the road's top a cell higher,
      // as the whole snow cell is over a level road. The road under it is a whole cell, so the snow lies on something solid (no shaped block
      // on a shaped block: a wheel, a walker and Town.ground stand on the snow); the snowplough that pushes it off cuts the road to the ramp, 79_till.js)
      const q = ((o >> 4) + 1) * 18 + (o & 15) + 1; if (!_rc[o] || snow[o] && !sram) continue;
      let lo = _hf[q], hi = lo; for (const j of [-19, -18, -17, -1, 1, 17, 18, 19]) { const v = _hf[q + j]; if (v < lo) lo = v; else if (v > hi) hi = v; } if (hi - lo < .03) continue;   // level here (a town pad, the flat ends of the road to town)
      // a corner more than half a cell off this one is another level (the bank under a bridge, the land under the edge of a deck, a cliff
      // beside the road; a road climbs a quarter of a cell at most, a third along a diagonal): no slope that way
      const hc = _shc, h0 = _hf[q]; hc[19] = h0; for (const [j, k] of [[1, 20], [18, 37], [19, 38]]) hc[k] = Math.abs(_hf[q + j] - h0) > .5 ? h0 : _hf[q + j];
      const c = Shape.fit(hc, 19), y = Shape.y; _hs[q] = y; if (y < hmin) hmin = y; if (y + 1 > top) top = y + 1;
      if (c) { _sc[o] = Shape.id(this, surf[o], c); if (snow && snow[o]) { _sc[o] = surf[o]; _ss[o] = Shape.id(this, B.snow, c); if (y + 2 > top) top = y + 2; } }
    }
    for (let cy = 0; cy < LNCY; cy++) {
      const y0 = cy * 16;
      if (y0 + 16 <= hmin - 6) { col.ch[cy] = B.stone; continue; }   // below the lowest ground of the column and its neighbours nothing is ever seen
      if (y0 >= top) { col.ch[cy] = 0; continue; }
      const a = col.ch[cy] = new Uint16Array(4096);
      for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
        const q = (k + 1) * 18 + i + 1, h = _hs[q], wl = Math.max(_pl[q], _wl[q]), s = surf[k * 16 + i], u = under[k * 16 + i], o = k << 4 | i, bi = _bi[q];
        const deep = u === B.rock ? B.rock : B.stone, wat = bi === 7 ? B.swater : _pl[q] ? B.water : this.wid(_se[q], wl - h), ice = frozen(bi, _pl[q]) ? wl - 1 : -1;
        if (_rk[q]) {   // rock shows its layers: bands a few cells thick that dip and rise along the face
          const x = X0 + i, z = Z0 + k, off = 64 + Math.floor(vnoise(x / 37, z / 37, this.seed + 91) * 14 + hash2(x, z, 9) * 1.3), S = _lf[q] === 1 ? this.rfx().red : B.strata;
          for (let ly = 0; ly < 16; ly++) { const y = y0 + ly; a[ly << 8 | o] = y < h - 1 ? S[((y + off) / 3 | 0) % 12] : y < h ? s : y < wl ? (y === ice ? B.ice : wat) : 0; }
        } else
        for (let ly = 0; ly < 16; ly++) { const y = y0 + ly; a[ly << 8 | o] = y < h - 6 ? deep : y < h - 1 ? u : y < h ? s : y === h && _sc[o] ? _sc[o] : y < wl ? (y === ice ? B.ice : wat) : 0; }
        if (snow[o]) { const sy = _ss[o] ? h + 1 : h; if (sy >= y0 && sy < y0 + 16) a[(sy - y0) << 8 | o] = _ss[o] || B.snow; }
      }
    }
    // --- caves: the spheres of every tunnel that reaches the column are cut out of the ground (flat-floored: the lower part of a sphere stays);
    // below the water level of the column they fill with water. Then what grows and glows inside: stalagmites, stalactites, glowing mushrooms, crystals ---
    // (since BIO_GW glowing moss grows on the walls: a wall of this column may face a hollow of the next one, so the caves are asked two
    // cells wider and what they cut out of the ring of cells right outside the column is noted: ring = [cell inside, from, to, …])
    const ring = T.gw >= BIO_GW ? [] : null, cvs = ring ? T.caves(X0 - 2, Z0 - 2, X0 + 17, Z0 + 17, []) : T.caves(X0, Z0, X0 + 15, Z0 + 15, []);
    if (cvs.length) {
      const R = this.rfx(), wtr = B.lake[2], tr = this.transp; let c0 = LSY, c1 = 0, hot = 0;
      for (const c of cvs) { const n = c.n; if (c.hot) hot = 1;
        for (let j = 0; j < n.length; j += 4) { const x = n[j], y = n[j + 1], z = n[j + 2], r = n[j + 3], cy = c.cy ? c.cy[j >> 2] : 0, fy = cy ? y : y - r * .55,   // cy: an upright hollow from y up to cy instead of a sphere (31_terrforms.js Terr.rockCave)
          bs = c.b ? c.b[j >> 2] : 0, br2 = bs * r * bs * r;   // bs: a pool below the floor (31_terrkarst.js)
          if (ring) { const e = r * 1.14 + 1.5; if (!(x + e < X0 || x - e > X0 + 16 || z + e < Z0 || z - e > Z0 + 16)) for (let s = 0; s < 4; s++) for (let k = 0; k < 16; k++) {
            const X = s === 0 ? X0 - 1 : s === 1 ? X0 + 16 : X0 + k, Z = s === 2 ? Z0 - 1 : s === 3 ? Z0 + 16 : Z0 + k, ax = X + .5 - x, az = Z + .5 - z; if (ax * ax + az * az >= r * r * 1.3) continue;
            const q = (Z - Z0 + 1) * 18 + X - X0 + 1, kept = _fl[q] || _pl[q] || _lf[q] === 4; if (kept && !c.karst) continue;
            const rr = c.rock ? r : r * (.86 + .28 * hash2(X, Z, c.sd + (j >> 2))), v = rr * rr - ax * ax - az * az; if (v <= 0) continue;
            const dy = cy ? cy - y : Math.sqrt(v), h = _hs[q]; if (kept && Math.min(h - 1, Math.floor(y + dy)) > h - 7) continue; let wl = _wl[q], fl = fy;
            if (bs && rr * rr - v < br2) { fl = fy - (bs > .5 ? 4 : 2) * (1 - (rr * rr - v) / br2); wl = Math.max(wl, Math.ceil(fy) - 1); }
            const ya = Math.max(2, wl, Math.ceil(Math.max(fl, y - dy))), yb = Math.min(h - 3, Math.floor(y + dy));   // (as the hollows of the column itself are cut below: dry, clear of the surface)
            if (yb >= ya && !c.rock) ring.push(s === 0 ? k << 4 : s === 1 ? k << 4 | 15 : s === 2 ? k : 240 | k, ya, yb);
          } }
          if (x + r + 1 < X0 || x - r > X0 + 16 || z + r + 1 < Z0 || z - r > Z0 + 16) continue;
          for (let Z = Math.max(Z0, Math.floor(z - r - 1)); Z <= Math.min(Z0 + 15, Math.ceil(z + r)); Z++) for (let X = Math.max(X0, Math.floor(x - r - 1)); X <= Math.min(X0 + 15, Math.ceil(x + r)); X++) {
            const q = (Z - Z0 + 1) * 18 + X - X0 + 1, o = (Z - Z0) << 4 | (X - X0), kept = _fl[q] || _pl[q] || _lf[q] === 4 || (_kp[o] && _kp[o] < LSY); if (kept && !c.karst) continue;
            const rr = c.rock ? r : r * (.86 + .28 * hash2(X, Z, c.sd + (j >> 2))), v = rr * rr - (X + .5 - x) * (X + .5 - x) - (Z + .5 - z) * (Z + .5 - z); if (v <= 0) continue;
            const dy = cy ? cy - y : Math.sqrt(v), h = _hs[q], yb = Math.min(h - 1, Math.floor(y + dy)); let wl = _wl[q], fl = fy;
            if (kept && yb > h - 7) continue;   // a deep system passes under what is built or kept, with rock between; it never opens into it
            if (bs && rr * rr - v < br2) { fl = fy - (bs > .5 ? 4 : 2) * (1 - (rr * rr - v) / br2); wl = Math.max(wl, Math.ceil(fy) - 1); }   // the water stands a cell below the floor around it
            const ya = Math.max(1, Math.ceil(Math.max(fl, y - dy)));
            for (let Y = ya; Y <= yb; Y++) { const ch = col.ch[Y >> 4]; if (ch === 0) continue; const a = typeof ch === 'number' ? this.arr(col, Y >> 4) : ch, i = (Y & 15) << 8 | o, id = a[i]; if (!id || tr[id] === 2) continue; a[i] = Y < wl ? wtr : 0; }
            if (yb >= ya) { if (!c.rock) { if (ya < c0) c0 = ya; if (yb > c1) c1 = yb; } if (yb >= h - 2) _kp[o] = LSY; }   // (c.rock: a cut in the open air, the window of an arch or the neck of a hoodoo: nothing of the dark grows in it)   // an opening to the sky: nothing wild grows over it
          }
        }
      }
      // the stairs of the sloping passages of a deep system: a tread of rock wherever another passage took the floor away (31_terrkarst.js)
      let trd = null;
      for (const c of cvs) if (c.f && c.f.length && c.x1 >= X0 && c.x0 <= X0 + 16 && c.z1 >= Z0 && c.z0 <= Z0 + 16) { const f = c.f;
        for (let j = 0; j < f.length; j += 3) { const x = f[j], z = f[j + 2]; if (x + 4 < X0 || x - 4 > X0 + 16 || z + 4 < Z0 || z - 4 > Z0 + 16) continue; const yf = Math.ceil(f[j + 1]);
          for (let Z = Math.max(Z0, Math.floor(z - 3.5)); Z <= Math.min(Z0 + 15, Math.ceil(z + 3.5)); Z++) for (let X = Math.max(X0, Math.floor(x - 3.5)); X <= Math.min(X0 + 15, Math.ceil(x + 3.5)); X++) {
            if ((X + .5 - x) * (X + .5 - x) + (Z + .5 - z) * (Z + .5 - z) > 12.3) continue; const o = (Z - Z0) << 4 | (X - X0);
            const q = (Z - Z0 + 1) * 18 + X - X0 + 1, top = _hs[q] - (_fl[q] || _pl[q] || (_kp[o] && _kp[o] < LSY) ? 8 : 2);
            for (let Y = yf - 2; Y < yf + 13 && Y < top; Y++) { if (Y < 1) continue; const a = this.arr(col, Y >> 4), i = (Y & 15) << 8 | o, id = a[i]; if (Y < yf) { if (!id || tr[id] === 2) a[i] = B.rock; } else if (id && tr[id] !== 2) a[i] = 0; }   // the tread, and room to stand on it
            (trd || (trd = new Set())).add(yf << 8 | o);
          }
        }
      }
      const at = (o, Y) => { const ch = col.ch[Y >> 4]; return typeof ch === 'number' ? ch : ch[(Y & 15) << 8 | o]; }, wr = (o, Y, id) => { this.arr(col, Y >> 4)[(Y & 15) << 8 | o] = id; };
      // Glowing moss (since BIO_GW): the rock and earth that face a hollow carry it in zones a couple of dozen cells across (more of them
      // under a night garden, Terr.glow), in cushions of two cells, one colour to a part of the cave; thinner on the floor, none in a lava tube
      // and none in the skin of the land (three cells).
      // A pure rule of the cell and of what the caves cut out next to it, so the columns agree along their borders.
      const gm = ring && !hot ? this.gfx().moss : null, pm = this.pm, sdm = this.seed + 783, gz = gm ? T.glow(X0 + 8, Z0 + 8) * .22 : 0;
      const moss = (o, Y, k) => {
        const id = at(o, Y); if (!id || Y > _hs[((o >> 4) + 1) * 18 + (o & 15) + 1] - 3) return; const m = pm[id]; if (m !== MAT.stone && m !== MAT.dirt) return;   // (never the skin of the land: nothing changes outside)
        const x = X0 + (o & 15), z = Z0 + (o >> 4), zn = vnoise((x + Y * .7) / 23, (z - Y * .4) / 23, sdm) + gz - .66; if (zn <= 0) return;
        if (hash2((x >> 1) + (Y >> 1) * 57, z >> 1, sdm + 1) < Math.min(.4, zn * 2.5 + .08) * k) wr(o, Y, gm[(hash2(x >> 6, z >> 6, sdm + 2) * 4) | 0]);
      };
      if (c1 >= c0) for (let o = 0; o < 256; o++) { const q = ((o >> 4) + 1) * 18 + (o & 15) + 1, h = _hs[q], x = X0 + (o & 15), z = Z0 + (o >> 4);
        for (let Y = Math.max(2, c0); Y <= Math.min(c1, h - 3); Y++) {
          if (at(o, Y) || (trd && trd.has(Y << 8 | o))) continue; const dn = at(o, Y - 1), up = at(o, Y + 1), r = hash2(x + Y * 57, z, this.seed + 601);   // (nothing grows on the treads of a stair)
          if (dn && tr[dn] !== 2) {   // cave floor: stalagmites, glowing crystals, bioluminescent mushrooms
            if (r < .035) { wr(o, Y, B.bio[(hash2(x >> 3, z >> 3, this.seed + 602) * 8) | 0]); if (r < .015 && !up) wr(o, Y + 1, B.bio[(r * 2000) | 0]); }
            else if (r < .065) { const id = R.crys[(hash2(x >> 4, z >> 4, this.seed + 603) * 3) | 0], n = 1 + ((r * 1e4) % 3 | 0); for (let k = 0; k < n && !at(o, Y + k); k++) wr(o, Y + k, id); }
            else if (r < .12) { const n = 1 + ((r * 1e4) % 4 | 0); for (let k = 0; k < n && !at(o, Y + k); k++) wr(o, Y + k, B.stone); }
            else if (hot && r < .07) wr(o, Y - 1, R.lava);
          } else if (up && tr[up] !== 2 && r > .88) { // cave ceiling: stalactites and glowing tips
            const n = 1 + ((r * 1e4) % 4 | 0);
            for (let k = 0; k < n && !at(o, Y - k) && Y - k > c0; k++) wr(o, Y - k, k === n - 1 && r > .97 ? B.bio[6] : B.rock);
          }   // a stalactite
        }
      }
      // the moss, last: on what faces the hollows as they are now, with the stalagmites and stalactites in them
      if (gm) {
        for (let i = 0; i < ring.length; i += 3) for (let Y = ring[i + 1]; Y <= ring[i + 2]; Y++) moss(ring[i], Y, 1);
        if (c1 >= c0) for (let o = 0; o < 256; o++) for (let Y = Math.max(2, c0), e = Math.min(c1, _hs[((o >> 4) + 1) * 18 + (o & 15) + 1] - 3); Y <= e; Y++) {
          if (at(o, Y)) continue;
          moss(o, Y - 1, .4); moss(o, Y + 1, 1); if (o & 15) moss(o - 1, Y, 1); if ((o & 15) < 15) moss(o + 1, Y, 1); if (o >> 4) moss(o - 16, Y, 1); if ((o >> 4) < 15) moss(o + 16, Y, 1);
        }
      }
    }
    if (ntn) Tunnel.draw(this, col, X0, Z0, _kp);   // road tunnels through the mountains (35_tunnel.js)
    // write within the column (soft — only into empty space)
    const put = (x, y, z, id, soft) => {
      const lx = x - X0, lz = z - Z0; if (lx < 0 || lx > 15 || lz < 0 || lz > 15 || y < 0 || y >= LSY) return;
      const c = lz << 4 | lx; if (wild) { if (y < _kp[c] || y > _cl[c]) return; } else if (made && id && y + 12 > _kp[c]) _kp[c] = y + 12;
      const a = this.arr(col, y >> 4), q = (y & 15) << 8 | c; if (soft && a[q]) return; a[q] = id;
    };
    // made: what is built from here on (lamps, bridges, quays, walkways, the boathouse) keeps wild plants out of its cells;
    // wild: trees, roots, animal homes, props and small plants do not write into the kept cells (see _kp)
    let made = false, wild = false;
    const X1 = X0 + 15, Z1 = Z0 + 15;
    // --- the lot with the house (opt.hole: the start-screen preview draws the lot itself, so the world leaves a hole for it) ---
    if (this.opt.hole && X1 >= 0 && X0 < lot.sx && Z1 >= 0 && Z0 < lot.sz) {
      for (let z = Math.max(Z0, 0); z <= Math.min(Z1, lot.sz - 1); z++) for (let x = Math.max(X0, 0); x <= Math.min(X1, lot.sx - 1); x++)
        for (let y = this.ly; y < LSY; y++) put(x, y, z, 0);
    } else if (X1 >= 0 && X0 < lot.sx && Z1 >= 0 && Z0 < lot.sz) {
      const lb = lot.blk, lm = this.lotMap, ly0 = this.ly;
      for (let z = Math.max(Z0, 0); z <= Math.min(Z1, lot.sz - 1); z++) for (let x = Math.max(X0, 0); x <= Math.min(X1, lot.sx - 1); x++)
        for (let y = 0; y < lot.sy; y++) put(x, y + ly0, z, lm[lb[(y * lot.sz + z) * lot.sx + x]]);
    }
    // --- a neighbour's lot or a shop ---
    if (Z1 >= 0 && Z0 < SLOT && T.built(Math.floor(X0 / SLOT))) {
      const sl = this.slot(Math.floor(X0 / SLOT)), lw = this.slotWorld(sl), lr = lw.r, lo = lw.o, lm = sl.map, ly0 = this.ly, ax = sl.x0;
      for (let z = Math.max(Z0, 0); z <= Math.min(Z1, lw.sz - 1); z++) for (let x = Math.max(X0, ax); x <= Math.min(X1, ax + lw.sx - 1); x++) {
        const q = z * lw.sx + x - ax; let y = 0;
        for (let i = lo[q], e = lo[q + 1]; i < e; i++) for (const y1 = lr[i * 2], id = lm[lr[i * 2 + 1]]; y < y1; y++) put(x, y + ly0, z, id);
        for (; y < lw.sy; y++) put(x, y + ly0, z, 0);
      }
    }
    made = true; Settle.keep(this, X0, Z0, _kp, KEEP); Air.keep(this, X0, Z0, _kp, _cl); Port.keep(this, X0, Z0, _kp);
    if (T.gw >= MOOR_GW) { const mb = T.moor() && T.moor().box; if (mb && X1 >= mb[0] && X0 <= mb[2] && Z1 >= mb[1] && Z0 <= mb[3]) for (let z = Math.max(Z0, mb[1]); z <= Math.min(Z1, mb[3]); z++) for (let x = Math.max(X0, mb[0]); x <= Math.min(X1, mb[2]); x++) { const o = (z - Z0) << 4 | (x - X0); if (_kp[o] < WL0 + 16) _kp[o] = WL0 + 16; } }   // the mooring of the home's boat: nothing wild (a boulder, reeds) rises into it (Terr.moor)
    // --- the lava of an eruption over the land, and the stone it left (79_lava.js) ---
    // (not over what is built: the lots of the street row, roads and the houses of settlements, see _kp)
    if (col.vq || Lava.pic) Lava.draw(this, X0, Z0, put, (i, k) => (Z0 + k >= 0 && Z0 + k < SLOT) || _kp[k << 4 | i] ? -1 : _hs[(k + 1) * 18 + i + 1]);
    // --- bridges of the road network: a deck two cells thick with kerb rails, on piers every 64 cells; the water and the land below stay ---
    Rail.draw(this, X0, Z0, put, (k, i) => { const q = (k + 1) * 18 + i + 1; return _rtn[q] ? [_rtl[q], _rtt[q], _rtr[q], Math.floor(_rtn[q]), 1] : _rd[q] === 7 && _rg[q] && _rr[q] ? [_rl[q], _rt[q], _rr[q], _hs[q], 0] : null; });   // the rails, the platforms (35_track.js)
    if (nrb) Span.draw(this, X0, Z0, put);   // twelve kinds of bridges and the ramps of the interchanges (35_span.js)
    // --- the street: street lamps every 64 cells ---
    if (Z0 <= ROAD.side0 + 3 && Z1 >= ROAD.side0 + 3) for (let x = Math.ceil((X0 - 36) / 64) * 64 + 32; x <= X1 + 4; x += 64) {
      const z = ROAD.side0 + 3; if (!(T.flatAt(x, z) > .999) || T.road(x, z) !== 2 || T.joins(x, z)) continue;   // never in the mouth of a road that meets the street
      for (let y = LG; y < LG + 24; y++) put(x, y, z, B.metal);
      for (let k = 1; k <= 4; k++) put(x, LG + 23, z + k, B.metal);
      put(x, LG + 22, z + 4, B.glow); put(x, LG + 22, z + 3, B.glow);
    }
    // --- the bridge of the street over the water around an island: a deck on piles with railings ---
    if ((T.isl || T.rv) && Z1 >= ROAD.side0 - 1 && Z0 <= ROAD.side1 + 1 && (T.brg(X0) || T.brg(X1))) {
      for (let x = X0; x <= X1; x++) { if (!T.brg(x)) continue;
        for (let z = Math.max(Z0, ROAD.side0 - 1); z <= Math.min(Z1, ROAD.side1 + 1); z++) {
          const q = (z - Z0 + 1) * 18 + x - X0 + 1; if (_fl[q]) continue;
          const rail = z < ROAD.side0 || z > ROAD.side1, rs = rail ? 3 : T.road(x, z), pile = (x & 31) < 2 && (z === ROAD.side0 + 2 || z === ROAD.side0 + 3 || z === ROAD.side1 - 2 || z === ROAD.side1 - 3 || Math.abs(z - ROAD.c) < 1);
          put(x, LG - 1, z, rs === 1 ? B.asph : rs === 2 ? B.walk : rs === 4 ? B.line : B.curb); put(x, LG - 2, z, B.stone); put(x, LG - 3, z, B.stone);
          for (let y = LG; y < LG + 12; y++) put(x, y, z, 0);
          _kp[(z - Z0) << 4 | x - X0] = LG + KEEP;   // reeds from the water below do not grow through the deck
          if (rail) { put(x, LG + 3, z, B.metal); if ((x & 3) === 0) for (let y = LG; y < LG + 3; y++) put(x, y, z, B.metal); }
          if (pile) for (let y = Math.max(0, _hs[q] - 1); y < LG - 3; y++) put(x, y, z, B.stone);
        }
      }
    }
    // --- the quays of the ferry (Terr.fer): a stone face, a white line along the edge, bollards beside the berth and a post with the timetable ---
    const F = T.fer;
    if (F && Z1 >= ROAD.side0 - 3 && Z0 <= ROAD.side1 + 3) for (const [qx, d] of [[F.xi, -F.e], [F.xm, F.e]]) {   // d — the way inland
      if (qx < X0 - 3 || qx > X1 + 3) continue;
      const sign = this.bid(MAT.fabric, '#3a7fa8');
      for (let z = ROAD.side0 - 2; z <= ROAD.side1 + 2; z++) {
        for (let y = WL0 - 6; y < LG - 1; y++) put(qx, y, z, B.stone);
        put(qx, LG - 1, z, z >= ROAD.side0 && z <= ROAD.side1 ? B.line : B.stone);
        if (z === ROAD.side0 - 1 || z === ROAD.side0 || z === ROAD.side1 || z === ROAD.side1 + 1) { put(qx, LG, z, B.stone); put(qx, LG + 1, z, B.metal); }
      }
      const px = qx + d * 3, pz = ROAD.side1 - 2;
      for (let y = LG; y < LG + 10; y++) put(px, y, pz, B.metal);
      for (let y = LG + 6; y < LG + 10; y++) for (let k = -2; k <= 2; k++) put(px, y, pz + k, y === LG + 8 && k ? B.line : sign);
    }
    // --- the home bus stop (see Town): a glass shelter with a bench behind the far sidewalk, a sign post at the near kerb ---
    if (lk && X1 >= lk.hs - 8 && X0 <= lk.hs + 9 && Z0 <= ROAD.side1 && Z1 >= ROAD.side0 - 4) {
      const x = lk.hs, z = ROAD.side0 - 1, k = B.metal, g = this.bid(MAT.glass, '#bfe3f2'), sign = this.bid(MAT.fabric, '#3a7fa8'), wood = this.bid(MAT.wood, '#a47b52');
      const box = (x0, y0, z0, x1, y1, z1, id) => { for (let Y = y0; Y <= y1; Y++) for (let Z = z0; Z <= z1; Z++) for (let X = x0; X <= x1; X++) put(X, LG + Y, Z, id); };
      box(x - 6, -2, z - 2, x + 6, -1, z, B.walk); box(x - 6, 0, z - 2, x + 6, 13, z, 0);
      box(x - 5, 0, z - 1, x - 5, 11, z - 1, k); box(x + 5, 0, z - 1, x + 5, 11, z - 1, k); box(x - 4, 2, z - 1, x + 4, 10, z - 1, g); box(x - 5, 12, z - 1, x + 5, 12, z + 2, k);
      box(x - 3, 1, z, x + 3, 1, z, wood); box(x - 3, 0, z, x - 3, 0, z, k); box(x + 3, 0, z, x + 3, 0, z, k);
      for (const zz of [z + 1, ROAD.z1 + 2]) { box(x + 8, 0, zz, x + 8, 13, zz, k); box(x + 8, 11, zz, x + 9, 13, zz, sign); }
    }
    // --- boardwalk from the back gate: a footbridge over the river or a pier ---
    const wk = T.walk;
    if (wk && X1 >= wk.x - 7 && X0 <= wk.x + 7 && Z1 >= wk.z0 && Z0 <= wk.z1) {
      const hAt = (x, z) => _hs[(z - Z0 + 1) * 18 + x - X0 + 1];
      for (let z = Math.max(Z0, wk.z0); z <= Math.min(Z1, wk.z1); z++) {
        const hd = wk.head && z > wk.z1 - 9, hw = hd ? 6 : 3;
        for (let x = Math.max(X0, wk.x - hw); x <= Math.min(X1, wk.x + hw); x++) {
          const h = hAt(x, z), edge = Math.abs(x - wk.x) === hw, over = h < LG - 3;
          put(x, LG - 1, z, B.plank); for (let y = LG; y < LG + 10; y++) put(x, y, z, 0);
          if (over && edge) { if (z % 4 === 0) for (let y = LG; y < LG + 3; y++) put(x, y, z, B.rail); put(x, LG + 3, z, B.rail); if (z % 8 === 0) for (let y = Math.max(0, h); y < LG - 1; y++) put(x, y, z, B.rail); }
        }
      }
    }
    // --- the boathouse in the water (Terr.hutPlan): a hut on stilts with a porch for fishing and a covered berth for the rowing boat beside it.
    // On a cliff a stair runs down from the lookout deck to a low walkway; on a river beside the lot a walkway leads from the bank.
    // It is laid out in its own frame (u across the walkway, w along it to the water; see Terr.hutW). ---
    const hp = T.hutPlan();
    if (hp) {
      const R = hp.rot, hb = T.hutBox(), bx0 = Math.max(X0, hb[0]), bx1 = Math.min(X1, hb[2]), bz0 = Math.max(Z0, hb[1]), bz1 = Math.min(Z1, hb[3]);
      const fy = hp.fy, wood = this.bid(MAT.wood, '#7a5a3a'), wood2 = this.bid(MAT.wood, '#8a6a48'), rf = this.bid(MAT.roof, '#4a5a52'), gl = this.bid(MAT.glass, '#bfe3f2'), hx = hp.hx, hz = hp.hz, way = hp.cliff || hp.way, ber = !hp.cliff;
      for (let z = bz0; z <= bz1; z++) for (let x = bx0; x <= bx1; x++) {
        const u = R ? hp.x + z - R.oz : x, w = R ? (x - R.ox) * R.e : z;
        const h = _hs[(z - Z0 + 1) * 18 + x - X0 + 1], ax = Math.abs(u - hp.x), dx = u - hx, dz = w - hz;
        if (way && ax <= 3 && w >= hp.s0 && w <= hp.w1) {   // the stair, then the walkway
          const y = hp.way ? fy : Math.max(fy, LG - 1 - (w - hp.s0)), door = u === hp.x + 3 && dz >= 4 && dz <= 6;
          if (h <= y) { put(x, y, z, B.plank); for (let Y = y + 1; Y < y + 11; Y++) put(x, Y, z, 0);
            if (ax === 3 && !door) { if (w % 4 === 0) for (let Y = y + 1; Y < y + 4; Y++) put(x, Y, z, B.rail); put(x, y + 4, z, B.rail); if (w % 8 === 0) for (let Y = Math.max(0, h); Y < y; Y++) put(x, Y, z, B.rail); } }
        }
        if (!way && u === hp.x + 3 && dz >= 4 && dz <= 6) for (let Y = LG; Y < LG + 8; Y++) put(x, Y, z, 0);   // a gap in the rail of the pier at the door
        if (dx >= 0 && dx <= 12 && dz >= 0 && dz <= 10) {   // the hut: plank floor, log walls, a gable roof, a door to the boardwalk, windows to the water
          const wall = dx === 0 || dx === 12 || dz === 0 || dz === 10, corner = (dx === 0 || dx === 12) && (dz === 0 || dz === 10);
          put(x, fy, z, B.plank); if (corner || (dx === 6 && (dz === 0 || dz === 10))) for (let Y = Math.max(0, h); Y < fy; Y++) put(x, Y, z, B.rail);
          for (let Y = fy + 1; Y <= fy + 8; Y++) {
            let id = 0;
            if (wall) { id = corner ? wood : (Y - fy) & 1 ? wood : wood2;
              if (dx === 0 && dz >= 4 && dz <= 6 && Y <= fy + 7) id = 0;                                   // the door
              else if (dz === 10 && dx >= 2 && dx <= 4 && Y <= fy + 7) id = 0;                              // the door to the porch
              else if (Y >= fy + 4 && Y <= fy + 6 && ((dz === 10 && dx >= 7 && dx <= 10) || (dx === 12 && dz >= 3 && dz <= 7))) id = gl; }   // windows
            put(x, Y, z, id);
          }
          if (!wall) { if (dx >= 9 && dz <= 2) { put(x, fy + 1, z, wood2); put(x, fy + 2, z, wood2); if (dx === 10 && dz === 1) put(x, fy + 3, z, wood); }   // a barrel in the corner
            else if (dz === 9 && dx >= 6 && dx <= 11) put(x, fy + 2, z, B.plank); }                                                                     // a bench under the window
        }
        if (dx >= -1 && dx <= 13 && dz >= -1 && dz <= 11) { const r = Math.min(dx + 1, 13 - dx), y = fy + 9 + Math.min(r, 7) * .7 | 0; put(x, y, z, rf); if (dz === 0 || dz === 10) for (let Y = fy + 9; Y < y; Y++) put(x, Y, z, wood2); }
        if (dx >= 0 && dx <= 12 && dz >= 11 && dz <= 14) {   // the porch over the water with fishing rods
          put(x, fy, z, B.plank); const e = dz === 14 || dx === 0 || (dx === 12 && !ber);
          if (e) { put(x, fy + 3, z, B.rail); if ((dx & 3) === 0 || dz === 14 && dx === 12) { for (let Y = fy + 1; Y < fy + 3; Y++) put(x, Y, z, B.rail); for (let Y = Math.max(0, h); Y < fy; Y++) put(x, Y, z, B.rail); } }
          if (dz === 14 && (dx === 3 || dx === 9)) for (let Y = fy + 4; Y < fy + 9; Y++) put(x, Y, z, B.twig);
        }
        if (ber && dx >= 13 && dx <= 26 && dz >= -2 && dz <= 16) {   // the covered berth: a catwalk along the wall, posts in the water, a lean-to roof, a mooring post and a life ring
          if (dx <= 14 && dz >= 0 && dz <= 14) { put(x, fy, z, B.plank); if (dx === 14 && (dz & 7) === 0) for (let Y = Math.max(0, h); Y < fy; Y++) put(x, Y, z, B.rail); }
          if (dx === 25 && (dz === 0 || dz === 7 || dz === 14)) for (let Y = Math.max(0, h); Y <= fy + 5; Y++) put(x, Y, z, wood);
          if (dx >= 14) put(x, fy + 8 - ((dx - 13) >> 2), z, rf);
          if (dx === 13 && dz === 5) { put(x, fy + 5, z, B.glow); }   // a lamp under the eave
        }
      }
    }
    if (T.gw >= STAIR_GW && T.cliff) { const g2 = (x, z) => _hs[(z - Z0 + 1) * 18 + x - X0 + 1], kp = (x, z, y) => { const o = (z - Z0) << 4 | (x - X0); if (_kp[o] < y) _kp[o] = y; }; for (const s of T.stairs(X0, Z0, X1, Z1, [])) StairGen.draw(this, s, X0, Z0, X1, Z1, put, g2, kp); }   // the way down the cliff (35_stair.js)
    { const g2 = (x, z) => { const q = (z - Z0 + 1) * 18 + x - X0 + 1; WL = _wl[q]; return _hs[q]; }; const kp = (x, z, y) => { const o = (z - Z0) << 4 | (x - X0); if (_kp[o] < y) _kp[o] = y; }; for (const r of T.rents(X0, Z0, X1, Z1, [])) RentGen.draw(this, r, X0, Z0, X1, Z1, put, g2, kp);   // kayaks for rent: the jetty and the kiosk (35_rent.js)
      if (T.gw >= SKI_GW) for (const r of T.lifts(X0, Z0, X1, Z1, [])) SkiGen.draw(this, r, X0, Z0, X1, Z1, put, g2, kp);   // the chairlifts of snowy slopes: stations, towers, cable (35_ski.js)
      if (T.gw >= MILL_GW) for (const r of T.mills(X0, Z0, X1, Z1, [])) MillGen.draw(this, r, X0, Z0, X1, Z1, put, g2, kp); }   // windmills and wind turbines: what stands still (35_mill.js)
    made = false; wild = true;
    this.trees(X0, Z0, X1, Z1, put);
    // --- homes of wild animals and landscape props ---
    const gh = (x, z) => { const q = (z - Z0 + 1) * 18 + x - X0 + 1; WL = _wl[q]; return _hs[q]; };   // also switches to the water level of that cell
    for (const p of T.props(X0, Z0, X1, Z1, [])) this.propDraw(p, X0, Z0, X1, Z1, put, gh);
    const kp = (x, z, y) => { const o = (z - Z0) << 4 | (x - X0); if (_kp[o] < y) _kp[o] = y; };
    for (const l of T.lairs(X0, Z0, X1, Z1, [])) this.lairDraw(l, X0, Z0, X1, Z1, put, gh, kp);
    for (const q of T.pens(X0, Z0, X1, Z1, [])) Pen.draw(this, q, X0, Z0, X1, Z1, put, gh, kp);   // folds, paddocks, corrals and sties (79_pen.js, worlds since GENV.gw PEN_GW)
    for (const o of Odds.over(T, X0, Z0, X1, Z1, [])) Odds.draw(this, o, X0, Z0, X1, Z1, put, gh, kp);   // odds and ends of the land (33_odds.js)
    const FF = this.ffx(), FM = Farm.pal(this).set;
    for (const p of T.unders(X0, Z0, X1, Z1, [])) Sp.under(this, p, X0, Z0, X1, Z1, put, gh);   // the undergrowth (33_species.js)
    const reed = (x, z, h, r, g) => { const t = Math.max(h, WL) + 3 + (r * 1000 & 7); for (let y = h; y < t; y++) put(x, y, z, B.reed); if ((r * 100 & 7) < 3) { const c = g || B.cat; put(x, t, z, c); put(x, t + 1, z, c); } };
    const BIO = B.bio, sdg = this.seed + 777, GF = T.gw >= BIO_GW ? this.gfx() : null, sdb = this.seed + 787;
    // --- small things: flowers, bushes, mushrooms, boulders, reeds ---
    for (let k = 0; k < 16; k++) for (let i = 0; i < 16; i++) {
      const q = (k + 1) * 18 + i + 1, h = _hs[q], x = X0 + i, z = Z0 + k, s = surf[k * 16 + i], r = hash2(x, z, this.seed + 201), bi = _bi[q];
      if (_fl[q] || _kp[k * 16 + i]) continue;
      WL = _wl[q];
      if (h < WL + 2) {   // in the water and at its very edge: reeds in clumps, water lilies, kelp, shells
        if (_pl[q]) continue;
        const dep = WL - h, cl = vnoise(x / 9, z / 9, this.seed + 301), gr = (x >> 5 ^ z >> 5 ^ this.seed) & 1;   // glowing water plants come in patches of 32 cells
        if (bi === 7) { if (dep > 0 && r < .03) put(x, WL - 1, z, B.wleaf[1]); else if (dep <= 3 && r < (cl > .5 ? .2 : .04)) reed(x, z, h, r, BIO[1]); }   // swamp reeds: will-o'-the-wisps
        else if (GF && _se[q] && dep >= 4 && dep <= 44 && this.seabed(x, z, h, dep, r, sdb, T.glow(x, z), GF, put)) ;   // (what glows on the bed of the sea)
        else if (_se[q]) { if (dep > 5 && cl > .6 && r < .04) { const L = Math.min(dep - 3, 2 + (r * 400 & 3)); for (let y = 0; y < L; y++) put(x, h + y, z, y === L - 1 && gr ? BIO[2] : B.kelp); } else if (dep <= 0 && r < .006) put(x, h, z, r < .003 ? B.shell : B.dot, true); }
        else if (bi !== 1 && bi !== 2) {
          // glowing weed on the bed of a lake (since BIO_GW): in a night garden, and in the patches where the water plants glow
          const g = GF && dep >= 2 && dep <= 14 ? T.glow(x, z) : 0;
          if (GF && dep >= 2 && dep <= 14 && (g > 0 || gr) && r > .6 && r < .68 + g * .1 && vnoise(x / 11, z / 11, sdb + 4) + g * .3 > .6) { const n = 1 + (r * 1000 & 1) + (dep > 4 ? 1 : 0); for (let y = 0; y < n; y++) put(x, h + y, z, BIO[y === n - 1 ? 1 : 7]); }
          else if (dep <= 3 && cl > .57 && r < (cl - .57) * 1.6) reed(x, z, h, r, gr ? BIO[0] : 0);
          else if (dep > 0 && dep <= 7 && cl < .42 && r < .022) { put(x, WL - 1, z, B.lily); if (r < .005) put(x, WL, z, gr ? BIO[r < .0025 ? 6 : 4] : B.flower[r < .0025 ? 4 : 3], true); }
        }
        continue;
      }
      if (FM && FM.has(s)) { Farm.plant(this, x, z, h, r, put); continue; }   // a field by the farming year (79_farm.js)
      const ck = FF.k.get(s);
      if (ck) {   // a field: the crop stands in rows, tramlines run through the corn
        if (ck === 1 || ck === 2) { if ((x & 7) !== 7 && r < .5) { const hh = (ck === 1 ? 3 : 2) + (r * 100 & 1), st = ck === 1 ? FF.wheat : FF.rye; for (let j = 0; j < hh; j++) put(x, h + j, z, st, true); put(x, h + hh, z, ck === 1 ? FF.ear : FF.rear, true); } }
        else if (ck === 3) { if (x % 3 === 0 && (z + (x & 1)) % 3 === 0 && r < .85) { const hh = 5 + (r * 100 & 1); for (let j = 0; j < hh; j++) put(x, h + j, z, B.stem, true); put(x, h + hh, z, FF.sun, true); put(x + 1, h + 2 + (r * 50 & 1), z, B.tuft, true); if (r < .3) put(x, h + hh, z - 1, FF.sunc, true); } }
        else if (ck === 4) { if (x % 5 < 2 && r < .85) { put(x, h, z, FF.lav, true); put(x, h + 1, z, r < .7 ? FF.lavf : FF.lav, true); if (r < .25) put(x, h + 2, z, FF.lavf, true); } }
        else if (ck === 5) { if (x % 3 === 0) put(x, h, z, FF.ridge, true); }
        else if (hash2(x >> 3, z >> 3, this.seed + 313) < .05 && (x & 7) < 3 && (z & 7) < 3 && (x >> 4) === ((x + 2) >> 4)) { put(x, h, z, FF.hay, true); put(x, h + 1, z, FF.hay, true); if ((x & 7) === 1) put(x, h + 2, z, FF.hay, true); }
        else if (r < .05) { put(x, h, z, B.stem, true); put(x, h + 1, z, B.flower[r < .025 ? 4 : 2], true); }
        continue;
      }
      if (s === B.fgrass || (bi && s === B.bg[bi] && bi !== 2 && bi !== 6 && bi !== 8)) {   // the floor of a thicket: cushions of moss, small ferns
        const tn = vnoise(x / 230, z / 230, this.seed + 131);
        if (tn > .6) { const tt = sstep(.6, .72, tn); if (r > .2 && r < .2 + tt * .3) { put(x, h, z, FF.moss, true); continue; } if (r > .56 && r < .56 + tt * .05) { put(x, h, z, B.stem, true); put(x, h + 1, z, B.tuft, true); continue; } }
      }
      if (r > .1 && (s === B.grass || s === B.sgrass || s === B.pgrass || s === B.agrass || s === B.tgrass)) {   // meadows of tall grass and drifts of flowers of one colour
        const mg = vnoise(x / 23, z / 23, this.seed + 311) - .56;
        if (mg > 0 && r < .1 + mg * 2.4) { const id = s === B.sgrass ? B.dry2 : s === B.agrass ? FF.dryg : FF.tall, hh = 1 + ((r * 977 | 0) % 3); for (let j = 0; j < hh; j++) put(x, h + j, z, j && j === hh - 1 && s !== B.sgrass ? FF.tall2 : id, true); continue; }
        if (s !== B.sgrass && r > .9) { const fd = vnoise(x / 31, z / 31, this.seed + 312) - .62; if (fd > 0 && r < .9 + fd * .3) { put(x, h, z, B.stem, true); put(x, h + 1, z, B.flower[Math.floor(vnoise(x / 97, z / 97, this.seed + 314) * 9) % 6], true); continue; } }
      }
      // plants that glow at night grow in glades: a few cells are candidates, a slow noise picks the glades (dense forest has more of them)
      const rg = hash2(x, z, sdg);
      if (rg < .25 && s !== B.rock && s !== B.sand || rg < .028) {
        const gd = vnoise(x / 19, z / 19, sdg) - (s === B.fgrass || bi === 8 || bi === 7 ? .42 : bi === 3 ? .48 : .52), u = rg * 4.0, k = (rg * 9973 | 0) & 7;
        if (gd > 0 && u < gd * (bi === 8 ? 5 : 3.2)) {
          const stalk = (st, n, top) => { for (let j = 0; j < n; j++) put(x, h + j, z, st, true); put(x, h + n, z, top, true); };
          if (s === B.fgrass) { if (k < 4) put(x, h, z, BIO[7], true); else stalk(B.dot, 1 + (k & 1), BIO[k & 2 ? 1 : 0]); }   // forest floor: moss cushions and foxfire mushrooms
          else if (s === B.grass) stalk(B.stem, 1 + (k & 1), BIO[k & 4 ? 6 : 2]);                                              // meadow: moon flowers
          else if (s === B.tgrass) { if (k < 2) put(x, h, z, BIO[7], true); else stalk(B.stem, 1 + (k & 1), BIO[k & 4 ? 3 : 4]); }   // tropics: orchids over moss
          else if (s === B.snow) { if (bi === 1) stalk(B.leaf[2], 1, BIO[6]); }                                                // snow: frost bells
          else if (s === B.agrass) stalk(B.dot, 1 + (k & 1), BIO[k & 4 ? 1 : 5]);                                             // autumn: amber honey fungus
          else if (s === B.pgrass) stalk(B.stem, 1, BIO[k & 4 ? 6 : 4]);                                                       // sakura: pink night blossoms
          else if (s === B.sgrass) stalk(B.dry2, 2 + (k & 1), BIO[5]);                                                         // savanna: amber grass ears
          else if (s === B.wgrass) { if (k < 5) put(x, h, z, BIO[7], true); else stalk(B.dot, 1, BIO[k & 1 ? 3 : 1]); }        // swamp: glowing moss and pale mushrooms
          else if (s === B.myc) { if (k < 2) put(x, h, z, BIO[3], true); else stalk(B.dot, 1 + (k & 3), BIO[k & 4 ? 0 : 3]); } // mushroom forest: a carpet of small lights
          else if (s === B.sand && bi === 2) stalk(B.dry, 1, BIO[5]);                                                          // desert: a rare night flower
          else if (s === B.rock || s === B.stone) put(x, h, z, BIO[7], true);                                                  // moss on the rocks
          continue;
        }
      }
      if (s === B.grass || s === B.tgrass) { if (r < .014) { put(x, h, z, B.stem, true); put(x, h + 1, z, B.flower[Math.floor(hash2(x, z, 5) * 6)], true); } else if (r < .075) { const tf = r < .045 ? B.tuft : B.stem; put(x, h, z, tf, true); if (r < .026) put(x, h + 1, z, tf, true); } }
      else if (s === B.fgrass || s === B.myc) { if (r < (s === B.myc ? .01 : .004)) { put(x, h, z, B.dot, true); put(x, h + 1, z, B.dot, true); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) put(x + a, h + 2, z + b, (a + b) & 1 ? B.cap : B.dot, true); put(x, h + 3, z, B.cap, true); } else if (r < (s === B.myc ? .012 : .04)) put(x, h, z, s === B.myc ? B.cap3[1] : B.stem, true); }
      else if (s === B.rock && r < .0018) { const rr = 2 + Math.floor(hash2(x, z, 9) * 4); for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) for (let c = -1; c <= rr; c++) if (a * a + b * b + c * c * 1.6 <= rr * rr) put(x + a, h + c, z + b, B.stone, true); }
      else if (s === B.sand && bi === 2) { if (r < .004) put(x, h, z, B.dry, true); else if (r < .0052) { const rr = 1 + Math.floor(hash2(x, z, 9) * 3); for (let a = -rr; a <= rr; a++) for (let b = -rr; b <= rr; b++) for (let c = -1; c <= rr; c++) if (a * a + b * b + c * c * 1.6 <= rr * rr) put(x + a, h + c, z + b, B.sstone, true); } }
      else if (s === B.sand) { if (r < .004) put(x, h, z, r < .002 ? B.shell : B.dot, true); }   // shells on the beach
      else if (s === B.sgrass) { if (r < .03) put(x, h, z, B.dry2, true); }
      else if (s === B.pgrass) { if (r < .02) put(x, h, z, B.flower[3], true); else if (r < .03) put(x, h, z, B.stem, true); }
      else if (s === B.agrass) { if (r < .012) put(x, h, z, B.aleaf[Math.floor(hash2(x, z, 5) * 3)], true); else if (r < .02) put(x, h, z, B.cap, true); }
      else if (s === B.wgrass) { if (r < .04) put(x, h, z, B.stem, true); }
      else if (s === B.snow && bi === 1 && r < .003) { put(x, h, z, B.leaf[2], true); put(x, h + 1, z, B.snowleaf, true); }
    }
    wild = false;
    // --- the berth of the rowing boat beside the jetty (see Boat): nothing solid grows or lies in it ---
    const bq = T.moor(), bb = bq && bq.box;
    if (bb && X1 >= bb[0] && X0 <= bb[2] && Z1 >= bb[1] && Z0 <= bb[3])
      for (let z = Math.max(Z0, bb[1]); z <= Math.min(Z1, bb[3]); z++) for (let x = Math.max(X0, bb[0]); x <= Math.min(X1, bb[2]); x++) {
        const q = (z - Z0 + 1) * 18 + x - X0 + 1, wl = _wl[q]; if (_hs[q] < wl - 1) for (let y = wl - 1; y <= wl + 2; y++) put(x, y, z, y < wl ? this.wid(_se[q], wl - _hs[q]) : 0);
      }
    // --- waterfall: the channel at the top and the falling water in front of the ledge ---
    const wf = T.fallNear(X0 + 8, Z0 + 8);
    if (wf && !wf.cut && X1 >= wf.x - 5 && X0 <= wf.x + 5) {   // (a fall cut into the slope, FALL_GW, is running water like any other: the cascades below)
      for (let x = Math.max(X0, wf.x - 4); x <= Math.min(X1, wf.x + 4); x++) {
        for (let z = Math.max(Z0, wf.z); z <= Math.min(Z1, wf.z + 55); z++) for (let y = wf.top - 3; y < wf.top; y++) put(x, y, z, B.water, true);
        for (let z = Math.max(Z0, wf.z - 2); z <= Math.min(Z1, wf.z - 1); z++) for (let y = T.stream(wf).lp; y < wf.top; y++) put(x, y, z, B.water, true);
      }
    }
    // --- the snout: the ice a melt water stream comes out from under (Terr.melt), a tongue of it round the basin and up the slope ---
    if (T.gw >= FALL_GW) { const sp = T.springAt(X0 + 8, Z0 + 8) || T.springAt(X0, Z0) || T.springAt(X0 + 15, Z0 + 15);
      if (sp && sp.melt && X0 + 15 >= sp.x - 12 && X0 <= sp.x + 12 && Z0 + 15 >= sp.z - 12 && Z0 <= sp.z + 12) for (let k = 1; k <= 16; k++) for (let i = 1; i <= 16; i++) {
        const q = k * 18 + i, x = X0 + i - 1, z = Z0 + k - 1, d = Math.hypot(x - sp.x, z - sp.z), h = _hs[q]; if (d < 4 || d > 12 || _pl[q] || h < sp.lp || d > 6 + (h - sp.lp) * 2) continue;   // (not in the water, not downhill of the basin)
        put(x, h - 1, z, B.ice); if (hash2(x, z, T.s + 953) < .5) put(x, h, z, B.ice, true); if (d < 7 && hash2(x, z, T.s + 954) < .4) put(x, h + 1, z, B.ice, true);
      } }
    // --- cascades: where running water steps down by two cells or more, it falls as a curtain onto the lower water ---
    if (pmax) for (let k = 1; k <= 16; k++) for (let i = 1; i <= 16; i++) {
      const q = k * 18 + i, L = _pl[q]; if (!L) continue;
      const up = Math.max(_pl[q - 1], _pl[q + 1], _pl[q - 18], _pl[q + 18]); if (up < L + 2 || up > L + (T.gw >= SPRING_GW ? 200 : 60)) continue;   // (a brook of a spring may go over a cliff: a waterfall of its own)
      for (let y = L; y < up; y++) put(X0 + i - 1, y, Z0 + k - 1, B.water, true);
    }
    // --- rapids: where running water steps down by one cell the bed is steep (the channel types of Peytavie et al. 2019, "Procedural
    // Riverscapes": by the slope a calm reach, a rapid with boulders, a cascade), and boulders stand in it, their heads out of the water ---
    if (pmax && T.gw >= SPRING_GW) for (let k = 1; k <= 16; k++) for (let i = 1; i <= 16; i++) {
      const q = k * 18 + i, L = _pl[q]; if (!L || L <= WL0) continue;
      const a = _pl[q - 1], b = _pl[q + 1], c = _pl[q - 18], d = _pl[q + 18]; if (!(a && Math.abs(a - L) === 1 || b && Math.abs(b - L) === 1 || c && Math.abs(c - L) === 1 || d && Math.abs(d - L) === 1)) continue;
      const x = X0 + i - 1, z = Z0 + k - 1, r = hash2(x, z, this.T.s + 941); if (r > .16) continue;
      for (let y = L - 3; y <= L - (r < .05 ? 0 : 1); y++) put(x, y, z, r < .09 ? B.stone : B.rock, true);
    }
    Settle.draw(this, X0, Z0, put);   // streets and buildings of towns and villages
    Air.draw(this, X0, Z0, put);   // an airport (38_air.js)
    Port.draw(this, X0, Z0, put);   // a sea port: the pier (38_port.js)
    Air.ddraw(this, X0, Z0, put);   // a seaplane dock (38_dock.js)
    // uniform chunks are stored as a single number
    for (let cy = 0; cy < LNCY; cy++) { const a = col.ch[cy]; if (typeof a === 'number') continue; const v = a[0]; let u = true; for (let i = 1; i < 4096; i++) if (a[i] !== v) { u = false; break; } if (u) col.ch[cy] = v; }
    return col;
  }

  // ---- meshes ----
  fin(col) { if (col.todo > 0 && --col.todo === 0) col.ready = true; }   // one chunk of a loading column is meshed
  meshChunk(col, cy) {
    // a loading column is meshed in the worker (09_core.js), the column is ready when the answers are in; so are edits when there are many
    // waiting (a blast, a hundred of them): those keep their old faces drawn until the answer comes, a frame or two later
    const ld = col.todo > 0, aw = (ld || this.dirty.size >= MESHW_EDITS) && MeshW.ready(col), keep = aw && !ld;
    col.sv = (col.sv | 0) + 1;   // its blocks changed (set, clear and regen count too): the sea reads them again (Sea.mask: where water may show)
    if (!aw) this.fin(col);
    if (!col.mesh) col.mesh = new Array(LNCY).fill(null);
    this.raw(col);
    if (col.mj) col.mj[cy] = 0;   // an answer of the worker still on its way is too old now
    if (col.sm) col.sm[cy] = null;   // the faces of its shaped blocks (10_shape.js), made again below
    const cx = col.cx, cz = col.cz, c = col.ch[cy], tr = this.transp, drop = () => { this.gdirty.add(ckey(cx >> 1, cz >> 1)); col.mesh[cy] = null; };
    if (!keep) drop();
    if (c === 0) { if (keep) drop(); if (aw) this.fin(col); return; }
    if (typeof c === 'number' && !tr[c]) { // a solid chunk surrounded by solid ones has no faces
      const s = v => typeof v === 'number' && v > 0 && !tr[v], nb = (x, z) => { const n = this.own(x, z); return (n.ch || n.z)[cy]; };
      if ((cy === 0 || s(col.ch[cy - 1])) && cy < LNCY - 1 && s(col.ch[cy + 1]) && s(nb(cx - 1, cz)) && s(nb(cx + 1, cz)) && s(nb(cx, cz - 1)) && s(nb(cx, cz + 1))) { if (keep) drop(); if (aw) this.fin(col); return; }
    }
    // a copy of the chunk with a border from the neighbours (1 cell on the sides and on top, PADB below, to see the root under the stems) → the usual greedy mesher
    const P = aw ? MeshW.buf() : Core.on ? Core.pad : _pad, y0 = cy * 16, bed = this.B.stone;   // with the Rust core the copy is written straight into its memory
    for (let oz = -1; oz <= 1; oz++) for (let ox = -1; ox <= 1; ox++) {
      const nc = this.own(cx + ox, cz + oz), nb = nc.ch || nc.z, px0 = ox < 0 ? 0 : ox > 0 ? 17 : 1, px1 = ox < 0 ? 0 : ox > 0 ? 17 : 16, pz0 = oz < 0 ? 0 : oz > 0 ? 17 : 1, pz1 = oz < 0 ? 0 : oz > 0 ? 17 : 16;
      // (below the three cells the faces and their shading read, only the chunk's own columns matter: a stem looks for its root straight down)
      if (!ox && !oz) for (let py = 0; py < PADB - 3; py++) {
        const wy = y0 - PADB + py, src = wy < 0 ? bed : col.ch[wy >> 4], ly = (wy & 15) << 8, o = py * 324 + 19;
        if (typeof src === 'number') for (let pz = 0; pz < 16; pz++) P.fill(src, o + pz * 18, o + pz * 18 + 16);
        else for (let pz = 0; pz < 16; pz++) P.set(src.subarray(ly | pz << 4, (ly | pz << 4) + 16), o + pz * 18);
      }
      for (let py = PADB - 3; py < PADY; py++) {
        const wy = y0 - PADB + py, src = wy < 0 ? bed : wy >= LSY ? 0 : nb[wy >> 4], ly = (wy & 15) << 8;
        if (typeof src === 'number' && src < 0) { const h = -src; for (let pz = pz0; pz <= pz1; pz++) { const lz = ((pz + 15) & 15) << 4; for (let px = px0; px <= px1; px++) P[(py * 18 + pz) * 18 + px] = Cold.at(h, ly | lz | ((px + 15) & 15)); } }   // a packed neighbour stays packed: the few cells of its side are read where they lie
        else if (typeof src === 'number') { for (let pz = pz0; pz <= pz1; pz++) for (let px = px0; px <= px1; px++) P[(py * 18 + pz) * 18 + px] = src; }
        else for (let pz = pz0; pz <= pz1; pz++) { const lz = ((pz + 15) & 15) << 4; for (let px = px0; px <= px1; px++) P[(py * 18 + pz) * 18 + px] = src[ly | lz | ((px + 15) & 15)]; }
      }
    }
    const ax = (cx & 1) * 16 - 1, ay = y0 - PADB, az = (cz & 1) * 16 - 1;
    if (this.nshp) { const sv = Shape.cut(this, P, ax, ay, az); if (sv || col.sm) (col.sm || (col.sm = new Array(LNCY).fill(null)))[cy] = sv; if (keep) this.gdirty.add(ckey(cx >> 1, cz >> 1)); }   // shaped blocks: drawn apart, cut out of the copy
    if (aw) { MeshW.send(this, col, cy, P, ax, ay, az); return; }
    if (Core.rec) Core.rec.push(P.slice());
    if (Core.on) {
      let m; try { m = Core.mesh(this, ax, ay, az); } catch (e) { Core.on = false; console.warn('Rust core: ' + e); m = this.meshJs(P, ax, ay, az); }   // any failure: back to JS for good, the copy in P is still there
      if (Core.verify) { const j = this.meshJs(P, ax, ay, az), eq = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }; if (!!m !== !!j || (m && (m.no !== j.no || m.nt !== j.nt || !eq(m.vo, j.vo) || !eq(m.vt, j.vt)))) Core.miss('mesh', [col.cx, cy, col.cz, m && m.no, j && j.no, m && m.nt, j && j.nt]); }
      if (m) { m.vo = packQuads(m.vo); m.vt = packQuads(m.vt); col.mesh[cy] = m; }   // kept and drawn as one record per face (QMesh)
      return;
    }
    const m = this.meshJs(P, ax, ay, az); if (m) { m.vo = packQuads(m.vo); m.vt = packQuads(m.vt); col.mesh[cy] = m; }
  }
  // the mesh of a padded chunk copy in JS (the reference for the Rust core)
  meshJs(P, ax, ay, az) {
    const tr = this.transp;
    _qo.n = 0; _qt.n = 0;
    greedyQuads(P, 18, PADY, 18, 1, PADB, 1, 17, PADB + 16, 17, tr, _qo, _qt, this.soft);
    if (!_qo.n && !_qt.n) return null;
    for (const q of [_qo, _qt]) for (let i = 0; i < q.n; i++) { q.a[i * 8] += ax; q.a[i * 8 + 1] += ay; q.a[i * 8 + 2] += az; }
    const bo = new ArrayBuffer(_qo.n * 64), bt = new ArrayBuffer(_qt.n * 64);
    quadsToVerts(_qo, 4, this._fill, new Int16Array(bo), new Uint8Array(bo), 0); quadsToVerts(_qt, 4, this._fill, new Int16Array(bt), new Uint8Array(bt), 0);
    return { vo: new Uint8Array(bo), vt: new Uint8Array(bt), no: _qo.n, nt: _qt.n };
  }
  // The map of built columns (32_own.js, rule 1): a byte per column, 255 where the exact voxels of the column are drawn whole (every
  // brick meshed and in its group). Written whenever a group is built or goes, so it says what the exact pass draws this frame.
  // A column that arrives while fades in time are on (Vis.live) starts at 1 and ownTick raises it to 255 over VIS.born: the share of
  // it the exact voxels show, the far level showing the rest (FS_MAIN, uOwn; docs/ARCHITECTURE.md "One law of sight", the land).
  ownPut(gx, gz) {
    const B = this.ownB || (this.ownB = new Uint8Array(OWN_N * OWN_N));
    for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) {
      const cx = gx * 2 + i, cz = gz * 2 + k, col = this.cols.get(ckey(cx, cz)), at = Own.at(B, cx, cz); let v = col && col.mesh && col.ready ? 255 : 0;
      if (v && B[at] < 255) { if (B[at]) continue; if (Vis.live) { v = 1; col._ot = -1; (this.ownL || (this.ownL = [])).push(col); } }   // it arrives: from nothing, and ownTick raises it
      if (B[at] !== v) { B[at] = v; const r = at / OWN_N | 0; if (!(r >= this.ownR0)) this.ownR0 = r; if (!(r <= this.ownR1)) this.ownR1 = r; }
    }
  }
  // once a frame, when the clock of Vis has moved (Walk.draw, after Vis.set): the share of the columns that are arriving
  ownTick() {
    const B = this.ownB, L = this.ownL; if (!B || !L || !L.length) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const col = L[i], at = Own.at(B, col.cx, col.cz), on = B[at] > 0 && this.cols.get(ckey(col.cx, col.cz)) === col && col.ready; if (on && col._ot < 0) col._ot = Vis.t;   // its clock starts with the first frame that could show it
      const v = on ? Own.share((Vis.t - col._ot) / VIS.born) : B[at];
      if (!on || v >= 255) L.splice(i, 1);
      if (B[at] !== v) { B[at] = v; const r = at / OWN_N | 0; if (!(r >= this.ownR0)) this.ownR0 = r; if (!(r <= this.ownR1)) this.ownR1 = r; }
    }
  }
  // the map as a texture on its unit, the rows that changed sent first
  ownBind() {
    const B = this.ownB || (this.ownB = new Uint8Array(OWN_N * OWN_N)); gl.activeTexture(gl.TEXTURE0 + OWN_U); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (!this.ownT) {
      this.ownT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.ownT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, OWN_N, OWN_N, 0, gl.RED, gl.UNSIGNED_BYTE, B);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); Mem.setTex('own', OWN_N * OWN_N);
    } else {
      gl.bindTexture(gl.TEXTURE_2D, this.ownT);
      if (this.ownR1 >= this.ownR0) { const r0 = this.ownR0, n = this.ownR1 - r0 + 1; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0, OWN_N, n, gl.RED, gl.UNSIGNED_BYTE, B.subarray(r0 * OWN_N, (r0 + n) * OWN_N)); }
    }
    this.ownR0 = OWN_N; this.ownR1 = -1; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.activeTexture(gl.TEXTURE0); return true;
  }
  // The faces of a group (2×2 columns) as one mesh. A brick's records live in memory only from its meshing to the next build of
  // its group: then the card holds them (m.vo = m.vt = null, m.g = the group, m.oo / m.ot = where), and a later build copies
  // them on the card (QMesh.join) beside the fresh records of the bricks that changed.
  buildGroup(gk) {
    const gx = Math.floor(gk / 65536) - 32768, gz = gk % 65536 - 32768, list = [], sl = []; let g = this.groups.get(gk), no = 0, nt = 0, ns = 0, y0 = 1e9, y1 = -1, old = 0;
    for (let k = 0; k < 2; k++) for (let i = 0; i < 2; i++) {
      const col = this.cols.get(ckey(gx * 2 + i, gz * 2 + k)); if (!col || !col.mesh) continue;
      for (let cy = 0; cy < LNCY; cy++) {
        const sv = col.sm && col.sm[cy]; if (sv) { sl.push(sv); ns += sv.length >> 6; }
        let m = col.mesh[cy]; if (m && !m.vo && !(g && m.g === g)) { this.meshChunk(col, cy); m = col.mesh[cy]; if (m && !m.vo) m = null; }   // (its records went with a mesh that is no more: made again, here or by the worker, whose answer builds the group once more)
        if (!m && !sv) continue; if (m) { list.push(m); no += m.no; nt += m.nt; if (!m.vo) old++; } if (cy * 16 < y0) y0 = cy * 16; if (cy * 16 + 16 > y1) y1 = cy * 16 + 16;
      }
    }
    this.ownPut(gx, gz);
    if (!no && !nt && !ns) { if (g) { g.mesh.free(); this.groups.delete(gk); } return; }
    let sbuf = null; if (ns) { sbuf = new Uint8Array(ns * 64); let o = 0; for (const v of sl) { sbuf.set(v, o); o += v.length; } }   // the faces of shaped blocks as vertices (10_shape.js)
    if (!g) { g = { mesh: new QMesh(1), no: 0, nt: 0, x0: gx * 32, z0: gz * 32, x1: gx * 32 + 32, z1: gz * 32 + 32, y0: 0, y1: 0, M: new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, gx * 32, 0, gz * 32, 1]) }; this.groups.set(gk, g); }
    const d = { nq: no, nt, sbuf, ns };
    if (old) {
      const parts = []; let run = null;
      for (let t = 0; t < 2; t++) for (const m of list) { const n = (t ? m.nt : m.no) * 16; if (!n) continue;
        if (m.vo) { parts.push(t ? m.vt : m.vo); run = null; } else { const at = t ? m.ot : m.oo; if (run && run[0] + run[1] === at) run[1] += n; else parts.push(run = [at, n]); } }
      g.mesh.join(parts, (no + nt) * 16, d);
    } else { const buf = d.buf = new Uint8Array((no + nt) * 16); let o = 0; for (const m of list) { buf.set(m.vo, o); o += m.vo.length; } for (const m of list) { buf.set(m.vt, o); o += m.vt.length; } g.mesh.upload(d); }
    let o = 0; for (const m of list) { m.oo = o; o += m.no * 16; } for (const m of list) { m.ot = o; o += m.nt * 16; m.vo = m.vt = null; m.g = g; }
    g.no = no + ns; g.nt = nt; g.y0 = y0; g.y1 = y1;
  }
  // The records of a brick's faces wherever they are, in memory or on the card (tests and the verifier; null = no faces)
  quads(col, cy) { const m = col.mesh && col.mesh[cy]; return !m ? null : m.vo ? { vo: m.vo, vt: m.vt } : { vo: m.g.mesh.read(m.oo, m.no * 16), vt: m.g.mesh.read(m.ot, m.nt * 16) }; }
  // ---- the land's own queue (29_jobs.js): what this thread makes of the land, in the order it is due ----
  // Two kinds of jobs. `mesh`: the dirty chunks of a column (LandDirty asks). `here`: a column only this thread may make (the home lot
  // and the neighbours' lots, a column under lava or a fire, one a worker failed at) or every column when there are no workers.
  // RULE: nothing in the frame makes a column on the side, "because it is needed right now". Up to build 533 the mesher made the
  // neighbours it found missing (a drive at 216 km/h: 183 columns in 12 s, 0.67 s of the frame, most of them next to columns the
  // player had already passed), the test of a waiting column made the neighbours a worker may not make, all eight at once, and the
  // furniture of a lot made its columns; and the chunks were meshed in the order they got dirty, so with thousands waiting the ones
  // meshed were those behind the car. Now each of those is a job with a deadline: the queue makes the most urgent within the budget
  // of the frame, a mesh whose neighbours are not there asks for them and waits, and what the player has left is cancelled.
  // (The player's own body and a write still make the column they touch at once: Land.col, the own scopes.)
  jnow() { return now() / 1000; }
  // when the chunks of column k are due: an edit of a column that is drawn at once, a loading column when the player can be there
  meshDue(k, t) { const c = this.cols.get(k); return !c || !c.todo ? -1e6 : t + this.dueCol(c.cx, c.cz, this.core(c.cx, c.cz)); }
  meshAsk(k) { const t = this.jnow(); this.jq.put(Jobs.key(JOB.mesh, 0, Math.floor(k / 65536) - 32768, k % 65536 - 32768), this.meshDue(k, t), undefined, 1, t); }
  // is column cx, cz of the 3×3 around the player or of the ring of columns round it (due with it: Land.dueCol)
  core(cx, cz) { const t = this.ft; return !!t && cx >= t[0] * 4 - 5 && cx <= t[0] * 4 + 8 && cz >= t[1] * 4 - 5 && cz <= t[1] * 4 + 8; }
  // ask for a column this thread makes itself, due in p seconds; draw: it is to be drawn (meshed when its neighbours are there)
  hereAsk(cx, cz, p, draw, who) { const t = this.jnow(), j = this.jq.put(Jobs.key(JOB.here, 0, cx, cz), t + p, undefined, who || JOB_WHO.near, t); if (draw) j.d = 1; return j; }
  // a column that is wanted and not there: from a worker when one may make it, else a job of this thread. Never made on the spot.
  need(cx, cz, p) {
    const k = ckey(cx, cz); if (this.cols.has(k)) return; this.mneed.add(k); if (this.gpend.has(k)) return;   // (mneed: it is kept when it comes, gotGen, though no wanted tile holds it)
    if (this.genOk(cx, cz, k)) { LodPool.gen(this, cx, cz, p, p < LODW.due); return; }
    this.hereAsk(cx, cz, p, 0, JOB_WHO.near);
  }
  // ---- the plan of a settlement is a job too (34_settle.js: Settle.step): a few of its stages a frame, asked for before the player is there ----
  // seconds until the player can be near the settlement s (where the systems of the frame begin to ask for its plan)
  townDue(s) { const dx = s.x - this.px, dz = s.z - this.pz, d = Math.hypot(dx, dz) || 1, k = Math.max(0, d - s.R - TOWN_NEAR) / d; return k ? this.due(this.px + dx * k, this.pz + dz * k, false) : 0; }
  // the plan of s is wanted in p seconds (asked again: the same job, due at the earlier of the two)
  townAsk(s, p) { if (s.plan) return; const t = this.jnow(), key = Jobs.key(JOB.town, 0, s.gx, s.gz); if (!this.jq.has(key)) this.tjn++; this.jq.put(key, t + p, s, 1, t); }   // (tjn: the plans in the queue)
  // How far the settlement s lies outside what the player (at px, pz) can come near soon (cells; under 0: inside).
  // RULE: work asked for ahead is the work somebody is about to ask for. A plan is asked for ahead for a player who is arriving: all
  // round a player at rest (TOWN_AHEAD: any way they may turn), along the way of one who moves (the next TOWN_LEAD seconds), and to
  // the sides of that way less the faster they go, nothing from TOWN_FAST up (a car on a road does not turn aside). Who goes faster
  // than that is passing: the lead shrinks and is gone at twice TOWN_FAST, and the frame systems ask for a place when, and if, they
  // need it there (Settle.soon). Up to this rule the plans were asked all round with a radius that grew with the speed: a flight at
  // 100 m/s asked for every settlement within 980 m, and in the flight and the drive of the performance check the page made the
  // plans of 38 places (17 s of work) where the frame systems of the build before asked for three (the mean frame of the flight
  // 10.5 → 28.8 ms, Settle.step 17 ms of every frame)
  townOff(s, px, pz) {
    const vs = this.vs, k = clamp(2 - vs / TOWN_FAST, 0, 1), D = vs * TOWN_LEAD * k; let dx = s.x - px, dz = s.z - pz; if (!k) return 1e9;
    if (D > 0) { const t = clamp((dx * this.vx + dz * this.vz) / vs, 0, D); dx -= this.vx / vs * t; dz -= this.vz / vs * t; }
    return Math.hypot(dx, dz) - s.R - TOWN_NEAR - TOWN_AHEAD * Math.max(0, 1 - vs / TOWN_FAST);
  }
  // every frame: the settlements the player is coming to (the further ahead the faster the player goes)
  townAhead(px, pz) {
    if (!Settle.on) return; const r = TOWN_NEAR + TOWN_AHEAD + Math.min(this.vs, TOWN_FAST) * TOWN_LEAD, T = this.T;   // (the lead is longest at TOWN_FAST)
    for (let gz = Math.floor((pz - r) / ST_G); gz <= Math.floor((pz + r) / ST_G); gz++) for (let gx = Math.floor((px - r) / ST_G); gx <= Math.floor((px + r) / ST_G); gx++) {
      const c = Settle.known(T, gx, gz), s = c && c.s;   // (a cell this thread does not have yet is not made for this: it comes from a worker, StShare)
      if (s && !s.plan && this.townOff(s, px, pz) < 0 && !this.jq.has(Jobs.key(JOB.town, 0, s.gx, s.gz))) this.townAsk(s, this.townDue(s));
    }
  }
  // make one job of the land's queue → nothing, or the time it is due again (it waits for something)
  // TRY: a column this thread makes reads the ground, and the ground needs the road net of the cells it looks at (its own, and far
  // ones: the lair of a rare beast, a road that comes from the next town) and the ground record of its settlement. Where a worker can
  // make those (Facts 'rdc', 'grd'; a settlement cell comes by StShare) the column waits for them instead of making them in the frame
  // (a road cell is 0.5 to 1.9 s). Which cells a column will read is not known before it is made, so it is tried: a read of a road
  // cell that is not there gives the try up (Roads.hold, Roads.WAIT: nothing of the column is kept, the generator is a function of
  // the seed), the cell is asked of a worker as due at once, and the job steps aside until it is there. One cell is waited for by the
  // whole land (the columns of a place miss the same one). The wait is bounded (HERE_WAIT.max): a worker that is slow or gone never
  // leaves a hole, the page makes the column then as it always did (counted in Roads.late, Settle.late).
  // → 0 when the column is made, or the time the job is due again
  tryCol(cx, cz, j) {
    const t = this.jnow(); if (!this.pid || !LodPool.ok) { this.own(cx, cz); return 0; }
    if (j.w0 === undefined) j.w0 = t; else if (t - j.w0 > HERE_WAIT.max) { this.heldOut++; this.own(cx, cz); return 0; }
    const w = this.rwant; if (w && Roads.lacks(this, w[0], w[1])) return t + HERE_WAIT.step; this.rwant = null;
    const x0 = cx * 16, z0 = cz * 16; if (Settle.lack(this, x0, z0, x0 + 16, z0 + 16)) return t + HERE_WAIT.step;
    Roads.hold = this.T;
    try { this.own(cx, cz); } catch (e) { if (e !== Roads.WAIT) throw e; this.rwant = [e.gx, e.gz]; this.heldN++; Roads.lacks(this, e.gx, e.gz); return t + HERE_WAIT.step; } finally { Roads.hold = null; }
    return 0;
  }
  jmake(j, t0, ms) {
    const key = j.key, cx = Jobs.x(key), cz = Jobs.z(key), k = ckey(cx, cz);
    if (Jobs.kind(key) === JOB.town) {   // the next stages of the plan, for a share of what is left of the budget (at least one stage); not whole yet: it keeps its place
      const s = j.d, left = Math.max(0, (ms - (now() - t0)) * TOWN_SHARE); if (!s || s.plan || Settle.step(this, s, j.due <= this.jnow() ? Math.max(left, TOWN_RUSH) : left)) { this.tjn--; return; }
      return Math.max(this.jnow(), j.due);
    }
    if (Jobs.kind(key) === JOB.here) {
      if (Jobs.lv(key) === 1) {
        if (this.noGen) return this.jnow() + 1;
        if (Land.fr && this.jn && now() - t0 > ms * .5) return this.jnow() + .5;
        if (Settle.on) {
          const s = Settle.owed(this.T, cx * 16, cz * 16);
          if (s) { const t = this.jnow(), p = Math.max(0, j.due - t); this.townAsk(s, p); return t + p + .001; }
        }
        if (this._bpend === k) this._bpend = null;
        const c = this.cols.get(k);
        if (c && c.mod && !this.peekBase(cx, cz)) { this.putBase(cx, cz, this.gen(cx, cz)); this.jn++; }
        return;
      }
      if (this.noGen && !this.cols.has(k)) return this.jnow() + 1;   // no exact voxels are wanted now (high over the land, the big map far out): it waits
      let col = this.cols.get(k);
      if (!col && Settle.on) { const s = Settle.owed(this.T, cx * 16, cz * 16); if (s) { const t = this.jnow(), p = Math.max(0, j.due - t); this.townAsk(s, p); return t + p + .001; } }   // (a column of a settlement nobody planned yet: the plan is asked for, due when the column is, and the column waits right behind it)
      if (!col) { const w = this.tryCol(cx, cz, j); if (w) return w; col = this.cols.get(k); this.hereN++; GENW.no++; }   // (the ground it reads is on its way from a worker: it steps aside)
      if (j.d && !col.ready && !col.todo) { col.todo = LNCY; if (GENW.on && LodPool.ok && this.pid) { this.gwait.add(k); this.gtest(cx, cz, k); } else for (let cy = 0; cy < LNCY; cy++) this.dirty.add(k * 32 + cy); }
      this.gcheck(cx, cz); return;
    }
    // mesh: the dirty chunks of the column. Its eight neighbours must be there (the mesher reads their borders): a missing one is
    // asked for and the column waits, a little behind it
    const col = this.cols.get(k), D = this.dirty;
    if (!col) { for (let cy = 0; cy < LNCY; cy++) D.delete(k * 32 + cy); return; }
    let miss = 0; const t = this.jnow(), p = Math.max(0, j.due - t);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && !this.cols.has(ckey(cx + dx, cz + dz))) { miss++; if (!this.noGen) this.need(cx + dx, cz + dz, p); }
    if (miss && this.noGen) return t + 1;
    if (miss) { this.meshWait++; return t + p + .001; }   // (right behind the columns it asked for)
    for (let cy = 0; cy < LNCY; cy++) if (D.has(k * 32 + cy)) {
      if (now() - t0 > ms && this.jn) return t + p;   // the budget ran out inside the column: the rest of it keeps its place
      D.delete(k * 32 + cy); this.meshChunk(col, cy); this.jn++;
    }
  }
  // the deadlines follow the player (called when the plan of wanted tiles is made anew): what is still wanted is aimed again, a
  // column of this thread that no kept tile needs any more is cancelled (and the columns of the plan while no exact voxels are wanted:
  // high over the land, the big map far out)
  jaim(kept) {
    const Q = this.jq, t = this.jnow(); if (!Q.size) return;
    // (the plan of a settlement the player has gone far from, a jump or a flight away, is not wanted any more unless it was begun: a
    // plan begun is brought to its end, for one plan is under way at a time and the next waits behind it)
    const tr = TOWN_NEAR + TOWN_AHEAD + Math.min(this.vs, TOWN_FAST) * TOWN_LEAD + TOWN_GONE;
    this.tjn -= Q.cutIf(j => Jobs.kind(j.key) === JOB.town && !j.d.pj && Math.hypot(this.px - j.d.x, this.pz - j.d.z) > j.d.R + tr);
    Q.cutIf(j => Jobs.kind(j.key) === JOB.here && this.noGen && !(j.w & JOB_WHO.near) || Jobs.kind(j.key) === JOB.here && !kept(Jobs.x(j.key) >> 2, Jobs.z(j.key) >> 2) && !this.gnear(Jobs.x(j.key), Jobs.z(j.key)) && !this.mneed.has(ckey(Jobs.x(j.key), Jobs.z(j.key))));
    for (const j of Q.h.slice()) { const cx = Jobs.x(j.key), cz = Jobs.z(j.key), kd = Jobs.kind(j.key); if (kd === JOB.mesh) Q.aim(j.key, this.meshDue(ckey(cx, cz), t)); else if (kd === JOB.town) Q.aim(j.key, t + this.townDue(j.d)); else Q.aim(j.key, t + this.dueCol(cx, cz, this.core(cx, cz))); }
  }
  remesh(ms) {
    if (!this.jq.size && !this.gdirty.size) return true;
    const t0 = now(), end = ms + JOB_OVER * ms; this.jn = 0; this.jq.run(ms, j => this.jmake(j, t0, j.due <= this.jt + LODW.due ? end : ms), now, this.jt = this.jnow(), JOB_OVER * ms, LODW.due);
    MeshW.flush();
    for (const gk of this.gdirty) this.buildGroup(gk);
    this.gdirty.clear();
    return !this.dirty.size;
  }

  // ---- trees of the columns X0..X1 × Z0..Z1 (inclusive) written voxel by voxel through put(x, y, z, id, soft): the exact
  // columns use it, and so do the nearest far levels, which keep the same trees in bigger cubes (see lodTrees) ----
  trees(X0, Z0, X1, Z1, put, what = 3) {   // what: 1 the giants, 2 the ordinary trees
    const T = this.T, B = this.B;
    // --- giant trees: a trunk + crowns of 4×4×4 "macro blocks" (80 cm), so the foliage is chunky and cheap to draw ---
    if (what & 1) for (const t of T.giants(X0, Z0, X1, Z1, [])) {
      if (t.b === 8 && (t.seed % 10) < 4) {   // 40% are giant glowing mushrooms; rest are ancient branching trees
        const th = Math.floor(t.H * .62), rc = t.H * .36, hc = t.H * .3, cap = B.cap3[(t.seed >>> 3) % 3], cy0 = t.y + th, gl = (t.seed >>> 6) % 5 < 3 ? B.bio[[0, 3, 2][(t.seed >>> 6) % 5]] : 0;   // three giants out of five glow at night: gills and spots
        for (let z = Math.max(Z0, Math.floor(t.z - t.r - 2)); z <= Math.min(Z1, Math.ceil(t.z + t.r + 2)); z++) for (let x = Math.max(X0, Math.floor(t.x - t.r - 2)); x <= Math.min(X1, Math.ceil(t.x + t.r + 2)); x++) {
          const d = Math.hypot(x + .5 - t.x, z + .5 - t.z);
          for (let y = t.y - 3; y < cy0 + 4; y++) { const k = (y - t.y) / th; if (d <= t.r * (.9 - k * .25) + (k < .1 ? (.1 - k) * 20 : 0)) put(x, y, z, B.dot); }
        }
        for (let my = cy0 >> 2; my <= Math.floor((cy0 + hc) / 4); my++) for (let mz = Math.max(Z0 >> 2, Math.floor((t.z - rc) / 4)); mz <= Math.min(Z1 >> 2, Math.floor((t.z + rc) / 4)); mz++) for (let mx = Math.max(X0 >> 2, Math.floor((t.x - rc) / 4)); mx <= Math.min(X1 >> 2, Math.floor((t.x + rc) / 4)); mx++) {
          const ex = (mx * 4 + 2 - t.x) / rc, ey = (my * 4 + 2 - cy0) / hc, ez = (mz * 4 + 2 - t.z) / rc, d2 = ex * ex + ey * ey + ez * ez;
          if (d2 > 1 || (d2 < .5 && ey > .22)) continue;
          const id = ey < .22 ? (gl ? gl : B.gill) : hash2(mx * 5 + my, mz, t.seed) < .14 ? (gl ? gl : B.dot) : cap;
          for (let y = my * 4; y < my * 4 + 4; y++) for (let z = mz * 4; z < mz * 4 + 4; z++) for (let x = mx * 4; x < mx * 4 + 4; x++) put(x, y, z, id, true);
        }
        continue;
      }
      // a branching giant: trunk, limbs, twigs and leaf clumps from the space colonization model, roots along the ground (see 33_flora.js)
      const lf = this.gleaf(t), lf2 = this.gleaf({ b: t.b, kind: t.kind, seed: t.seed + 8 }), sd = t.seed;
      Flora.draw(T.giant(t), X0, Z0, X1, Z1, put, this.gbark(t), (x, y, z) => hash2(x, y * 3 + z, sd) < .22 ? lf2 : lf, 2, true);
    }
    // --- ordinary trees: the kind depends on the biome ---
    const blob = (t, cx, cy, cz, rx, ry, lf, lf2, cone) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.max(Z0, Math.floor(cz - rx)); z <= Math.min(Z1, Math.ceil(cz + rx)); z++) for (let x = Math.max(X0, Math.floor(cx - rx)); x <= Math.min(X1, Math.ceil(cx + rx)); x++) {
        const k = (y - cy) / ry, rr = cone ? rx * (1 - (k + 1) / 2) + ((y & 3) < 2 ? 1 : 0) : rx, ex = (x + .5 - cx) / rr, ez = (z + .5 - cz) / rr;
        if ((cone ? ex * ex + ez * ez : ex * ex + k * k + ez * ez) < 1 - hash2(x + y * 31, z, t.seed) * .3) put(x, y, z, !far2 && lf2 && (cone ? (y & 3) === 3 : k > .2 && hash2(x, y * 7 + z, t.seed) < .5) ? lf2 : lf, true);
      }
    };
    const far2 = LodMesh.on && T.gw >= LOD_GREEDY_GW && (this._lt | 0) >= 2;
    const trunk = (t, hh, bark, tw) => { for (let y = t.y; y < t.y + hh; y++) for (let i = 0; i < tw; i++) for (let k = 0; k < tw; k++) put(t.x + i, y, t.z + k, bark); };
    // the tall trees of the lots (see lotPlant): they only take empty cells, so nothing that is built gives way
    if (what & 2 && Z0 < Math.max(SLOT, this.lot.sz) + 60 && Z1 > -60) {
      const soft = (x, y, z, id) => put(x, y, z, id, true), far = this._lt | 0;
      if (this.meta.flora) for (const t of this.meta.flora) if (!(t.x + t.R < X0 || t.x - t.R > X1 || t.z + t.R < Z0 || t.z - t.R > Z1)) Sp.draw(this, t, X0, Z0, X1, Z1, soft);
      // a neighbour's tall trees stay inside the columns of their slot (see buildHouse), and those columns have built the lot already
      if (Z0 < SLOT && Z1 >= 0) for (let i = Math.floor(X0 / SLOT); i <= Math.floor(X1 / SLOT); i++) if (T.built(i)) {
        const sl = this.slot(i); if (sl.shop) continue; if (!sl.flora) { if (IN_WORKER || far > 4) continue; this.slotWorld(sl); }
        for (const t of sl.flora) if (!(t.x + t.R < X0 || t.x - t.R > X1 || t.z + t.R < Z0 || t.z - t.R > Z1)) Sp.draw(this, t, X0, Z0, X1, Z1, soft);
      }
    }
    if (what & 2) for (const t of T.smalls(X0, Z0, X1, Z1, [])) {
      const b = t.b, k = t.k, H = t.H, tw = H > 24 ? 2 : 1;
      if (Fire.list.length) { const fs = Fire.of(Math.floor(t.x / 30), Math.floor(t.z / 30)); if (fs) { Fire.draw(this, t, fs, X0, Z0, X1, Z1, put); continue; } }   // a burning or a charred tree (79_fire.js)
      if (t.sp) { if (this._lt >= 8 && H < 30) continue; Sp.draw(this, t, X0, Z0, X1, Z1, put); continue; }   // a species with its own form (33_species.js); cubes of 8 cells cannot show a tree lower than 6 m
      if (t.palm || (b === 3 && k < 2)) {   // a palm: a curved trunk and a fan of leaves
        const hh = 14 + (H >> 1), a0 = hash2(t.x, t.z, 3) * TAU, lean = hash2(t.x, t.z, 4) * .2; let X = t.x, Z = t.z;
        for (let y = 0; y <= hh; y++) { X = Math.round(t.x + Math.cos(a0) * lean * y * y / hh); Z = Math.round(t.z + Math.sin(a0) * lean * y * y / hh); put(X, t.y + y, Z, B.pbark); }
        for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + a0, L = 6 + (i & 1) * 2, plf = B.tleaf[far2 ? 0 : i & 1]; for (let j = 1; j <= L; j++) { const yy = t.y + hh + 1 - Math.round(j * j * .09), px = X + Math.round(Math.cos(a) * j), pz = Z + Math.round(Math.sin(a) * j); put(px, yy, pz, plf, true); put(px + (i & 1 ? 1 : 0), yy, pz + (i & 1 ? 0 : 1), plf, true); } }
        put(X, t.y + hh + 1, Z, B.tleaf[0], true);
      } else if (b === 2) {
        if (k < 3) { // a cactus
          const hh = 5 + (H & 7); trunk(t, hh, B.cactus, hh > 9 ? 2 : 1);
          if (hh > 6) { const s = k & 1 ? 1 : -1, ay = t.y + 3 + (H & 1); put(t.x + s, ay, t.z, B.cactus); put(t.x + 2 * s, ay, t.z, B.cactus); for (let y = 1; y <= 3; y++) put(t.x + 2 * s, ay + y, t.z, B.cactus); if (hh > 8) { put(t.x, ay + 2, t.z - s, B.cactus); put(t.x, ay + 2, t.z - 2 * s, B.cactus); put(t.x, ay + 3, t.z - 2 * s, B.cactus); put(t.x, ay + 4, t.z - 2 * s, B.cactus); } }
          if (H & 2) put(t.x, t.y + hh, t.z, H & 4 ? B.bio[5] : B.flower[3], true);   // some cacti bloom at night
        } else for (let i = 0; i < 5; i++) put(t.x + (i % 3) - 1, t.y + (i >> 1), t.z + ((i * 2) % 3) - 1, B.dry, true);   // a dry bush
      } else if (b === 1) { trunk(t, H * .9, B.bark, tw); blob(t, t.x + .5, t.y + H * .55, t.z + .5, Math.max(4, H * .22), H * .42, B.leaf[2], B.snowleaf, true); }                 // a snowy fir
      else if (b === 6) Flora.draw(T.tree(t, 'acacia'), X0, Z0, X1, Z1, put, B.bark, far2 ? () => B.dry2 : (x, y, z) => hash2(x, y + z * 5, t.seed) < .3 ? B.sleaf : B.dry2, 1);   // an acacia: a flat umbrella
      else if (b === 7) {   // a swamp tree with hanging strands
        Flora.draw(T.tree(t, 'swamp'), X0, Z0, X1, Z1, put, B.bark, far2 ? () => B.wleaf[0] : (x, y, z) => hash2(x, y + z * 5, t.seed) < .4 ? B.wleaf[1] : B.wleaf[0], 1); const rx = Math.max(4, H * .3), cy = t.y + H * .66;
        for (let i = 0; i < rx * 5; i++) { const a = hash2(i, 1, t.seed) * TAU, rr = rx * (.5 + hash2(i, 2, t.seed) * .5), x = Math.floor(t.x + Math.cos(a) * rr), z = Math.floor(t.z + Math.sin(a) * rr), L = 2 + Math.floor(hash2(i, 3, t.seed) * 6), yb = Math.floor(cy - rx * .5); for (let j = 0; j < L; j++) put(x, yb - j, z, j === L - 1 && i % 3 === 0 ? B.bio[1] : B.wleaf[1], true); }   // every third strand ends in a glowing tip
      } else if (b === 8) {   // a mushroom
        const hh = Math.max(3, H >> 1), rc = Math.max(2.5, H * .3), cap = B.cap3[k % 3]; trunk(t, hh, B.dot, tw);
        for (let y = 0; y <= rc * .6; y++) for (let z = Math.max(Z0, Math.floor(t.z - rc)); z <= Math.min(Z1, Math.ceil(t.z + rc)); z++) for (let x = Math.max(X0, Math.floor(t.x - rc)); x <= Math.min(X1, Math.ceil(t.x + rc)); x++) {
          const ex = (x + .5 - t.x - tw / 2 + .5) / rc, ez = (z + .5 - t.z - tw / 2 + .5) / rc, ey = y / (rc * .6), d2 = ex * ex + ey * ey + ez * ez;
          if (d2 <= 1 && (d2 > .45 || y === 0)) put(x, t.y + hh + y, z, y === 0 && d2 < .7 ? (k & 1 ? B.bio[k === 1 ? 0 : 3] : B.gill) : !far2 && hash2(x * 3 + y, z, t.seed) < .12 ? B.dot : cap, true);
        }
      } else if (b === 3) Flora.draw(T.tree(t, 'jungle'), X0, Z0, X1, Z1, put, B.bark, far2 ? () => B.tleaf[0] : (x, y, z) => { const q = hash2(x, y + z * 5, t.seed); return q < .02 && k > 2 ? B.bio[3 + (t.seed & 1)] : q < .35 ? B.tleaf[1] : B.tleaf[0]; }, 1);   // a tall jungle tree, some with blossoms that glow at night
      else {
        const pine = b === 0 && k === 4, birch = k === 2 && b !== 5;
        const lf = b === 4 ? B.aleaf[k % 3] : b === 5 ? B.leaf[4] : B.leaf[k === 3 ? 3 : pine ? 2 : k % 2], lf2 = far2 ? null : b === 4 ? B.aleaf[(k + 1) % 3] : b === 5 ? B.pleaf : null;
        if (pine) { trunk(t, H * .9, B.bark, tw); blob(t, t.x + .5, t.y + H * .55, t.z + .5, Math.max(4, H * .22), H * .42, lf, lf2, true); }
        else Flora.draw(T.tree(t, birch ? 'birch' : 'leafy'), X0, Z0, X1, Z1, put, birch ? B.bark2 : B.bark, (x, y, z) => lf2 && hash2(x, y + z * 5, t.seed) < .3 ? lf2 : lf, 1);   // oaks, maples, birches, sakuras
      }
    }
  }
  // The trees of a far tile in the cubes of its level: the same generator as up close fills a coarse grid, a cube is kept
  // where enough of its voxels are leaves, wood keeps its real thickness inside its cube. Only the faces that show are made.
  lodTrees(X0, Z0, size, step, hs, N, hstep, qb, what) {
    const n = size / step, hk = step / hstep, wmin = step * step >> 1, NY = Math.ceil(LSY / step), sh = Math.log2(step), thr = Math.max(3, step * step * step * (step > 16 ? .05 : step > 8 ? .12 : .3) | 0), lc = _tc, li = _ti, bc = _tb, bi = _tw, bb = _tx;
    let j0 = NY, j1 = -1;
    // the roads are kept clear here too, as up close (_kp): a cube column on a road or a path takes no tree below the height of a bus
    // (asked once per column, when a tree first reaches it; worlds since CLEAR_GW, whose generators already keep trunks off the roads)
    const T = this.T, lmg = LodMesh.on && T.gw >= LOD_GREEDY_GW, kp = T.gw >= CLEAR_GW && Roads.ok(T) ? new Int16Array(n * n).fill(-1) : null;
    // in an edited column a tree is drawn where the real blocks still have it (es: the edited columns of the tile, Land.lodData): one cut
    // down, blown away or dug out is gone from afar too, one still standing by a crater keeps its shape
    const es = this._mes;
    const put = (x, y, z, id, soft) => {
      const lx = x - X0, lz = z - Z0; if (lx < 0 || lx >= size || lz < 0 || lz >= size || y < 0 || y >= LSY) return;
      if (es && es.has(ckey(x >> 4, z >> 4)) && !this.modAt(x, y, z)) return;
      if (kp) { const o = (lz >> sh) * n + (lx >> sh); let v = kp[o]; if (v < 0) v = kp[o] = Roads.on(T, X0 + (lx >> sh << sh) + step / 2, Z0 + (lz >> sh << sh) + step / 2, step / 2, true) ? hs[((lz >> sh) * hk + 1) * N + (lx >> sh) * hk + 1] + KEEP : 0; if (y < v) return; }
      const j = y >> sh, c = (j * n + (lz >> sh)) * n + (lx >> sh); if (j < j0) j0 = j; if (j > j1) j1 = j;
      if (soft) { if (!lmg || !lc[c]) li[c] = id; if (lc[c] < 65535) lc[c]++; return; }
      const sx = lx & step - 1, sz = lz & step - 1, o = c * 4;
      if (!bc[c]) { bb[o] = bb[o + 1] = sx; bb[o + 2] = bb[o + 3] = sz; } else { if (sx < bb[o]) bb[o] = sx; if (sx > bb[o + 1]) bb[o + 1] = sx; if (sz < bb[o + 2]) bb[o + 2] = sz; if (sz > bb[o + 3]) bb[o + 3] = sz; }
      if (bc[c] < 255) bc[c]++; bi[c] = id;
    };
    this._lt = step; this.trees(X0, Z0, X0 + size - 1, Z0 + size - 1, put, what); this._lt = 0;   // _lt: the trees know the cube size they are drawn for
    if (j1 < 0) return -1e9;
    const lo = j0 * n * n, hi = (j1 + 1) * n * n, nn = n * n;
    // cubes under the ground are dropped (roots, the foot of a trunk on a slope)
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const g = hs[(k * hk + 1) * N + i * hk + 1] + 1; for (let j = j0; j <= j1 && (j + 1) * step <= g; j++) { const c = (j * n + k) * n + i; lc[c] = 0; bc[c] = 0; } }
    const L = c => lc[c] >= thr;
    if (lmg) LodMesh.trees(lc, li, thr, n, j0, j1, step, qb, this._fill);
    else for (let j = j0; j <= j1; j++) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const c = (j * n + k) * n + i; if (!L(c)) continue;
      const id = li[c], x = i * step, y = j * step, z = k * step;
      // sides along x: runs along z; tops, bottoms and sides along z: runs along x
      if ((i === n - 1 || !L(c + 1)) && !(k && L(c - n) && li[c - n] === id && (i === n - 1 || !L(c - n + 1)))) { let m = 1; while (k + m < n && L(c + m * n) && li[c + m * n] === id && (i === n - 1 || !L(c + m * n + 1))) m++; qb.push(x + step - 1, y, z, 0, step, m * step, id, 255); }
      if ((!i || !L(c - 1)) && !(k && L(c - n) && li[c - n] === id && (!i || !L(c - n - 1)))) { let m = 1; while (k + m < n && L(c + m * n) && li[c + m * n] === id && (!i || !L(c + m * n - 1))) m++; qb.push(x, y, z, 1, step, m * step, id, 255); }
      if ((j === j1 || !L(c + nn)) && !(i && L(c - 1) && li[c - 1] === id && (j === j1 || !L(c - 1 + nn)))) { let m = 1; while (i + m < n && L(c + m) && li[c + m] === id && (j === j1 || !L(c + m + nn))) m++; qb.push(x, y + step - 1, z, 2, step, m * step, id, 255); }
      if ((j === j0 || !L(c - nn)) && !(i && L(c - 1) && li[c - 1] === id && (j === j0 || !L(c - 1 - nn)))) { let m = 1; while (i + m < n && L(c + m) && li[c + m] === id && (j === j0 || !L(c + m - nn))) m++; qb.push(x, y, z, 3, step, m * step, id, 255); }
      if ((k === n - 1 || !L(c + n)) && !(i && L(c - 1) && li[c - 1] === id && (k === n - 1 || !L(c - 1 + n)))) { let m = 1; while (i + m < n && L(c + m) && li[c + m] === id && (k === n - 1 || !L(c + m + n))) m++; qb.push(x, y, z + step - 1, 4, m * step, step, id, 255); }
      if ((!k || !L(c - n)) && !(i && L(c - 1) && li[c - 1] === id && (!k || !L(c - 1 - n)))) { let m = 1; while (i + m < n && L(c + m) && li[c + m] === id && (!k || !L(c + m - n))) m++; qb.push(x, y, z, 5, m * step, step, id, 255); }
    }
    // wood: a box of its real width per cube, the same boxes one over another become one; a twig thinner than half a cube
    // of this level is finer than the eye resolves there and is left out
    const W = c => bc[c] >= wmin && !L(c);
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = j0; j <= j1; j++) {
      const c = (j * n + k) * n + i; if (!W(c)) continue;
      if (lmg && step >= 4 && j > j0 && (L(c + nn) ? (i > 0 && L(c - 1)) + (i + 1 < n && L(c + 1)) + (k > 0 && L(c - n)) + (k + 1 < n && L(c + n)) >= 2 : 0)) continue;
      const o = c * 4, id = bi[c], full = lmg && step >= 4;
      const bx0 = full ? (bc[c] >= step * step ? 0 : 1) : bb[o], bx1 = full ? (bc[c] >= step * step ? step - 1 : step - 2) : bb[o + 1];
      const bz0 = full ? bx0 : bb[o + 2], bz1 = full ? bx1 : bb[o + 3];
      let m = 1;
      for (; j + m <= j1; m++) {
        const d = c + m * nn, e = d * 4; if (!W(d) || bi[d] !== id) break;
        const dx0 = full ? (bc[d] >= step * step ? 0 : 1) : bb[e], dx1 = full ? (bc[d] >= step * step ? step - 1 : step - 2) : bb[e + 1];
        const dz0 = full ? dx0 : bb[e + 2], dz1 = full ? dx1 : bb[e + 3];
        if (dx0 !== bx0 || dx1 !== bx1 || dz0 !== bz0 || dz1 !== bz1) break;
      }
      const x0 = i * step + bx0, x1 = i * step + bx1 + 1, z0 = k * step + bz0, z1 = k * step + bz1 + 1, y0 = j * step, y1 = (j + m) * step;
      const cov = (ok, dc) => { if (!lmg || !ok) return false; for (let s = 0; s < m; s++) { const nb = c + s * nn + dc; if (!L(nb) && !(bx0 === 0 && bx1 === step - 1 && W(nb) && bc[nb] >= step * step)) return false; } return true; };
      if (j + m > j1 || !L(c + m * nn)) qb.push(x0, y1 - 1, z0, 2, z1 - z0, x1 - x0, id, 255);
      if (!cov(bx1 === step - 1 && i + 1 < n, 1)) qb.push(x1 - 1, y0, z0, 0, y1 - y0, z1 - z0, id, 255);
      if (!cov(bx0 === 0 && i > 0, -1)) qb.push(x0, y0, z0, 1, y1 - y0, z1 - z0, id, 255);
      if (!cov(bz1 === step - 1 && k + 1 < n, n)) qb.push(x0, y0, z1 - 1, 4, x1 - x0, y1 - y0, id, 255);
      if (!cov(bz0 === 0 && k > 0, -n)) qb.push(x0, y0, z0, 5, x1 - x0, y1 - y0, id, 255);
      j += m - 1;
    }
    lc.fill(0, lo, hi); bc.fill(0, lo, hi);
    return (j1 + 1) * step;
  }
  // ---- far simplified tiles: heights and "boxes" straight from the landscape function ----
  buildLod(tx, tz, size, step, quant, k) { return this.lodTile(this.lodData(tx, tz, size, step, quant, this.rayK(k)), k); }
  // is level k drawn by the ray (see 33_ray.js): then its tiles are fields of columns, not meshes
  rayK(k) { return this.inf && !this.opt.hole && !this.lodU && RayFar.on && k >= RAYK && Walk.w === this ? 1 : 0; }   // the big map (lodU) looks straight down at one level: meshes there
  // the far tiles of the levels the ray may take are dropped (the switch was turned, or the ray failed): they come back in the other kind.
  // (Not when the ray's texture changes its side: since build 558 the tiles move, RayFar.resize.)
  // (the finished tiles that wait to be taken go too, of every level, and stop being asked for: lodPump is what lets a tile out of lpend,
  // and builds 460 to 502 emptied the list here without it. The frame-rate controller moves the view radius, the ray horizon changes the
  // size of its texture with it, and every tile that waited at that moment stayed "asked for" for good: after a fast flight the land
  // under the player never came until the page was loaded again)
  rayDrop() { for (let k = RAYK; k < LODN; k++) { const m = this.lods[k]; for (const l of m.values()) l.mesh.free(); m.clear(); } this.lplan = null; for (const r of this.lready) { const id = r.k + ckey(r.tx, r.tz) * 8; if (this.lpend.get(id) === r.j) this.lpend.delete(id); } this.lready.length = 0; }
  // Far tiles that are asked for (lpend) and that nobody holds: no job of a worker, no read of a kept tile, no finished tile waiting to be
  // taken. There must be none: such a tile is never asked for again, a hole for good. fix: they are let go (the next plan asks again).
  // Every plan checks (a few hundred numbers) and writes what it finds into the log, so a report shows a leak instead of a player
  // loading the page again.
  lodLost(fix) {
    if (!this.lpend.size) return 0; const R = new Set(); for (const r of this.lready) R.add(r.j); let n = 0;
    for (const [id, j] of this.lpend) if (!LodPool.jobs.has(j) && !FarCache.out.has(j) && !R.has(j)) { n++; if (fix) this.lpend.delete(id); }
    return n;
  }
  // the tile for drawing from its data: the only part that needs the graphics (the data may come from a worker thread)
  lodTile(d, k) { if (d.f) return RayFar.put(this, k, Math.round(d.x0 / (d.x1 - d.x0)), Math.round(d.z0 / (d.z1 - d.z0)), d); const mesh = new QMesh(); mesh.upload(d); return { mesh, no: d.no, nt: d.nt, x0: d.x0, z0: d.z0, x1: d.x1, z1: d.z1, y0: d.y0, y1: d.y1, M: new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, d.x0, 0, d.z0, 1]) }; }
  // The tiles only this thread can build: those the player has changed (modT) and those under lava. Everything else, the street row with
  // the neighbours' houses in their real shape (slotSky) included, comes out of a worker byte for byte the same (gen.test workers): up to
  // build 407 the near levels over the street were built here, up to 130 ms in one frame while driving (tools/perf.mjs drive, taxi).
  // How soon far tile (k, tx, tz) is due in a worker (seconds, the scale of Land.due). A tile that only refines a place a coarser tile
  // already shows is due late; one over a place nothing shows yet (a hole) soon, except a tile of the 0.4 m level (one exact tile in size)
  // that exact voxels are wanted for: the columns are coming, so it is late too (on one worker at 60 m/s these stand-ins took a third of
  // the worker from the columns, and the exact land under the car was missing in a quarter of the frames instead of 4%)
  // (a hole of a coarser level is farther away: due later by LODW.far of the base for every level, still well before a tile that is late, so
  // the land fills in from the player outwards and the columns of the 3×3 are not kept waiting by the horizon)
  // (and what the camera does not see is due LOOK.turn later than the same tile in the picture)
  lodDue(k, tx, tz) { const size = LODT * (2 << k), out = this.vcam && !this.seen(tx * size, tz * size, tx * size + size, tz * size + size) ? LOOK.turn : 0; return (!this.lodHole(k, tx, tz) || !k && this.wantK && this.wantK.has(ckey(tx, tz)) ? LODW.late : LODW.due * (1 + k * LODW.far)) + out; }
  // far tile (k, tx, tz) would show a place nothing shows yet: no coarser tile is built over it, and the finer level (its four tiles, or
  // the exact voxels of the place for the 0.4 m level) is not all there either (the inner edge of a ring lies on the finer ring: on a
  // drive those tiles counted as holes and took the worker from the columns ahead).
  // A coarser tile counts only as a mesh (drawn wherever the finer level is missing, see draw): a field of the ray horizon (l.f) is
  // drawn in its own ring alone, so under it a finer place is a hole. After a fast flight those fields lie everywhere, and up to build
  // 502 every finer tile under them was "late": 3 s behind the columns, two hands a worker, with the ray drawing streaks there meanwhile.
  // A COARSER LEVEL STAYS UNTIL ITS FINER REPLACEMENT IS THERE. Is the place of tile (k, tx, tz) drawn by this level or the finer ones:
  // the tile itself is taken in, or each of its four quarters is (at the bottom: the exact voxels of the tile are built).
  covered(k, tx, tz) {
    if (this.lods[k].has(ckey(tx, tz))) return true;
    if (!k) return !!this.cols && this.fineWhole(tx, tz);
    return this.covered(k - 1, 2 * tx, 2 * tz) && this.covered(k - 1, 2 * tx + 1, 2 * tz) && this.covered(k - 1, 2 * tx, 2 * tz + 1) && this.covered(k - 1, 2 * tx + 1, 2 * tz + 1);
  }
  // may tile l of level k, nearer than its ring by now, go: only when the finer levels draw all of its place. Up to build 544 it went
  // by the distance alone: the finer tiles of a place the player flies to are still on their way (always, when the workers are slow),
  // so the land seen from afar was let go first and came back seconds later, and the hole showed the fog (white).
  lodPast(k, l) { const s = LODT * (2 << k), tx = Math.round(l.x0 / s), tz = Math.round(l.z0 / s); return !k || this.covered(k - 1, 2 * tx, 2 * tz) && this.covered(k - 1, 2 * tx + 1, 2 * tz) && this.covered(k - 1, 2 * tx, 2 * tz + 1) && this.covered(k - 1, 2 * tx + 1, 2 * tz + 1); }
  // and may a tile farther than its ring go: when a coarser tile that draws its place is taken in, or there is no room to keep it (LODKEEP
  // in lodPlan; up to build 568 the bound was a distance, 2.6 of the ring: a tile left behind went there whether or not its coarser tile had come,
  // and with the workers busy ahead it had not). What draws the place of a mesh tile: any coarser
  // mesh tile (it owns every quarter the finer level has not built), or the first field of the ray horizon (drawn inside its ring
  // where the meshes are missing, rayIn); of a field: the field of the next level (the ray reads one level up or down, FS_RAY).
  lodOver(k, l, top, owe) {
    const s = LODT * (2 << k), f = !!this.rayK(k), to = Math.min(f ? k + 1 : this.rayK(RAYK) ? RAYK : top, top); let tx = Math.round(l.x0 / s), tz = Math.round(l.z0 / s);
    for (let j = k + 1; j <= to; j++) { tx >>= 1; tz >>= 1; if (this.lods[j].has(ckey(tx, tz))) return true; }
    if (k >= top) return true;
    if (owe) { tx = Math.round(l.x0 / s); tz = Math.round(l.z0 / s); for (let j = k + 1; j <= to; j++) { tx >>= 1; tz >>= 1; owe.add(j + ckey(tx, tz) * 8); } }   // (the tiles this one waits for: wanted as much as the tiles ahead, lodPlan)
    return false;
  }
  // and may a tile of a level over the top one go (the rings grew, the binoculars: the top level reaches the edge of the view now): when
  // the top level draws all of its place that the top level is wanted at (the ray reads one level up where its own is not loaded, FS_RAY).
  // Up to build 557 such a tile went at once, and the land past the old ring of the new top level was blank until its tiles were made.
  lodAbove(k, l, top) { if (top < RAYK || !l.f) return true; const s = LODT * (2 << k); return this.lodTopHas(k, Math.round(l.x0 / s), Math.round(l.z0 / s), top); }
  lodTopHas(k, tx, tz, top) {
    if (k > top) return this.lodTopHas(k - 1, 2 * tx, 2 * tz, top) && this.lodTopHas(k - 1, 2 * tx + 1, 2 * tz, top) && this.lodTopHas(k - 1, 2 * tx, 2 * tz + 1, top) && this.lodTopHas(k - 1, 2 * tx + 1, 2 * tz + 1, top);
    if (this.lods[k].has(ckey(tx, tz))) return true;
    const s = LODT * (2 << k), x0 = tx * s, z0 = tz * s, px = this.px, pz = this.pz;   // (not wanted there: past the view, or nearer than its ring with the finer levels there)
    return Math.hypot(Math.max(x0 - px, 0, px - x0 - s), Math.max(z0 - pz, 0, pz - z0 - s)) > this.farR() * 1.08 || Math.hypot(Math.max(px - x0, x0 + s - px), Math.max(pz - z0, z0 + s - pz)) < this.lodR(k) * .92 && this.covered(k - 1, 2 * tx, 2 * tz) && this.covered(k - 1, 2 * tx + 1, 2 * tz) && this.covered(k - 1, 2 * tx, 2 * tz + 1) && this.covered(k - 1, 2 * tx + 1, 2 * tz + 1);
  }
  // How far inside its ring the first level of the ray horizon must be drawn (a share of the ring's inner radius, 1: not at all): from
  // the nearest of its tiles that the mesh levels do not cover yet. The meshes drawn before it hide it wherever they are (the depth
  // test), so the field shows only through their holes. Looked at a few times a second while far tiles are on their way.
  rayIn() {
    if (!this.ltodo.length && !this.lpend.size && !this.lready.length && !this.lloc.length) return this.rin = 1;
    if (this.rinT-- > 0) return this.rin; this.rinT = 6;
    const k = RAYK, rin = this.lodR(k), px = this.px, pz = this.pz; let d = rin;
    for (const l of this.lods[k].values()) { const dn = Math.hypot(Math.max(l.x0 - px, 0, px - l.x1), Math.max(l.z0 - pz, 0, pz - l.z1)); if (dn < d && !this.lodPast(k, l)) d = dn; }
    return this.rin = d >= rin ? 1 : Math.max(.05, (d - 64) / rin);
  }
  lodHole(k, tx, tz) { const L = this.lods; if (!L) return true;
    // (a field itself shows only inside its own ring, and nothing else shows there: a hole exactly when it reaches into the ring, whatever
    // is built under or over it; the rest of the plan's margin is seen nowhere)
    if (this.rayK(k)) { const s = LODT * (2 << k), x0 = tx * s, z0 = tz * s, px = this.px, pz = this.pz, R = this.farR();
      return Math.hypot(Math.max(x0 - px, 0, px - x0 - s), Math.max(z0 - pz, 0, pz - z0 - s)) < (k >= this.lodTop() ? R : Math.min(R, this.lodR(k + 1))) * 1.03 && Math.hypot(Math.max(px - x0, x0 + s - px), Math.max(pz - z0, z0 + s - pz)) > this.lodR(k) * .97; }
    if (k) { const m = L[k - 1], a = m.get(ckey(2 * tx, 2 * tz)), b = m.get(ckey(2 * tx + 1, 2 * tz)), c = m.get(ckey(2 * tx, 2 * tz + 1)), d = m.get(ckey(2 * tx + 1, 2 * tz + 1)); if (a && b && c && d && !a.f && !b.f && !c.f && !d.f) return false; }
    else if (this.cols && this.fineReady(tx, tz)) return false;
    const s = LODT * (2 << k), x = (tx + .5) * s, z = (tz + .5) * s; for (let j = k + 1; j < LODN; j++) { const S = LODT * (2 << j), l = L[j].get(ckey(Math.floor(x / S), Math.floor(z / S))); if (l && !l.f) return false; } return true; }
  lodLocal(k, tx, tz) { return !!this.modT && this.modT[k].has(ckey(tx, tz)) || this.lbad.size > 0 && this.lbad.has(k + ckey(tx, tz) * 8) || Lava.far(this, LODT * (2 << k), tx, tz); }   // (lbad: a worker failed at it, LodPool.bad)
  lodData(tx, tz, size, step, quant, fld) {
    const T = this.T, B = this.B, n = size / step, X0 = tx * size, Z0 = tz * size, N = n + 2, hs = new Int16Array(N * N), sf = new Uint16Array(N * N), wsf = new Uint16Array(N * N), hf = new Float32Array(N * N), wls = new Int16Array(N * N), red = new Uint8Array(N * N), big = step > 4, huge = step > 16, vast = step > 32, tg = step <= 4 ? new Uint16Array(N * N) : null, ts = tg ? new Uint16Array(N * N) : null, FF = tg ? this._ff || (IN_WORKER ? this.ffx() : null) : null;
    T.q = big ? step : 0;   // coarse levels ask the generator for their own scale: octaves finer than two cells are skipped
    const bore = !fld && step <= 8 && typeof Cover !== 'undefined', rda = bore ? new Uint8Array(N * N) : null; let bo = null, bmin = 1e9;   // (bores on the levels of cubes up to 8 cells: those the game draws as meshes)
    // hs, hf: the top solid cell of each sample, as modLay and Lava.lay read it from real columns. The ground of gen fills y < floor(h),
    // so its top cell is floor(h) - 1 (until build 424 it was h: every far level stood a cell over the exact voxels, and where the two
    // met, a step crossed the road: at night the head lights lit its riser as a bright line, and the raised road beyond it only at a graze)
    const scoped = size <= ST_G; if (scoped) T.colBegin(X0 - step * 2, Z0 - step * 2, X0 + size + step * 2, Z0 + size + step * 2);
    try {
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
        const x = X0 + (i - 1) * step + step / 2, z = Z0 + (k - 1) * step + step / 2, ib = (T.isl || T.rv) && z >= ROAD.side0 && z <= ROAD.side1 && T.brg(x);
        const h0 = ib ? Math.max(T.at(x, z), LG) : T.at(x, z), rdv = T.rd && 2 * RD_CLS[T.rd].w >= step * .75 ? T.rd : 0, h = rdv && T.rdb > h0 ? T.rdb : h0, hq = Math.floor((Math.floor(h) - 1) / quant) * quant;
        if (bore) { if (T.rd) rda[k * N + i] = 1; if (T.tn || T.rtn) { const o = Cover.at(this, T, Math.floor(x), Math.floor(z), step <= 4 ? step : 0); if (o) (bo || (bo = new Array(N * N)))[k * N + i] = o; } }
        let s;
        const rs = T.flat > .999 || ib ? T.road(Math.floor(x), Math.floor(z)) : 0;
        if (rs) s = rs === 2 || rs === 3 ? B.walk : rs === 5 ? B.dirt : B.asph;
        else if (T.lk) s = B.asph;
        else if (rdv) s = rdv === 1 ? B.dirt : rdv === 7 ? Rail.pal(this).bal : B.asph;
        else s = (this._nc = T.flat > 0 || T.pool, this.surf(x, z, h, h > LG + 60 ? 2 : 0, T.b, T.m, T.f, T.rk, T.sand, 1, T.lf, T.lf === 4 && T.lq <= (T.vq ? Volc.reach(T.vq) : 1)));
        if ((rs || T.lk || rdv && rdv !== 7) && T.b === 1 && !T.pool) s = B.snow;   // the roads of a snowy land under snow from afar too (near: col)
        if (step >= 32 && !this._nc && !rs && !T.lk && !rdv && (s === B.grass || s === B.agrass || s === B.pgrass || this._ff && this._ff.k.has(s))) s = this.surfMaj(x, z, h, step, s);
        if (FF && !this._nc && !rs && !T.lk && !rdv && h >= WL + 2 && !T.pool) { tg[k * N + i] = this.lodGrass(x, z, s, step, FF); ts[k * N + i] = s; }
        const cl = T.cl && T.pool === T.cl ? T.cl : 0; red[k * N + i] = T.lf === 1 ? 1 : 0;   // cl: the lake in the crater of a sleeping volcano is seen from afar
        hs[k * N + i] = T.pool && !cl ? Math.min(hq, T.pool - 5) : hq; hf[k * N + i] = (T.pool ? Math.min(h, T.pool - 4) : h) - 1; sf[k * N + i] = s; wls[k * N + i] = cl || WL; wsf[k * N + i] = cl ? (h < cl ? B.water : 0) : h < WL ? (frozen(T.b, T.pool) ? B.ice : T.b === 7 ? B.swater : T.pool ? B.water : this.wid(T.sea, WL - h)) : 0;
      }
    } finally { if (scoped) T.colEnd(); }
    Settle.lodSurf(this, X0, Z0, step, N, sf);
    Air.lodSurf(this, X0, Z0, step, N, sf);
    // What was edited is seen edited from afar (Anton, build 487: the old garden and its trees stood over a crater seen from 200 cells).
    // An edited column shows its real blocks: its samples take the real tops (modLay), and nothing the generator knows of the place is
    // drawn over it: no box of a house or a tree, no wood grown into the ground, and a tree in cubes only where the real blocks have it
    this._mch = null; const es = this.modC && this.modC.size ? new Set() : null, me = es ? new Uint8Array(N * N) : null;
    this.modLay(X0, Z0, step, quant, N, hs, hf, sf, wsf, wls, me, es); const med = es && es.size ? me : null;
    Lava.lay(this, X0, Z0, step, quant, N, hs, hf, sf, wsf, wls);
    // the tall grass of the meadows (see gen): on the 0.4 m level a cube of it stands on the ground as often as the grass covers that
    // place, on the 0.8 m level the ground takes its colour. Without it a meadow went bare where the exact voxels end (and in front of a
    // fast car until they came). Only where nothing laid over the ground since (towns, airports, edits, lava)
    if (FF) for (let q = 0; q < N * N; q++) if (tg[q] && sf[q] === ts[q]) { if (step === 2) hs[q] += 2; sf[q] = tg[q]; }
    let wlo = 255; for (let q = 0; q < N * N; q++) if (wls[q] < wlo) wlo = wls[q];
    T.q = 0;
    // Ordinary trees are smaller than a cube of the coarse levels, so there a wood is part of the ground: a cube turns into
    // a crown as often as crowns cover its cell (the same wood up close and from afar, cube for cube in neighbouring tiles).
    if (step > 8 && step <= 64 && !this.opt.hole) {
      const acc = new Float32Array(N * N), tp = new Int16Array(N * N), lid = new Uint16Array(N * N);
      for (const t of T.smalls(X0 - step, Z0 - step, X0 + size + step - 1, Z0 + size + step - 1, [])) {
        if (t.b === 2 && !t.palm) continue;
        const i = Math.floor((t.x - X0) / step) + 1, k = Math.floor((t.z - Z0) / step) + 1; if (i < 0 || k < 0 || i >= N || k >= N) continue;
        const q = k * N + i, r = t.sp ? Sp.cr(t) : Math.max(3, t.H * .26), y = t.y + t.H * .8; if (!r) continue; acc[q] += 4 * r * r; if (y > tp[q]) { tp[q] = y; lid[q] = this.sleaf(t); }
      }
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const q = k * N + i; if (acc[q] && !wsf[q] && !(med && med[q]) && acc[q] / (step * step) > hash2(X0 / step + i, Z0 / step + k, 4177) && tp[q] > hs[q]) { hs[q] = Math.floor(tp[q] / quant) * quant; sf[q] = lid[q]; } }
    }
    const lmg = LodMesh.on && T.gw >= LOD_GREEDY_GW;
    if (lmg && step >= 4 && !med) {
      const q2 = step * 2;
      for (let q = 0; q < N * N; q++) if (wsf[q] && wls[q] - hs[q] >= q2) hs[q] = Math.floor(hs[q] / q2) * q2;
    }
    _lq.n = 0; _lt.n = 0;
    const side = id => this.pm[id] === MAT.grass ? B.dirt : id;
    // Every level is made of cubes: coarse levels are the same stepped boxes with a bigger cell, never a sloped surface.
    const sm = []; let ymax = -1e9;
    // a field for the ray: the top of every column and what it is made of; boxes (trees, houses) raise the columns they cover
    const ft = fld ? new Int16Array(n * n) : null, fi = fld ? new Uint16Array(n * n) : null;
    const fc = fld && step <= 2 << RAYK + RAYC - 1, fg = fc ? new Int16Array(n * n) : null, fcb = fc ? new Int16Array(n * n) : null, fct = fc ? new Int16Array(n * n) : null, fci = fc ? new Uint16Array(n * n) : null, ftr = fc ? new Uint8Array(n * n) : null;
    if (fld) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const q = (k + 1) * N + i + 1; if (wsf[q]) { ft[k * n + i] = wls[q]; fi[k * n + i] = wsf[q]; } else { ft[k * n + i] = hs[q] + 1; fi[k * n + i] = sf[q]; } if (fc) fg[k * n + i] = ft[k * n + i]; }
    // From the 0.8 m level out a cell is about the size of a pixel or smaller, and the ground is one sloped surface (GridMesh):
    // a third of the triangles of steps with their side walls, and no step can be seen at that size anyway. Each cell stays
    // one flat colour; a steep one takes the colour of a cliff, as a side wall would.
    // Only where it is the smaller choice: a plain or a lake is a few big merged tops, cheaper than the fixed 17 KB grid;
    // hills, where side walls are most of the faces, become the grid (fewer bytes and about a third of the triangles).
    const key = new Int32Array(n * n), top = (y, f) => {
      for (let k = 0; k < n; k++) for (let i = 0; i < n;) {
        const m = key[k * n + i]; if (!m) { i++; continue; }
        let w = 1, d = 1; while (i + w < n && key[k * n + i + w] === m) w++;
        grow: for (; k + d < n; d++) for (let j = 0; j < w; j++) if (key[(k + d) * n + i + j] !== m) break grow;
        for (let b = 0; b < d; b++) for (let j = 0; j < w; j++) key[(k + b) * n + i + j] = 0;
        f(i * step, y < 0 ? (m >> 16) - 1 : y, k * step, d * step, w * step, m & 0xffff); i += w;
      }
    };
    let slope = !fld && step >= 4 && step <= 128 && n === GRID_N, gbuf = null;
    if (slope && !lmg) {
      let f = 0; for (let k = 1; k <= n; k++) for (let i = 1; i <= n; i++) { const q = k * N + i, h = hs[q]; f += (hs[q + 1] < h) + (hs[q - 1] < h) + (hs[q + N] < h) + (hs[q - N] < h); }
      const kk = new Int32Array(n * n); for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const q = (k + 1) * N + i + 1; kk[k * n + i] = (hs[q] + 1) << 16 | sf[q]; }
      for (let k = 0; k < n && f <= (n + 1) * (n + 1); k++) for (let i = 0; i < n;) {   // the greedy tops, only counted
        const m = kk[k * n + i]; if (!m) { i++; continue; }
        let w = 1, d = 1; while (i + w < n && kk[k * n + i + w] === m) w++;
        grow: for (; k + d < n; d++) for (let j = 0; j < w; j++) if (kk[(k + d) * n + i + j] !== m) break grow;
        for (let b = 0; b < d; b++) for (let j = 0; j < w; j++) kk[(k + b) * n + i + j] = 0;
        f++; i += w;
      }
      slope = f > (n + 1) * (n + 1);   // a face record and a grid vertex are both 16 bytes
    }
    if (!fld && (!slope || lmg)) {
      for (let k = 1; k <= n; k++) for (let i = 1; i <= n; i++) {
        const q = k * N + i, h = hs[q], id = sf[q], x = (i - 1) * step, z = (k - 1) * step, sd = red[q] ? this.rfx().red[(h / 3 | 0) % 12] : side(id);
        const lim = quant * 5;   // gentle steps get the surface colour (as up close), cliffs get dirt/rock
        let d = hs[q + 1]; if (d < h) _lq.push(x + step - 1, d + 1, z, 0, h - d, step, h - d > lim ? sd : id, 255);
        d = hs[q - 1]; if (d < h) _lq.push(x, d + 1, z, 1, h - d, step, h - d > lim ? sd : id, 255);
        d = hs[q + N]; if (d < h) _lq.push(x, d + 1, z + step - 1, 4, step, h - d, h - d > lim ? sd : id, 255);
        d = hs[q - N]; if (d < h) _lq.push(x, d + 1, z, 5, step, h - d, h - d > lim ? sd : id, 255);
      }
      for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const q = (k + 1) * N + i + 1; key[k * n + i] = (hs[q] + 1) << 16 | sf[q]; }
      top(-1, (x, y, z, a, b, id) => _lq.push(x, y, z, 2, a, b, id, 255));
      if (slope && lmg) {
        LodMesh.coalesce(_lq, this._fill);
        if (_lq.n > n * n) _lq.n = 0; else slope = false;
      }
    }
    if (slope) {
      const V = n + 1, i16 = new Int16Array(V * V * 8), u8 = new Uint8Array(i16.buffer), lim = quant * 5; gbuf = i16.buffer;
      for (let b = 0; b < V; b++) for (let a = 0; a < V; a++) {
        const q00 = b * N + a, y = (hs[q00] + hs[q00 + 1] + hs[q00 + N] + hs[q00 + N + 1]) / 4 + 1, v = b * V + a, o = v * 16;
        i16[v * 8] = a * step * 4; i16[v * 8 + 1] = Math.round(y * 4); i16[v * 8 + 2] = b * step * 4; i16[v * 8 + 3] = 0;
        const q = (b ? b : 1) * N + (a ? a : 1), h = hs[q], id = sf[q];   // the vertex of cell (a−1, b−1): its own colour
        const st = Math.max(Math.abs(hs[q + 1] - h), Math.abs(hs[q - 1] - h), Math.abs(hs[q + N] - h), Math.abs(hs[q - N] - h)) > lim;
        this._fill(st ? (red[q] ? this.rfx().red[(h / 3 | 0) % 12] : side(id)) : id, u8, o); u8[o + 11] = 255; u8[o + 12] = 6; u8[o + 15] = 0;
      }
    }
<<<<<<< HEAD
    if (!fld && !slope) for (let k = 1; k <= n; k++) for (let i = 1; i <= n; i++) {
      const q = k * N + i, h = hs[q], id = sf[q], x = (i - 1) * step, z = (k - 1) * step, sd = red[q] ? this.rfx().red[(h / 3 | 0) % 12] : side(id);
      const lim = quant * 5;   // gentle steps get the surface colour (as up close), cliffs get dirt/rock
      const bq = bo && bo[q], bt = bq ? bq[0] + bq[1] - 1 : -1e9;   // over the mouth of a bore the face of the mountain begins at the crown: the mouth is open from afar too
      let d = Math.max(hs[q + 1], bt); if (d < h) _lq.push(x + step - 1, d + 1, z, 0, h - d, step, h - d > lim ? sd : id, 255);
      d = Math.max(hs[q - 1], bt); if (d < h) _lq.push(x, d + 1, z, 1, h - d, step, h - d > lim ? sd : id, 255);
      d = Math.max(hs[q + N], bt); if (d < h) _lq.push(x, d + 1, z + step - 1, 4, step, h - d, h - d > lim ? sd : id, 255);
      d = Math.max(hs[q - N], bt); if (d < h) _lq.push(x, d + 1, z, 5, step, h - d, h - d > lim ? sd : id, 255);
    }
    // A way under the ground in the cubes of the level (Cover, 35_tunnel.js): the floor, the crown and the walls of its bore, seen from
    // inside. A wall stands where the neighbour sample is rock (its land over the floor); towards a sample of open land (the cutting
    // before the mouth) the bore is open; between two samples of the bore a step of the floor or of the crown is closed.
    if (bo) for (let k = 1; k <= n; k++) for (let i = 1; i <= n; i++) {
      const q = k * N + i, o = bo[q]; if (!o) continue;
      const x = (i - 1) * step, z = (k - 1) * step, y = o[0], top = y + o[1]; if (y - 1 < bmin) bmin = y - 1;
      _lq.push(x, y - 1, z, 2, step, step, o[2], 255); _lq.push(x, top, z, 3, step, step, o[4] || o[3], 255);
      for (let e = 0; e < 4; e++) {
        const nq = q + (e === 0 ? 1 : e === 1 ? -1 : e === 2 ? N : -N), b = bo[nq], y1 = b ? Math.min(top, b[0]) : rda[nq] ? Math.min(top, hs[nq] + 1) : top, y2 = b ? Math.max(y, b[0] + b[1]) : top;
        for (let s2 = 0; s2 < 2; s2++) { const a0 = s2 ? y2 : y, a1 = s2 ? top : y1, id = s2 ? o[3] : b ? o[2] : o[3]; if (a1 <= a0) continue;
          if (e === 0) _lq.push(x + step, a0, z, 1, a1 - a0, step, id, 255); else if (e === 1) _lq.push(x - 1, a0, z, 0, a1 - a0, step, id, 255);
          else if (e === 2) _lq.push(x, a0, z + step, 5, step, a1 - a0, id, 255); else _lq.push(x, a0, z - 1, 4, step, a1 - a0, id, 255); }
      }
    }
=======
>>>>>>> work/ram-gpu-perf
    // Skirts: where the border of the tile has no side face of its own, a short wall goes down from the surface. A tile next
    // to exact voxels or to another level rarely meets it at the same height, and the slit would show the sky.
    if (!fld) { const sk = Math.max(2, step), inBore = q => bo && bo[q] && hs[q] + 1 - sk < bo[q][0] + bo[q][1];
      for (let e = 0; e < 4; e++) for (let i = 1; i <= n;) {
        const q0 = e === 0 ? N + i : e === 1 ? n * N + i : e === 2 ? i * N + 1 : i * N + n, out = e === 0 ? -N : e === 1 ? N : e === 2 ? -1 : 1, dq = e < 2 ? 1 : N, h = hs[q0], id = sf[q0];
        if (hs[q0 + out] < h || inBore(q0)) { i++; continue; }
        let j = i + 1; while (j <= n && hs[q0 + (j - i) * dq] === h && sf[q0 + (j - i) * dq] === id && hs[q0 + (j - i) * dq + out] >= h && !inBore(q0 + (j - i) * dq)) j++;
        const a0 = (i - 1) * step, len = (j - i) * step, y = h + 1 - sk;
        if (e === 0) _lq.push(a0, y, 0, 5, len, sk, id, 255); else if (e === 1) _lq.push(a0, y, size - 1, 4, len, sk, id, 255);
        else if (e === 2) _lq.push(0, y, a0, 1, sk, len, id, 255); else _lq.push(size - 1, y, a0, 0, sk, len, id, 255);
        i = j;
      } }
    if (!fld) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const q = (k + 1) * N + i + 1; key[k * n + i] = wsf[q] && wls[q] << 16 | wsf[q]; }
    if (!fld) top(-1, (x, y, z, a, b, id) => (id === B.ice ? _lq : _lt).push(x, y, z, 2, a, b, id, 255));
    const quads = (qb, x0, y0, z0, x1, y1, z1, id) => {
      qb.push(x0, y1 - 1, z0, 2, z1 - z0, x1 - x0, id, 255);
      qb.push(x1 - 1, y0, z0, 0, y1 - y0, z1 - z0, id, 255); qb.push(x0, y0, z0, 1, y1 - y0, z1 - z0, id, 255);
      qb.push(x0, y0, z1 - 1, 4, x1 - x0, y1 - y0, id, 255); qb.push(x0, y0, z0, 5, x1 - x0, y1 - y0, id, 255);
    };
    // does the rectangle (tile coordinates) cross an edited column? (the columns edited are few: each is asked)
    const boxEd = (x0, z0, x1, z1) => { const a0 = X0 + x0 >> 4, a1 = X0 + x1 - 1 >> 4, b0 = Z0 + z0 >> 4, b1 = Z0 + z1 - 1 >> 4; for (const key of es) { const c = this.cols.get(key); if (c.cx >= a0 && c.cx <= a1 && c.cz >= b0 && c.cz <= b1) return true; } return false; };
    // box [x0,x1)×[y0,y1)×[z0,z1) in tile coordinates, clipped to its borders
    const box = fld ? (qb, x0, y0, z0, x1, y1, z1, id) => {
      y0 = Math.round(y0); y1 = Math.min(LSY, Math.round(y1)); if (x1 <= x0 || z1 <= z0 || y1 <= y0) return;
      let i0 = Math.ceil(x0 / step - .5), i1 = Math.floor(x1 / step - .5), k0 = Math.ceil(z0 / step - .5), k1 = Math.floor(z1 / step - .5);
      const lf = fc && this.pm[id] === MAT.leaves, thin = x1 - x0 < step * .75 || z1 - z0 < step * .75, lim = step * (lf ? .4 : .75);
      // a thin thing on the ground under a crown is a trunk: the shader draws it inside its cell
      if (fc && thin && !lf && y1 - y0 > 8) { const i = Math.floor((x0 + x1) / 2 / step), k = Math.floor((z0 + z1) / 2 / step); if (i >= 0 && i < n && k >= 0 && k < n && y0 <= ft[k * n + i] + 2) ftr[k * n + i] = 1; return; }
      if (i1 < i0) { if (x1 - x0 < lim) return; i0 = i1 = Math.floor((x0 + x1) / 2 / step); }
      if (k1 < k0) { if (z1 - z0 < lim) return; k0 = k1 = Math.floor((z0 + z1) / 2 / step); }
      for (let k = Math.max(0, k0); k <= Math.min(n - 1, k1); k++) for (let i = Math.max(0, i0); i <= Math.min(n - 1, i1); i++) {
        const q = k * n + i; if (med && med[(k + 1) * N + i + 1]) continue;   // an edited column shows its real blocks
        // a box that hangs in the air (a crown, an awning) goes to the layer of slabs, the rest raises the column
        if (fc && (y0 > ft[q] + 2 || lf && y0 > fg[q] + 2)) { if (!fct[q] || y0 < fcb[q]) fcb[q] = y0; if (y1 > fct[q]) { fct[q] = y1; fci[q] = id; } }
        else if (y1 > ft[q]) { ft[q] = y1; fi[q] = id; }
      }
    } : (qb, x0, y0, z0, x1, y1, z1, id) => {
      x0 = Math.max(0, Math.round(x0)); z0 = Math.max(0, Math.round(z0)); x1 = Math.min(size, Math.round(x1)); z1 = Math.min(size, Math.round(z1)); y0 = Math.round(y0); y1 = Math.min(LSY, Math.round(y1));
      if (x1 <= x0 || z1 <= z0 || y1 <= y0) return;
      if (y1 > ymax) ymax = y1;
      // over edited columns the box is not drawn (they show their real blocks): it is cut into the rows of columns it crosses, and
      // each run of columns nobody edited is a box of its own
      if (med && boxEd(x0, z0, x1, z1)) {
        for (let cz = Z0 + z0 >> 4; cz <= Z0 + z1 - 1 >> 4; cz++) { const a = Math.max(z0, cz * 16 - Z0), b = Math.min(z1, cz * 16 + 16 - Z0), c1 = X0 + x1 - 1 >> 4; let run = -1;
          for (let cx = X0 + x0 >> 4; cx <= c1 + 1; cx++) { const free = cx <= c1 && !es.has(ckey(cx, cz)); if (free) { if (run < 0) run = Math.max(x0, cx * 16 - X0); } else if (run >= 0) { quads(qb, run, y0, a, Math.min(x1, cx * 16 - X0), y1, b, id); run = -1; } } }
        return;
      }
      quads(qb, x0, y0, z0, x1, y1, z1, id);
    };
    // the nearest levels keep the real shape of every tree in their own cubes; farther the giants are a few boxes and the
    // ordinary trees are part of the ground (see above)
    const vox = !fld && step <= 8;
    if (vox) {
      // the crowns of the giants are made of 4-cell blocks: the nearest level takes them in those blocks too (the same shape in half the faces)
      this._mes = med ? es : null;
      ymax = Math.max(ymax, this.lodTrees(X0, Z0, size, step, hs, N, step, _lq, 2));
      if (step <= 4) ymax = Math.max(ymax, this.lodTrees(X0, Z0, size, 4, hs, N, step, _lq, 1));
      this._mes = null;
    }
    if (!vast && (!vox || step > 4)) for (const t of T.giants(X0, Z0, X0 + size - 1, Z0 + size - 1, [])) {
      const x = t.x - X0, z = t.z - Z0, lf = this.gleaf(t);
      if (!huge && x >= 0 && x < size && z >= 0 && z < size) box(_lq, x - t.r * .8, t.y, z - t.r * .8, x + t.r * .8, t.y + t.H * (t.b === 8 ? .62 : .8), z + t.r * .8, t.b === 8 ? B.dot : this.gbark(t));
      if (t.b === 8) { const r = t.H * .3; box(_lq, x - r, t.y + t.H * .62, z - r, x + r, t.y + t.H * .86, z + r, lf); }
      else if (huge) { const r = t.H * .3; box(_lq, x - r, t.y + t.H * .55, z - r, x + r, t.y + t.H * 1.02, z + r, lf); }
      else for (const c of T.clumps(t)) box(_lq, c[0] - X0 - c[3] * .72, c[1] - c[4] * .72, c[2] - Z0 - c[3] * .72, c[0] - X0 + c[3] * .72, c[1] + c[4] * .72, c[2] - Z0 + c[3] * .72, lf);
    }
    if (step <= 8 && !vox) for (const t of T.smalls(X0, Z0, X0 + size - 1, Z0 + size - 1, [])) { const x = t.x - X0, z = t.z - Z0, r = t.sp ? Sp.cr(t) : Math.max(3, t.H * .26); if (!r || (t.b === 2 && !t.palm)) continue; if (t.b !== 8) box(_lq, x - 1, t.y, z - 1, x + 1, t.y + t.H * (t.b === 6 ? .5 : .4), z + 1, B.bark); box(_lq, x - r, t.y + t.H * (t.b === 6 ? .5 : .4), z - r, x + r, t.y + t.H * (t.b === 6 ? .7 : 1), z + r, this.sleaf(t)); }
    Settle.lodBox(this, X0, Z0, size, huge ? 2 : big ? 1 : 0, box, _lq);   // towns and villages
    Air.lodBox(this, X0, Z0, size, huge ? 2 : big ? 1 : 0, box, _lq);   // airports
    Port.lodBox(this, X0, Z0, size, huge ? 2 : big ? 1 : 0, box, _lq);   // the piers of sea ports
    Air.dlodBox(this, X0, Z0, size, huge ? 2 : big ? 1 : 0, box, _lq);   // seaplane docks
    MillGen.lodBox(this, X0, Z0, size, huge ? 2 : big ? 1 : 0, box, _lq);   // the towers of windmills
    const wf = step > 16 && T.gw >= FALL_GW ? null : T.fallNear(X0 + size / 2, Z0 + size / 2) || (big ? T.fallNear(X0, Z0) || T.fallNear(X0 + size, Z0 + size) : null);
    if (wf && wf.cut) { const fx = Math.round(wf.x + wf.ux * 2), fz = Math.round(wf.z + wf.uz * 2); box(_lt, fx - 3 - X0, T.stream(wf).lp, fz - 3 - Z0, fx + 4 - X0, wf.top, fz + 4 - Z0, B.water); }
    else if (wf) box(_lt, wf.x - 4 - X0, T.stream(wf).lp, wf.z - 2 - Z0, wf.x + 5 - X0, wf.top, wf.z - Z0, B.water);
    const hbox = hb => { box(_lq, hb.x0 - X0, LG, hb.z0 - Z0, hb.x1 - X0, LG + hb.h, hb.z1 - Z0, this.bid(hb.wm, hb.wc)); box(_lq, hb.x0 - 2 - X0, LG + hb.h, hb.z0 - 2 - Z0, hb.x1 + 2 - X0, LG + hb.h + hb.rh, hb.z1 + 2 - Z0, this.bid(hb.rm, hb.rc)); };
    if (Z0 < SLOT && Z0 + size > 0) for (let i = Math.floor(X0 / SLOT); i <= Math.floor((X0 + size - 1) / SLOT); i++) if (T.built(i)) {
      const sl = this.slot(i); if (big) { hbox(sl.box); continue; }
      const ax = sl.x0 - X0, dy = LG - GY + 1; for (const q of this.slotSky(sl)) if (ax + q[0] < size && ax + q[0] + q[2] > 0 && q[1] - Z0 < size && q[1] + 2 - Z0 > 0) box(_lq, ax + q[0], q[3] + dy - 1, q[1] - Z0, ax + q[0] + q[2], q[4] + dy - 1, q[1] + 2 - Z0, q[5]);
    }   // neighbours' houses and shops
    const hb = this.meta.box; // the house is visible from afar too
    if (0) { box(_lq, hb.x0 - X0, LG, hb.z0 - Z0, hb.x1 - X0, LG + hb.h, hb.z1 - Z0, this.bid(hb.wm, hb.wc)); box(_lq, hb.x0 - 2 - X0, LG + hb.h, hb.z0 - 2 - Z0, hb.x1 + 2 - X0, LG + hb.h + hb.rh, hb.z1 + 2 - Z0, this.bid(hb.rm, hb.rc)); }
    if (hb && !this.opt.hole) { hbox(hb); for (const o of this.meta.outs || []) hbox(o); }
    { const r = T.hutRect(); if (r && r[2] >= X0 && r[0] < X0 + size && r[3] >= Z0 && r[1] < Z0 + size) { const fy = T.hutPlan().fy;   // the fishing hut on the water
      box(_lq, r[0] - X0, fy - 3, r[1] - Z0, r[2] - X0, fy + 8, r[3] - Z0, this.bid(MAT.wood, '#7a5a3a')); box(_lq, r[0] - 1 - X0, fy + 9, r[1] - 1 - Z0, r[2] + 1 - X0, fy + 13, r[3] + 1 - Z0, this.bid(MAT.roof, '#4a5a52')); } }
    if (this.meta.trees && !this.opt.hole) for (const t of this.meta.trees) { if (t[5] ? vox : this.meta.flora) continue;   // a tall tree is drawn in cubes on the near levels, a low one is too small for a box
      const x = t[0] - X0, z = t[1] - Z0, r = t[3] * .78; box(_lq, x - 2, LG, z - 2, x + 2, LG + t[2] * .6, z + 2, B.bark); box(_lq, x - r, LG + t[2] * .42, z - r, x + r, LG + t[2], z + r, this.bid(MAT.leaves, t[4])); }
    if (fld) {
      const o = new Uint32Array(n * n * (fc ? 2 : 1)), u8 = new Uint8Array(16), par = 0;   // (which turn of the texture the tile is of: written where the tile is put, RayFar.up)
      for (let q = 0; q < n * n; q++) {
        this._fill(fi[q], u8, 0); o[q] = (clamp(ft[q], 0, 511) | par << 9 | 1 << 11 | (u8[8] >> 2) << 13 | (u8[9] >> 1) << 19 | (u8[10] >> 2) << 26) >>> 0;
        if (!fc || !fct[q]) continue;
        const cb = clamp(Math.max(fcb[q], ft[q]), 0, 511), th = Math.min(63, fct[q] - cb + 1 >> 1); if (th <= 0) continue;
        this._fill(fci[q], u8, 0); o[n * n + q] = (cb | th << 9 | ftr[q] << 15 | (u8[8] >> 3) << 16 | (u8[9] >> 2) << 21 | (u8[10] >> 3) << 27) >>> 0;
      }
      this._mch = null;
      return { f: fld, buf: o.buffer, no: 0, nt: 0, x0: X0, z0: Z0, x1: X0 + size, z1: Z0 + size };
    }
    if (lmg) { LodMesh.coalesce(_lq, this._fill); LodMesh.coalesce(_lt, this._fill); }
    const nq = _lq.n, ns = sm.length / 14, no = nq + ns, nt = _lt.n, buf = new ArrayBuffer((nq + nt) * 16), i16 = new Int16Array(buf), u8 = new Uint8Array(buf);
    quadsToRecs(_lq, this._fill, i16, u8, 0); quadsToRecs(_lt, this._fill, i16, u8, nq);
    let sbuf = null;
    if (ns) {
      sbuf = new ArrayBuffer(ns * 64); const i16 = new Int16Array(sbuf), u8 = new Uint8Array(sbuf);
      for (let j = 0; j < ns; j++) for (let c = 0; c < 4; c++) {
        const o = j * 14, v = j * 4 + c, b = v * 16;
        i16[v * 8] = sm[o + c * 3] * 4; i16[v * 8 + 1] = Math.round(sm[o + c * 3 + 1] * 4); i16[v * 8 + 2] = sm[o + c * 3 + 2] * 4; i16[v * 8 + 3] = 0;
        this._fill(sm[o + 12], u8, b); u8[b + 11] = 255; u8[b + 12] = sm[o + 13]; u8[b + 15] = 0;
      }
    }
    let y0 = 1e9, y1 = -1; for (let i = 0; i < N * N; i++) { if (hs[i] < y0) y0 = hs[i]; if (hs[i] > y1) y1 = hs[i]; }
    if (y1 > ymax) ymax = y1;
    this._mch = null;
    return { buf, sbuf, gbuf, nq, ns, no: no + (gbuf ? GRID_N * GRID_N * 2 : 0), nt, x0: X0, z0: Z0, x1: X0 + size, z1: Z0 + size, y0: Math.min(y0, wlo, bmin) - 2 - (big ? step : 0), y1: Math.min(LSY, ymax + 2) };
  }

  farR() { return Math.max(this.fogR, this.mapR || 0); }   // the big map may reach further than the walk (73_minimap_big.js)
  // ---- far levels ----
  // Things shrink on screen in proportion to 1/distance, so a cube twice as big looks the same from twice as far.
  // Level k is made of cubes of 2^(k+1) cells and takes over at the distance where such a cube covers the allowed number
  // of pixels: r_k = 2^(k+1)·lodC, lodC = 1 / (pixels allowed · angle of one pixel), see Walk.draw. It lasts up to 2·r_k,
  // where the next level starts. Every ring holds about the same number of cubes, so the cost of the whole view grows
  // with the logarithm of its distance, and one number (the pixels allowed) sets all the radii at once.
  // The big map looks straight down (orthographic, 73_minimap_big.js): there every pixel covers the same ground, so rings that get
  // finer towards the middle only waste work (cubes of a thirtieth of a pixel in the middle, coarse ones at the edges). There one
  // level fits the whole screen: lodU = that level + 1 (0: the rings of the walk), mapH = half the screen rectangle in cells, and
  // only the tiles of that level under the rectangle are wanted. Its ring starts at 0 and ends nowhere.
  // the step of heights (cells) of the coarsest far level drawn nearer than d: a level stands on steps of half its cube (lodPump, lodData),
  // and what is drawn that much lower than the land hides that much less (Horizon.set, 19_horizon.js)
  lodQ(d) { let k = 0; const top = this.lodTop(); while (k < top && this.lodR(k + 1) < d) k++; return 1 << k; }
  // NOTHING BEHIND THE HORIZON IS MADE. A far tile whose whole box lies behind the horizon of the little planet, whatever may stand on it
  // (the highest thing the world has, LSY, and HZ_UP over it), is never drawn (Horizon.box in Camera.boxVisible), so the plan does not ask
  // for it: no worker builds it, nothing of it is kept. hzCam is the camera whose line the law set last (Horizon.set), the distances of
  // the plan are from the player, so the tile is taken nearer and farther by how far the eye stands from the player (the third person).
  // The plan is made anew when the line has moved: the horizon by 2%, the eye by HZ_UP / 2 up or down (hzMoved). hzN: tiles not asked.
  // ---- THE VIEW (LOOK) ----
  // RULE: the order of the world's making follows the eye. The drawer of a land tells it the camera it is drawn by (gaze: the walk,
  // the card of the start screen whose camera circles the lot from outside); `seen` asks that camera whether a box of land, as tall as
  // the world, is in the picture (the planes of the frustum, on the bent world too: Camera.boxVisible). It decides the ORDER alone:
  // what is made is the same set of tiles and columns whichever way the camera looks (a function of the seed and the place), and a
  // land nobody has shown a camera (a tool, a worker, the big map looking straight down) orders by the facing it is given, as before.
  gaze(cam) { this.vcam = cam && cam.pl ? cam : null; }
  seen(x0, z0, x1, z1) { const c = this.vcam; return !c || c.boxVisible(x0, 0, z0, x1, LSY, z1); }
  lookMoved(P) {
    const c = this.vcam; if (!c) return P[10] !== undefined; if (P[10] === undefined) return true;
    return c.f[0] * P[10] + c.f[1] * P[11] + c.f[2] * P[12] < Math.cos(LOOK.deg * Math.PI / 180) || Math.hypot(c.eye[0] - P[13], c.eye[1] - P[14], c.eye[2] - P[15]) > LOOK.eye;
  }
  hzPast(dn, df) { const c = this.hzCam; if (!c || !(c.hd < 1e9)) return false; const m = Math.hypot(c.eye[0] - this.px, c.eye[2] - this.pz); return Horizon.box(c, dn - m, df + m, LSY + HZ_UP); }
  hzMoved(P) { const c = this.hzCam, d = c ? c.hd : 0, e = c ? c.eye[1] : 0; return !this.lodU && (Math.abs(d - (P[8] || 0)) > .02 * Math.max(d, P[8] || 0) || Math.abs(e - (P[9] || 0)) > HZ_UP / 2); }
  // the lowest level the wide surface of the land has within d of (x, z): the still water of the world, and the water of the basin under
  // the cliff of the home where that is near (Terr.nat: the basin lies before the cliff, within 1700 cells of the home along the street
  // and 2300 out). Narrow things cut lower (a rift crack, a pit) hide nothing wide: they do not count.
  hzFloor(x, z, d) { const T = this.T; return T && T.cliff && Math.abs(x - T.lx / 2) < 1700 + d && z > -200 - d && z < 2700 + d ? WLB - 1 : WL0 - 1; }
  lodR(k) { const u = this.lodU; return u ? (k < u ? 0 : 1e7) : (2 << k) * this.lodC; }
  lodTop() { if (this.lodU) return this.lodU - 1; let k = 0; while (k < LODN - 1 && this.lodR(k + 1) < this.farR()) k++; return k; }
  // a far tile lies outside the map's rectangle widened by m cells
  mapOut(x0, z0, x1, z1, m) { const H = this.mapH; return x1 < this.px - H[0] - m || x0 > this.px + H[0] + m || z1 < this.pz - H[1] - m || z0 > this.pz + H[1] + m; }
  // the plan of the map: the tiles of its level under the screen, the middle first. Tiles of other levels stay only as long as they
  // stand in for that level where it is not built yet (a finer one whose place the level covers, a coarser one whose place it covers whole, goes)
  lodPlanU() {
    const K = this.lodU - 1, px = this.px, pz = this.pz, H = this.mapH, sK = LODT * (2 << K), mK = this.lods[K], todo = [];
    for (let k = 0; k < LODN; k++) {
      const m = this.lods[k], size = LODT * (2 << k);
      for (const [key, l] of m) {
        let drop = this.mapOut(l.x0, l.z0, l.x1, l.z1, k === K ? sK : sK + size) || !l.f !== !this.rayK(k);   // a ray field from the walk is no picture for the map
        if (!drop && k < K) drop = mK.has(ckey(Math.floor(l.x0 / sK), Math.floor(l.z0 / sK)));
        else if (!drop && k > K && k - K <= 4) { const n = 1 << (k - K), a = Math.floor(l.x0 / sK), b = Math.floor(l.z0 / sK); drop = true; for (let j = 0; j < n && drop; j++) for (let i = 0; i < n; i++) if (!mK.has(ckey(a + i, b + j))) { drop = false; break; } }
        if (drop) { l.mesh.free(); m.delete(key); }
      }
    }
    const x0 = Math.floor((px - H[0]) / sK), x1 = Math.floor((px + H[0]) / sK), z0 = Math.floor((pz - H[1]) / sK), z1 = Math.floor((pz + H[1]) / sK), cx = px / sK - .5, cz = pz / sK - .5;
    for (let tz = z0; tz <= z1; tz++) for (let tx = x0; tx <= x1; tx++) if (!mK.has(ckey(tx, tz)) && !(this.lpend.size && this.lpend.has(K + ckey(tx, tz) * 8))) todo.push([K, tx, tz, Math.hypot(tx - cx, tz - cz)]);
    todo.sort((a, b) => b[3] - a[3]); this.lplan = [px, pz, this.lodC, this.farR(), 0, this.lodU, H[0], H[1]]; this.lodCut();
    if (this.pid) { this.lloc = todo.filter(t => this.lodLocal(t[0], t[1], t[2])); this.ltodo = todo.filter(t => !this.lodLocal(t[0], t[1], t[2])); } else { this.ltodo = todo; this.lloc = []; }
  }
  // what to build and what to drop: tiles of every level that touch its ring (with a margin: no thrash at the borders).
  // The order is by distance measured in the level's own cubes, so near detail and a coarse horizon come in together.
  lodPlan() {
    { const n = this.lodLost(1); if (n) Log.add('warn', `far tiles: ${n} asked for and held by nobody, asked again`); }
    if (this.lodU) return this.lodPlanU();
    const px = this.px, pz = this.pz, R = this.farR(), top = this.lodTop(), todo = [], fx = this.fx, fz = this.fz, owe = new Set(), vc = this.vcam; this.lkeep = []; this.hzN = 0;
    for (let k = 0; k < LODN; k++) {
      const m = this.lods[k], st = 2 << k, size = LODT * st, rin = k ? this.lodR(k) : 0, rout = k >= top ? R : Math.min(R, this.lodR(k + 1));
      const dn = (x0, z0) => Math.hypot(Math.max(x0 - px, 0, px - x0 - size), Math.max(z0 - pz, 0, pz - z0 - size)), df = (x0, z0) => Math.hypot(Math.max(px - x0, x0 + size - px), Math.max(pz - z0, z0 + size - pz));
      // (a tile of the other kind: the map was closed, or the ray failed; nearer than its ring: once the finer levels draw its place, Land.lodPast)
      const late = [];
      for (const [key, l] of m) {
        const d = dn(l.x0, l.z0); let go = !l.f !== !this.rayK(k) || (k > top ? this.lodAbove(k, l, top) : df(l.x0, l.z0) < rin * .6 && this.lodPast(k, l));
        // farther than its ring: it goes once a coarser tile draws its place (lodOver), or where nothing is wanted in its place (past the view; a field: past
        // the reach of the texture that holds it); till then it is kept and counted
        if (!go && k <= top && d > rout * 1.3 + size * .5 && !(go = d > (l.f ? rout * 2.6 : Math.max(rout * 2.6, R * 1.3)) + size || this.lodOver(k, l, top, owe))) late.push([d, key, l]);
        if (go) { l.mesh.free(); m.delete(key); }
      }
      // THE BOUND OF WHAT IS KEPT IS MEMORY, NOT DISTANCE: a level keeps at most LODKEEP times the tiles of its own ring past the ring; over that the farthest go
      { const cap = Math.ceil(LODKEEP * Math.PI * rout * rout / (size * size)); this.lkeep[k] = Math.min(late.length, cap); if (late.length > cap) { late.sort((a, b) => b[0] - a[0]); for (let i = late.length - cap; i-- > 0;) { late[i][2].mesh.free(); m.delete(late[i][1]); } } }
      if (k > top) continue;
      const lo = rin * .92, hi = rout * 1.08, n = Math.ceil(hi / size) + 1, cx = Math.floor(px / size), cz = Math.floor(pz / size);
      for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
        const tx = cx + a, tz = cz + b, x0 = tx * size, z0 = tz * size, d = dn(x0, z0);
        if (d > hi || m.has(ckey(tx, tz)) || df(x0, z0) < lo || (this.lpend.size && this.lpend.has(k + ckey(tx, tz) * 8))) continue;
        if (this.hzPast(d, df(x0, z0))) { this.hzN++; continue; }   // wholly behind the horizon of the little planet: never seen, so never made (hzPast)
        const ex = x0 + size / 2 - px, ez = z0 + size / 2 - pz;
        todo.push([k, tx, tz, d / st * (d < size || owe.has(k + ckey(tx, tz) * 8) ? 1 : vc ? (this.seen(x0, z0, x0 + size, z0 + size) ? 1 : LOOK.out) : ex * fx + ez * fz > 0 ? 1 : 1.8) - k * .01]);   // (outside the view, or behind a player no camera is known for: later, but for a tile that a finer one kept past its ring waits for)
      }
    }
    todo.sort((a, b) => b[3] - a[3]); this.rinT = 0;
    { const c = this.hzCam; this.lplan = [px, pz, this.lodC, R, 0, 0, 0, 0, c ? c.hd : 0, c ? c.eye[1] : 0]; if (vc) this.lplan.push(vc.f[0], vc.f[1], vc.f[2], vc.eye[0], vc.eye[1], vc.eye[2]); this.lplanT = this.jnow(); }   // (8, 9: the line of the horizon the plan was made by, hzMoved; 10 to 15: the view, lookMoved)
    this.lodCut(); this.lodAim();
    // with worker threads the few tiles only this thread can build go to a list of their own
    if (this.pid) { this.lloc = todo.filter(t => this.lodLocal(t[0], t[1], t[2])); this.ltodo = todo.filter(t => !this.lodLocal(t[0], t[1], t[2])); } else { this.ltodo = todo; this.lloc = []; }
  }
  // is the far tile k, tx, tz wanted no more (the test a finished tile meets when it is taken in, lodPump)
  lodGone(k, tx, tz) {
    const top = this.lodTop(), size = LODT * (2 << k), x0 = tx * size, z0 = tz * size, far = this.farR();
    if (this.lodU) return k !== top || this.mapOut(x0, z0, x0 + size, z0 + size, size);
    return k > top || Math.hypot(Math.max(x0 - this.px, 0, this.px - x0 - size), Math.max(z0 - this.pz, 0, this.pz - z0 - size)) > (k >= top ? far : Math.min(far, this.lodR(k + 1))) * 1.3 + size * .5;
  }
  // a new plan of far tiles: the tiles out at the workers that it wants no more are cancelled there (LodPool.cut)
  // ... and those it still wants get the deadline that is true now (the view has turned: what came into the picture is made first)
  lodAim() { if (!this.lpend.size || !LodPool.ok || !this.vcam) return; for (const [id, j] of this.lpend) { const J = LodPool.jobs.get(j); if (J && J.L === this && J.id === id && !J.cut) LodPool.aim(j, this.lodDue(J.k, J.tx, J.tz)); } LodPool.flush(); }
  lodCut() {
    if (!this.lpend.size || !LodPool.ok) return;
    const fx = this.fx || 0, fz = this.fz || 0, px = this.px, pz = this.pz;
    const fast = this.hi || Math.hypot(this.vx || 0, this.vz || 0) > 15;
    for (const [id, j] of this.lpend) {
      const J = LodPool.jobs.get(j);
      if (J && J.L === this && J.id === id && !J.cut) {
        if (this.lodGone(J.k, J.tx, J.tz)) { LodPool.cut(j); continue; }
        if (fast && (fx !== 0 || fz !== 0)) {
          const sz = 2 << J.k, x = J.tx * sz * 16 + sz * 8, z = J.tz * sz * 16 + sz * 8;
          const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
          if (d > 96 && (dx * fx + dz * fz) / d < -0.2) LodPool.cut(j);
        }
      }
    }
    LodPool.flush();
  }
  // One far tile built right here, on the main thread (the way without workers, and for the tiles only this thread can build).
  lodStep() {
    const T = this.ltodo; let made = false;
    while (T.length) { const t = T.pop(); if (this.lodOne(t)) { made = true; break; } }
    this.lodBack(T); return made;
  }
  // A tile over a settlement nobody planned yet (and without a far record to draw it from) would make the whole plan in this frame:
  // inside a frame the plan is asked of the queue instead and the tile waits (lheld; who called puts it back on its list, lodBack)
  lodBack(list) { const H = this.lheld; if (H) while (H.length) list.push(H.pop()); }
  lodOne(t) {
    const m = this.lods[t[0]], key = ckey(t[1], t[2]); if (m.has(key)) return false;
    const st = 2 << t[0], t0 = now();
    if (Land.fr && Settle.on) { const size = LODT * st, s = Settle.farOwed(this, t[1] * size, t[2] * size, size, st); if (s) { this.townAsk(s, 0); (this.lheld || (this.lheld = [])).push(t); return false; } } m.set(key, this.buildLod(t[1], t[2], LODT * st, st, Math.max(1, st >> 1), t[0])); this.lodMs += now() - t0; this.lodCnt++; return true;
  }
  // Far tiles through the pool of worker threads: finished tiles are taken in (only the upload to the graphics card is left
  // for this thread), and the most wanted tiles of the plan are handed out, a few per worker, so the order stays fresh
  // when the player moves. Returns how many tiles appeared this frame.
  // hand out the most wanted tiles while a worker has a free hand (called every frame and whenever a tile comes back,
  // so the workers never wait for the next frame)
  // (the most wanted first; once the hands for late tiles are full, only the tiles due soon go on: the late ones wait in the list)
  lodFeed() {
    // STRICT NEAR-VIEW PRIORITY: If near columns within 96 cells are waiting,
    // pause dispatching heavy far tiles so worker threads prioritize near ground!
    if (this.queue.length && this.queue[0] && this.queue[0][2] < 96) return;
    const T = this.ltodo; let full = false;
    for (let i = T.length - 1; i >= 0; i--) {
      const t = T[i], id = t[0] + ckey(t[1], t[2]) * 8;
      if (this.lods[t[0]].has(ckey(t[1], t[2])) || this.lpend.has(id)) { T.splice(i, 1); continue; }
      if (this.lodLocal(t[0], t[1], t[2])) { T.splice(i, 1); this.lloc.push(t); continue; }   // edited since the plan was made: built here from the real blocks, never asked from a worker or taken from the tiles kept
      if (FarCache.kept(this, t)) { if (FarCache.rd >= 48) break; T.splice(i, 1); FarCache.ask(this, t, id); continue; }
      const p = this.lodDue(t[0], t[1], t[2]); if (full && p >= LODW.late) continue;
      const r = LodPool.send(this, t, id, p);
      if (r === 1) T.splice(i, 1); else if (r === 0) break; else full = true;
    }
  }
  lodPump(ms, t0) {
    // Finished tiles are taken in the time the frame has left (at least one), and tiles over holes (Land.lodHole) also in half the frame's
    // budget of their own: up to build 442 the columns had spent the budget and one tile a frame was taken, so a fresh canyon showed holes
    // over hundreds of tiles ready. Refinements take only what is left.
    const R = this.lready, top = this.lodTop(), far = this.farR(), px = this.px, pz = this.pz, t1 = now(); let n = 0, i = 0;
    while (i < R.length && n < 16) {
      const left = !n || now() - t0 < ms; if (!left && now() - t1 >= ms * .5) break;
      if (!left && !this.lodHole(R[i].k, R[i].tx, R[i].tz)) { i++; continue; }
      // a tile stays in lpend until it is taken here: up to build 442 it left lpend when it came back, and a plan made while it waited in
      // lready asked for it again (a slow frame takes one a frame: a fresh canyon piled up 1900 copies, the workers built tiles twice)
      const r = i ? R.splice(i, 1)[0] : R.shift(), k = r.k, m = this.lods[k], key = ckey(r.tx, r.tz), d = r.d, size = d.x1 - d.x0, id = k + key * 8; if (this.lpend.get(id) === r.j) this.lpend.delete(id);
      if (this.lodU ? m.has(key) || k !== top || this.mapOut(d.x0, d.z0, d.x1, d.z1, size) : m.has(key) || k > top || Math.hypot(Math.max(d.x0 - px, 0, px - d.x1), Math.max(d.z0 - pz, 0, pz - d.z1)) > (k >= top ? far : Math.min(far, this.lodR(k + 1))) * 1.3 + size * .5) continue;   // not wanted any more
      if ((d.f || 0) !== this.rayK(k)) continue;   // the switch was turned meanwhile
      // the place was edited (or the lava came) while this tile was on its way from a worker or from the tiles kept: it holds the
      // generated land only, and the picture of the place is built here from the real blocks (Anton, build 487: the old garden over a crater)
      if (this.lodLocal(k, r.tx, r.tz)) { this.lloc.push([k, r.tx, r.tz]); continue; }
      m.set(key, this.lodTile(d, k)); this.lodCnt++; n++;
    }
    const Lc = this.lloc; let loc = 0;
    while (Lc.length && (!loc || now() - t0 < ms * .4)) { if (this.lodOne(Lc.pop())) { n++; loc++; } }
    this.lodBack(Lc);
    this.lodFeed();
    return n;
  }
  // ---- loading around the player ----
  // Which tiles beyond the 3×3 get exact voxels: the nearest ones, and those in front of the player count as nearer.
  // xkeep is a little wider than the wanted set, so turning the head back and forth does not unload and rebuild.
  extra(tx, tz) {
    const list = [], px = this.px, pz = this.pz, fx = this.fx, fz = this.fz, r = this.lodR(0), rm = this.lodR(1) * .9;   // exact voxels are wanted up to r and must end before the second far level starts
    const n = this.opt.hole ? 2 : this.noX ? 1 : 4;   // the preview reaches out to the fishing hut; the big map far out needs no exact voxels beyond the 3×3
    for (let k = -n; k <= n; k++) for (let i = -n; i <= n; i++) {
      if (Math.max(Math.abs(i), Math.abs(k)) < 2) continue;
      const x0 = (tx + i) * TILE, z0 = (tz + k) * TILE, dx = x0 + TILE / 2 - px, dz = z0 + TILE / 2 - pz, d = Math.hypot(dx, dz);
      const dn = Math.hypot(Math.max(x0 - px, 0, px - x0 - TILE), Math.max(z0 - pz, 0, pz - z0 - TILE)), df = Math.hypot(Math.max(px - x0, x0 + TILE - px), Math.max(pz - z0, z0 + TILE - pz));
      // the start-screen preview looks at the lot from outside: beyond the lot only the neighbours' lots get exact voxels (their houses are
      // seen as they are, with furniture), nearest first; the nature around stays in the 0.4 m cubes, which look the same from that far
      // and so does the fishing hut on the water (Terr.hutBox), which belongs to the home as much as the lot does (the preview moves the
      // 0.8 m ring out past it, see UIStart.build, so it may lie beyond the exact ring)
      if (this.opt.hole) { const hb = this.T.hutBox();
        if (hb && x0 <= hb[2] && x0 + TILE > hb[0] && z0 <= hb[3] && z0 + TILE > hb[1]) list.push([tx + i, tz + k, d, true]);
        else if (df <= rm && dn <= r * 1.2 && z0 < SLOT && z0 + TILE > 0 && (this.T.built(Math.floor(x0 / SLOT)) || this.T.built(Math.floor((x0 + TILE - 1) / SLOT)))) list.push([tx + i, tz + k, d, dn < r]);
        continue; }
      if (df > rm || dn > r * 1.2) continue;
      const f = (dx * fx + dz * fz) / d; list.push([tx + i, tz + k, d * (f > .5 ? 1 : f > 0 ? 1.7 : 3.2), dn < r]);
    }
    list.sort((a, b) => a[2] - b[2]);
    const keep = new Set(); for (const t of list) keep.add(ckey(t[0], t[1]));
    if (this.xkeep) for (const k of this.xkeep) if (!keep.has(k)) { this.xdrop = true; break; }
    this.xt = list.filter(t => t[3]); this.xkeep = keep;
  }
  // bytes the loaded columns take on this side: voxel chunks, cells taken by furniture, and the quads of every chunk (kept
  // so that a change of one block rebuilds one chunk, not the whole group). Counted once a second for the memory budget.
  mem() {
    let n = 0;
    for (const c of this.cols.values()) {
      if (c.ch) for (const a of c.ch) if (typeof a !== 'number') n += 8192;
      if (c.occ) for (const a of c.occ) if (a) n += 8192;
      if (c.mesh) for (const m of c.mesh) if (m && m.vo) n += m.vo.length + m.vt.length;   // (till the group is built: then the card holds them)
    }
    for (const o of this.occs.values()) for (const a of o) if (a) n += 8192;
    return n + Cold.bytes();
  }
  // What is far away and can be made again is freed at once (called when the player enters another tile):
  // - furniture batches beyond the distance furniture is drawn from (the furniture itself stays: it is part of the world);
  // - the lots of the street far from the player (their plans and outlines come back from the seed).
  trim() {
    const px = this.px, pz = this.pz, far = (x0, z0, x1, z1) => Math.hypot(Math.max(x0 - px, 0, px - x1), Math.max(z0 - pz, 0, pz - z1));
    const maxFb = this.hi ? 360 : 1000; for (const [k, b] of this.fb) if (far(b.x0, b.z0, b.x1, b.z1) > maxFb) { b.mesh.free(); this.fb.delete(k); this.fgone.add(k); }
    for (const k of this.fgone) if (this.ffar(k) < 900) { this.fgone.delete(k); this.fdirty.add(k); }
    if (this.slots.size > 48) { const i0 = Math.floor(px / SLOT); for (const [i, s] of this.slots) if (!s.w && Math.abs(i - i0) > 20) this.slots.delete(i); }
  }
  // columns a worker may generate: not the lot and the lots of the neighbours and shops along the street (their houses are built here), not under
  // a layer that changes with time (hot)
  // RULE: a column is made by a worker only when the worker has everything the column is grown from. A worker's land knows the seed and the
  // options but not the blocks of the home lot (they are the owner's, from buildHouse or the save, never sent to the workers), so a column
  // over any part of the lot is made here. The lot is as deep as its garden (up to ~600 cells), not one slot of the street: a back garden
  // past SLOT made by a worker had no outbuildings, and their furniture stood in the open (Anton, 2026-12-02; tools/lotw.test.mjs)
  lotCol(cx, cz) { const z0 = cz * 16, x0 = cx * 16; return z0 < this.lot.sz && z0 + 15 >= 0 && x0 < this.lot.sx && x0 + 15 >= 0; }
  // A column for work on the land out of the player's sight (a blast far out, its rubble): 1 when it is there. Else its tile is held
  // (not unloaded, see update and cool) until release, and it is asked from a worker (2: on its way; 0: the workers have enough in
  // hand, ask again; -1: no worker may make it: the lot, lava over it) or, with `here`, made on this thread at once (3). Never skip
  // a column that is not there: what the work gives would depend on what this device happened to have loaded.
  have(cx, cz, p, here) {
    const k = ckey(cx, cz); if (this.cols.has(k)) return 1; this.held.add(ckey(cx >> 2, cz >> 2));
    if (here) { this.col(cx, cz); return 3; }
    return this.gpend.has(k) ? 2 : !this.genOk(cx, cz, k) ? -1 : LodPool.gen(this, cx, cz, p || 0) ? 2 : 0;
  }
  release() { if (this.held.size) { this.held.clear(); this.xdrop = true; } }
  genOk(cx, cz, k) { const z0 = cz * 16, x0 = cx * 16; return GENW.on && LodPool.ok && !!this.pid && !this.lotCol(cx, cz) && !(z0 < SLOT && z0 + 15 >= 0 && this.T.built(Math.floor(x0 / SLOT))) && !this.hot(cx, cz) && !this.gbad.has(k); }
  // the page draws layers over the generated land that change with time and that a worker knows nothing of: the lava of an eruption (Lava.pic)
  // and a forest fire (Fire). A column under one (or next to it: the mesher reads the border) is made here; one a worker was making when the
  // layer came over it is thrown away when it arrives (gotGen), since the layer redraws only the columns that are in the land (Lava.redraw, Fire.mark)
  hot(cx, cz) { const x0 = cx * 16 - 16, z0 = cz * 16 - 16; return Lava.over(Lava.pic, x0, z0, x0 + 48, z0 + 48) || Fire.over(x0, z0, x0 + 48, z0 + 48); }
  // a column from a worker: it joins the land as if made here, unless it was made here meanwhile or the player has gone far away
  gotGen(J, m, wk) {
    // the ids of that worker → the page's: the same up to the palette the page had when it told the worker about the land; the colours the
    // worker made since are added here (in the page's order, so they may get other ids: then the column is mapped)
    let M = this.gmaps.get(wk); if (!M) { M = { map: new Uint16Array(65536), lo: 65536 }; for (let i = 0; i < this.wpal; i++) M.map[i] = i; this.gmaps.set(wk, M); }
    if (m.add) for (let i = 0; i < m.add.length; i++) { const a = m.at + i, id = M.map[a] = this.bid(m.add[i][0], m.add[i][1]); if (id !== a && a < M.lo) M.lo = a; }
    const k = J.g; if (this.gpend.get(k) !== m.j) return; this.gpend.delete(k);
    const need = this.gneed.delete(k);   // to be drawn, not only a neighbour of what is drawn
    if (!m.bad && this.hot(J.cx, J.cz)) m.bad = 'hot';   // lava or a fire came over it meanwhile: made here, with them (not for good: only while they last)
    if (m.bad && m.bad.startsWith('failed: ') && !m.told) Guard.fail('worker:column', Object.assign(new Error(m.bad.split('\n')[0]), { stack: m.bad }));
    if (m.bad) { if (m.bad !== 'hot') this.gbad.add(k); if (need) this.queue.unshift([J.cx, J.cz, 0]); this.gcheck(J.cx, J.cz); return; }
    let col = this.cols.get(k);
    if (!col) {
      const ch = m.ch; if (M.lo < 65536) { const map = M.map; for (let cy = 0; cy < LNCY; cy++) { const a = ch[cy]; if (typeof a === 'number') ch[cy] = map[a]; else for (let i = 0; i < 4096; i++) a[i] = map[a[i]]; } }
      if (GENW.tap) return GENW.tap(k, ch, m);   // tests: the column as it would join
      const t = this.ft;
      if (!need && !this.mneed.delete(k) && !this.gnear(J.cx, J.cz) && (!t || (Math.abs((J.cx >> 2) - t[0]) > 2 || Math.abs((J.cz >> 2) - t[1]) > 2) && !(this.xkeep && this.xkeep.has(ckey(J.cx >> 2, J.cz >> 2))) && !this.lead.has(ckey(J.cx >> 2, J.cz >> 2)) && !this.held.has(ckey(J.cx >> 2, J.cz >> 2)) && !this.rway.has(ckey(J.cx >> 2, J.cz >> 2)))) return;   // the player has gone far away
      col = { cx: J.cx, cz: J.cz, key: k, ch, occ: null, mod: 0, mesh: null, todo: 0, ready: false, t: this.tick, fT: J.T };   // fT: the clock its fields were drawn for (79_farm.js)
      const o = this.occs.get(k); if (o) { col.occ = o; this.occs.delete(k); }
      this.cols.set(k, col); this.genMs += m.ms; this.genN++; if (Grass.byCol.size) Grass.got(this, col);   // tyre tracks in it (79_grass.js)
    }
    if (need && !col.ready && !col.todo) { col.todo = LNCY; this.gwait.add(k); }
    this.gcheck(J.cx, J.cz);
  }
  gotBase(J, m, wk) {
    let M = this.gmaps.get(wk);
    if (!M) {
      M = { map: new Uint16Array(65536), lo: 65536 };
      for (let i = 0; i < this.wpal; i++) M.map[i] = i;
      this.gmaps.set(wk, M);
    }
    if (m.add) {
      for (let i = 0; i < m.add.length; i++) {
        const a = m.at + i, id = M.map[a] = this.bid(m.add[i][0], m.add[i][1]);
        if (id !== a && a < M.lo) M.lo = a;
      }
    }
    const k = J.g;
    if (this._bpend === k) this._bpend = null;
    if (m.bad) {
      if (m.bad !== 'hot') this.gbad.add(k);
      if (this.jq && typeof Jobs !== 'undefined') {
        this._bpend = k;
        const t = this.jnow();
        this.jq.put(Jobs.key(JOB.here, 1, J.cx, J.cz), t + 20, undefined, JOB_WHO.held, t);
      }
      return;
    }
    const ch = m.ch;
    if (M.lo < 65536) {
      const map = M.map;
      for (let cy = 0; cy < LNCY; cy++) {
        const a = ch[cy];
        if (typeof a === 'number') ch[cy] = map[a];
        else for (let i = 0; i < 4096; i++) a[i] = map[a[i]];
      }
    }
    this.putBase(J.cx, J.cz, { cx: J.cx, cz: J.cz, ch });
  }
  // a column to be drawn is meshed once its eight neighbours are there (the mesher reads their borders): the missing ones are asked from the
  // workers too, so the mesher does not make them here (only the ones a worker may not make)
  gcheck(cx, cz) { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const k = ckey(cx + dx, cz + dz); if (this.gwait.has(k)) this.gtest(cx + dx, cz + dz, k); } }
  gnear(cx, cz) { for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (this.gwait.has(ckey(cx + dx, cz + dz))) return true; return false; }
  gtest(cx, cz, k) {
    let ok = true;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const x = cx + dx, z = cz + dz, nk = ckey(x, z); if (this.cols.has(nk)) continue;
      if (this.gpend.has(nk)) { ok = false; continue; }
      if (this.genOk(x, z, nk)) {   // all busy: asked again on the next frame
        // The hands of the workers go out in the order of the plan: a neighbour that is due later than the next column of the plan waits
        // for it. This runs before the plan every frame and whenever a column comes back, so up to build 502 the neighbours of far
        // columns took every hand that came free, and the columns of the 3×3 still in the plan waited behind them in the page.
        const t = this.ft, Q = this.queue, p = t && Math.abs((cx >> 2) - t[0]) <= 1 && Math.abs((cz >> 2) - t[1]) <= 1 ? this.dueCol(cx, cz, true) : this.due(cx * 16 + 8, cz * 16 + 8, true);
        if (!(Q.length && Q[0] && Q[0][3] < p)) LodPool.gen(this, x, z, p); ok = false; continue;
      }
      // a neighbour only this thread may make (a lot, lava over it): a job of the land's queue, due with the column that waits for it
      this.hereAsk(x, z, this.dueCol(cx, cz, this.core(cx, cz)), 0, JOB_WHO.near); ok = false;
    }
    if (!ok) return; this.gwait.delete(k); for (let cy = 0; cy < LNCY; cy++) this.dirty.add(k * 32 + cy);
  }
  // the speed of the player (cells per second, smoothed over a few frames) and the tiles ahead along the way (this.lead); returns a key
  // that changes when those tiles do
  vel(px, pz, t) {
    if (this.vT == null) { this.vT = t; this.vpx = px; this.vpz = pz; }
    const dt = (t - this.vT) / 1000;
    if (dt >= .05) {
      let ix = (px - this.vpx) / dt, iz = (pz - this.vpz) / dt; if (dt > 1 || ix * ix + iz * iz > LEAD.jump * LEAD.jump) ix = iz = 0;   // a teleport, a taxi ride, a long pause
      const a = Math.min(1, dt * 4); this.vx += (ix - this.vx) * a; this.vz += (iz - this.vz) * a; this.vs = Math.hypot(this.vx, this.vz); this.vT = t; this.vpx = px; this.vpz = pz;
    }
    const wk = this.wayTiles(t) * 2 ** 40;
    const S = this.lead; S.clear(); if (this.vs < LEAD.v0 || this.noGen || this.opt.hole) return wk;
    const D = Math.min(LEAD.max, this.vs * LEAD.t), ux = this.vx / this.vs, uz = this.vz / this.vs; let a = 0, b = 0;
    for (let d = 32; d <= D; d += 32) { a = Math.floor((px + ux * d) / TILE); b = Math.floor((pz + uz * d) / TILE); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) S.add(ckey(a + i, b + j)); }
    return wk + (S.size ? ckey(a, b) * 64 + (S.size & 63) + 1 : 0);
  }
  // the band of tiles along the way the player is carried (Land.road, see RIDE) → this.rway (tile key → cells along the way to it);
  // renewed when the car has gone RIDE.every cells on or the way changed; returns a number that changes with it (0: no way)
  wayTiles(t) {
    const R = this.road, M = this.rway;
    if (!R || !R.l || t - R.t > RIDE.old || this.noGen) { if (M.size) { M.clear(); this.wl = null; this.wayN++; } return M.size ? (this.wayN & 1023) + 1 : 0; }
    if (R.l === this.wl && R.s >= this.ws && R.s - this.ws < RIDE.every) return (this.wayN & 1023) + 1;
    this.wl = R.l; this.ws = R.s; this.wayN++; M.clear();
    const l = R.l, D = Math.min(R.D, l.L - R.s);
    for (let d = 0; d <= D + RIDE.step; d += RIDE.step) {
      const a = Navi.at(l, Math.min(l.L, R.s + d)), nx = Math.cos(a.yaw), nz = -Math.sin(a.yaw);   // across the way (as Town.ahead shifts it)
      for (const o of [-RIDE.side, 0, RIDE.side]) { const k = ckey(Math.floor((a.x + nx * o) / TILE), Math.floor((a.z + nz * o) / TILE)); if (!M.has(k)) M.set(k, d); }
    }
    return (this.wayN & 1023) + 1;
  }
  // seconds until the player can be at the place x, z: the distance over a base pace plus the speed towards it. Beyond the 3×3 (core
  // false) the side the camera faces comes first as well
  due(x, z, core) {
    const dx = x - this.px, dz = z - this.pz, d = Math.hypot(dx, dz) || 1, s = this.vs, to = s > 1 ? Math.max(0, (dx * this.vx + dz * this.vz) / (d * s)) : 0;
    const c = this.vcam; let f = (dx * this.fx + dz * this.fz) / d;
    // (a camera is known: in the picture first, then the side the camera faces, seen from its eye)
    if (c && !core) f = this.seen(x - 8, z - 8, x + 8, z + 8) ? 1 : (x - c.eye[0]) * c.f[0] + (z - c.eye[2]) * c.f[2] > 0 ? .25 : -1;
    return d * (core || f > .5 ? 1 : f > 0 ? 1.7 : 3.2) / (LEAD.vref + s * to);
  }
  // seconds by which every column asked for now is due: the farthest one that gets exact voxels (extra: a tile whose near edge lies within
  // 1.2 lodR(0)), behind the player, at rest. What nobody waits to see is due after that: a fact of the seed about a far cell (Facts),
  // which a worker made ahead of the columns when it was due in 2 s (a device with one worker spent its first minutes in a world on
  // the lanes of far ports while the land behind the player stood unmade)
  dueAll() { return clamp((this.lodR(0) * 1.2 + 2 * TILE) * 3.2 / LEAD.vref, LODW.late + 1, 90); }
  // How soon column (cx, cz) of a wanted tile is due. At rest or on foot the 3×3 around the player (core) comes before any far tile
  // (under LODW.due, the nearest first): its 144 columns are a third of a second of one worker, the far tiles of a new place take ten
  // times that, and up to build 502 the land under a player who had just arrived or stopped after a flight came after them (measured on
  // one worker, a new place: exact voxels on the 3×3 after 3 s). On the move the columns ahead count, not the tiles behind: Land.due as it is.
  dueCol(cx, cz, core) {
    const x = cx * 16 + 8, z = cz * 16 + 8, u = this.due(x, z, core);
    return core && this.vs <= LEAD.v0 ? Math.min(u, LODW.due * (.2 + .7 * Math.min(1, Math.hypot(x - this.px, z - this.pz) / 192))) : u;
  }
  // a worker has a free hand: the next most urgent columns go to it at once, not on the next frame (a slow frame must not leave it idle)
  genFeed() {
    const Q = this.queue; if (!Q.length || !this.pid || !LodPool.ok || this.noGen) return;
    let took = 0;
    for (let i = 0; i < Q.length && i < 96; i++) {
      const q = Q[i], k = ckey(q[0], q[1]); if (!q || this.cols.has(k) || !this.genOk(q[0], q[1], k)) continue;   // made already (it still has to be queued for meshing by update) or made by the page
      if (!this.gpend.has(k) && !LodPool.gen(this, q[0], q[1], q[3])) break;
      if (!q[4]) this.gneed.add(k); Q[i] = null; took++;   // (the way of a ride: data only)
    }
    if (took) this.queue = Q.filter(Boolean);
  }
  // the list of columns to make: the wanted tiles (the 3×3, the way ahead, the exact ring), the most urgent column first
  plan(t) {
    this.qT = t; const W = [], seen = new Set(), tx = this.ft[0], tz = this.ft[1], px = this.px, pz = this.pz, q = [], c0 = tx * 4 - 5, d0 = tz * 4 - 5;
    const add = (a, b) => { const k = ckey(a, b); if (!seen.has(k)) { seen.add(k); W.push([a, b, W.length < 9]); } };
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) add(tx + a, tz + b);
    if (!this.noGen) { for (const k of this.lead) add(Math.floor(k / 65536) - 32768, k % 65536 - 32768); for (const x of this.xt) add(x[0], x[1]); }
    this.want = W; this.wantK = seen;
    if (!this.noGen) for (const [a, b, core] of W) for (let cz = b * 4; cz < b * 4 + 4; cz++) for (let cx = a * 4; cx < a * 4 + 4; cx++) {
      const k = ckey(cx, cz), c = this.cols.get(k); if (c ? c.ready || c.todo : this.gneed.has(k) && this.gpend.has(k)) continue;
      // (the ring of columns round the 3×3 is due with it: the mesher of its border columns reads them, and behind the camera they
      // would come 3.2 times later, after the far tiles)
      const x = cx * 16 + 8, z = cz * 16 + 8; q.push([cx, cz, Math.hypot(x - px, z - pz), this.dueCol(cx, cz, core || cx >= c0 && cx <= c0 + 13 && cz >= d0 && cz <= d0 + 13)]);
    }
    // the way of a ride (data only, q[4]): in the order the car gets there, at its pace or faster
    if (!this.noGen && this.rway.size) { const v = LEAD.vref + Math.max(this.vs, this.road ? this.road.v || 0 : 0); for (const [k, d] of this.rway) { if (seen.has(k)) continue; const a = Math.floor(k / 65536) - 32768, b = k % 65536 - 32768;
      for (let cz = b * 4; cz < b * 4 + 4; cz++) for (let cx = a * 4; cx < a * 4 + 4; cx++) { const ck = ckey(cx, cz); if (this.cols.has(ck) || this.gpend.has(ck)) continue; const x = cx * 16 + 8, z = cz * 16 + 8, e = Math.hypot(x - px, z - pz); q.push([cx, cz, e, Math.max(d, e) / v, 1]); } } }
    // the jobs out at the workers and in the land's own queue follow the new plan: wanted ones get the deadline of now, the ones no
    // kept tile needs are cancelled (they would be thrown away when they came: gotGen)
    if (this.gpend.size && LodPool.ok) {
      const t = this.ft, fx = this.fx || 0, fz = this.fz || 0, px = this.px, pz = this.pz;
      const fast = this.hi || Math.hypot(this.vx || 0, this.vz || 0) > 15;
      for (const [k, j] of this.gpend) {
        const cx = Math.floor(k / 65536) - 32768, cz = k % 65536 - 32768, a = cx >> 2, b = cz >> 2, tk = ckey(a, b);
        if (seen.has(tk)) { LodPool.aim(j, this.dueCol(cx, cz, this.core(cx, cz))); continue; }
        if (fast && (fx !== 0 || fz !== 0)) {
          const x = cx * 16 + 8 - px, z = cz * 16 + 8 - pz, d = Math.hypot(x, z);
          if (d > 48 && (x * fx + z * fz) / d < -0.15) { LodPool.cut(j); continue; }
        }
        if (this.mneed.has(k) || this.gnear(cx, cz) || Math.abs(a - t[0]) <= 2 && Math.abs(b - t[1]) <= 2 || this.xkeep && this.xkeep.has(tk) || this.lead.has(tk) || this.held.has(tk) || this.rway.has(tk)) continue;
        LodPool.cut(j);
      }
    }
    if (this.kq) this.jaim(this.kq);
    q.sort((a, b) => a[3] - b[3]); this.queue = q;   // noGen: the big map moves or shows cells smaller than a pixel, exact voxels at its middle would be thrown away
  }
  // The eye high over the land (flying, on a dragon, in a plane): when no ground is nearer than the 0.4 m level starts (lodR(0), where
  // a cube of two cells covers the pixels allowed), no exact voxel could be seen sharper than that level shows it. Then the exact
  // columns are neither made nor drawn and the light volume stays where it is (noX, noGen, set by Walk.draw), as on the big map far out:
  // up to build 442 a flight 90 m up at 100 m/s made a column on the main thread in 47 frames of 12 s and relit empty air every frame
  // (11 ms), for land seen from too far for any of it to show. Ground: the highest of the land and the water under the eye and at 8 points
  // round it at that distance, plus AL_UP for what stands on it (trees, towers); back to exact voxels a little lower (no flicker).
  aloft(ex, ey, ez) {
    if (this.opt.hole || !this.inf) return this.hi = false;
    const r = this.lodR(0), T = this.T, a = this.hiA || (this.hiA = [0, 0, -1e9, 0]);
    if (Math.abs(ex - a[0]) > 8 || Math.abs(ez - a[1]) > 8 || Math.abs(r - a[3]) > 4) { let g = Math.max(T.pool || 0, WL); for (let i = 0; i < 9; i++) { const d = i ? r : 0, t = i * TAU / 8; g = Math.max(g, T.at(ex + Math.cos(t) * d, ez + Math.sin(t) * d)); } a[0] = ex; a[1] = ez; a[2] = g; a[3] = r; }
    const h = ey - a[2] - AL_UP; return this.hi = h > r * (this.hi ? 1 : 1.15);
  }
  // the exact voxels of the tile are whole in the picture: every column built and its dissolve over (the map of built columns, ownPut).
  // Until then the far level under them stays and draws its share of every place (Own, 32_own.js)
  fineWhole(tx, tz) { const B = this.ownB; if (!B || !this.fineReady(tx, tz)) return false; for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) if (B[Own.at(B, tx * 4 + i, tz * 4 + k)] < 255) return false; return true; }
  fineReady(tx, tz) { for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const c = this.cols.get(ckey(tx * 4 + i, tz * 4 + k)); if (!c || !c.ready) return false; } return true; }
  update(px, py, pz, ms, fx, fz) {
    this.px = px; this.py = py; this.pz = pz;
    // the workers are asked for before the first column is: the pool used to be started further down, by the far tiles, so the first
    // update of a land found no worker and made the nearest columns on this thread (5 of them and the plans of the region: 0.8 s of
    // the first frame of a game resumed far from home)
    const par = LodPool.use(this);
    if (!(++this.tick % COLD.every)) this.cool();
    Sea.tick(this, px, pz, 1);
    const t0 = now(), tx = Math.floor(px / TILE), tz = Math.floor(pz / TILE);
    if (fx != null) { this.fx = fx; this.fz = fz; }
    const lk = this.vel(px, pz, t0);   // the tiles ahead along the way (key changes when they do)
    if (!(this.xtick = (this.xtick + 1) % 20) || Math.hypot(px - this.xpx, pz - this.xpz) > 32) { this.xpx = px; this.xpz = pz; this.extra(tx, tz); this.qT = 0; }
    if (!this.ft || this.ft[0] !== tx || this.ft[1] !== tz || this.xdrop || this.ftG !== !!this.noGen || this.lk !== lk) {
      this.xdrop = false; this.ftG = !!this.noGen; this.lk = lk; this.qT = 0;
      this.ft = [tx, tz];
      // unload far columns and groups (with a margin, so it does not flicker at tile borders)
      const kt = this.keepT;   // the big map has moved the focus away: the columns around the player stay (they carry the player, the people and the cars)
      const kept = (a, b) => Math.abs(a - tx) <= 2 && Math.abs(b - tz) <= 2 || !!this.xkeep && this.xkeep.has(ckey(a, b)) || this.lead.has(ckey(a, b)) || this.held.has(ckey(a, b)) || this.rway.has(ckey(a, b)) || !!kt && Math.abs(a - kt[0]) <= 2 && Math.abs(b - kt[1]) <= 2;
      for (const [k, c] of this.cols) {
        const a = c.cx >> 2, b = c.cz >> 2; if (kept(a, b)) continue;
        // (a column still loading goes the same way: up to build 533 one with no mesh yet kept its chunks in the list, was meshed
        // later for nobody and had its neighbours made for that)
        if (c.mesh || c.todo) { if (c.mesh) this.gdirty.add(ckey(c.cx >> 1, c.cz >> 1)); c.mesh = null; c.ready = false; c.todo = 0; this.gwait.delete(k); for (let cy = 0; cy < LNCY; cy++) this.dirty.delete(k * 32 + cy); }
        // the blocks stay while a kept tile next to it may be meshed (its edge reads them; dropped, they would be made again on this thread)
        let nb = false; const i = c.cx & 3, j = c.cz & 3; for (let db = j === 0 ? -1 : 0; db <= (j === 3 ? 1 : 0) && !nb; db++) for (let da = i === 0 ? -1 : 0; da <= (i === 3 ? 1 : 0); da++) if ((da || db) && kept(a + da, b + db)) { nb = true; break; }
        if (!nb && !c.mod) { this.cfree(c); if (c.occ) this.occs.set(k, c.occ); this.cols.delete(k); }   // the blocks come back from the generator; only what the furniture takes is kept
      }
      this.lastCol = null; this.trim(); this.kq = kept; this.mneed.clear();   // (a mesh that still waits asks again)
    }
    // the columns still to make, the most urgent first: rebuilt when the wanted tiles change, and a few times a second on the move
    // (what is urgent shifts with the speed)
    if (!this.qT || (this.vs > 8 && t0 - this.qT > 250)) this.plan(t0);
    // columns waiting for their neighbours from the workers
    const gw = GENW.on && LodPool.ok && !!this.pid;
    if (this.gwait.size) for (const k of this.gwait) { const c = this.cols.get(k); if (!c || !c.todo) { this.gwait.delete(k); continue; } this.gtest(c.cx, c.cz, k); }
    // first generate and queue the nearest columns
    // (a column a worker may make is never made here: one the player is about to stand on takes an urgent hand, LodPool.gen. A
    // column only this thread may make, and every column when there are no workers, becomes a job of the land's queue, a few ahead)
    const Q = this.queue, held = []; let qi = 0, full = false, hn = this.jq.size - this.dirty.n.size - this.tjn;   // (hn: the columns of this thread asked already)
    // (many chunks wait to be meshed: nothing due late is added to them. What is due soon is asked all the same: the queue makes it
    // first, and up to build 548 a backlog of meshes due later kept the columns under the player from being asked at all)
    const busy = this.dirty.size >= 400;
    while (qi < Q.length && now() - t0 < ms) {
      const q = Q[qi++], k = ckey(q[0], q[1]), has = this.cols.has(k);
      if (busy && q[3] >= LODW.late) { held.push(q); continue; }
      if (!has && this.gpend.has(k)) { if (!q[4]) this.gneed.add(k); continue; }
      if (!has && this.jq.has(Jobs.key(JOB.here, 0, q[0], q[1]))) continue;   // (asked of this thread already: one job)
      if (!has && this.genOk(q[0], q[1], k)) {   // generated in a worker (gotGen)
        if (full && q[2] > GENW.near) { held.push(q); continue; }
        if (LodPool.gen(this, q[0], q[1], q[3], q[2] <= GENW.near)) { if (!q[4]) this.gneed.add(k); continue; }
        full = true;
        // every hand of the workers is taken and the column is near: this thread is a hand too, through the queue and within its budget
        if (q[2] <= GENW.near && (q[3] < LODW.late || hn < HERE_AHEAD)) { hn++; GENW.here++; this.hereAsk(q[0], q[1], q[3], q[4] ? 0 : 1, q[4] ? JOB_WHO.way : JOB_WHO.plan); continue; }
        held.push(q); continue;
      }
      if (q[4]) { if (!has) { if (q[3] < LODW.late || hn++ < HERE_AHEAD) this.hereAsk(q[0], q[1], q[3], 0, JOB_WHO.way); else held.push(q); } continue; }   // the way of a ride: data only
      if (!has) { if (q[3] < LODW.late || hn++ < HERE_AHEAD) this.hereAsk(q[0], q[1], q[3], 1, JOB_WHO.plan); else held.push(q); continue; }
      const col = this.cols.get(k);
      if (col.ready || col.todo) continue;
      col.todo = LNCY;
      if (gw) { this.gwait.add(k); this.gtest(q[0], q[1], k); } else for (let cy = 0; cy < LNCY; cy++) this.dirty.add(col.key * 32 + cy);
    }
    if (qi) this.queue = held.length ? held.concat(Q.slice(qi)) : Q.slice(qi);
    LodPool.flush();
    const done = this.remesh(Math.max(2, ms - (now() - t0)));
    // far tiles: when everything nearby is ready (or one per frame)
    // far tiles: at least one per frame, and as many as fit into the time left (more when everything nearby is ready)
    if (par) { StShare.tick(this, px, pz); FarShare.tick(this); Settle.warm(this, px, pz); Roads.warm(this, px, pz); }
    this.townAhead(px, pz);
    { const P = this.lplan; if (P && (this.hzMoved(P) || this.jnow() - this.lplanT > LOOK.every && this.lookMoved(P))) { this.lplan = null; this.xtick = -1; } }   // (the line of the horizon has moved: the plan is made anew)
    { const P = this.lplan; if (!P || (P[5] | 0) !== (this.lodU | 0) || this.lodU && (Math.abs(P[6] / this.mapH[0] - 1) > .03 || Math.abs(P[7] / this.mapH[1] - 1) > .03) || Math.hypot(P[0] - px, P[1] - pz) > 16 || Math.abs(P[2] / this.lodC - 1) > .03 || Math.abs(P[3] / this.farR() - 1) > .03 || (!this.ltodo.length && !this.lloc.length && !this.lpend.size && ++P[4] > 40)) this.lodPlan(); }
    let n = 0;
    if (par) n = this.lodPump(ms, t0) + this.lpend.size + this.lready.length + this.lloc.length;
    else { const lim = done && !this.queue.length ? ms : ms * .4; while ((!n || now() - t0 < lim) && n < 24 && this.lodStep()) n++; }
    if (this.modPump()) n++;   // a far tile that holds a fresh edit
    // something wanted is still on its way (made, waiting for its neighbours or being meshed): asked again soon
    let more = false;
    if (done && !this.queue.length && !this.noGen) { for (const t of this.want) if (!this.fineReady(t[0], t[1])) { more = true; break; } if (more && t0 - this.qT > 100) this.qT = 0; }
    this._idle = done && !this.queue.length && !n && !more && !this.gpend.size && !this.gwait.size;
    if (done) this.populate();
    return done && !this.queue.length;
  }
  drawPass(cam, pass) {
    const u = PM.u, R = this.farR() + 40, px = this.px, pz = this.pz, coarse = cam.coarse || this.noX, tk = !!cam.take;   // coarse: the far shadow map takes the 0.8 m tiles even where exact voxels stand; so does the big map where a cell is smaller than a pixel (noX)
    // One owner for every place. Exact voxels, the 0.4 m level and every coarser level never draw the same spot, also while
    // the world is still loading: two surfaces in one place would flicker.
    // - a tile of exact voxels is drawn when all of it is built (or when there is no 0.4 m tile to stand in for it),
    //   and the 0.4 m tile of the same place is drawn only until then;
    // - exact voxels end where the 0.8 m level starts (the same dithered cut as between far levels), once that level is there.
    // Who draws is decided in one place for every level and every state of loading: Own (32_own.js). Up to build 579 the rule was
    // written here level by level and had gaps: a tile with some columns still on their way and no 0.4 m tile yet drew its exact
    // voxels and the 0.8 m tile over them, and a tile whose parent was missing drew under its grandparent.
    const cut = u.uLod != null, r1 = this.lodR(1), own = this._own || (this._own = new Map()); let cu = 1e9;
    if (!pass) own.clear();
    const fine = (tx, tz) => { const k = ckey(tx, tz); let v = own.get(k); if (v === undefined) own.set(k, v = this.fineWhole(tx, tz)); return v; };
    if (cut) gl.uniform2f(u.uLodO, px, pz);
    const ly = this.layer | 0;   // 0 — everything; 1 — the sharp near layer (exact voxels and the 0.4 m level); 2 — the far layer (see FarLayer)
    const OE = this._ownE || (this._ownE = { has: (k, tx, tz) => { const l = this.lods[k].get(ckey(tx, tz)); return l ? l.f ? 2 : 1 : 0; }, R: k => this.lodR(k), no: () => false, o: [0, 0, 0, 0] });
    OE.fine = coarse ? OE.no : fine; OE.px = px; OE.pz = pz; OE.top = this.lodTop(); OE.far = ly === 2; OE.farM = this.farM || 0; OE.ex = !coarse && this.inf;
    const oc = this._oc = cut && OE.ex && u.uOwn != null && this.ownBind();   // the built columns are cut out of every far tile drawn from here on
    Perf.tag = 1;   // whose the draws are, by level of detail (Perf.levels, 98_perf.js): 1 the exact voxels, 2 + k the far level k
    const oz = ly === 1 ? FarLayer.f : 1, of = oc ? cam.ortho || cam.all ? -9 : 1 - oz : 0;   // oz: the side of a cell of the dither in pixels of this layer (a pixel of the far layer is that many of the sharp one); -9: a picture taken on purpose, nothing dissolves in it
    if (oc && of > -9) gl.uniform4f(u.uOwn, 0, oz, OWN_N * 8 - 32, OWN_N - 1);   // the exact voxels show the share of a column that the map holds
    if (!coarse && ly !== 2) for (const g of this.groups.values()) {
      const n = pass ? g.nt : g.no; if (!n || !cam.boxVisible(g.x0, g.y0, g.z0, g.x1, g.y1, g.z1)) continue;
      const c = this.inf ? Own.near(OE, g.x0, g.z0, g.x1, g.z1) : 1e9; if (c < 0) continue;
      if (this.keepT && Math.hypot(Math.max(g.x0 - px, 0, px - g.x1), Math.max(g.z0 - pz, 0, pz - g.z1)) > r1) continue;   // the kept columns around the player, far from the focus of the map: the far levels own that place
      if (cut && c !== cu) gl.uniform2f(u.uLod, 0, cu = c);
      if (tk && !cam.take(n)) continue;
      gl.uniformMatrix4fv(u.uModel, false, g.M); g.mesh.draw(pass ? g.no : 0, n);
    }
    if (cut && cu !== 1e9) gl.uniform2f(u.uLod, 0, 1e9);
    if (oc) gl.uniform4f(u.uOwn, 0, 0, 0, 0);
    if (Render.ug) { gl.uniformMatrix4fv(u.uModel, false, M_BLOCK); Perf.tag = 0; return; }   // under a town (35_under.js): the exact voxels only; a far level is a surface, seen through the end of a tunnel
    // Beyond the curved horizon a far tile is hidden by the globe itself (Horizon, 19_horizon.js: the same law cuts every pixel
    // and every box of Camera.boxVisible); here the tiles it takes are counted (this.hid).
    const ex = cam.eye[0], ez = cam.eye[2];
    const far = l => {
      const dx = Math.max(l.x0 - px, 0, px - l.x1), dz = Math.max(l.z0 - pz, 0, pz - l.z1);
      if (dx * dx + dz * dz > R * R) return true;
      const d = Math.hypot(Math.max(l.x0 - ex, 0, ex - l.x1), Math.max(l.z0 - ez, 0, ez - l.z1));
      if (cam.bk > 0 && Horizon.box(cam, d, d + Math.hypot(l.x1 - l.x0, l.z1 - l.z0), l.y1)) { this.hid++; return true; }
      return false;
    };
    if (!pass) this.hid = 0;
    // Each level is drawn inside its own ring. The borders are cut per pixel with one dither pattern for both sides, so two
    // levels dissolve into each other over a narrow band and never overlap. While tiles are still loading the same holds
    // per quarter of a tile: where the finer tile exists, it owns everything nearer than the border and the coarse tile is
    // cut there; where it is not built yet, the coarse tile owns that quarter whole. So there is never a hole and never
    // two levels in one place. (A shadow map has no such cut in its shader: there a tile is left out when it lies outside its ring.)
    if (this.lodU) { if (oc) gl.uniform4f(u.uOwn, 1e9, of, OWN_N * 8 - 32, OWN_N - 1); this.drawU(cam, pass, cut, coarse, tk, far, fine, ly); if (oc) gl.uniform4f(u.uOwn, 0, 0, 0, 0); if (cut) gl.uniform2f(u.uLod, 0, 1e9); gl.uniformMatrix4fv(u.uModel, false, M_BLOCK); Perf.tag = 0; return; }
    for (let k = ly === 2 ? 1 : 0; k < (ly === 1 ? 1 : LODN); k++) {
      const m = this.lods[k]; if (!m.size) continue;
      Perf.tag = 2 + k;
      const size = LODT * (2 << k), half = size / 2, o = OE.o;
      for (const l of m.values()) {
        const n = pass ? l.nt : l.no; if (!n) continue;
        if (far(l) || !cam.boxVisible(l.x0, l.y0, l.z0, l.x1, l.y1, l.z1) || !Own.tile(OE, k, l.x0, l.z0, size, o)) continue;
        if (tk && !cam.take(n)) continue;
        if (cut) { gl.uniform2f(u.uLod, o[0], o[1]); gl.uniform3f(u.uLodQ, l.x0 + half, l.z0 + half, o[2]); if (oc) gl.uniform4f(u.uOwn, o[3], of, OWN_N * 8 - 32, OWN_N - 1); }
        gl.uniformMatrix4fv(u.uModel, false, l.M); l.mesh.draw(pass ? l.no : 0, n);
      }
    }
    if (oc) gl.uniform4f(u.uOwn, 0, 0, 0, 0);
    if (cut) gl.uniform2f(u.uLod, 0, 1e9);
    gl.uniformMatrix4fv(u.uModel, false, M_BLOCK); Perf.tag = 0;
  }
  // the far tiles of the big map (lodU): its level owns every place it has built; a finer tile shows only where that level is missing,
  // a coarser one only in the quarters that hold none of it (a quarter that does is cut whole by the shader, uLodQ)
  drawU(cam, pass, cut, coarse, tk, far, fine, ly) {
    const u = PM.u, K = this.lodU - 1, mK = this.lods[K], sK = LODT * (2 << K);
    for (let k = ly === 2 ? 1 : 0; k < (ly === 1 ? 1 : LODN); k++) {
      const m = this.lods[k]; if (!m.size) continue;
      Perf.tag = 2 + k;
      const half = LODT * (2 << k) / 2, n2 = Math.max(1, half / sK);
      for (const l of m.values()) {
        const n = pass ? l.nt : l.no; if (!n || far(l) || !cam.boxVisible(l.x0, l.y0, l.z0, l.x1, l.y1, l.z1)) continue;
        let mask = 0;
        if (k < K) { if (mK.has(ckey(Math.floor(l.x0 / sK), Math.floor(l.z0 / sK)))) continue; }
        else if (k > K) {
          for (let j = 0; j < 4; j++) { const a = Math.floor((l.x0 + (j & 1) * half) / sK), b = Math.floor((l.z0 + (j >> 1) * half) / sK); let any = false; for (let z = 0; z < n2 && !any; z++) for (let x = 0; x < n2; x++) if (mK.has(ckey(a + x, b + z))) { any = true; break; } if (any) mask |= 1 << j; }
          if (mask === 15) continue;
        }
        if (!k && !coarse && fine(l.x0 / TILE, l.z0 / TILE)) continue;
        if (tk && !cam.take(n)) continue;
        if (cut) { gl.uniform2f(u.uLod, mask ? 1e9 : 0, 1e9); gl.uniform3f(u.uLodQ, l.x0 + half, l.z0 + half, mask); }
        gl.uniformMatrix4fv(u.uModel, false, l.M); l.mesh.draw(pass ? l.no : 0, n);
      }
    }
  }
  drawOpaque(cam) { this.drawPass(cam, 0); }
  drawTransp(cam) {
    const uw = Render.lo && Render.lo.uw; if (!uw && !Render.ug && this.layer !== 2) Sea.draw(cam, this);
    if (uw) gl.disable(gl.CULL_FACE);   // from under water the still surface is seen from below (its back faces, see FS_MAIN); the sheet of waves above it is left out
    this.drawPass(cam, 1); if (uw && Render.lo.clipY == null) gl.enable(gl.CULL_FACE);
  }   // the waves first: they write depth, so the still water under them is not drawn twice

  // ---- light: a dense window around the player ----
  // The window follows the player in steps of whole chunks. A step along x or z moves what the window holds and makes only the slab that
  // came in; an edit makes only its own place with the reach of the light around it; the texture takes only the cells that changed
  // (LightVol.begin, shift, put). The whole window is made when there is none yet, when it moved up or down or further than its own
  // width, and when somebody changed the light without saying where (ltDirty).
  lightTick(ms) {
    if (!this.lv) { this.lv = new LightVol(LW, LH, LW); if (!this.lv.useW()) this.lv.blk = new Uint16Array(LW * LH * LW); Mem.setTex('lv', LW * LH * LW * 10); this.lv.gone = new Set(); }
    const lv = this.lv, r = lv.ready(); if (!r) return false; if (r === 2) { this.ltDirty = true; lv.slab = null; }   // its thread has the volume (35_light.js, LightT)
    // the blocks of a box of the window into the volume. A column not made yet (never made here just for the light: on the move that
    // stalled every frame) stands as a wall that gives no light (LightVol.blank) and is remembered: its place is lit once it is there
    const take = (x0, y0, z0, x1, y1, z1) => { if (this.box(lv.view() || lv.blk, lv.ox + x0, lv.oy + y0, lv.oz + z0, x1 - x0, y1 - y0, z1 - z0, (y0 * LW + z0) * LW + x0, LW, LW * LW)) lost(x0, z0, x1, z1); };   // (straight into its place in the volume)
    const lost = (x0, z0, x1, z1) => { for (let cz = (lv.oz + z0) >> 4; cz <= (lv.oz + z1 - 1) >> 4; cz++) for (let cx = (lv.ox + x0) >> 4; cx <= (lv.ox + x1 - 1) >> 4; cx++) { const k = ckey(cx, cz); if (!this.cols.has(k)) { lv.gone.add(k); const x = cx * 16 - lv.ox, z = cz * 16 - lv.oz; lv.blank(x, z, x + 16, z + 16); } } };
    // the slab that came in with a move, once the volume has moved (on its thread the move is a message: the slab waits a frame for it)
    if (!lv.job && lv.slab && !this.ltDirty) { const B = lv.slab; lv.slab = null; take(B[0], B[1], B[2], B[3], B[4], B[5]); lv.begin(this, B); }
    if (!lv.job) {
      const ox = ((Math.floor(this.px) - LW / 2) >> 4) << 4, oz = ((Math.floor(this.pz) - LW / 2) >> 4) << 4, oy = clamp(((Math.floor(this.py) - 44) >> 4) << 4, 0, LSY - LH);
      const dx = ox - lv.ox, dy = oy - lv.oy, dz = oz - lv.oz, moved = !lv.tex || Math.abs(dx) >= 32 || Math.abs(dz) >= 32 || Math.abs(dy) >= 32;
      if (!moved && lv.gone.size && !this.ltDirty && now() - this.ltG > 150) { this.ltG = now(); for (const k of lv.gone) if (this.cols.has(k)) { this.ltIn = true; break; } }   // some of the missing columns came
      if (!this.ltDirty && !this.ltBox && !this.ltIn && !moved) return true;
      if (moved && this.noGen && lv.tex) return true;   // the big map is moving (or far out): the light waits where it is instead of chasing it, and makes no columns to light
      const t = now(); if (!moved && lv.tex && t - this.ltT < LIGHT_GAP) return true;   // edits keep coming (the rubble of a blast lands for seconds): the light follows them a few times a second, not every frame
      this.ltT = t;
      if (!lv.tex || this.ltDirty || Math.abs(dy) >= 32 || Math.abs(dx) > LW / 2 || Math.abs(dz) > LW / 2) {
        if (moved) { lv.ox = ox; lv.oy = oy; lv.oz = oz; }
        this.ltDirty = false; this.ltBox = null; lv.slab = null; lv.gone.clear();
        if (this.box(lv.view() || lv.blk, lv.ox, lv.oy, lv.oz, LW, LH, LW)) lost(0, 0, LW, LW);
        lv.begin(this);
      } else if (moved) {   // one way at a time: the other follows with the next job
        const ax = Math.abs(dx) >= 32, d = ax ? dx : dz; lv.shift(ax ? d : 0, ax ? 0 : d); if (ax) lv.ox = ox; else lv.oz = oz;
        for (const k of lv.gone) { const cx = Math.floor(k / 65536) - 32768, cz = k % 65536 - 32768; if (cx < lv.ox >> 4 || cx >= (lv.ox + LW) >> 4 || cz < lv.oz >> 4 || cz >= (lv.oz + LW) >> 4) lv.gone.delete(k); }
        const a = d > 0 ? LW - d : 0, b = d > 0 ? LW : -d, B = ax ? [a, 0, 0, b, LH, LW] : [0, 0, a, LW, LH, b];
        lv.slab = B; if (!lv.ready()) return false;
        lv.slab = null; take(B[0], B[1], B[2], B[3], B[4], B[5]); lv.begin(this, B);
      } else if (this.ltIn) {   // columns came: their own place from top to bottom and no reach (in place of a wall they can only add light)
        let E = null; this.ltIn = false;
        for (const k of lv.gone) if (this.cols.has(k)) { lv.gone.delete(k); const x = (Math.floor(k / 65536) - 32768) * 16 - lv.ox, z = (k % 65536 - 32768) * 16 - lv.oz; if (!E) E = [x, z, x + 16, z + 16]; else { if (x < E[0]) E[0] = x; if (z < E[1]) E[1] = z; if (x + 16 > E[2]) E[2] = x + 16; if (z + 16 > E[3]) E[3] = z + 16; } }
        if (!E) return true;
        take(E[0], 0, E[1], E[2], LH, E[3]); lv.begin(this, [E[0], 0, E[1], E[2], LH, E[3]]);   // (the ones of the rectangle that are still missing stand as walls again)
      } else {   // edits: their box in the window, and the reach of the light around it (down to the floor: the sky comes from above)
        const E = this.ltBox; this.ltBox = null;
        const x0 = Math.max(0, E[0] - lv.ox), y0 = Math.max(0, E[1] - lv.oy), z0 = Math.max(0, E[2] - lv.oz), x1 = Math.min(LW, E[3] - lv.ox), y1 = Math.min(LH, E[4] - lv.oy), z1 = Math.min(LW, E[5] - lv.oz);
        if (x0 >= x1 || z0 >= z1 || y0 >= y1) return true;   // outside the window (above it too: the window's sky begins at its own top)
        take(x0, y0, z0, x1, y1, z1);
        lv.begin(this, [Math.max(0, x0 - LIGHT_REACH), 0, Math.max(0, z0 - LIGHT_REACH), Math.min(LW, x1 + LIGHT_REACH), Math.min(LH, y1 + LIGHT_REACH), Math.min(LW, z1 + LIGHT_REACH)]);
      }
    }
    return lv.tick(ms, this);
  }
  // Somebody changed what the light depends on in this box of the world (the upper ends not included): only that place is made again.
  // (ltDirty = true is the same said without a place: the whole window.)
  ltAt(x0, y0, z0, x1, y1, z1) {
    const lv = this.lv; if (lv && lv.tex && (x1 <= lv.ox || x0 >= lv.ox + LW || z1 <= lv.oz || z0 >= lv.oz + LW || y1 <= lv.oy || y0 >= lv.oy + LH)) return;   // outside the window: when the window comes there it reads the blocks as they are then
    const B = this.ltBox; if (!B) this.ltBox = [x0, y0, z0, x1, y1, z1]; else { if (x0 < B[0]) B[0] = x0; if (y0 < B[1]) B[1] = y0; if (z0 < B[2]) B[2] = z0; if (x1 > B[3]) B[3] = x1; if (y1 > B[4]) B[4] = y1; if (z1 > B[5]) B[5] = z1; } }
  ltCol(c, cy) { this.ltAt(c.cx * 16, cy * 16, c.cz * 16, c.cx * 16 + 16, cy * 16 + 16, c.cz * 16 + 16); }   // a brick of a column
  // an item that gives light was put, taken or switched: the place of its lamps
  ltInst(inst) { const m = inst.it.model, r = Math.max(m.cw, m.cd, m.ch || 0) + 3; this.ltAt(inst.x - r, inst.y - r, inst.z - r, inst.x + r, inst.y + r, inst.z + r); }
  free() {
    LodPool.drop(this);
    RayFar.drop(this);
    Settle.forget(this);   // nothing global may keep a land that is gone: the town plans, the tables of the Rust core and the mesher worker
    if (Core.land === this) { Core.land = null; Core.palN = 0; } if (MeshW.land === this) { MeshW.land = null; MeshW.palN = 0; }
    for (const g of this.groups.values()) g.mesh.free(); for (const m of this.lods) { for (const l of m.values()) l.mesh.free(); m.clear(); } for (const b of this.fb.values()) b.mesh.free();
    for (const c of this.cols.values()) this.cfree(c);
    this.groups.clear(); this.fb.clear(); this.cols.clear(); if (this.ownT) { gl.deleteTexture(this.ownT); this.ownT = null; Mem.setTex('own', 0); } this.ownB = null; if (this.lv) { this.lv.free(); this.lv = null; Mem.setTex('lv', 0); }
  }
}
Land.prototype.bid = World.prototype.bid;
// the land's own work of a frame (its stream, mesher and light) may make the columns it needs: an own scope (see block access)
for (const k of ['update', 'remesh', 'lightTick']) { const f = Land.prototype[k]; Land.prototype[k] = function () { this.sg++; try { return f.apply(this, arguments); } finally { this.sg--; } }; }
Land.fr = 0;     // 1 inside a frame of the game (frame(), 99_main.js)
Land.spy = null; // (L, cx, cz): a column looked at inside a frame and not there (98_perf.js)
