// ---------- the post ----------
// Letters and parcels go through a town the way they do in a real one, and like the rest of town life (79_fest.js) every part is a small
// pure function of the world seed, the town and the day, so every device sees the same post:
//   1. the post boxes (Post.pitchG, from Fest.onNavG when the walking grid of a town is made): by the door of the post office, by the
//      square, the bus stops and the parks, on a walk with room all round, painted in the post colour of the town's culture (POST_COL).
//      A box is a wall for the walkers;
//   2. the people: a resident now and then walks to the box nearest home and posts a letter (the row 'letter' of FOLK_DO); the postman
//      (the trade 'mail' of 77_folk.js) after the round of doors walks the round of the boxes and empties them, then takes the letters to
//      the post office (Post.round); somebody whose parcel came today picks it up there once the van has been (the row 'parcel');
//   3. the post van (Post.van, Post.plan): every working day in the morning it comes in at one end of the town, drives the streets to the
//      kerb by the post office, unloads the parcels and drives on out at the other end. Near the player it is a vehicle of the town
//      (Town.addRoute 'post'): its driver works the same pedals and wheel with the same physics as everybody (73_pilot.js);
//   4. the moment (Post.tick, near the player only): the boxes, the hand that posts a letter, a tap on a box tells when it is emptied.
// box: boxes by the kind of town; gap: cells between two boxes; t0: the hour the van comes in at the end of the town; wait: hours it
// stands at the post office; v: cells/s of the timetable; near: how far from the player the van is put on the streets
const POST = { box: [1, 3, 5], gap: 44, t0: 8.1, wait: .3, v: 11, near: 420, R: 220 };
// the colour of the post boxes and the van by culture (36_cult.js ids); red elsewhere
const POST_COL = {
  '#f2c230': 'fachwerk,alpine,baroque,hanse,paris,provence,svea,fjord,nordmod,iceland,andalus,lusitan',
  '#f77622': 'dutch',
  '#2f5fa8': 'brownstone,loft,mill,deco,downtown,frontier,farm,colonial,slavic,panel,brutal',
  '#2f7a4a': 'chinese,huizhou,kowloon,persian',
};
(() => {
  const A = (id, e, n, o) => FOLK_DO[id] = Object.assign({ id, e, n, who: 'ako', per: 3, h: [9, 19], d: [.3, .5], pri: 3 }, o);
  A('letter', '✉️', tr('бросает письмо в почтовый ящик', 'is posting a letter'), { at: 'pbox', who: 'ao', per: 5, h: [8, 19], d: [.04, .08], t: 'go' });
  A('parcel', '📦', tr('забирает посылку на почте', 'is picking up a parcel'), { at: 'parcel', who: 'ao', per: 9, h: [9, 18], d: [.15, .3], pri: 4, t: 'go' });
})();

const Post = {
  o: null, s: null, car: null, key: null,
  reset() { this.o = this.s = null; this.clear(); this.key = null; },
  col(s) { const cu = s && s.cu || ''; for (const c in POST_COL) if (POST_COL[c].split(',').includes(cu)) return c; return '#d8312c'; },
  office(P) { return P.shops.find(q => q.kind === 'post' && !q.v.y0) || null; },
  // ---- 1. the boxes: called from Fest.onNavG with its open ground and room (nodes of the walking grid) ----
  // (in steps, a row of nodes each: the trees, boxes and houses of the town are looked through for every place, up to 160 ms in a city)
  *pitchG(P, nv, fs, open, D, X, Z, face) {
    const s = P.s, W = nv.W, c = nv.c, S = P.S, m = P.m, po = this.office(P); fs.pb = []; if (!po) return;   // no post office, no post
    const cell = (x, z) => { const i = Math.floor(x - P.ox), j = Math.floor(z - P.oz); return i < 0 || j < 0 || i >= S || j >= S ? -1 : m[j * S + i]; };
    const kerb = (x, z) => { for (let a = 0; a < 8; a++) for (const r of [3, 5]) { const v = cell(x + Math.sin(a * TAU / 8) * r, z + Math.cos(a * TAU / 8) * r); if (v === SM.ROAD || v === SM.LINE) return 1; } return 0; };
    // where people walk and cars do not: a walk or a square, else (a town of lanes with no walks) a path or the bare ground by a street
    const OK = [SM.WALK, SM.PLAZA, SM.PATH, 0], walk = (x, z) => { let n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const v = cell(x + a, z + b), k = OK.indexOf(v); if (k < 0) return 0; if (k < 2) n++; } return n === 9 ? 2 : kerb(x, z) ? 1 : 0; };
    // off the open ground of the squares and walks (Fest.onNavG): free nodes all round, no tree, no thing of a house there
    const roomy = (i, j) => { if (i < 1 || j < 1 || i >= W - 1 || j >= W - 1) return false; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = c[(j + b) * W + i + a]; if (!k || k > 24) return false; } const x = i * 2 + 1 + P.ox, z = j * 2 + 1 + P.oz;
      return P.trees.every(t => Math.hypot(t.x - x, t.z - z) > 4) && P.boxes.every(b => x < b[0] - 2 || x > b[3] + 2 || z < b[2] - 2 || z > b[5] + 2); };
    // nothing of a building over it or next to it (porches, eaves and arcades stand over the ground of the street)
    const clear = (x, z) => P.bld.every(b => b.vols.every(v => v.y0 >= 40 || x < v.x0 - 2 || x > v.x1 + 2 || z < v.z0 - 2 || z > v.z1 + 2));
    const T = [[po.x + .5, po.z + .5, 30]]; if (s.kind) T.push([fs.cx, fs.cz, fs.cr + 30]);
    for (const q of P.stops || []) T.push([q.x, q.z, 24]); for (const k of P.parks || []) T.push([k.x, k.z, Math.max(k.w, k.d) / 2 + 16]);
    const far = (x, z) => fs.pb.every(b => Math.hypot(b.x - x, b.z - z) > POST.gap) && fs.carts.every(k => Math.hypot(k.x - x, k.z - z) > 9) && fs.acts.every(k => Math.hypot(k.x - x, k.z - z) > 14) && fs.fair.every(k => Math.hypot(k.x - x, k.z - z) > 11);
    for (const [tx, tz, r] of T) {
      if (fs.pb.length >= POST.box[s.kind]) break;
      let b = -1, bv = -1e9; const x0 = Math.max(0, Math.floor((tx - r - P.ox) / 2)), x1 = Math.min(W - 1, Math.ceil((tx + r - P.ox) / 2)), z0 = Math.max(0, Math.floor((tz - r - P.oz) / 2)), z1 = Math.min(W - 1, Math.ceil((tz + r - P.oz) / 2));
      for (let j = z0; j <= z1; j++, yield 'ways') for (let i = x0; i <= x1; i++) {
        const q = j * W + i; if (!c[q] || c[q] > 24 || (open[q] ? D[q] < 2 : !roomy(i, j))) continue;   // (24: bare ground, 77_folk.js nav)
        const x = X(q), z = Z(q), d = Math.hypot(x - tx, z - tz), wk = d > r ? 0 : walk(x, z); if (!wk || !far(x, z) || !clear(x, z)) continue;
        const v = -d * .05 + wk * 3 + kerb(x, z) * 2 + Math.min(D[q], 4) * .3 + hash2(q, s.seed & 0xffff, 17) * .3; if (v > bv) { bv = v; b = q; }
      }
      if (b < 0) continue; const x = X(b), z = Z(b); fs.pb.push({ x, z, yaw: face(b), i: fs.pb.length }); c[b] = 0;   // a wall for the walkers
    }
  },
  boxes(P) { const fs = typeof Fest !== 'undefined' ? Fest.site(P) : null; return fs && fs.pb || []; },
  // where a person stands to post a letter (or the postman to empty the box): in front of its slot, looking at it
  at(b, o) { const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), sx = Math.cos(b.yaw), sz = -Math.sin(b.yaw); return { x: b.x + fx * 2.4 + sx * (o || 0), z: b.z + fz * 2.4 + sz * (o || 0), nm: '📮 ' + tr('почтовый ящик', 'the post box'), fy: b.yaw + Math.PI, pbox: b }; },
  // ---- 2. the people ----
  spot(P, ag, at, D) {
    const h = ag.hh.home, B = this.boxes(P); if (!B.length) return null;
    if (at === 'pbox') {
      let b = null, bd = 1e9; for (const q of B) { const d = Math.hypot(q.x - h.x, q.z - h.z) * (.85 + .3 * hash2(q.i, ag.i, 19)); if (d < bd) { bd = d; b = q; } }
      if (!b || bd > 260) return null; return Object.assign(this.at(b, (hash2(ag.i, D, 23) - .5) * 1.6), { hr: [7.5, 19.6] });
    }
    if (at === 'parcel') {
      // a parcel comes for a household now and then; it is at the post office once the van has been
      const v = this.van(P, D), po = this.office(P), wd = ((D % 7) + 7) % 7; if (!v || !po || !Folk.openOn(po, wd) || hash2(ag.hh.no || ag.i, D, 29) > .14) return null;
      return Object.assign({}, Folk.shopPl(po), { hr: [v.tl + .05, 17.8], nm: '📦 ' + tr('почта', 'the post office') });
    }
    return null;
  },
  // the boxes the postman ag empties after the round of doors (the boxes of a town are shared out among its postmen), in turn round the office
  round(P, ag) {
    const B = this.boxes(P), po = this.office(P); if (!B.length || !po) return [];
    const M = P.folk.filter(a => a.job && a.job.k === 'mail'), n = Math.max(1, M.length), k = Math.max(0, M.indexOf(ag));
    return B.filter(b => b.i % n === k % n).sort((a, b) => Math.atan2(a.z - po.z, a.x - po.x) - Math.atan2(b.z - po.z, b.x - po.x));
  },
  // ---- 3. the post van: its way { p: [x, z, …], g: the street point by the post office } and its timetable ----
  plan(P) {
    if (P.pvan !== undefined) return P.pvan; P.pvan = null;
    const s = P.s, po = this.office(P); if (!po || !s.kind || typeof Urban === 'undefined' || !P.rd || !P.rd.length) return null;
    const net = Urban.net(P); if (!net || !net.E.length) return this.no = 'net', null;
    // it comes from the sorting office of the region one way and goes on to the next town the other way
    const a = hash2(s.gx, s.gz, 7177) * TAU, gin = Caravan.edge(P, net, { x: s.x + Math.sin(a) * 1e3, z: s.z + Math.cos(a) * 1e3 }), gout = Caravan.edge(P, net, { x: s.x - Math.sin(a) * 1e3, z: s.z - Math.cos(a) * 1e3 });
    if (!gin || !gout) return this.no = 'edge', null;
    for (const g of Caravan.gates(P, net, po.x, po.z)) {
      if (g.d > 80) break; const wi = Urban.way(P, gin, g), wo = Urban.way(P, g, gout); if (!wi || !wo) continue;
      const r = Urban.lane(wi.concat(wo.slice(1)), null, null, P); if (!r) continue;
      const path = Town.pathOf(r.p); path.rd = { town: 1 }; path.vl = 18;
      let st = 0, sd = 1e9; for (let i = 0; i < path.n; i++) { const d = Math.hypot(path.x[i] - g.x, path.z[i] - g.z); if (d < sd) { sd = d; st = i; } }
      if (st < 40 || st > path.n - 60) continue;
      return P.pvan = { path, st, g, t0: POST.t0 + hash2(s.gx, s.gz, 7181) * .4 };
    }
    return this.no = 'gate', null;
  },
  // the van on day D: { t0: in at the end of the town, ta: at the post office, tl: leaves it } or null (Sunday, or no post office)
  van(P, D) {
    const wd = ((D % 7) + 7) % 7; if (wd > 5) return null; const pv = this.plan(P); if (!pv) return null;
    const ta = pv.t0 + (pv.st - 40) / (HOUR_S * POST.v); return { t0: pv.t0, ta, tl: ta + POST.wait };
  },
  // how far along its way the van is at hour h (cells), null: not in town
  vs(P, D, h) {
    const v = this.van(P, D); if (!v || h < v.t0) return null; const pv = P.pvan;
    if (h < v.ta) return { s: 40 + (h - v.t0) * HOUR_S * POST.v, wait: 0 };
    if (h < v.tl) return { s: pv.st, wait: (v.tl - h) * HOUR_S };
    const s = pv.st + (h - v.tl) * HOUR_S * POST.v; return s < pv.path.n - 40 ? { s, wait: 0, go: 1 } : null;
  },
  // ---- 4. the moment ----
  tick(dt, p, P, D, h, y, out) {
    const B = this.boxes(P); if (P.s !== this.s) { this.s = P.s; this.o = null; this.clear(); }
    if (!this.o) this.o = B.map(b => { const u = Fest.prop('post_box', b.x, y, b.z, b.yaw, this.col(P.s)); if (u) u.pbox = b; return u; }).filter(Boolean);
    for (const u of this.o) if (Math.hypot(u.x - p.x, u.z - p.z) < POST.R) out.push(u);
    // the hand that posts a letter or empties the box
    if (typeof Folk !== 'undefined' && Folk.act) for (const c of Folk.act.values()) if ((c.aid === 'letter' || c.say && c.say.startsWith('📮')) && !c.away) for (const b of B) if (Math.hypot(c.x - b.x, c.z - b.z) < 3.5) c.inst.arms = 1;
    this.drive(p, P, D, h);
  },
  // the van near the player: put on the streets where nobody looks, at the place of the timetable; then it drives itself
  drive(p, P, D, h) {
    if (typeof Town === 'undefined' || !Town.addRoute || !Town.cars) return;
    if (P.pvan === undefined && typeof Urban !== 'undefined' && Urban.wait(P)) return;   // (the net of the town is still being made: Urban.soon)
    const key = P.s.seed + ':' + D; if (key !== this.key) { this.clear(); this.key = key; }
    const cam = Walk.cam, seen = (x, z) => Math.hypot(x - p.x, z - p.z) < 160 && cam && cam.boxVisible && cam.boxVisible(x - 20, P.s.y, z - 20, x + 20, P.s.y + 14, z + 20);
    let c = this.car; if (c && Town.cars.indexOf(c) < 0) c = this.car = null;
    // on to the next town, once it stands at the end of its way and is out of sight by the rule of every vehicle of the roads (Town.seen;
    // its own rule, the camera alone, took it away 150 cells from the player) (a van put on the streets after it left the post office has that end as
    // its only stop from the start: it was taken away the frame after it came, and came again, every other frame)
    if (c && c.route && c.route.at && (c.route.stops[c.route.i] || 0).end && !(Town.seen ? Town.seen(c, p) : seen(c.x, c.z))) { Town.cars.splice(Town.cars.indexOf(c), 1); this.car = null; this.done = key; return; }
    if (c || this.done === key) return;
    const a = this.vs(P, D, h); if (!a) return; const pv = P.pvan, path = pv.path, s = Math.min(a.s, path.n - 41);
    const x = path.x[s | 0], z = path.z[s | 0], d = Math.hypot(x - p.x, z - p.z, (p.y - P.s.y) * .7); if (d > POST.near || d < 40 || seen(x, z)) return;
    if (Town.cars.some(o => o.units.some(u => Math.hypot(u.x - x, u.z - z) < 24))) return;
    const stops = (a.go ? [] : [{ s: pv.st, t: a.wait || POST.wait * HOUR_S, pause: 1 }]).concat([{ s: path.n - 36, t: 1e9, pause: 1, end: 1 }]);
    c = Town.addRoute('post', path, s, stops, { seed: (P.s.seed ^ 0x9057 ^ D * 131) >>> 0, col: this.col(P.s) }); if (!c) return;
    c.rdn = 1; c.post = 1; this.car = c; if (a.wait) c.v = 0;
  },
  clear() { const c = this.car; if (c && typeof Town !== 'undefined' && Town.cars) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); } this.car = null; },
  // a tap on a post box: when the postman empties it today (from the postman's own day)
  tap(c) {
    const b = c.pbox, P = Fest.P; if (!b || !P) return; const D = Folk.dayN(); let t = null;
    for (const ag of P.folk) if (ag.job && ag.job.k === 'mail') for (const v of Folk.day(P, ag, D).V) if (v.p && v.p.pbox === b) t = v.s;
    const hm = q => Math.floor(q) + ':' + String(Math.floor((q % 1) * 60)).padStart(2, '0');
    Sfx.from([b.x, P.s.y + 4, b.z], 10, () => Sfx.tone(320, 260, .08, 'square', .03));
    return toast('📮 ' + tr('Почтовый ящик', 'Post box') + ' · ' + (t != null ? tr('выемка в {0}', 'collected at {0}', hm(t)) : tr('сегодня выемки нет', 'no collection today')), 2200);
  },
};
