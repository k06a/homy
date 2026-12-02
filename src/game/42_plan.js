// ---------- the plan critic: every plan a generator makes is graded by the rules of architecture ----------
// A plan is a carpet of rooms (rectangles between wall lines), doors and windows on storeys (40_house.js, 41_villa.js share the schema;
// 49_dwell.js plans are read through Grade.dwell). The critic draws each storey into a grid of 20 cm cells, walks it the way a
// person would, and checks a short list of rules that good houses keep. Every rule is a meaning, not a measurement:
//   entry      — the front door opens into a hall, a corridor or the living room, never into a bedroom or a bathroom
//   landing    — in front of the front door there is room to stop, take off a coat and look into the house (not a wall at arm's length)
//   doorway    — no door opens onto a wall: a body needs about a metre in front of every door, on both sides
//   reach      — every room can be reached from the front door inside the house (over the stairs too)
//   privacy    — the depth of the house goes public → private: nobody crosses a bedroom or a bathroom to get to another room
//                (an ensuite bathroom or a walk-in closet behind a bedroom is fine: it belongs to it)
//   size       — a room is big enough for what it is for: the minimum is its furniture plus the clearances a person needs around it
//                (ROOM_NEED; widths of clearances × WIDE as our people are drawn a little wider than real ones, build/scale.mjs)
//   shape      — a room you live in is not a pencil case (sides up to 1 : 2)
//   daylight   — every room you live in has a window, glass at least a tenth of its floor (borrowed through a wide opening counts)
//   wet        — a storey with bedrooms has a bathroom of its own; a house of storeys has a toilet near the living rooms;
//                bathrooms upstairs stand over the wet rooms below (one stack of pipes)
//   kitchen    — the kitchen opens to the dining or the living room
//   deadend    — a corridor does not run on for metres past its last door
// Each finding is an error (the house is wrong) or a warning (the house is worse than it could be). The score is 100 minus what the
// findings cost; genPlan picks among its candidates by it (since GENV.gh 8), tools/plan.test.mjs grades thousands of plans with it.
// It is cheap: a storey is a few thousand cells, a plan is graded in well under a millisecond.
const GR_WIDE = 1.15;
// the world version (GENV.gw) since which the neighbours build their houses by the rules of gh 8 (32_land.js slot)
const PLAN_GW = 34;
// the world version since which the neighbours build by GENV.gh 9 (the Dubai villa among the types: 40_house.js gulf, 41_villa.js)
const GULF_GW = 36;
// what a room is for, as the cells (20 cm) its furniture and a person around it need: s — the shorter side, a — the floor area (m²) of the
// clear room inside its walls; live — a room one lives in (needs daylight, no pencil case); priv — a private room (nobody passes through);
// att — a room that may belong to one other room (an ensuite bathroom, a closet behind a bedroom)
const C_ = m => Math.ceil(m / .2 - 1e-6), CL = m => m * GR_WIDE;   // metres → cells, and a clearance for a person (×WIDE)
const ROOM_NEED = {
  // a double bed 1.8 × 2.2 m with a way along both long sides (0.6 m) and a wardrobe front: 3.2 × 3.6 m
  bed: { s: C_(1.8 + 2 * CL(.6)), a: 11.5, live: 1, priv: 1 },
  // a single bed 0.9 × 2.0 m along a wall, a way beside it, a desk or a wardrobe opposite
  bed1: { s: C_(.9 + CL(.6) + .6 + CL(.1)), a: 8, live: 1, priv: 1 },
  // the maid's room of a Gulf villa: a single bed, a way, a wardrobe
  maid: { s: C_(.9 + CL(.6) + .6 + CL(.1)), a: 7, live: 1, priv: 1 },
  // a majlis: low seats (0.8 m) along the walls facing each other across a carpet of 1.6 m: 3.2 m across, 16 m²
  majlis: { s: C_(2 * .8 + 1.6), a: 16, live: 1 },
  // a sofa (0.9 deep), a coffee table between two ways and a TV wall 2.5 m from the eyes: 3.6 m across, 16 m²
  living: { s: C_(3.4), a: 16, live: 1 },
  // a run of counters (0.6 m) and a working aisle (1.2 m × WIDE); with a table when there is no dining room
  kitchen: { s: C_(.6 + CL(1.2)), a: 7, live: 1 },
  // a kitchen-diner, the day room of a small house (49_dwell.js): the counters, the aisle and a table for four at the end of it
  kd: { s: C_(.6 + CL(1.2)), a: 10, live: 1 },
  // the one room of a small flat or cottage: a studio — a living room with a double bed in it; a cottage room — a single bed (0.9 m)
  // along one wall and the kitchen run (0.6 m) along the other with a way between them, a table for two at the end (about 2.2 × 4.5 m)
  studio: { s: C_(3.4), a: 22, live: 1 }, cot: { s: C_(.9 + CL(.6) + .6), a: 10, live: 1 },
  // a table 0.9 m wide with a chair and a way behind it on both sides
  dining: { s: C_(.9 + 2 * CL(.9)), a: 9, live: 1 },
  // a bathtub 1.7 m across the room, a basin and a way
  bath: { s: C_(1.7), a: 3.6, priv: 1, att: 1 },
  // a toilet 0.4 m wide with 0.25 m beside it each way, a door that opens out
  wc: { s: C_(CL(.9)), a: 1.4, priv: 1, att: 1 },
  // a desk 1.4 × 0.7 m and a chair that pulls back
  office: { s: C_(.7 + CL(1.0)), a: 6, live: 1 },
  play: { s: C_(2.6), a: 9, live: 1 }, gym: { s: C_(2.6), a: 9, live: 1 },
  // a hanging rail (0.6 m) and a way in front of it
  wardrobe: { s: C_(.6 + CL(.8)), a: 2.5, priv: 1, att: 1 },
  storage: { s: C_(1.1), a: 2, att: 1 }, laundry: { s: C_(.6 + CL(.8)), a: 3, att: 1 },
  // a hall: a person turns round with a coat on (1.5 m circle × WIDE)
  hall: { s: C_(CL(1.4)), a: 3.5 },
  // two people pass in a corridor (1.2 m × WIDE)
  corr: { s: C_(CL(1.1)), a: 0 },
};
// what each finding costs: e — an error, w — a warning (a factor of how bad it is is multiplied in where it has one)
const GR_COST = { entry: 14, landing: 10, view: 3, doorway: 4, reach: 20, outdoor: 4, passbed: 14, passwet: 10, passmaj: 10, viabed: 6, ensuite: 5, vialiv: 2, size: 10, small: 3, shape: 3, pencil: 8, dark: 14, dim: 3, wetfloor: 5, guestwc: 3, stack: 3, kitchen: 4, deadend: 2, broken: 20 };
const GR_TEXT = {
  entry: 'the front door opens into a private room', landing: 'no room to stop inside the front door', view: 'a wall right in front of the front door',
  doorway: 'a door opens onto a wall', reach: 'a room cannot be reached', outdoor: 'a room is reached only from outside',
  passbed: 'one walks through a bedroom to get to another room', passwet: 'one walks through a bathroom to get to another room',
  passmaj: 'the family walks through the majlis of the guests',
  viabed: 'the only bathroom of the storey is behind a bedroom', ensuite: 'a bedroom has no bathroom on its storey',
  vialiv: 'the bedrooms are reached through the living room', size: 'a room is too small for what it is for', small: 'a room is a little small',
  shape: 'a room is long and narrow', pencil: 'a pencil-case room', dark: 'a room one lives in has no window', dim: 'a room has too little glass',
  wetfloor: 'a storey with bedrooms has no bathroom', guestwc: 'no toilet near the living rooms', stack: 'a bathroom does not stand over the wet rooms below',
  kitchen: 'the kitchen does not open to the dining or living room', deadend: 'a corridor runs on past its last door', broken: 'a door leads into a wall',
};
const Grade = {
  NEED: ROOM_NEED, COST: GR_COST, TEXT: GR_TEXT,
  // the need of a room: the biggest bedroom of the house is the double one, the others hold a single bed
  need(r, master) { return ROOM_NEED[r.type === 'bed' && (!master || r.one) ? 'bed1' : r.type] || null; },   // (one: planned for a single bed)
  // plan → { score, grade, errs, warns, list: [{ k, e, f, i, t, v, need }] }; o.noLight — skip the windows (a plan without them yet)
  plan(plan, o = {}) {
    const out = [], F = plan.floors.length, add = (k, e, f, i, t, v, need, x = 1) => out.push({ k, e, f, i, t, v, need, c: GR_COST[k] * (e ? 1 : .5) * x });
    // --- the grid: one per storey, over the house and its wings, with a ring of outside around ---
    let X0 = 0, Z0 = 0, X1 = plan.W, Z1 = plan.D;
    for (const fl of plan.floors) for (const r of fl.rooms) { X0 = Math.min(X0, r.x0); Z0 = Math.min(Z0, r.z0); X1 = Math.max(X1, r.x1); Z1 = Math.max(Z1, r.z1); }
    X0 -= 2; Z0 -= 2; X1 += 2; Z1 += 2;
    const GW = X1 - X0 + 1, GD = Z1 - Z0 + 1, at = (x, z) => (z - Z0) * GW + (x - X0);
    const OUT = -2, WALL = -1, DOOR = -3;
    const grids = plan.floors.map((fl, f) => {
      const g = new Int16Array(GW * GD).fill(OUT);
      for (const r of fl.rooms) { for (let x = r.x0; x <= r.x1; x++) { g[at(x, r.z0)] = WALL; g[at(x, r.z1)] = WALL; } for (let z = r.z0; z <= r.z1; z++) { g[at(r.x0, z)] = WALL; g[at(r.x1, z)] = WALL; } }
      fl.rooms.forEach((r, i) => { for (let z = r.z0 + 1; z < r.z1; z++) g.fill(i, at(r.x0 + 1, z), at(r.x1, z)); });
      return g;
    });
    const cell = (f, x, z) => x < X0 || x > X1 || z < Z0 || z > Z1 ? OUT : grids[f][at(x, z)];
    // --- the doors: each joins two sides of a wall; n — the node of a room (f * 256 + i), -1 — outside ---
    const node = (f, v) => v >= 0 ? f * 256 + v : v === OUT ? -1 : null;
    const edges = new Map(), link = (a, b, wide) => { for (const [p, q] of [[a, b], [b, a]]) { if (!edges.has(p)) edges.set(p, []); edges.get(p).push({ n: q, wide }); } };
    const doors = [];   // { f, ax, x, z, w, a, b, wide, front }
    const putDoor = (f, d, kind) => {
      const w = d.w || 5, cs = []; for (let k = 0; k < w; k++) cs.push(d.ax === 'x' ? [d.x + k, d.z] : [d.x, d.z + k]);
      const side = s => { const seen = new Map(); for (const [x, z] of cs) { const v = d.ax === 'x' ? cell(f, x, z + s) : cell(f, x + s, z); seen.set(v, (seen.get(v) || 0) + 1); } let best = null, bn = 0; for (const [v, n] of seen) if (v !== WALL && v !== DOOR && n > bn) { best = v; bn = n; } return best; };
      const a = side(-1), b = side(1), D = { f, ax: d.ax, x: d.x, z: d.z, w, a, b, wide: w >= 10 || (d.h && d.h >= (fhOf(plan) - 2) && w >= 8), kind };
      for (const [x, z] of cs) if (x >= X0 && x <= X1 && z >= Z0 && z <= Z1 && grids[f][at(x, z)] === WALL) grids[f][at(x, z)] = DOOR;
      doors.push(D);
      if (a == null || b == null || a === b) { if (kind !== 'xd' || a == null) add('broken', 1, f, a >= 0 ? a : b, null, d); return; }
      link(node(f, a), node(f, b), D.wide);
    };
    plan.floors.forEach((fl, f) => fl.doors.forEach(d => putDoor(f, d, 'in')));
    const front = plan.door ? { ax: 'x', x: plan.door.x, z: 0, w: plan.door.w } : null;
    if (front) putDoor(0, front, 'front');
    if (plan.gdoor) putDoor(0, { ax: 'x', x: plan.gdoor.x, z: plan.D, w: plan.gdoor.w }, 'garden');
    for (const d of plan.xd || []) if (d.f < F) putDoor(d.f, d, 'xd');
    // the stairs join the storeys: a stairwell over a stairwell
    for (let f = 0; f + 1 < F; f++) plan.floors[f].rooms.forEach((r, i) => { if (r.type !== 'stairs') return; plan.floors[f + 1].rooms.forEach((q, j) => { if (q.type === 'stairs' && q.x0 < r.x1 && r.x0 < q.x1 && q.z0 < r.z1 && r.z0 < q.z1) link(node(f, i), node(f + 1, j), true); }); });
    const room = n => plan.floors[n >> 8].rooms[n & 255], T = n => n < 0 ? 'out' : room(n).type;
    // --- the entry ---
    const fd = doors.find(d => d.kind === 'front'), entry = fd ? node(0, fd.a === OUT ? fd.b : fd.a) : null;
    if (entry != null && entry >= 0) {
      const t = T(entry), r = room(entry);
      if (ROOM_NEED[t] && ROOM_NEED[t].priv || t === 'storage' || t === 'laundry') add('entry', 1, 0, entry & 255, t);
      // the landing and the view: the free depth straight in from the door (the middle of the doorway and its two edges)
      const depth = (x, z0, dz) => { let n = 0; for (let z = z0; ; z += dz) { const v = cell(0, x, z); if (v < 0 && v !== DOOR) break; n++; if (n > 60) break; } return n; };
      const inward = cell(0, fd.x + (fd.w >> 1), fd.z + 1) >= 0 ? 1 : -1, z1 = fd.z + inward, mids = [fd.x + 1, fd.x + (fd.w >> 1), fd.x + fd.w - 2].map(x => depth(x, z1, inward));
      const land = Math.min(...mids), view = Math.max(...mids), needL = C_(CL(1.3)), needV = C_(3.0);
      if (land < needL) add('landing', land < needL * .7, 0, entry & 255, t, land, needL);
      if (view < needV) add('view', 0, 0, entry & 255, t, view, needV);
    }
    // --- doorways: room on both sides of every door (not the wide openings, not the outside) ---
    for (const d of doors) {
      if (d.wide || d.kind !== 'in' || d.a == null || d.b == null || d.a < 0 || d.b < 0) continue;
      const cx = d.ax === 'x' ? d.x + (d.w >> 1) : d.x, cz = d.ax === 'x' ? d.z : d.z + (d.w >> 1);
      for (const s of [-1, 1]) {
        let n = 0; for (let k = 1; k < 40; k++) { const v = d.ax === 'x' ? cell(d.f, cx, cz + s * k) : cell(d.f, cx + s * k, cz); if (v < 0) break; n++; }
        const v = s < 0 ? d.a : d.b, t = plan.floors[d.f].rooms[v].type, need = t === 'wc' || t === 'storage' || t === 'wardrobe' ? C_(.9) : C_(CL(1.0));
        if (t !== 'stairs' && n < need) add('doorway', n < need * .6, d.f, v, t, n, need);
      }
    }
    // --- reach, inside the house; then what the outside adds ---
    const walk = (from, skip, outdoor) => { const seen = new Set([from]), q = [from]; while (q.length) { const n = q.pop(); for (const e of edges.get(n) || []) if (e.n !== skip && !seen.has(e.n) && (outdoor || e.n >= 0)) { seen.add(e.n); q.push(e.n); } } return seen; };
    const all = []; plan.floors.forEach((fl, f) => fl.rooms.forEach((r, i) => all.push(node(f, i))));
    const inside = entry != null && entry >= 0 ? walk(entry, null, false) : new Set(), any = walk(-1, null, true);
    for (const n of all) if (!inside.has(n)) add(any.has(n) ? 'outdoor' : 'reach', !any.has(n), n >> 8, n & 255, T(n));
    // --- privacy: a room that cuts others off from the entry is passed through; an ensuite or a closet behind a bedroom belongs to it ---
    if (entry != null && entry >= 0) for (const n of all) {
      const t = T(n); if (n === entry || !inside.has(n)) continue;
      const pub = t === 'living' || t === 'dining' || t === 'kitchen' || t === 'kd';
      if (t !== 'bed' && t !== 'maid' && t !== 'majlis' && t !== 'bath' && t !== 'wc' && !pub) continue;
      const zn = room(n).zn, rest = walk(entry, n, false), lost = [...inside].filter(m => m !== n && !rest.has(m) && (zn == null || m >> 8 !== n >> 8 || room(m).zn !== zn));   // (zn: the parts of one L-shaped room)
      if (!lost.length) continue;
      if (t === 'majlis') { if (lost.some(m => T(m) !== 'corr' && !(ROOM_NEED[T(m)] || {}).att)) add('passmaj', 1, n >> 8, n & 255, t, lost.map(T).join(',')); }
      else if (t === 'bed' || t === 'maid') { const own = lost.filter(m => !(ROOM_NEED[T(m)] || {}).att); if (own.length) add('passbed', 1, n >> 8, n & 255, t, own.map(T).join(',')); }
      else if (t === 'bath' || t === 'wc') add('passwet', 1, n >> 8, n & 255, t, lost.map(T).join(','));
      else if (lost.some(m => T(m) === 'bed')) add('vialiv', 0, n >> 8, n & 255, t);
    }
    // the bathrooms of each storey: a storey with bedrooms needs one, reached without crossing a bedroom when there are other bedrooms
    let masterA = 0; for (const fl of plan.floors) { const za = {}; for (const r of fl.rooms) if (r.type === 'bed') { const a = (r.x1 - r.x0 - 1) * (r.z1 - r.z0 - 1); masterA = Math.max(masterA, r.zn != null ? (za[r.zn] = (za[r.zn] || 0) + a) : a); } }
    plan.floors.forEach((fl, f) => {
      const bi = [], wi = []; fl.rooms.forEach((r, i) => { if (r.type === 'bed') bi.push(i); if (r.type === 'bath' || r.type === 'wc') wi.push(i); });
      if (bi.length && !wi.length && !plan.cabin) add('wetfloor', 0, f, bi[0], 'bed');
      if (bi.length > 1 && wi.length && entry != null && entry >= 0) {
        const free = wi.some(i => { const n = node(f, i); return bi.every(b => { const r = walk(entry, node(f, b), false); return r.has(n); }); });
        if (!free) add('viabed', 0, f, wi[0], 'bath');
      }
    });
    if (F > 1 && !plan.floors[0].rooms.some(r => r.type === 'wc' || r.type === 'bath')) add('guestwc', 0, 0, 0, 'wc');
    // wet rooms in a stack
    const WET = { bath: 1, wc: 1, kitchen: 1, laundry: 1 };
    for (let f = 1; f < F; f++) plan.floors[f].rooms.forEach((r, i) => { if (r.type !== 'bath' && r.type !== 'wc') return; if (!plan.floors[f - 1].rooms.some(q => WET[q.type] && q.x0 < r.x1 - 1 && r.x0 < q.x1 - 1 && q.z0 < r.z1 - 1 && r.z0 < q.z1 - 1)) add('stack', 0, f, i, r.type); });
    // the kitchen and the table
    plan.floors.forEach((fl, f) => fl.rooms.forEach((r, i) => {
      if (r.type !== 'kitchen') return; const n = node(f, i);
      if ((edges.get(n) || []).some(e => e.n >= 0 && (T(e.n) === 'dining' || T(e.n) === 'living'))) return;
      // or across a hallway: the kitchen and a day room open wide onto it face to face (an open hall)
      const wide = j => doors.filter(d => d.f === f && d.wide && (d.a === j || d.b === j)), span = d => d.ax === 'x' ? [d.x, d.x + d.w] : [d.z, d.z + d.w];
      const face = wide(i).some(d => { const c = d.a === i ? d.b : d.a; if (c < 0 || T(node(f, c)) !== 'corr') return false; return fl.rooms.some((q, j) => (q.type === 'living' || q.type === 'dining') && wide(j).some(e => (e.a === c || e.b === c) && e.ax === d.ax && Math.min(span(d)[1], span(e)[1]) - Math.max(span(d)[0], span(e)[0]) >= 4)); });
      if (!face) add('kitchen', 0, f, i, 'kitchen');
    }));
    // --- size, shape and daylight of every room ---
    plan.floors.forEach((fl, f) => {
      // rooms joined by a wide opening share their light
      const grp = fl.rooms.map((r, i) => i), find = i => grp[i] === i ? i : (grp[i] = find(grp[i]));
      for (const d of doors) if (d.f === f && d.wide && d.a >= 0 && d.b >= 0) grp[find(d.a)] = find(d.b);
      const glass = new Float64Array(fl.rooms.length), floor = new Float64Array(fl.rooms.length);
      const wallOf = (r, ax, x, z, w) => ax === 'x' ? (z === r.z0 || z === r.z1) && x < r.x1 && x + w > r.x0 + 1 : (x === r.x0 || x === r.x1) && z < r.z1 && z + w > r.z0 + 1;
      fl.rooms.forEach((r, i) => {
        const a = r.x1 - r.x0 - 1, b = r.z1 - r.z0 - 1; floor[find(i)] += a * b;
        for (const wn of fl.wins) if (wallOf(r, wn.ax, wn.x, wn.z, wn.w) && cell(f, wn.ax === 'x' ? wn.x : wn.x + (r.x0 === wn.x ? -1 : 1), wn.ax === 'x' ? wn.z + (r.z0 === wn.z ? -1 : 1) : wn.z) === OUT) glass[find(i)] += wn.w * wn.h;
        for (const d of doors) if (d.f === f && (d.kind === 'xd' || d.kind === 'garden') && (d.a === i || d.b === i)) glass[find(i)] += d.w * (fhOf(plan) - 5);
      });
      fl.rooms.forEach((r, i) => {
        const a = r.x1 - r.x0 - 1, b = r.z1 - r.z0 - 1, s = Math.min(a, b), A = a * b * .04, N = this.need(r, a * b === masterA), t = r.type;
        // a day room open wide to another day room is a zone of one space: the space as a whole must hold what its zones need
        const PUBT = { living: 1, dining: 1, kitchen: 1 }, zone = PUBT[t] && fl.rooms.some((q, j) => j !== i && PUBT[q.type] && find(j) === find(i));
        // the parts of one L-shaped room (zn, 49_dwell.js round its stairs): graded once, as one room (its area, the widest part)
        const zp = r.zn != null && fl.rooms.some((q, j) => j !== i && q.zn === r.zn);
        if (N && zp) {
          if (!fl.rooms.some((q, j) => j < i && q.zn === r.zn)) {
            let A2 = 0, s2 = 0; fl.rooms.forEach(q => { if (q.zn === r.zn) { const qa = q.x1 - q.x0 - 1, qb = q.z1 - q.z0 - 1; A2 += qa * qb * .04; s2 = Math.max(s2, Math.min(qa, qb)); } });
            const N2 = this.need(r, A2 / .04 >= masterA);
            if (s2 < N2.s * .85 || A2 < N2.a * .8) add('size', 1, f, i, t, `${(s2 * .2).toFixed(1)} m, ${A2.toFixed(1)} m²`, `${(N2.s * .2).toFixed(1)} m, ${N2.a} m²`);
            else if (s2 < N2.s || A2 < N2.a) add('small', 0, f, i, t, `${(s2 * .2).toFixed(1)} m, ${A2.toFixed(1)} m²`, `${(N2.s * .2).toFixed(1)} m, ${N2.a} m²`);
          }
        } else if (N && zone) {
          if (!fl.rooms.some((q, j) => j < i && PUBT[q.type] && find(j) === find(i))) {   // once per space, at its first zone
            let need = 0, have = 0; fl.rooms.forEach((q, j) => { if (PUBT[q.type] && find(j) === find(i)) { need += ROOM_NEED[q.type].a; have += (q.x1 - q.x0 - 1) * (q.z1 - q.z0 - 1) * .04; } });
            if (have < need * .8) add('size', 1, f, i, t, have.toFixed(1) + ' m²', need + ' m²'); else if (have < need) add('small', 0, f, i, t, have.toFixed(1) + ' m²', need + ' m²');
          }
          if (!o.noLight) { const g = find(i), q = glass[g] / Math.max(1, floor[g]); if (!glass[g]) add('dark', 1, f, i, t); else if (q < .1) add('dim', 0, f, i, t, q.toFixed(3), .1); }
        } else if (N) {
          if (s < N.s * .85 || A < N.a * .8) add('size', 1, f, i, t, `${(s * .2).toFixed(1)} m, ${A.toFixed(1)} m²`, `${(N.s * .2).toFixed(1)} m, ${N.a} m²`);
          else if (s < N.s || A < N.a) add('small', 0, f, i, t, `${(s * .2).toFixed(1)} m, ${A.toFixed(1)} m²`, `${(N.s * .2).toFixed(1)} m, ${N.a} m²`);
          if (N.live) {
            const ar = Math.max(a, b) / Math.max(1, s);
            if (ar > 2.6) add('pencil', 1, f, i, t, ar.toFixed(2), 2); else if (ar > 2) add('shape', 0, f, i, t, ar.toFixed(2), 2, ar - 1);
            if (!o.noLight) { const g = find(i), q = glass[g] / Math.max(1, floor[g]); if (!glass[g]) add('dark', 1, f, i, t); else if (q < .1) add('dim', 0, f, i, t, q.toFixed(3), .1); }
          }
        }
        // a corridor that runs on past its last door
        if (t === 'corr') {
          const along = a >= b, lo = along ? r.x0 + 1 : r.z0 + 1, hi = along ? r.x1 - 1 : r.z1 - 1; let mn = 1e9, mx = -1e9;
          for (const d of doors) if (d.f === f && (d.a === i || d.b === i)) { const c0 = along ? d.x : d.z, c1 = c0 + (d.ax === (along ? 'x' : 'z') ? d.w - 1 : 0); mn = Math.min(mn, c0); mx = Math.max(mx, c1); }
          const stub = Math.max(mn - lo, hi - mx); if (mx >= mn && stub > C_(2.0)) add('deadend', 0, f, i, t, stub, C_(2.0), stub / C_(2.0));
        }
      });
    });
    let cost = 0; for (const q of out) cost += q.c;
    const score = Math.max(0, Math.round(100 - cost)), errs = out.filter(q => q.e).length;
    return { score, grade: errs ? (score >= 60 ? 'C' : 'F') : score >= 90 ? 'A' : score >= 75 ? 'B' : 'C', errs, warns: out.length - errs, cost, list: out, doors };
  },
  // the inside of a town or village building (49_dwell.js lay → d) as a plan in its own frame: x — u along the front, z — w into it; the
  // partitions with their doorways, the stair room and the stairs (a room of their own the storeys join through), the front door in the
  // middle of the front (a building over a shop is entered up its stairs: the door then opens into the stair room of its first storey).
  // Its windows are drawn by the facades of 36_arch.js, so daylight is not graded (noLight). → { plan, g }
  dwell(d) {
    const T = { kl: 'living', bb: 'bed', bb1: 'bed', bed1: 'bed', work: 'office', kd: 'kd' }, st = d.st, floors = [];
    for (const rm of d.rooms) {
      const rooms = [], doors = [];
      if (d.rs2 && d.rs2[rm.i]) { const q = d.rs2[rm.i]; rooms.push(...q.rooms); doors.push(...q.doors); }
      else {
        const k = rm.rs.length;
        rm.rs.forEach((q, j) => {
          const ua = j ? d.cuts[j - 1] + 1 : 1, ub = j < d.cuts.length ? d.cuts[j] - 1 : d.len - 2, stair = st && j === k - 1;
          if (q.L) {   // the L round the stairs (DW3_GW): the part in front of them and the part beside them, one room (zn) or two zones of one
            const [f, b] = q.L, two = q.t === 'kl' ? ['living', 'kitchen'] : q.t === 'bb' || q.t === 'bb1' ? ['bed', 'bath'] : null, ty = T[q.t] || q.t;
            const F = { type: two ? two[0] : ty, x0: f[0] - 1, x1: f[2] + 1, z0: 0, z1: f[3] + 1 }, B = { type: two ? two[1] : ty, x0: b[0] - 1, x1: st.side ? b[2] + 1 : st.u0 - 1, z0: f[3] + 1, z1: b[3] + 1 };
            if (!two) F.zn = B.zn = j; if (q.t === 'bed1' || q.t === 'bb1') F.one = B.one = 1;
            const x0 = Math.max(F.x0, B.x0) + 1, x1 = Math.min(F.x1, B.x1) - 1;
            rooms.push(F, B); doors.push(two && two[1] === 'bath' ? { ax: 'x', x: x0, z: B.z0, w: 4 } : { ax: 'x', x: x0, z: B.z0, w: x1 - x0 + 1 });
            if (j < k - 1) doors.push({ ax: 'z', x: d.cuts[j], z: 2, w: 5 });
            return;
          }
          const r = { type: T[q.t] || q.t, x0: ua - 1, x1: ub + 1, z0: 0, z1: stair ? (st.side ? st.u0 - 4 : st.wr) : d.e + 1 }; if (d.n3 && (q.t === 'bed1' || q.t === 'bb1')) r.one = 1;
          // two rooms in one (kl — a kitchen with the living room, bb — a bed with its bath): two zones of one space, split along its
          // longer side, the kitchen (or the bath, 1.8 m) in its far part; they share the light and are graded as one space (the size
          // of both together) or the bath as one that belongs to its bedroom
          const two = q.t === 'kl' ? 'kitchen' : q.t === 'bb' || q.t === 'bb1' ? 'bath' : null, along = r.x1 - r.x0 >= r.z1 - r.z0;
          const cut = two && (along ? r.x1 - (two === 'bath' ? 10 : Math.max(9, (r.x1 - r.x0) / 3 | 0)) : r.z1 - (two === 'bath' ? 10 : Math.max(9, (r.z1 - r.z0) / 3 | 0)));
          if (two && cut - (along ? r.x0 : r.z0) >= 6) {
            const b = Object.assign({}, r, { type: two }); if (along) { b.x0 = cut; r.x1 = cut; } else { b.z0 = cut; r.z1 = cut; }
            rooms.push(r, b); const w = along ? b.z1 - b.z0 - 1 : b.x1 - b.x0 - 1;
            doors.push(two === 'bath' ? (along ? { ax: 'z', x: cut, z: b.z0 + 1, w: 4 } : { ax: 'x', x: b.x0 + 1, z: cut, w: 4 }) : along ? { ax: 'z', x: cut, z: b.z0 + 1, w } : { ax: 'x', x: b.x0 + 1, z: cut, w });
          } else rooms.push(r);
          if (j < k - 1) doors.push({ ax: 'z', x: d.cuts[j], z: 2, w: 5 });
        });
      }
      if (st) {
        const s = st.side ? { x0: d.len - 2 - st.e, x1: d.len - st.wr, z0: st.u0 - 4, z1: st.uE + 1 } : { x0: st.u0 - 1, x1: st.uE + 1, z0: st.wr, z1: st.e + 1 }, ov = q => Math.min(s.x1, q.x1) - Math.max(s.x0, q.x0), hr = rooms.reduce((p, q) => ov(q) > ov(p) ? q : p);
        rooms.push(Object.assign({ type: 'stairs' }, s));
        const a = Math.max(s.x0, hr.x0) + 1, b = Math.min(s.x1, hr.x1) - 1; if (b >= a) doors.push({ ax: 'x', x: a, z: s.z0, w: b - a + 1 });
      }
      floors.push({ rooms, doors, wins: [] });
    }
    const dw = d.base.dw | 0, dm = d.mr ? d.len - 1 - d.mid : d.mid, hr = floors[0].rooms.filter(r => r.type !== 'stairs' && !r.z0).pop();
    const door = d.s0 ? { x: Math.max(hr.x0 + 1, Math.min(hr.x1 - 5, dm - 2)), w: 5 } : { x: dm - dw, w: 2 * dw + 1 };
    const plan = { W: d.len - 1, D: d.e + 1, F: floors.length, floors, door, xd: [], stairs: st ? {} : null, dwell: 1 };
    return { plan, g: Grade.plan(plan, { noLight: 1 }) };
  },
  // the edges one falls from, in blocks: walking from start (a cell over a floor) the way a person does (a step of one cell up or down),
  // every cell one reaches that has a drop of drop cells or more (0.8 m) beside it with nothing at the height of a hand rail (4 cells)
  // is an edge to fall from. get(x, y, z) → a block or 0; box — [x0, y0, z0, x1, y1, z1] to walk in. → [[x, y, z, dx, dz], …]
  falls(get, box, start, drop = 4) {
    const [X0, Y0, Z0, X1, Y1, Z1] = box, out = [], SX = X1 - X0 + 1, SZ = Z1 - Z0 + 1, seen = new Uint8Array(SX * SZ * (Y1 - Y0 + 1));
    const stand = (x, y, z) => { if (x < X0 || x > X1 || z < Z0 || z > Z1 || y < Y0 || y > Y1 || !get(x, y - 1, z)) return false; for (let h = 0; h < 8; h++) if (get(x, y + h, z)) return false; return true; };
    const id = (x, y, z) => ((y - Y0) * SZ + (z - Z0)) * SX + (x - X0), q = [];
    if (stand(...start)) { seen[id(...start)] = 1; q.push(start); }
    while (q.length) {
      const [x, y, z] = q.pop();
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz; let moved = false;
        for (const dy of [0, 1, -1]) if (stand(nx, y + dy, nz)) { moved = true; const k = id(nx, y + dy, nz); if (!seen[k]) { seen[k] = 1; q.push([nx, y + dy, nz]); } break; }
        if (moved || nx < X0 || nx > X1 || nz < Z0 || nz > Z1) continue;
        let open = true; for (let h = -drop; h < 5 && open; h++) if (get(nx, y + h, nz)) open = false;
        if (open) out.push([x, y, z, dx, dz]);
      }
    }
    return out;
  },
  // a line of text per finding (tests, the console)
  say(plan, g) { return g.list.map(q => `${q.e ? '✗' : '·'} ${GR_TEXT[q.k]} (storey ${q.f}${q.t ? ', ' + q.t : ''}${q.v != null ? ': ' + q.v + (q.need != null ? ' < ' + q.need : '') : ''})`); },
};
