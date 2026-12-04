// Flocks without a browser: pens with a shepherd and a dog (79_pen.js), wild herds (72_herd.js), fish schools (72_aqua.js), all on the
// steering rules of 72_flock.js. node tools/herd.test.mjs [pen|herd|school|wake|woods]
// pen    — a fold on a fenced field (the real Pen.brain + Pen.step, the fence as the generator draws it, with its gate gap):
//          in the evening the dog brings a flock scattered over the pasture into the pen within PEN_MIN minutes and the keeper shuts
//          the gate; in the morning the flock is driven out to the pasture; for every seed and every side of the gate;
//          no animal ever crosses the fence (only the gate gap), nobody jumps, and a run is the same twice
// herd   — a wild herd: calm before a walker comes near; once one member sees him the alarm reaches all of them within seconds;
//          they run away together (the middle gets further from him, nobody far from the others), calm down after he is gone and
//          go back to their grounds; a car passing by puts them to flight; the grounds (Herd.make / Herd.at) come out the same
//          twice, stay on dry land and move no faster than the herd walks
// school — the place of a fish in a school: longer along the way than across, a ring at a stop (all going round one way),
//          a tight ball when alarmed
// wake   — a pen comes to life (the real Pen.wake): its animals, the keeper and the dog, for any seed of the generator; the seed of a
//          pen is a signed 32-bit number (v466: a negative one picked no coat for the dog and Pen.update threw on every frame)
// woods  — the same fold in a wood as the land really is (v481: in a snowy wood the dog stood for five minutes behind a fallen trunk by
//          the corner of the pen, and the flock stayed out): fallen trunks, crowns that reach the ground and single trees between the
//          pasture and the pen. The dog and the keeper find the way round them, the flock is penned in PEN_MIN minutes all the same
// @parts HERD=pen,wake,herd,school,woods
import assert from 'node:assert';
const { load } = await import('./city.mjs');
const only = process.argv[2] || process.env.HERD || '';
const on = k => !only || only.split(',').includes(k);
const PEN_MIN = 5;   // minutes of the clock

// ---- the world as the flock sees it: a fence as a set of cells ----
const W = { fence: new Set(), wood: new Set(), water: null };
const K = (x, z) => x * 100003 + z;
const solid = (x, z) => { const k = K(Math.floor(x), Math.floor(z)); return W.fence.has(k) || W.wood.has(k); };
const Life = { T: 12, h: 12 };
const Walk = { p: { x: 1e5, y: 0, z: 1e5 }, runK: 0, ride: null };
const stubs = {
  StShare: { on: false, pre: null }, Facts: { kinds: {}, kind(n, make) { this.kinds[n] = make; }, begin() {}, get: () => undefined },   // (32_land.js: the herd of a cell is a fact of the seed, worked out by a worker)
  Life, Walk, Net: { players: new Map(), role: null, live: () => false }, Sfx: { play() {}, animal() {} }, Ent: { reg() {} }, toast() {},
  ckey: (cx, cz) => (cx + 32768) * 65536 + (cz + 32768), _turn: (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return a + Math.max(-k, Math.min(k, d)); },
  Fauna: { list: [], loaded: () => true, water: (x, y, z) => !!W.water && W.water(x, z), make: (it, x, y, z, yaw) => ({ it, x, y, z, yaw, gait: 0, hop: 0, pit: 0, ht: 4 }), on: () => true },
  Spawn: { life: () => 0 },   // (where an animal of a pen appears is the business of tools/spawn.test.mjs: here the floor is flat)
  Ground: { at: (x, z) => solid(x, z) ? null : 0, drop: () => 0,   // (cell and room as in 71_ground.js: Nav asks them over the world it was given; the step of the flock is Nav.foot itself)
    cell(w, X, Z, top, bot, room) { for (let Y = top; Y >= bot; Y--) if (w.solid(X, Y - 1, Z) && !w.solid(X, Y, Z) && (!room || this.room(w, X, Y, Z, room))) return Y; return -1; },
    room(w, X, Y, Z, hh) { for (let k = 1; k < hh; k++) if (w.solid(X, Y + k, Z)) return false; return true; } }, Town: { cars: [], make: () => ({}) }, Sim: { r: r => r, live: () => true, eye: p => p }, PW: .8, PH: 8.6,
  Lib: { byId: {} }, dogSlots: { v: [] }, defSlots: () => stubs.dogSlots.v.map(a => a.slice()), Ppl: { bake: () => ({ hip: 0 }) }, TOWN_COL: { skin: ['#c08a60'], hair: ['#3a2a1e'] },
  PPL: { slots: Array.from({ length: 9 }, () => ['', '', 'plain']) }, TOWN_NAMES: { m: ['Ivan'], f: ['Anna'] }, Splash: { at() {} }, Sea: { h: () => 0, lift: () => 0, fade: () => 0 },
};
const X = load(['71_drop', '71_nav', '72_flock', '72_herd', '72_aqua', '79_pen'], stubs, 'X.Settle = typeof Settle !== "undefined" ? Settle : null; X.Nav = Nav; X.Flock = Flock; X.FLOCK_SP = FLOCK_SP; X.FLOCK_DOG = FLOCK_DOG; X.Herd = Herd; X.HERD = HERD; X.Aqua = Aqua; X.Pen = Pen; X.PEN = PEN; X.PEN_KIND = PEN_KIND;');
const { Flock, FLOCK_SP, Herd, Aqua, Pen, PEN, PEN_KIND, RNG, Nav } = X;
// the dog and the keeper walk by Nav over the voxels: the fence and the trees stand 8 cells high on flat ground
Nav.reset({ solid: (x, y, z) => y < 0 || y < 8 && solid(x + .5, z + .5), get: () => 0, transp: [], cols: { get: () => ({ ready: true }) } });
const sig = a => JSON.stringify(a, (k, v) => typeof v === 'number' ? Math.round(v * 100) : v);
let fails = 0;
const check = (ok, msg) => { if (!ok) { fails++; console.log('  ✗ ' + msg); } };

// ---------------- pen ----------------
if (on('pen') || on('woods')) {
  // a fold as Pen.site makes it: a rectangle of cells, the gate side d (0 +x, 1 +z, 2 -x, 3 -z), the pasture in front
  const fold = (seed, d, kind = 'fold') => {
    const N = [[1, 0], [0, 1], [-1, 0], [0, -1]][d], K0 = PEN_KIND[kind], W2 = K0.W >> 1, D2 = K0.D >> 1;
    const hx = d & 1 ? W2 : D2, hz = d & 1 ? D2 : W2;
    const q = { key: seed, gx: 0, gz: 0, kind, sp: K0.sp, n: K0.n[1], x0: -hx, z0: -hz, x1: hx, z1: hz, y: 0, d, nx: N[0], nz: N[1], b: 0, seed };
    const P = Pen.frame(q), far = (d & 1 ? hz : hx) + 90; q.px = P.cx + N[0] * far; q.pz = P.cz + N[1] * far;
    W.fence = new Set(); W.wood = new Set();
    for (let z = q.z0; z <= q.z1; z++) for (let x = q.x0; x <= q.x1; x++) {
      if (!(x === q.x0 || x === q.x1 || z === q.z0 || z === q.z1)) continue;
      const dx = x + .5 - P.cx, dz = z + .5 - P.cz, v = dx * P.nx + dz * P.nz, u = dx * P.nz - dz * P.nx;
      if (v > P.hd && Math.abs(u) < PEN.gw) continue;   // the gate gap
      W.fence.add(K(x, z));
    }
    return { q, P };
  };
  const mk = (seed, d, where, kind) => {
    const { q, P } = fold(seed, d, kind), R = RNG(seed * 7 + 1), st = { q, P, K: PEN_KIND[q.kind], m: [], G: null, dog: null, man: null, leaf: null, ga: 0, gw: 0, gu: 0, gx: 0, fe: null, ph: '', esc: 0, escT: PEN.esc, pT: 0, hold: 0, said: 0 };
    for (let i = 0; i < q.n; i++) {
      let x, z;
      if (where === 'pasture') { const a = R() * Math.PI * 2, r = 6 + Math.sqrt(R()) * 34; x = q.px + Math.cos(a) * r; z = q.pz + Math.sin(a) * r; }
      else { const o = Pen.at(P, (R() - .5) * (P.hw - 6) * 2, (R() - .5) * (P.hd - 6) * 2); x = o.x; z = o.z; }
      const c = { it: { id: q.sp }, x, y: 0, z, yaw: R() * 6.28, gait: 0, hop: 0, pit: 0, ht: 4 }; c.hd = st; Flock.join(c, i, q.seed); st.m.push(c);
    }
    st.G = { m: st.m, sp: Flock.sp(q.sp), t: 0, acc: 0, gx: P.cx, gz: P.cz, gr: Math.min(P.hw, P.hd) * .55, thr: [], pass: (c, x, z) => Pen.pass(st, c, x, z), keep: c => Pen.keep(st, c), to: c => Pen.to(st, c), link: (c, o) => Pen.inP(st, c) === Pen.inP(st, o) };
    const wing = Pen.at(P, (PEN.gw + 5) * (q.seed & 1 ? 1 : -1), P.hd + 7);
    st.man = { x: wing.x, y: 0, z: wing.z, yaw: 0, gait: 0 }; Flock.join(st.man, 98, q.seed); st.man.fix = 1;
    st.dog = { x: wing.x + 3, y: 0, z: wing.z + 3, yaw: 0, gait: 0, dog: 1 }; Flock.join(st.dog, 99, q.seed); st.dog.fix = 1;
    return st;
  };
  // one run: ticks of the pen until done(st) or the time is out; watches the fence and the jumps
  const run = (st, h, done, secs) => {
    Life.h = h; Life.T = 24 * 3 + h; const P = st.P; let jump = 0, cross = 0; Nav.t = +(process.env.NT || 0);   // (Nav's clock from the same start: a run does not depend on the runs before it)
    const was = st.m.map(c => Pen.inP(st, c));
    for (let t = 0; t < secs * 10; t++) {
      const b = st.m.map(c => [c.sx, c.sz]), bd = [st.dog.sx, st.dog.sz];
      Nav.left = 2; Nav.fms = -1e9; Nav.t += .1;   // a frame of the game: two searches (the wall clock that cuts them short does not run here)
      Pen.step(st, .1, Walk.p);
      st.m.forEach((c, i) => {
        const d = Math.hypot(c.sx - b[i][0], c.sz - b[i][1]); if (d > st.G.sp.run * .1 + .05) jump++;
        const ins = Pen.inP(st, c); if (ins !== was[i]) { if (!Pen.inGap(st, c.sx, c.sz) && !Pen.inGap(st, b[i][0], b[i][1])) cross++; was[i] = ins; }
        if (solid(c.sx, c.sz)) cross++;
      });
      if (Math.hypot(st.dog.sx - bd[0], st.dog.sz - bd[1]) > X.FLOCK_DOG.run * .1 + .05) jump++;
      if (process.env.V && t % +process.env.V === 0) { const c = Flock.mid(st.m, {}); console.log(t / 10, st.ph, 'gate', st.gw, st.ga.toFixed(1), 'mid', c.x.toFixed(0), c.z.toFixed(0), 'in', st.m.filter(o => Pen.inP(st, o)).length, 'dog', st.dog.sx.toFixed(0), st.dog.sz.toFixed(0), st.dog.mode, 'man', st.man.sx.toFixed(0), st.man.sz.toFixed(0), process.env.M ? st.m.map(o => o.sx.toFixed(0) + ',' + o.sz.toFixed(0) + ':' + o.al.toFixed(1)).join(' ') : ''); }
      if (+process.env.MAP === t) {   // MAP=<tick>: the land round the dog at that tick (# wood, F fence, s sheep, D dog, M keeper, * the dog's way)
        const D = st.dog, R = 44, v = D.nb && D.nb.nv, way = new Set((v && v.p || []).map(q => K(Math.floor(q[0]), Math.floor(q[1])))), rows = [];
        for (let dz = -R; dz <= R; dz++) { let r = ''; for (let dx = -R * 1.6; dx <= R * 1.6; dx++) { const x = Math.floor(D.sx + dx), z = Math.floor(D.sz + dz), k = K(x, z), at = c => Math.floor(c.sx) === x && Math.floor(c.sz) === z;
          r += at(D) ? 'D' : at(st.man) ? 'M' : st.m.some(at) ? 's' : way.has(k) ? '*' : W.fence.has(k) ? 'F' : W.wood.has(k) ? '#' : Pen.inP(st, { sx: x + .5, sz: z + .5 }) ? ',' : Math.hypot(x - st.q.px, z - st.q.pz) < 1.5 ? 'P' : '.'; } rows.push(r); }
        console.log(rows.join('\n') + '\ndog ' + [D.sx, D.sz].map(Math.round) + ' ' + D.mode + ' stk ' + D.stk + ' nav ' + JSON.stringify(v && { g: [v.gx, v.gz].map(Math.round), n: v.p && v.p.length, i: v.i, part: v.p && v.p.part, bad: v.bad }));
      }
      if (done(st)) return { t: t / 10, jump, cross };
    }
    return { t: -1, jump, cross };
  };
  const allIn = st => st.m.every(c => Pen.inP(st, c)) && st.gw === 0 && st.ga === 0;
  const allOut = st => st.m.every(c => Math.hypot(c.sx - st.q.px, c.sz - st.q.pz) < 40) && st.gw === 0;
  if (on('pen')) {
    const tin = [], tout = [];
    // every side of the gate for 24 sheepfolds, and goat pens (14 sheep, 10 goats: the biggest flocks)
    for (const [kind, n] of [['fold', 24], ['goats', 8]]) for (let seed = 1; seed <= n; seed++) for (const d of [0, 1, 2, 3]) {
      if (process.env.ONLY && process.env.ONLY !== seed + ',' + d) continue;
      const a = mk(seed, d, 'pasture', kind), r = run(a, PEN.back + .2, allIn, PEN_MIN * 60);
      check(r.t >= 0, `${kind} ${seed} gate ${d}: the flock is not penned in ${PEN_MIN} min (${a.m.filter(c => !Pen.inP(a, c)).length} out, gate ${a.gw})`);
      check(!r.cross, `${kind} ${seed} gate ${d}: ${r.cross} step(s) through the fence on the way in`); check(!r.jump, `${kind} ${seed} gate ${d}: ${r.jump} jump(s) on the way in`);
      if (r.t >= 0) tin.push(r.t + seed / 1e3 + d / 1e5);
      const b = mk(seed, d, 'pen', kind), o = run(b, 9, allOut, PEN_MIN * 60);
      check(o.t >= 0, `${kind} ${seed} gate ${d}: the flock is not out on the pasture in ${PEN_MIN} min`);
      check(!o.cross, `${kind} ${seed} gate ${d}: ${o.cross} step(s) through the fence on the way out`); check(!o.jump, `${kind} ${seed} gate ${d}: ${o.jump} jump(s) on the way out`);
      if (o.t >= 0) tout.push(o.t + seed / 1e3 + d / 1e5);
    }
    { const a = mk(5, 1, 'pasture', 'fold'), b = mk(5, 1, 'pasture', 'fold'); run(a, PEN.back + .2, () => false, 60); run(b, PEN.back + .2, () => false, 60); check(sig(a.m.map(c => [c.sx, c.sz])) === sig(b.m.map(c => [c.sx, c.sz])), 'a pen run is not the same twice'); }
    const st = a => { if (!a.length) return '—'; a.sort((x, y) => x - y); const m = a[a.length - 1], f = m - Math.floor(m * 10) / 10; return `median ${a[a.length >> 1].toFixed(0)} s, max ${Math.floor(m)} s (seed ${Math.round(f * 1e3)} gate ${Math.round(f * 1e5) % 100})`; };   // (the times carry the run: t + seed / 1e3 + gate / 1e5)
    console.log(`pen: in ${tin.length} runs: ${st(tin)}; out ${tout.length} runs: ${st(tout)}`);
  }
  if (on('woods')) {
    // a wood round the fold: fallen trunks (two cells wide, 12–22 long), crowns down to the ground (discs of 4–8), single trees. The pen
    // itself, the ground in front of its gate and the pasture are clear, as the generator leaves them
    const wood = (st, seed) => {
      const { q, P } = st, R = RNG(seed * 31 + 5), put = (x, z) => { x = Math.floor(x); z = Math.floor(z); const dx = x + .5 - P.cx, dz = z + .5 - P.cz, v = dx * P.nx + dz * P.nz, u = dx * P.nz - dz * P.nx;
        if (Math.abs(u) < P.hw + 3 && Math.abs(v) < P.hd + 3) return; if (v > P.hd - 1 && v < P.hd + 30 && Math.abs(u) < PEN.gw + 8) return; if (Math.hypot(x - q.px, z - q.pz) < 44) return;
        W.wood.add(K(x, z)); };
      const at = () => { const t = R(), a = R() * 6.28, r = 30 + R() * 60; return [P.cx + (q.px - P.cx) * t * .7 + Math.cos(a) * r, P.cz + (q.pz - P.cz) * t * .7 + Math.sin(a) * r]; };
      for (let i = 0; i < 12; i++) { const [x, z] = at(), a = R() * 3.14, L = 12 + R() * 10; for (let t = -L / 2; t <= L / 2; t += .5) for (const w of [0, .9]) put(x + Math.cos(a) * t - Math.sin(a) * w, z + Math.sin(a) * t + Math.cos(a) * w); }
      for (let i = 0; i < 16; i++) { const [x, z] = at(), r = 4 + R() * 4; for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) if (c * c + b * b <= r * r) put(x + c, z + b); }
      for (let i = 0; i < 70; i++) { const [x, z] = at(); put(x, z); }
      for (const c of st.m) check(!solid(c.sx, c.sz), 'a sheep starts inside a tree');
      return st;
    };
    const win = [], wout = []; let cells = 0, runs = 0;
    for (let seed = 1; seed <= 12; seed++) for (const d of [0, 1, 2, 3]) {
      if (process.env.ONLY && process.env.ONLY !== seed + ',' + d) continue;
      const a = wood(mk(seed, d, 'pasture', 'fold'), seed * 4 + d); cells += W.wood.size; runs++;
      const r = run(a, PEN.back + .2, allIn, PEN_MIN * 60);
      check(r.t >= 0, `woods ${seed} gate ${d}: the flock is not penned in ${PEN_MIN} min (${a.m.filter(c => !Pen.inP(a, c)).length} out, gate ${a.gw}, the dog ${Math.round(Math.hypot(a.dog.sx - a.P.cx, a.dog.sz - a.P.cz))} cells from the pen, ${a.dog.mode || 'idle'})`);
      check(!r.cross, `woods ${seed} gate ${d}: ${r.cross} step(s) through a fence or a tree on the way in`); check(!r.jump, `woods ${seed} gate ${d}: ${r.jump} jump(s) on the way in`);
      check(!solid(a.dog.sx, a.dog.sz) && !solid(a.man.sx, a.man.sz), `woods ${seed} gate ${d}: the dog or the keeper stands inside a tree`);
      if (r.t >= 0) win.push(r.t + seed / 1e3 + d / 1e5);
      const b = wood(mk(seed, d, 'pen', 'fold'), seed * 4 + d), o = run(b, 9, allOut, PEN_MIN * 60);
      check(o.t >= 0, `woods ${seed} gate ${d}: the flock is not out on the pasture in ${PEN_MIN} min`); check(!o.cross, `woods ${seed} gate ${d}: ${o.cross} step(s) through a fence or a tree on the way out`);
      if (o.t >= 0) wout.push(o.t + seed / 1e3 + d / 1e5);
    }
    const st = a => { if (!a.length) return '—'; a.sort((x, y) => x - y); const m = a[a.length - 1], f = m - Math.floor(m * 10) / 10; return `median ${a[a.length >> 1].toFixed(0)} s, max ${Math.floor(m)} s (seed ${Math.round(f * 1e3)} gate ${Math.round(f * 1e5) % 100})`; };   // (the times carry the run: t + seed / 1e3 + gate / 1e5)
    console.log(`woods: ${runs} folds, ${Math.round(cells / Math.max(1, runs))} cells of wood each; in ${win.length} runs: ${st(win)}; out ${wout.length} runs: ${st(wout)}`);
  }
}

// ---------------- wake ----------------
if (on('wake')) {
  stubs.Town.make = () => ({ inst: {} });
  Object.assign(stubs.Lib.byId, { sheep: { id: 'sheep', state: 2, meta: { animal: {} } }, goat: { id: 'goat', state: 2, meta: { animal: {} } }, pet_dog: { id: 'pet_dog', state: 2, meta: { animal: {} } } });
  stubs.dogSlots.v = [['#000'], ['#000'], ['#000'], ['#000']];
  Pen.w = { T: { at: () => 0 } }; let woke = 0;
  for (const seed of [7, -7, -1, -2, -3, -2147483648, 2147483647, 0]) for (const kind of ['fold', 'goats']) {
    const N = [1, 0], K0 = PEN_KIND[kind], q = { key: 1000 + woke, gx: 0, gz: 0, kind, sp: K0.sp, n: K0.n[0], x0: -20, z0: -20, x1: 20, z1: 20, y: 0, d: 0, nx: N[0], nz: N[1], b: 0, seed, px: 110, pz: 0 };
    try { Pen.wake(q); const st = Pen.live.get(q.key); check(st && st.dog && st.man && st.m.length === q.n, kind + ' seed ' + seed + ': the flock, the keeper and the dog come to life'); if (st) { Pen.live.delete(q.key); woke++; } }
    catch (e) { check(false, kind + ' seed ' + seed + ': Pen.wake threw ' + e.message); }
  }
  console.log('wake: ' + woke + ' pens');
}

// ---------------- herd ----------------
if (on('herd')) {
  W.fence = new Set(); W.water = null;
  const herd = (sp, n, seed) => {
    const S = Flock.sp(sp), m = [], R = RNG(seed);
    for (let i = 0; i < n; i++) { const a = R() * 6.28, r = S.r * (.6 + Math.sqrt(i) * 1.1); const c = { it: { id: sp }, x: Math.cos(a) * r, y: 0, z: Math.sin(a) * r, yaw: R() * 6, gait: 0 }; Flock.join(c, i, seed); m.push(c); }
    return { m, G: { m, sp: S, t: 0, acc: 0, gx: 0, gz: 0, gr: S.r * (1.5 + Math.sqrt(n)), thr: [], bolt: 1, pass: (c, x, z) => solid(x, z) ? null : 0, keep: c => 1 - c.al } };
  };
  const mid = m => Flock.mid(m, {});
  const spread = m => { const c = mid(m); return Math.max(...m.map(o => Math.hypot(o.sx - c.x, o.sz - c.z))); };
  for (const [sp, n] of [['deer', 7], ['antelope', 12], ['bison', 12], ['zebra', 9], ['horse', 7], ['reindeer', 12]]) for (let seed = 1; seed <= 6; seed++) {
    const { m, G } = herd(sp, n, seed), S = G.sp, me = { x: -140, z: 9 };
    for (let t = 0; t < 300; t++) Flock.tick(G);   // half a minute of grazing
    check(m.every(c => c.al === 0), `${sp} ${seed}: alarmed with nobody near`);
    const s0 = spread(m);
    // a walker comes straight at them at 1.6 cells a second; the threat as Herd.threats makes it
    let first = -1, all = -1, maxSp = 0, d0 = 0;
    for (let t = 0; t < 900; t++) {
      me.x += .16; G.thr = [{ x: me.x, z: me.z, r: S.see, s: 1 }]; Flock.tick(G);
      if (first < 0 && m.some(c => c.al > .3)) { first = t; d0 = Math.hypot(mid(m).x - me.x, mid(m).z - me.z); }
      if (first >= 0 && all < 0 && m.every(c => c.al > .3)) all = t;
      if (first >= 0) maxSp = Math.max(maxSp, spread(m));
      if (first >= 0 && t > first + 60) break;
    }
    check(first >= 0, `${sp} ${seed}: never saw the walker`);
    check(all >= 0 && all - first <= 40, `${sp} ${seed}: the alarm did not reach everybody within 4 s (${all - first} ticks)`);
    const c1 = mid(m), d1 = Math.hypot(c1.x - me.x, c1.z - me.z);
    check(d1 > d0 + 10, `${sp} ${seed}: they did not run away (${d0.toFixed(0)} → ${d1.toFixed(0)} cells)`);
    check(maxSp < S.r * (2.5 + Math.sqrt(n)) * 1.6 + 6, `${sp} ${seed}: the herd broke up in flight (spread ${maxSp.toFixed(0)}, at rest ${s0.toFixed(0)})`);
    // he goes away: they calm down and drift back to their grounds
    G.thr = []; let calm = -1;
    for (let t = 0; t < 3000; t++) { Flock.tick(G); if (calm < 0 && m.every(c => c.al === 0)) calm = t; const c = mid(m); if (calm >= 0 && Math.hypot(c.x, c.z) < G.gr) { calm = calm; break; } }
    const c2 = mid(m);
    check(calm >= 0 && calm < S.calm * 25, `${sp} ${seed}: still alarmed ${S.calm * 2.5} s after the walker left`);
    check(Math.hypot(c2.x, c2.z) < G.gr + 4, `${sp} ${seed}: did not come back to its grounds (${Math.hypot(c2.x, c2.z).toFixed(0)} cells off)`);
  }
  // a car passes 20 cells away at 14 cells a second
  { const { m, G } = herd('deer', 8, 3); let max = 0;
    for (let t = 0; t < 200; t++) { const x = -150 + t * 1.4; G.thr = [{ x, z: 22, r: 26 + 14 * 2.2, s: 1 }]; Flock.tick(G); max = Math.max(max, ...m.map(c => c.al)); }
    check(max > .5, 'deer do not flee from a passing car'); }
  // the grounds from the generator: dry land only (a lake in the middle of a cell), the same twice, smooth in time
  const T = { s: 77, lx: 120, lz: 124, wl: 0, b: 0, flat: 0, pool: 0, rk: 0, lf: 0, f: 0, q: 0, penNear: () => false,
    at(x, z) { this.b = Math.floor(x / 512) & 1 ? 6 : 0; const lake = Math.hypot(((x % 512) + 512) % 512 - 256, ((z % 512) + 512) % 512 - 256) < 70; return lake ? -3 : 12; } };
  X.WL = 0;
  const lib = {}; for (const id of ['horse', 'deer', 'bison', 'reindeer', 'antelope', 'zebra']) lib[id] = { id, state: 2, meta: {} };
  // a road runs along x through every cell of 512 (z = 100, 5 cells either side): no ground of a herd on it or within the spread of the herd
  const onRoad = (z, m) => Math.abs(((z % 512) + 512) % 512 - 100) <= 5 + m; stubs.Ground.drive = (x, z) => onRoad(z, 0); let roadN = 0;
  stubs.Lib.byId = lib; Herd.w = { T, inf: true }; Herd.cells = new Map(); if (X.Settle) X.Settle.on = false;   // (the fake generator of this stage has no settlements)
  let n = 0, wet = 0, fast = 0; const kinds = {}, o = [0, 0], p = [0, 0];
  for (let gz = -6; gz < 6; gz++) for (let gx = -6; gx < 6; gx++) {
    const g = Herd.make(gx, gz), g2 = Herd.make(gx, gz); if (!g) continue; n++;
    check(sig([g.X, g.Z, g.n, g.sp, g.T]) === sig([g2.X, g2.Z, g2.n, g2.sp, g2.T]), `cell ${gx},${gz}: not the same twice`);
    kinds[g.sp] = (kinds[g.sp] || 0) + 1;
    for (const z of g.Z) if (onRoad(z, 12)) roadN++;
    for (let t = 0; t < g.T * 2; t += .05) { Herd.at(g, t, o); if ([[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].every(([a, b]) => T.at(o[0] + a, o[1] + b) < 1)) wet++;   // more than a step out in the water (the way is tested every 12 cells)
      if (t > 0 && Math.hypot(o[0] - p[0], o[1] - p[1]) > X.HERD.v * .05 * 1.6 + .01) fast++; p[0] = o[0]; p[1] = o[1]; }
  }
  check(n > 30 && n < 110, `herds in ${n} of 144 cells`);
  // the herd of a cell is a fact of the seed: a worker's generator (no models there, no world of the page) gives the same record as the
  // page's, and the page never asks its own generator: until the answer is there the cell is not known, then it is the same herd
  { const F = stubs.Facts, byId = stubs.Lib.byId, w = Herd.w; let diff = 0, asked = 0, late = 0, same = 0, m = 0; const at0 = T.at; let own = 0;
    const want = new Map(); for (let gz = -6; gz < 6; gz++) for (let gx = -6; gx < 6; gx++) want.set(gx + ',' + gz, Herd.make(gx, gz));
    stubs.Lib.byId = {}; Herd.w = null; const rec = new Map();
    for (const [k, g] of want) { const [gx, gz] = k.split(',').map(Number), r = F.kinds.herd(T, gx, gz); rec.set(k, JSON.parse(JSON.stringify(r)));
      if (!!r !== !!g || r && sig([r.X, r.Z, r.n, r.sp, r.T, r.hs, r.grp]) !== sig([g.X, g.Z, g.n, g.sp, g.T, g.hs, g.grp])) diff++; if (r && r.it) diff++; }
    stubs.Lib.byId = byId; Herd.w = w; Herd.cells = new Map();
    T.at = function () { own++; return at0.apply(this, arguments); }; const known = new Map(); F.get = (kind, gx, gz) => { asked++; return known.get(gx + ',' + gz); };
    for (const k of want.keys()) { const [gx, gz] = k.split(',').map(Number); if (Herd.cell(gx, gz) !== undefined) late++; }
    for (const [k, r] of rec) known.set(k, r);
    for (const [k, g] of want) { const [gx, gz] = k.split(',').map(Number), c = Herd.cell(gx, gz); if (!g ? c === null : c && c.it === g.it && sig([c.X, c.Z, c.n, c.sp, c.T]) === sig([g.X, g.Z, g.n, g.sp, g.T]) && Array.isArray(c.mem)) same++; m++; }
    T.at = at0; F.get = () => undefined; Herd.cells = new Map();
    check(!diff, `${diff} cells where a generator without models gives another herd than the page's`);
    check(!late && asked >= 144, `${late} cells known before their answer came`); check(same === m, `${m - same} of ${m} cells are another herd after the answer`);
    check(!own, `the page asked its own generator ${own} times for the cells of herds`); }
  check(!wet, `${wet} moments with the grounds of a herd out in the water`); check(!fast, `${fast} jumps of the grounds`);
  check(!roadN, `${roadN} grounds of herds on a road or within 12 cells of one`);
  check(kinds.antelope || kinds.zebra, 'no savanna herds'); check(kinds.horse || kinds.deer || kinds.bison, 'no meadow herds');
  console.log('herd: grounds', n, 'cells', JSON.stringify(kinds));
}

// ---------------- school ----------------
if (on('school')) {
  const g = { X: [0, 200], Z: [0, 0], seg: [{ t0: 0, mv: 40, lin: 1 }, { t0: 60, mv: 40, lin: 1 }], T: 120, a: { p: [20, 20], r: 4 }, hs: 5, al: 0 }, q = [0, 0];
  const R = RNG(9), m = []; for (let i = 0; i < 16; i++) m.push({ oa: R() * 6.28, or: 4 * (.35 + .65 * R()), df: R(), sp: 5, yaw: 0 });
  const offs = (tm, dt = .1, n = 1) => { let o; for (let k = 0; k < n; k++) o = m.map(c => { const s = Aqua.at(g, tm, q); return [...Aqua.school(c, g, tm, q[0], q[1], s, dt)]; }); return o; };
  // swimming along +x: longer along than across
  const a = offs(10, .1, 50), sx = Math.sqrt(a.reduce((s, o) => s + o[0] * o[0], 0) / a.length), sz = Math.sqrt(a.reduce((s, o) => s + o[1] * o[1], 0) / a.length);
  check(sx > sz * 1.6, `a school is not longer than wide (${sx.toFixed(1)} × ${sz.toFixed(1)})`);
  // at the stop: a ring, all one way round
  offs(45, .1, 120); const b0 = offs(48), b1 = offs(48.3);
  const rs = b0.map(o => Math.hypot(o[0], o[1])), turn = b0.map((o, i) => Math.sign(o[0] * b1[i][1] - o[1] * b1[i][0]));
  check(Math.min(...rs) > .3 && turn.every(s => s === turn[0]), 'the school does not mill round one way at a stop');
  // alarmed: a tight ball
  g.al = 1; offs(48.5, .1, 100); const c0 = offs(49); g.al = 0;
  const r0 = rs.reduce((s, r) => s + r, 0) / rs.length, r1 = c0.reduce((s, o) => s + Math.hypot(o[0], o[1]), 0) / c0.length;
  check(r1 < r0 * .7, `no bait ball when alarmed (${r0.toFixed(1)} → ${r1.toFixed(1)})`);
  console.log(`school: ${sx.toFixed(1)} × ${sz.toFixed(1)} on the way, ring ${r0.toFixed(1)}, ball ${r1.toFixed(1)}`);
}

if (fails) { console.log(`${fails} check(s) failed`); process.exit(1); }
console.log('OK');
