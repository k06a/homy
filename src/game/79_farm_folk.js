// ---------- the farmer at the wheel: the machines of the fields are driven by the people of the village ----------
// A machine of the farming year (79_farm.js) has a driver. He is one of the farmers of the nearest village that has any (Folk, the
// trade 'farm'): the same person with the same name, face and home. Who he is follows from the world alone, never from what this
// device happens to know. The village of a block of fields is the nearest one with farmers within FARM_FOLK.R. The blocks with
// fields around a village stand in a row by how far they are, and each has two farmers of the village's list for itself: one for
// the combine, the plough and the mower (their windows of the clock never meet), one for the seeder (it sets off while the plough
// is still out). So no farmer is ever at two wheels, the same farmer drives the same combine on every visit and on every device,
// and the owner of a world and a guest see the same person at the wheel. Blocks further out than the village has farmers for are
// worked by a hired hand with no name, as all were before.
// Who lives in a village is known only from its plan (20 to 150 ms to make), so it is asked from a worker (LodPool 'ffk'), which
// plans the villages around the block and sends back the farmers as numbers (the place in the village's list, the seed of the home,
// the place in the family) and the row of the village's blocks. Until the answer is there the machine is not made at all: nothing
// rather than somebody else. The page builds the driver from those numbers alone (Folk.kin: the family of a home from its seed);
// where it has the plan already it takes the resident himself. A tap on a driver makes the plan (a tap may cost a moment) and
// opens his card.
// While a machine is in its window of the clock its farmer is at its wheel, whether or not the machine exists on this device: his
// day in the village gets no body then (Folk.update), his card says what he drives, and the camera that follows him goes to the
// machine. That too is asked from the row and the clock at the moment (busy), nothing is kept. One who is walking in the village
// before the eyes when his window opens walks on until he is out of sight: nobody vanishes.
const FARM_FOLK = {
  R: 1200,      // how far from the block its farmers may live (cells: the fields of a village lie within a few hundred metres)
  ask: 2,       // questions with the workers at a time
  own: 2,       // with no worker: one question is worked out here every so many seconds
  wait: 30,     // a worker's answer is given up after so many seconds (and asked again)
};
const FarmFolk = {
  B: new Map(),   // a question ('b' + bx:bz: the village of a block; 'v' + gx:gz: a village itself) → { st: 0 asked / 1 known, t, v }: v the record of a village or null
  V: new Map(),   // a village 'gx:gz' → its record { k, x, z, f, bl, rk, fi, fp } (one on this device, shared by its blocks)
  pend: 0, ownT: 0,
  reset() { this.B.clear(); this.V.clear(); this.pend = 0; this.ownT = 0; },
  // ---- from the world alone (runs in a worker, or here where there is none) ----
  // the village of a block of fields: the nearest village with farmers within R of the middle of the block, or null
  find(L, bx, bz) {
    const [x0, z0] = Field.box(L.T, bx, bz), x = x0 + 128, z = z0 + 168, R = FARM_FOLK.R, d = s => Math.hypot(s.x - x, s.z - z);
    const S = Settle.over(L.T, x - R, z - R, x + R, z + R, []).filter(s => s.kind === 0 && d(s) < R).sort((a, b) => d(a) - d(b) || a.gx - b.gx || a.gz - b.gz);
    for (const s of S) { const v = this.vill(L, s); if (v) return v; }
    return null;
  },
  // the record of a village, or null where it has no farmers; f: for every farmer the place in the list of the village's people, the
  // seed of the home and the place in the family; bl: the blocks with fields within R of the village, the nearest first (bx, bz, …)
  vill(L, s) {
    if (!s || s.kind !== 0) return null; if (s.ffv !== undefined) return s.ffv;
    const P = Settle.soon(L, s), R = FARM_FOLK.R; if (!P) return null;   // (its plan is under way: asked again the next frame)
    const f = Folk.pop(P, s).filter(a => a.job && a.job.k === 'farm').map(a => [a.i, a.hh.seed, a.hh.mem.indexOf(a)]); if (!f.length) return s.ffv = null;
    const B = [];
    for (let bz = Math.floor((s.z - R) / 336); bz <= Math.floor((s.z + R) / 336); bz++) for (let bx = Math.floor((s.x - R) / 256); bx <= Math.floor((s.x + R) / 256) + 1; bx++) {
      const bc = Field.box(L.T, bx, bz), dd = Math.hypot(bc[0] + 128 - s.x, bc[1] + 168 - s.z); if (dd >= R) continue;
      let any = false; for (let j = 0; j < 12 && !any; j++) any = !!Farm.fieldT(L.T, ...Field.plotOf(L.T, bx, bz, j));
      if (any) B.push([dd, bx, bz]);
    }
    B.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const bl = []; for (const b of B) bl.push(b[1], b[2]);
    return s.ffv = { k: s.gx + ':' + s.gz, x: s.x, z: s.z, f, bl };
  },
  // (a worker's side of a question: LodPool 'ffk')
  answer(L, m) { return m.c ? this.vill(L, Settle.at(L.T, m.a, m.b)) : this.find(L, m.a, m.b); },
  // ---- on the page ----
  // the answer to a question: the record, null (no farmers there), or undefined while it is asked for
  get(k, a, b, c) {
    const w = Farm.w; let e = this.B.get(k);
    if (e) { if (e.st) return e.v; if (now() - e.t < FARM_FOLK.wait * 1000) return undefined; this.B.delete(k); this.pend--; }
    if (!w || !w.T) return undefined;
    if (LodPool.ok && w.pid) { if (this.pend < FARM_FOLK.ask && LodPool.farmFolk(w, k, a, b, c)) { this.B.set(k, { st: 0, t: now(), v: null }); this.pend++; } return undefined; }
    if (now() - this.ownT < FARM_FOLK.own * 1000) return undefined;
    this.ownT = now(); e = { st: 1, t: 0, v: this.rec(this.answer(w, { a, b, c })) }; this.B.set(k, e); return e.v;
  },
  got(m) {
    if (m.gone) { const e = this.B.get(m.k); if (e && !e.st) { this.pend--; this.B.delete(m.k); } return; }   // the worker's land was told anew meanwhile (LodPool.renew): asked again
    if (!Farm.w || m.id !== Farm.w.pid) return;   // (an answer about a world left since is dropped)
    const e = this.B.get(m.k); if (e && !e.st) this.pend--; this.B.set(m.k, { st: 1, t: 0, v: this.rec(m.v) });
  },
  // (one record per village on this device, with the place of each of its blocks in the row and of each of its farmers in the list)
  rec(v) {
    if (!v) return null; let e = this.V.get(v.k); if (e) return e;
    e = { k: v.k, x: v.x, z: v.z, f: v.f, bl: v.bl, rk: new Map(), fi: new Map(), fp: [] };
    for (let i = 0; i < e.bl.length; i += 2) e.rk.set(e.bl[i] + ':' + e.bl[i + 1], i >> 1); for (let i = 0; i < e.f.length; i++) e.fi.set(e.f[i][0], i);
    this.V.set(e.k, e); return e;
  },
  // the village of a block, and the record of a village itself (the settlement s)
  of(bx, bz) { return this.get('b' + bx + ':' + bz, bx, bz, 0); },
  own(s) { return s.kind ? null : this.get('v' + s.gx + ':' + s.gz, s.x, s.z, 1); },
  // Farm.machines: may the machine of this block be made now (is its driver known)?
  ready(bx, bz) { return this.of(bx, bz) !== undefined; },
  readyKey(key) { const k = key.split(':'); return this.ready(+k[1], +k[2]); },   // (…of the machine of this key: Town waits for it before it brings a saved one back)
  // the farmer of the machine of a block for an operation: his row in the list of the village (the same one every cycle), or null:
  // the village has no farmer for a block this far out. The seeder has the second farmer of the block, the rest the first.
  row(V, bx, bz, op) { const r = V.rk.get(bx + ':' + bz); return r === undefined ? null : V.f[r * 2 + (op === 2 ? 1 : 0)] || null; },
  // the settlement of a village record, and the resident of a row where this device has the plan and its people already…
  stl(V) { return Settle.at(Farm.w.T, V.x, V.z); },
  res(V, f) { const s = this.stl(V), A = s && s.plan && s.plan.folk, a = A && A[f[0]]; return a && a.hh.seed === f[1] ? a : null; },
  // …or the same person from the numbers alone (Folk.kin: the family of a home from its seed)
  stub(V, f) {
    const K = Folk.kin(f[1]), m = K.mem[f[2]]; if (!m) return null; const pl = { x: V.x, z: V.z };
    return Object.assign(m, { i: f[0], hh: { i: -1, seed: f[1], sur: K.sur, dog: K.dog, mem: K.mem, home: pl, pl, sp: m.sp }, hob: [], job: { k: 'farm', pl }, fr: [], day: null, stub: V });
  },
  // Farm.driver: the body of the farmer for the seat (Town.build); null: no farmer for this block, a hired hand with no name as before
  driver(key) {
    const k = key.split(':'), bx = +k[1], bz = +k[2], V = this.of(bx, bz); if (!V) return null;
    const f = this.row(V, bx, bz, +k[3]), ag = f && (this.res(V, f) || this.stub(V, f)), o = ag && Folk.body(ag, 0, 0, Folk.dayN()); if (!o) return null;
    o.fv = V; o.fr = f; o.fk = key; return o;
  },
  // a tap on a driver: who he is and what he is doing, with no plan made for it; in his village, where the plan is, his card opens
  tap(c) {
    const s = this.stl(c.fv), a = Folk.P && s && s.plan === Folk.P && typeof Who !== 'undefined' ? this.res(c.fv, c.fr) : null; if (a) return Who.open(Folk.P, a);
    toast(`👋 ${c.name} · ${this.say(c.fk)}${s && s.name ? ' · 🏡 ' + s.name : ''}`, 3200);
  },
  // The machine a resident of the village of plan P is at the wheel of at this moment of the clock: its key; null: none; undefined:
  // not known yet (the row of his village, or the village of his block, is still asked for: Folk gives him no body in the village
  // then, rather than a second one of a man who is at a wheel). From his place in the row and the clock, whether or not the machine
  // exists on this device.
  busy(P, ag) {
    const s = P.s; if (!s || s.kind || !ag.job || ag.job.k !== 'farm' || !Farm.w || Farm.w.T !== (Walk.w && Walk.w.T)) return null;
    const V = P.ffv !== undefined ? P.ffv : (P.ffv = this.own(s)); if (!V) return V;   // (kept with the plan: the plans of a world go with it)
    const j = V.fi.get(ag.i), r = j >> 1; if (j === undefined || r * 2 >= V.bl.length) return null;
    const bx = V.bl[r * 2], bz = V.bl[r * 2 + 1], Fs = V.fp[j] || (V.fp[j] = (j & 1 ? [2] : [0, 1, 3]).map(op => Farm.plan(bx, bz, op)).filter(Boolean));   // (his machines: the ways of his block)
    for (const F of Fs) {
      const q = Farm.sOf(F, Farm.T); if (!q) continue;
      const W = this.of(bx, bz); return W === undefined ? undefined : W === V ? 'farm:' + bx + ':' + bz + ':' + F.op + ':' + q.n : null;   // (a block nearer to another village with farmers is theirs)
    }
    return null;
  },
  // where that machine is: the vehicle where this device has it, else where the clock has it
  at(key) { const c = Farm.cars.get(key); if (c) return [c.x, c.z]; const k = key.split(':'), F = Farm.plan(+k[1], +k[2], +k[3]), q = F && Farm.sOf(F, Farm.T); return q ? F.W.at(q.s) : null; },
  // what he does there, in words (the card of the resident)
  say(key) { return ['🌾 ' + tr('убирает урожай на комбайне', 'is harvesting with the combine'), '🚜 ' + tr('пашет поле', 'is ploughing the field'), '🌱 ' + tr('сеет', 'is sowing'), '🚜 ' + tr('косит луг', 'is mowing the meadow')][+key.split(':')[3]] || ''; },
};
Farm.driver = key => FarmFolk.driver(key);
