// ---------- legends: twenty rare creatures of folk tales and campfire stories ----------
// A generator, like the water life (72_aqua.js), not a population. The world is cut into large cells; a cell may hold, from the seed alone,
// the haunt of one legend whose land it is (a yeti in a snowy forest, a lake monster in deep fresh water, a djinn in the desert): its species,
// the stops of its round and the size of its family. Whether it is out today and where it walks is a function of the world clock (Life.T),
// so every player of the world meets the same creature at the same place and hour, and nothing has to be simulated out of sight.
// The life of a legend is put together from small separate rule sets (LEGENDS):
//   habitat  — the kinds of land (or water) its haunt needs: tags of a point, see probe()
//   hours    — the windows of the day it is out; day — the chance that it comes out on a given day at all; storm — only under thunderclouds
//   way      — walking, hopping, hovering, flying high, swimming with its body under the water line; its pace and pauses at the stops
//   meeting  — what it does when the player comes: hides in the wood, runs, waves, freezes while looked at, vanishes in a puff,
//              leads away like a marsh light, follows at a distance, dives; this and the displacement it causes are the only state there is
//   people   — townsfolk who see it react through the event bus (79_evt.js): a monster sends them running and phoning, a wonder draws a crowd
// The legends the player has met are finds like any other: the book of finds keeps them (79_finds.js).
const LGD = { G: 640, N: 9, P: .42, R: 560, MAX: 4 };
//   hab — combinations of tags any of which a point must have; no — tags it must not have; k — weight among the legends that fit a haunt
//   h — hours out [from, to); day — chance per day; y — walk | hop | hover | fly | swim; v — pace, cells/s; p — pause at a stop [s]; n, r — family size and spread
//   re — meeting rule, rr — how near the player must come, vz — how near before it vanishes; ev — the event for townsfolk
//   o — how deep a swimmer sits (cells under the water line), d — the depth it needs; alt — height of a flyer, fy — of a hoverer; act — [dive, period, length] s
const LEGENDS = {
  yeti: { hab: ['sf', 'mf', 's', 'm'], no: 'jdt', k: 1.6, h: [[5, 11], [15, 23]], day: .6, y: 'walk', v: 7, p: [6, 24], re: 'hide', rr: 110, ev: 'monster', say: tr('у-у-ар-р!', 'hoo-arrgh!') },
  bigfoot: { hab: ['f'], no: 'sjdt', h: [[4, 9], [16, 23]], day: .5, y: 'walk', v: 6, p: [8, 30], re: 'hide', rr: 100, ev: 'monster', say: tr('у-ух!', 'whoop!') },
  forest_spirit: { hab: ['f'], no: 'dt', k: .8, h: [[0, 24]], day: .45, y: 'walk', v: 2.5, p: [15, 50], re: 'freeze', rr: 60, vz: 14, ev: 'legend', puff: '#9cff7a', say: tr('ш-ш-ш… лес слышит тебя', 'shhh… the forest hears you') },
  spirit_fox: { hab: ['f', 'fh'], no: 'sdt', k: .8, h: [[17, 23], [3, 7]], day: .45, y: 'walk', v: 6, p: [4, 14], re: 'follow', rr: 45, vz: 12, ev: 'legend', puff: '#8ae8ff', say: tr('ке-ке!', 'kek-kek!') },
  mushroom_folk: { hab: ['f', 'w'], no: 'sdt', k: .8, h: [[20, 6]], day: .6, y: 'walk', v: 2.4, n: [3, 5], r: 6, p: [6, 20], re: 'freeze', rr: 50, ev: 'legend', say: tr('пи! Мы просто грибы', 'eep! We are just mushrooms') },
  wisp: { hab: ['w', 'fh', 'gh'], no: 'sdt', h: [[21, 5]], day: .6, y: 'hover', fy: 3, v: 5, n: [3, 6], r: 9, p: [3, 10], re: 'lure', rr: 40, ev: 'legend', say: tr('дзинь… за нами…', 'ting… follow us…') },
  frost_stag: { hab: ['s', 'sf'], no: 't', h: [[17, 7]], day: .45, y: 'walk', v: 9, p: [6, 20], re: 'hide', rr: 80, ev: 'legend', puff: '#bfefff', say: tr('динь-динь ❄️', 'chime ❄️') },
  wizard: { hab: ['g', 'gt', 'gh', 't'], no: 'sdjw', k: 1.2, h: [[8, 19]], day: .5, y: 'walk', v: 5, p: [10, 40], re: 'wave', rr: 45, ev: 'legend', say: tr('Хорошего пути, путник! Всякая дорога куда-нибудь ведёт', 'Good journey, traveller! Every road leads somewhere') },
  tortoise_sage: { hab: ['gh', 'g', 'fh'], no: 'sdt', h: [[9, 18]], day: .5, y: 'walk', v: 1, p: [30, 90], re: 'look', rr: 35, ev: 'legend', say: tr('Не спеши. Я триста лет никуда не спешу', 'Do not hurry. I have not hurried for three hundred years') },
  jackalope: { hab: ['g', 'd', 'gh'], no: 't', h: [[5, 9], [17, 21]], day: .6, y: 'hop', v: 9, n: [1, 2], r: 4, p: [2, 8], re: 'flee', rr: 40, ev: 'legend', say: tr('фыр!', 'thump!') },
  ghost: { hab: ['g', 'f', 't', 'm', 'w', 'h', 's'], k: .5, h: [[23, 4]], day: .5, y: 'hover', fy: 1.2, v: 3, p: [5, 20], re: 'vanish', rr: 30, ev: 'monster', puff: '#c8e4ff', say: tr('у-у-у-у…', 'whooo…') },
  witch: { hab: ['t', 'g', 'f'], k: .5, h: [[21, 4]], day: .4, y: 'fly', alt: 28, v: 16, re: 'calm', ev: 'legend', say: tr('ха-ха-ха!', 'cackle-cackle!') },
  stone_troll: { hab: ['m', 'mf', 'sm'], no: 't', h: [[20, 5]], off: 1, day: .7, y: 'walk', v: 3.5, p: [10, 30], re: 'freeze', rr: 50, ev: 'monster', say: tr('гр-р-ум… днём я просто камень', 'grrum… by day I am just a rock') },
  thunderbird: { hab: ['m', 'sm', 'mf'], h: [[0, 24]], day: .25, storm: 1, y: 'fly', alt: 90, v: 18, re: 'calm', ev: 'legend', say: tr('кр-р-а-а! ⚡', 'kreeee! ⚡') },
  firebird: { hab: ['d', 'm', 'j'], h: [[6, 20]], day: .3, y: 'fly', alt: 45, v: 13, re: 'calm', ev: 'legend', say: tr('фью-ить! 🔥', 'phwee-it! 🔥') },
  djinn: { hab: ['d', 'dh'], h: [[10, 23]], day: .4, y: 'hover', fy: 2.4, v: 4, p: [10, 30], re: 'wave', rr: 40, vz: 10, ev: 'legend', puff: '#7ac8ff', say: tr('Три желания? Сегодня только одно: хорошего дня!', 'Three wishes? Only one today: have a nice day!') },
  lake_monster: { hab: ['l'], h: [[4, 10], [17, 23]], day: .45, y: 'swim', o: 4, d: 3, v: 4, p: [10, 40], re: 'dive', rr: 90, act: ['dive', 100, 35], ev: 'monster', say: tr('бу-лу-лу…', 'bloop…') },
  sea_serpent: { hab: ['o'], h: [[0, 24]], day: .35, y: 'swim', o: 2.5, d: 4, v: 8, p: [0, 8], re: 'dive', rr: 110, act: ['dive', 80, 30], ev: 'monster', say: tr('с-с-с-с!', 'hssss!') },
  kraken: { hab: ['o'], h: [[0, 24]], day: .25, y: 'swim', o: 1, d: 6, v: 2, p: [20, 60], re: 'dive', rr: 100, act: ['dive', 120, 50], ev: 'monster', say: tr('бульк!', 'blub!') },
  mermaid: { hab: ['o', 'l'], h: [[5, 9], [17, 21]], day: .45, y: 'swim', o: 2, d: 1.5, v: 5, p: [10, 40], re: 'dive', rr: 60, act: ['dive', 50, 12], ev: 'legend', say: tr('ла-ла-ла… 🎶', 'la-la-la… 🎶') },
};
const LG_IDS = Object.keys(LEGENDS);

const Legend = {
  w: null, cells: new Map(), live: new Map(), scanT: 0, evT: 0, all: 0, _o: {}, _q: [0, 0], ids: {},
  reset(w) { this.w = w; this.cells = new Map(); this.live = new Map(); this.scanT = 1; this.evT = 0; this.ids = {}; },
  clock() { return this.hold != null ? this.hold : Life.T * 60; },   // the clock of the rounds: one second of the walk per second of the game, the same on every device (hold: stopped, for pictures)
  // ---- the generator ----
  // a point: o.t — its tags (s snow, d desert, j jungle, w swamp, m mountain, f forest, g open land, t town, h shore; water: l lake or river, o sea), '' — nobody's land
  probe(x, z, o) {
    if (this.w.readyAt && !this.w.readyAt(x, z, x, z)) { o.h = 0; o.wl = WL; o.d = 0; o.t = ''; this._wait = 1; return o; }
    const T = this.w.T, h = T.at(x, z), wl = T.wl, d = wl - h; o.h = h; o.wl = wl; o.d = d; o.t = '';
    if (T.pool || (x > -16 && z > -16 && x < T.lx + 16 && z < T.lz + 16)) return o;   // never on the home lot
    if (d > .5) { o.t = T.sea ? 'o' : 'l'; return o; }
    const b = T.b; let t = '';
    if (b === 1) t += 's'; if (b === 2 || b === 6) t += 'd'; if (b === 3) t += 'j'; if (b === 7) t += 'w';
    if (T.m > .3) t += 'm'; if (T.f > .45 || b === 3 || b === 4 || b === 8) t += 'f'; if (T.flat > .5) t += 't';
    if (!/[sdjwmf]/.test(t)) t += 'g'; if (d > -2.5) t += 'h';
    o.t = t; return o;
  },
  fits(a, t) { if (!t || a.no && [...a.no].some(c => t.includes(c))) return false; for (const c of a.hab) { let ok = true; for (const ch of c) if (!t.includes(ch)) { ok = false; break; } if (ok) return true; } return false; },
  // can its body be at this point? (dry ground for walkers, deep enough water for swimmers, anywhere for the others)
  room(a, o) { return a.y === 'swim' ? o.d >= a.d * .7 : a.y === 'walk' || a.y === 'hop' ? o.d < -.3 && !!o.t : a.y === 'hover' ? o.d < 4 || !!o.t : true; },
  cell(gx, gz) {
    const key = ckey(gx, gz); let c = this.cells.get(key); if (c !== undefined) return c;
    const G = LGD.G, cx = (gx + .5) * G, cz = (gz + .5) * G, he = .5 * G;
    if (this.w.readyAt && !this.w.readyAt(cx - he, cz - he, cx + he, cz + he)) return undefined;
    this._wait = 0;
    const T = this.w.T, q = T.q; T.q = 0; c = this.make(gx, gz); T.q = q;   // cached: always at full detail
    if (this._wait) return undefined;
    if (this.cells.size > 2000) this.cells.clear(); this.cells.set(key, c); return c;
  },
  make(gx, gz) {
    const G = LGD.G, s = this.w.T.s + 7300, H = k => hash2(gx, gz, s + k), o = this._o;
    if (H(1) > LGD.P) return null;
    const pts = [];
    for (let i = 0; i < LGD.N; i++) { const x = (gx + .5 + (H(10 + i) - .5) * .9) * G, z = (gz + .5 + (H(30 + i) - .5) * .9) * G; this.probe(x, z, o); if (o.t) pts.push({ x, z, t: o.t, d: o.d, h: o.h }); }
    if (!pts.length) return null;
    // the legend whose land this is: the more of the cell suits it, the likelier
    const fit = []; let tot = 0;
    for (const id of LG_IDS) {
      const it = Lib.byId[id], a = LEGENDS[id]; if (!it || it.state !== 2) continue;
      const nd = pts.filter(p => this.fits(a, p.t) && (a.y !== 'swim' || p.d >= a.d)); if (!nd.length) continue;
      const k = (a.k || 1) * Math.min(1, .34 + nd.length / 3); fit.push([it, nd, k]); tot += k;
    }
    if (!fit.length) return null;
    let u = H(2) * tot, pick = fit[fit.length - 1]; for (const f of fit) { u -= f[2]; if (u <= 0) { pick = f; break; } }
    const g = this.haunt(pick[0], pick[1], H); if (g) g.id = gx + ':' + gz; return g;
  },
  haunt(it, nd, H) {
    const a = LEGENDS[it.id], o = this._o, walk = a.y === 'walk' || a.y === 'hop';
    const ok = (x, z) => this.room(a, this.probe(x, z, o)), step = (p, q) => {   // a leg of the round: through land it can be on, and no cliff on a walker's way
      let h0 = p.h; for (let i = 1; i < 7; i++) { const x = lerp(p.x, q.x, i / 7), z = lerp(p.z, q.z, i / 7); if (!ok(x, z)) return false; if (walk) { if (Math.abs(o.h - h0) > 7) return false; h0 = o.h; } } return true;
    };
    // the stops: the points of its land, and a ring around each where it may wander
    const st = [];
    for (const p of nd) { if (ok(p.x, p.z)) st.push({ x: p.x, z: p.z, h: o.h }); for (let k = 0; k < 3; k++) { const b = (k + H(60 + st.length)) / 3 * TAU, x = p.x + Math.cos(b) * 55, z = p.z + Math.sin(b) * 55; if (ok(x, z)) st.push({ x, z, h: o.h }); } }
    if (!st.length) return null;
    let mx = 0, mz = 0; for (const p of st) { mx += p.x; mz += p.z; } mx /= st.length; mz /= st.length;
    st.sort((p, q) => Math.atan2(p.z - mz, p.x - mx) - Math.atan2(q.z - mz, q.x - mx));
    const s0 = Math.floor(H(70) * st.length), P = [st[s0]];
    for (let i = 1; i < st.length && P.length < 7; i++) { const p = st[(s0 + i) % st.length]; if (step(P[P.length - 1], p)) P.push(p); }
    const seq = P.length > 2 && !step(P[P.length - 1], P[0]) ? P.concat(P.slice(1, -1).reverse()) : P, m = seq.length;   // no way round: there and back
    const g = { it, a, X: seq.map(p => p.x), Z: seq.map(p => p.z), seg: [], T: 1, mem: [], hs: Math.floor(H(71) * 1e6), R: 0 };
    let t = 0; mx = 0; mz = 0; for (const p of seq) { mx += p.x / m; mz += p.z / m; }
    for (let i = 0; i < m; i++) {
      const p = seq[i], q = seq[(i + 1) % m], mv = Math.max(.5, Math.hypot(q.x - p.x, q.z - p.z) / a.v); g.seg.push({ t0: t, mv, lin: m > 2 ? 0 : 1 });
      t += mv + (a.p ? lerp(a.p[0], a.p[1], H(72 + i)) : 0); g.R = Math.max(g.R, Math.hypot(p.x - mx, p.z - mz));
    }
    g.T = t; g.cx = mx; g.cz = mz; g.R += 60; g.ph = H(90) * t; g.n = a.n ? a.n[0] + Math.floor(H(91) * (a.n[1] - a.n[0] + 1)) : 1;
    if (m > 2) for (const sg of g.seg) { const q = this._q; for (const k of [.25, .5, .75]) { Aqua.at(g, sg.t0 + sg.mv * k, q, 1); if (!ok(q[0], q[1])) { sg.lin = 1; break; } } }   // a leg keeps its curve only where the curve is passable
    return g;
  },
  // is the legend of this haunt out now? (its hours, its days; a thunderbird only under a thundercloud)
  out(g) {
    if (this.all) return true;
    const a = g.a, h = Life.h;
    for (const w of a.h) {
      const len = (w[1] - w[0] + 24) % 24 || 24, u = (h - w[0] + 24) % 24; if (u >= len) continue;
      if (a.storm && !(Wx.at(g.cx, g.cz, 2) > .12)) continue;
      const day = Math.floor((Life.T - u) / 24 + 1e-6); if (hash2(day, g.hs, 31 + w[0]) < a.day) return true;   // the day the window began, so a night out does not end at midnight
    }
    return false;
  },
  // ---- who is around the player ----
  wake(g) {
    const a = g.a;
    for (let i = 0; i < g.n; i++) {
      const H = k => hash2(i * 16 + k, g.hs, 977), c = Fauna.make(g.it, g.X[0], 0, g.Z[0], H(2) * TAU, null, false);
      c.lg = g; c.li = i; c.ex = c.ez = c.ax = c.az = 0; c.lag = i * (a.r ? .6 + H(3) : 0); c.al = 0; c.gone = 0; c.act = 0; c.wv = 0; c.lk = 0; c.met = 0; c.dv = 0; c.sw = 0; c.in = true; c.new = 1; c.at = 0;
      c.oa = H(4) * TAU; c.or = a.r ? a.r * (i ? .4 + .6 * H(5) : .2) : 0; c.hs = Math.floor(H(6) * 1e6); c.mv = a.y === 'swim' ? 'swim' : c.mv; c.id = 'lg:' + g.id + ':' + i;
      g.mem.push(c);
    }
    this.live.set(g.id, g);
  },
  sleep(g) { if (g.mem.length) Fauna.list = Fauna.list.filter(c => c.lg !== g); g.mem = []; this.live.delete(g.id); },
  scan(p) {
    const G = LGD.G, R = LGD.R, near = [], t0 = now(), bud = !IN_WORKER && typeof LodPool !== 'undefined' && LodPool.ok ? 2 : 1e9;
    let miss = 0;
    for (const g of [...this.live.values()]) if (Math.hypot(g.cx - p.x, g.cz - p.z) > R + g.R + 120) this.sleep(g);
    for (let gz = Math.floor((p.z - R) / G); gz <= Math.floor((p.z + R) / G); gz++) for (let gx = Math.floor((p.x - R) / G); gx <= Math.floor((p.x + R) / G); gx++) {
      if (!this.cells.has(ckey(gx, gz)) && now() - t0 > bud) { miss = 1; continue; }
      const g = this.cell(gx, gz);
      if (g === undefined) { miss = 1; continue; }
      if (!g || this.live.has(g.id)) continue;
      g.dp = Math.hypot(g.cx - p.x, g.cz - p.z); if (g.dp < R + g.R) near.push(g);
    }
    near.sort((a, b) => a.dp - b.dp); for (const g of near) if (this.live.size < LGD.MAX && Lib.warm(g.it)) this.wake(g);   // (a worker draws the model: the scan comes again)
    if (miss) this.scanT = .25;
  },
  update(dt, p, on) {
    if (!this.w) return;
    if (!on) { if (this.live.size) for (const g of [...this.live.values()]) this.sleep(g); return; }
    if ((this.scanT -= dt) <= 0) { this.scanT = 1.1; this.scan(p); }
    const ev = (this.evT -= dt) <= 0; if (ev) this.evT = .5;
    for (const g of this.live.values()) { const out = this.out(g); for (const c of g.mem) { this.step(c, dt, p, out); if (ev && !c.in) this.folk(c); } }
  },
  // townsfolk who see it: a monster in the street, a wonder over the roofs (79_evt.js decides what each of them does)
  folk(c) {
    const P = Folk.P, a = c.lg.a, x = c.x, z = c.z;
    const town = P && Math.hypot(x - P.s.x, z - P.s.z) < P.s.R * .8 && c.y - P.y < 40;
    if (town || Town.ppl.some(q => q.fam && Math.hypot(q.x - x, q.z - z) < 70)) Evt.emit({ k: a.ev, x, z, src: c, n: c.it.name });
  },
  // a puff of light where it was (vanishing, hiding by magic)
  puff(c, col) {
    const w = Walk.w; if (!w || !col) return; const id = w.bid(MAT.glow, col);
    for (let i = 0; i < 26; i++) { const b = i / 26 * TAU, r = c.rad * .6 + 1; Crash.dust(c.x + Math.cos(b) * r - .5, c.y + c.ht * (.2 + .7 * ((i * 7) % 10) / 10), c.z + Math.sin(b) * r - .5, id, Math.cos(b) * 3, 2 + (i % 4), Math.sin(b) * 3, .8 + (i % 5) * .15, .4, -2); }
  },
  vanish(c, t) { if (c.in) return; this.puff(c, c.lg.a.puff || '#e8f4ff'); Sfx.animal(c.it.id, c); c.in = true; c.gone = t || 25 + 25 * hash2(c.hs, Math.floor(Life.T * 10), 5); c.ex = c.ez = c.ax = c.az = 0; c.al = 0; c.met = 0; },
  step(c, dt, p, out) {
    const g = c.lg, a = g.a, o = this._o, q = this._q, w = this.w, cam = Walk.cam;
    p = Net.nearest(c, p);
    const dx = c.x - p.x, dz = c.z - p.z, dp = Math.hypot(dx, dz) || 1, r = Math.max(c.rad, 1), cVis = Sim.visR(Math.max(4, c.ht || 4), 2.5);
    const seen = !c.in && dp < cVis && cam.boxVisible(c.x - r, c.y - 1, c.z - r, c.x + r, c.y + c.ht + 1, c.z + r);   // the player has it in view
    if (c.gone > 0) c.gone -= dt;
    // ---- the meeting ----
    let face = false, stop = false, run = 0; const rr = a.rr || 0, near = !c.in && dp < rr;
    const away = (k, mx) => { const s = a.v * k * dt / dp; c.ex += dx * s; c.ez += dz * s; const e = Math.hypot(c.ex, c.ez); if (e > mx) { c.ex *= mx / e; c.ez *= mx / e; } run = k; };
    if (!this.calm) switch (a.re) {   // calm: a switch for pictures, nobody minds the camera
      case 'hide': case 'flee':
        if (near && !c.al) { c.al = 1; c.lk = a.re === 'hide' ? 1.4 + hash2(c.hs, 3, 9) : .3; Sfx.animal(c.it.id, c); }   // it notices: a long look, then away
        if (c.al) {
          if (c.lk > 0) { c.lk -= dt; stop = face = true; }
          else if (dp < rr * 1.7 || a.re === 'hide' && seen && dp < rr * 3) away(2.3, 520);   // a hider runs on while it is still in view
          else { c.al = 0; if (a.re === 'hide') { if (a.puff && seen) this.vanish(c); else if (!seen) { c.in = true; c.gone = 40 + 40 * hash2(c.hs, Math.floor(Life.T), 3); c.ex = c.ez = 0; } } }
        }
        break;
      case 'wave': case 'look':
        if (near) { stop = face = true; if (!c.met) { c.met = 1; if (a.re === 'wave') { c.wv = 3.2; Sfx.animal(c.it.id, c); if (dp < rr * .8) toast((c.it.meta.emoji || '') + ' ' + tr('{0} машет тебе', '{0} waves to you', c.it.name), 1800); } } }
        else if (dp > rr * 1.6) c.met = 0;
        if (a.vz && dp < a.vz) this.vanish(c);
        break;
      case 'freeze':   // it moves only while nobody looks at it
        if (seen && dp < rr * 2.6) { stop = true; c.al = 1; } else c.al = 0;
        if (a.vz && dp < a.vz) this.vanish(c);
        break;
      case 'vanish': if (near) this.vanish(c); break;
      case 'lure': if (dp < rr) away(1.5, 260); break;   // always a little ahead: the marsh lights lead whoever follows them
      case 'follow':   // curious: comes to watch from a distance, gone if one comes too close
        if (!c.in && dp < rr * 2.6 && dp > rr * .35) { const t = rr * .7 / dp, k = Math.min(1, dt * .5); c.ex += (p.x + dx * t - (c.x - c.ex) - c.ex) * k; c.ez += (p.z + dz * t - (c.z - c.ez) - c.ez) * k; face = true; stop = dp < rr; }
        if (a.vz && dp < a.vz) this.vanish(c);
        break;
      case 'dive': if (near && c.dv <= 0) { c.dv = 16 + 10 * hash2(c.hs, Math.floor(Life.T * 10), 7); Splash.at(c.x, c.y + a.o, c.z, .8); } if (c.dv > 0) away(1.4, 300); break;
    }
    if (c.dv > 0) c.dv -= dt;
    // back to the round, at a walk, once the meeting is over
    if (!run && !(a.re === 'follow' && face)) { const e = Math.hypot(c.ex, c.ez); if (e > .01) { const k = Math.max(0, e - a.v * .6 * dt) / e; c.ex *= k; c.ez *= k; } }
    if (stop || (a.off && !out)) c.lag += dt;   // standing still: its round waits (a troll by day is a boulder)
    c.wv -= dt; c.act += ((c.wv > 0 ? 1 : 0) - c.act) * Math.min(1, dt * 6); c.inst.act = c.act;
    // ---- where the round puts it ----
    const tm = this.clock() + g.ph - c.lag; Aqua.at(g, tm, q);
    const oa = c.oa + tm * .07, fx = Math.cos(oa) * c.or, fz = Math.sin(oa) * c.or;
    let X = q[0] + fx + c.ex + c.ax, Z = q[1] + fz + c.ez + c.az;
    const walk = a.y === 'walk' || a.y === 'hop';
    this.probe(X, Z, o); if (!this.room(a, o) || walk && !c.new && (c.ex || c.ez) && Math.abs(o.h - c.y) > 6) { c.ex *= .8; c.ez *= .8; X = q[0] + fx; Z = q[1] + fz; this.probe(X, Z, o); }   // no running off a cliff or into a lake
    const loaded = Fauna.loaded(X, Z);
    const ground = (x, z, h) => { const y = Fauna.loaded(x, z) ? Ground.drop(x, z, Math.floor(h) + 3, 14) : null; return y == null ? Math.floor(h) : y; };
    // on foot: around trunks, rocks and walls (a step aside, kept while needed)
    if (walk && loaded) {
      const blocked = (x, z, h) => { const Y = ground(x, z, h), X0 = Math.floor(x), Z0 = Math.floor(z); return w.solid(X0, Y + 2, Z0) && w.solid(X0, Y + 3, Z0); };
      if (blocked(X, Z, o.h)) {
        const px = Math.cos(c.yaw), pz = -Math.sin(c.yaw); let k = 0;
        for (const s of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) { const x = X + px * s * 1.6, z = Z + pz * s * 1.6; if (!blocked(x, z, this.w.T.at(x, z))) { k = s * 1.6; break; } }
        if (k) { c.ax += px * k; c.az += pz * k; X += px * k; Z += pz * k; } else c.lag += dt;
      } else { const e = Math.exp(-dt * .25); c.ax *= e; c.az *= e; }
    }
    // the height of its way
    let y; const sea = o.t === 'o' && o.d > 0;
    if (a.y === 'swim') {
      const A = a.act; let sub = c.dv > 0 ? 1 : 0;
      if (A) { const u = (tm + c.hs % 97) % A[1]; sub = Math.max(sub, sstep(0, 4, u) * (1 - sstep(A[2] - 4, A[2], u))); }
      y = o.wl - a.o - sub * (c.ht + 1.5) + (sea ? Sea.lift(X, Z) : 0); c.sub = sub;
    }
    else if (a.y === 'fly') y = Math.max(o.h, o.wl) + a.alt + 4 * Math.sin(tm * .2 + c.oa);
    else if (a.y === 'hover') y = (o.d > 0 ? o.wl : ground(X, Z, o.h)) + a.fy + .35 * Math.sin(tm * 1.3 + c.oa);
    else y = ground(X, Z, o.h);
    // ---- showing up and going away: never right under the eyes (unless by magic)
    const show = (out || a.off) && !(c.gone > 0) && !(a.y === 'swim' && c.sub > .97);
    if (c.in) {
      if (!show) return;
      const ox = c.x, oy = c.y, oz = c.z; c.x = X; c.y = y; c.z = Z;
      if (dp < cVis && cam.boxVisible(X - r, y - 1, Z - r, X + r, y + c.ht + 1, Z + r) && Math.hypot(X - p.x, Z - p.z) < cVis * .8 && !(a.y === 'swim') && !this.calm) { c.x = ox; c.y = oy; c.z = oz; return; }
      c.in = false; c.new = 1;
    } else if (!show && !(seen && a.y !== 'swim')) { c.in = true; return; }
    if (c.new || Math.hypot(X - c.x, Z - c.z) > 300) { c.x = X; c.z = Z; c.y = y; c.new = 0; Aqua.at(g, tm + .3, q); if (Math.hypot(q[0] - X, q[1] - Z) > .05) c.yaw = Math.atan2(q[0] - X, q[1] - Z); }
    const kit = {
      plan: m => {
        const mx = X - m.x, mz = Z - m.z, md = Math.hypot(mx, mz), lim = a.v * 2.6 * dt + .05;
        let nx = X, nz = Z; if (md > lim) { nx = m.x + mx / md * lim; nz = m.z + mz / md * lim; }
        const v = Math.min(md, lim) / Math.max(dt, 1e-3), mv = v > .25;
        if (face) m.yaw = _turn(m.yaw, Math.atan2(p.x - m.x, p.z - m.z), dt * 3);
        else if (mv) m.yaw = _turn(m.yaw, Math.atan2(nx - m.x, nz - m.z), dt * (a.y === 'fly' ? 1.5 : 5));
        m.x = nx; m.z = nz; m.y += (y - m.y) * Math.min(1, dt * (a.y === 'fly' ? 1.5 : 10));
        m.gait += ((mv || a.y === 'fly' ? 1 : 0) - m.gait) * Math.min(1, dt * 8);
      },
      exact: (m, _t, sdt) => {
        if (!(sdt > 0) || a.y === 'fly' || a.y === 'hover' || face) return kit.plan(m);
        if (a.y === 'swim') Sim.swim(m, X, y, Z, a.v * 2.6, sdt, null, 5);
        else { Sim.walk(m, X, Z, a.v * 2.6, sdt, false); m.y += (y - m.y) * Math.min(1, sdt * 10); }
      },
    };
    Sim.step(c, [Sim.R, cVis], kit, tm, dt);
    const mv = (c.gait || 0) > .2;
    c.at += dt * (stop && a.re === 'freeze' ? 0 : 1);
    c.hop = a.y === 'hop' && mv ? Math.abs(Math.sin(c.at * 9)) * 1.4 : 0;
  },
  see(c) { Finds.see(c.it.id, c.x, c.y, c.z); },   // met: a find like any other (79_finds.js keeps the book and says so)
  tap(c, mode) {
    const a = c.lg.a, nm = (c.it.meta.emoji || '🐾') + ' ' + c.it.name;
    this.see(c);
    if (mode === 'del') { if (a.re === 'dive') c.dv = 20; else if (a.puff || a.re === 'vanish') this.vanish(c); else { c.al = 1; c.lk = 0; } toast(tr('{0} — кыш!', '{0} — shoo!', nm)); return; }
    Sfx.animal(c.it.id, c); if (a.re === 'wave' || a.re === 'look' || a.re === 'follow') c.wv = a.re === 'wave' ? 2.5 : 0;
    toast(nm + ': ' + a.say + ' · 📖 ' + Finds.count(null, 'legend').join('/'), 2800);
  },
  // for pictures and tests: the haunt of a legend right here, out now (Legend.call('yeti', x, z))
  call(id, x, z) {
    const it = Lib.byId[id], a = LEGENDS[id]; if (!it || !a) return null;
    const H = k => hash2(Math.floor(x), Math.floor(z), 5000 + k), o = this._o, nd = [];
    for (let i = 0; i < 12; i++) { const b = i / 12 * TAU, X = x + Math.cos(b) * (30 + 50 * H(i)), Z = z + Math.sin(b) * (30 + 50 * H(i)); this.probe(X, Z, o); nd.push({ x: X, z: Z, t: o.t, d: o.d, h: o.h }); }
    const g = this.haunt(it, nd, H); if (!g) return null; g.id = 'call:' + id + ':' + Math.floor(x) + ':' + Math.floor(z); this.sleep(this.live.get(g.id) || g); this.wake(g); return g;
  },
};

// 'legends': which legends the player has met in this world and when (the hour of the world clock); the rest follows from the seed and the clock
Ent.reg('legends', { v: 1, q: { t: 10 }, save: () => [], load(rows) { for (const r of rows) if (LEGENDS[r.sp]) Finds.old(r.sp, r.t); } });   // saves made before the book of finds kept the legends met here: they go into the book
