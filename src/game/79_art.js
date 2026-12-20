// ---------- things to pick up and use: the artifacts of the world, the backpack and the chests ----------
// A thousand things lie about the world: spyglasses on the desks of homes, water pistols on playgrounds, a jar of bubbles on a bench, a
// spade by a shed, a chest in the dunes. Each is a line of build/items/99_art.mjs (a form, colours, a mechanic and its numbers), so the
// models are drawn when first seen and nothing of them is stored in the bundle.
//   · Where things lie is a pure function of the seed. A "nest" is a place where something can lie: a piece of furniture with a top (a
//     table, a shelf, a bed: in the player's house, in the houses of the street and of towns), a seat of a town bench, a bus stop, a thing
//     on a playground, a spot of ground (a grid over the land; sand makes it a beach). A nest has a key (its own deterministic name), and
//     the hash of the key and the seed says whether something lies there and what. Nothing scans the world: only the nests around the
//     player are looked at, twice a second, and every device finds the same things.
//   · What is stored is only the difference from the seed (Ent kind 'art'): the nests emptied, the things put down (with what is inside a
//     chest), the chests whose contents changed, the treasures dug up. The same events go to the other players ('ar', 81_net.js).
//   · The backpack has no bottom and belongs to the player, not to the world (it goes with them from world to world): store key 'bag'.
//   · One thing is in the hand (Build mode 'art', the seventh hand of the tool row): the green button uses it by its mechanic (ART_USE).
//   · A chest is a thing like any other that holds things: found in the world, dug up from a treasure cache, or put down by the player.
//   · Treasure caches: one in some cells of a coarse grid; a treasure map found in a chest points to one of them; digging there brings a
//     chest up. Digging anywhere sometimes finds something (the 'u' place).
// Costs: the scan walks the furniture list and a few dozen ground cells twice a second; a lying thing is one small model drawn like a
// neighbour; nothing runs for things far away.
const ART = {
  R: 46, OUT: 58, scan: .5, take: 16, cache: 128, G: 18,
  // how likely a nest holds something: furniture by its shelf, benches, bus stops, playgrounds, ground and beach cells
  P: { b: .22, s: .3, p: .3, g: .045, e: .07, own: .5 },
  SURF: { ltable: .1, desks: .12, dining: .08, kcab: .05, shelf: .08, beds: .06, bstore: .05, hall: .07, sofa: .05, seat: .03, toys: .16, play: .1, books: .09, tech: .03, gfurn: .1, yard: .08, bathacc: .06, laundry: .05, baby: .06, games: .12, music: .04, gym: .06 },
  W: [0, 10, 4, 1.5, .5, .15],   // weight of a rarity
};
// the optical modes of looking (the post pass below): frames and filters
const ART_FR = { n: 0, c: 1, b: 2, r: 3, k: 4 }, ART_FX = { nv: 1, th: 2, rose: 3, '3d': 4, prism: 5, flip: 6, fly: 7, old: 8, bead: 9, fish: 10 };
// spray colours: palettes of plain or glowing blocks
const ART_PAL = { w: ['#e6f6ff', '#9ed8ff', '#5cb4f4', '#3590e0', '#2470c4'], f: ['#ffffff', '#f4f8fb', '#e8eef4', '#dfe8ef'], s: ['#ffffff', '#f2f8ff', '#e6f0fa'], p: ['#ffd0e8', '#ffb8dc', '#f7a0cc'], m: ['#f0faff', '#e2f3fc', '#d4ecf8'],
  soap: ['#e8f6ff', '#f2e6ff', '#e0fff2', '#fff4dc'], glow: ['#b8ffd0', '#c8f0ff', '#e8ffb8'], rain: ['#ff8a8a', '#ffd27a', '#9affa0', '#8ad0ff', '#d0a0ff'], smoke: ['#9a9aa0', '#b8b8be', '#7e7e84'], frost: ['#ffffff', '#e8f6ff', '#d0ecff'], gum: ['#ff9ad0', '#ff86c4'] };

const ART_NO = 20000;   // the places remembered as holding nothing or something (Art.no): above it the memo starts over
const Art = {
  w: null, seed: 0, items: null, by: {}, units: new Map(), no: new Map(), gone: new Set(), drops: new Map(), box: new Map(), dug: new Set(),
  bag: store.get('bag', []), hand: '', scanT: 0, view: null, zoom: 1, lift: 0, tank: {}, lastUse: 0, aim: null, thumbs: new Map(), heat: 0,
  // ---- the table ----
  init() {
    if (this.items) return;
    this.items = Lib.items.filter(i => i.cat === 'art' && i.def && i.def.meta.art);
    for (const it of this.items) { const A = it.def.meta.art; for (const c of A.at) (this.by[c] || (this.by[c] = { l: [], w: 0 })).l.push(it); }
    for (const k in this.by) { const B = this.by[k]; B.c = []; let s = 0; for (const it of B.l) { s += ART.W[it.def.meta.art.r] || 1; B.c.push(s); } B.w = s; }
  },
  // an item string: an id (without 'art_'), maybe with an argument after '@' (a map: the cache it leads to)
  it(s) { return s ? Lib.byId['art_' + String(s).split('@')[0]] || null : null; },
  A(s) { const it = this.it(s); return it ? it.def.meta.art : null; },
  name(s) { const it = this.it(s); return it ? (it.emoji ? it.emoji + ' ' : '') + it.name : '?'; },
  // a number 0..1 from a key and the seed
  hk(s, salt) { let h = (this.seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return (h >>> 0) / 4294967296; },
  // what lies in a place of kind c, by u in 0..1 (weighted by rarity)
  pick(c, u) { const B = this.by[c]; if (!B) return null; const x = u * B.w; let i = 0; while (i < B.c.length - 1 && B.c[i] <= x) i++; return B.l[i]; },
  reset(w) {
    this.w = w; this.seed = (w.seed | 0) ^ 0x5a17c0de; this.units.clear(); this.no.clear(); this.gone.clear(); this.drops.clear(); this.box.clear(); this.dug.clear();
    this.scanT = 0; this.unlook(); this.aim = null; this.fpT = null; this.tank = {};
  },
  // ---- the nests around the player ----
  scan() {
    const w = this.w, p = Walk.p; if (!w || !Lib.done) return; this.init();
    const seen = new Set(), R = ART.R;
    const nest = (k, c, prob, where) => {   // where() → [x, y, z, yaw] or null, called only when something lies there
      seen.add(k); if (this.units.has(k) || this.gone.has(k)) return;
      let r = this.no.get(k); if (r === undefined) { r = this.hk(k, 1) < prob ? this.pick(c, this.hk(k, 2)) : null; if (this.no.size > ART_NO) this.no.clear(); this.no.set(k, r); }   // (a memo of a pure choice: bounded, tools/leak.test.mjs part `lists`)
      if (!r) return; const at = where(); if (!at) return;
      this.spawn(k, r.id.slice(4), at[0], at[1], at[2], at[3], c);
    };
    // furniture with a top: in homes (the player's own one too, less often)
    for (const i of w.insts) {
      if (!i || i.it.cat === 'art') continue; const pr = ART.SURF[i.it.cat]; if (!pr) continue;
      const d = i.d; if (Math.abs(i.x + d[0] / 2 - p.x) > R || Math.abs(i.z + d[2] / 2 - p.z) > R || Math.abs(i.y - p.y) > 40) continue;
      const k = i.tmp ? 't' + i.tmp : 'i' + i.id + ',' + i.x + ',' + i.y + ',' + i.z, own = !i.tmp && w.inf && Law.own(i.x, i.z);
      nest(k, 'h', pr * (own ? ART.P.own : 1), () => { const cx = i.x + d[0] / 2, cz = i.z + d[2] / 2, tv = topVoxel(i, Math.floor(cx), Math.floor(cz)); if (tv < 0) return null; return [cx, tv / 4, cz, this.hk(k, 3) * TAU]; });
    }
    if (!w.inf) { this.drop0(seen); return; }
    // the benches, bus stops and playgrounds of the settlement around
    const s = Settle.on && Settle.at(w.T, p.x, p.z);
    const P = s && Math.hypot(p.x - s.x, p.z - s.z) < s.R + R ? Settle.soon(w, s) : null;
    if (P) {
      const sk = s.gx + '_' + s.gz + '_';
      const rest = (x, y0, z) => Town.loaded(x, z) ? Ground.drop(x, z, y0, 8) : null;
      P.seats.forEach((q, j) => { if (Math.abs(q.x - p.x) > R || Math.abs(q.z - p.z) > R) return; nest('b' + sk + j, 'b', ART.P.b, () => { const y = rest(q.x, P.y + 3, q.z); return y == null ? null : [q.x, y, q.z, (q.yaw || 0) + (this.hk('b' + j, 4) - .5)]; }); });
      P.stops.forEach((q, j) => { if (Math.abs(q.x - p.x) > R || Math.abs(q.z - p.z) > R) return; nest('s' + sk + j, 's', ART.P.s, () => { const y = rest(q.x, P.y + 3, q.z); return y == null ? null : [q.x, y, q.z, this.hk('s' + j, 4) * TAU]; }); });
      (P.play || []).forEach((q, j) => { if (Math.abs(q.x - p.x) > R || Math.abs(q.z - p.z) > R) return; const k = 'p' + sk + j; nest(k, 'p', ART.P.p, () => { const x = q.x + (this.hk(k, 5) - .5) * 4, z = q.z + (this.hk(k, 6) - .5) * 4, y = rest(x, P.y + 4, z); return y == null ? null : [x, y, z, this.hk(k, 4) * TAU]; }); });
    }
    // the ground: one spot per cell of a grid; sand makes it a beach
    const G = ART.G, T = w.T;
    for (let gz = Math.floor((p.z - R) / G); gz <= Math.floor((p.z + R) / G); gz++) for (let gx = Math.floor((p.x - R) / G); gx <= Math.floor((p.x + R) / G); gx++) {
      const k = 'g' + gx + '_' + gz; if (this.units.has(k) || this.gone.has(k)) { seen.add(k); continue; }
      if (this.no.get(k) === null) { seen.add(k); continue; }
      const x = (gx + .15 + .7 * this.hk(k, 5)) * G, z = (gz + .15 + .7 * this.hk(k, 6)) * G; if (!Town.loaded(x, z)) continue;
      const X = Math.floor(x), Z = Math.floor(z), y = Ground.at(x, z, T.at(x, z)); if (y == null) { seen.add(k); this.no.set(k, null); continue; }
      const id = w.get(X, y - 1, Z), m = id ? w.pm[id] : -1, c = m === MAT.sand ? 'e' : m === MAT.grass || m === MAT.dirt || m === MAT.leaves ? 'g' : m === MAT.water ? '' : 'g';
      if (!c || w.get(X, y, Z)) { seen.add(k); this.no.set(k, null); continue; }
      nest(k, c, c === 'e' ? ART.P.e : ART.P.g * (m === MAT.grass || m === MAT.dirt ? 1 : .5), () => [x, y, z, this.hk(k, 4) * TAU]);
    }
    this.drop0(seen);
  },
  // things put down by players (always there while near), and units of nests no longer near are let go
  drop0(seen) {
    const p = Walk.p;
    for (const [k, d] of this.drops) { const near = Math.abs(d.x - p.x) < ART.R && Math.abs(d.z - p.z) < ART.R; if (near) { seen.add(k); if (!this.units.has(k)) this.spawn(k, d.s, d.x, d.y, d.z, d.yaw, 'd'); } }
    for (const [k, u] of this.units) if (!seen.has(k) && (u.src !== 'd' || Math.hypot(u.x - p.x, u.z - p.z) > ART.OUT)) { if (this.view && this.view.u === u) this.unlook(); this.units.delete(k); }
  },
  // a thing lying in the world: drawn like a neighbour (Town.draw); a tall thing held by its end lies on its side
  spawn(k, s, x, y, z, yaw, src) {
    const it = this.it(s); if (!it) return null; const A = it.def.meta.art, S = it.meta.size;
    const u = Town.make(it, defSlots(it), x, y, z, yaw); u.k = k; u.s = s; u.src = src; u.art = 1;
    if (A.hold === 'y' && S[1] >= 10 && !A.stand && A.m !== 'chest' && A.form !== 'machine') { u.tilt = Math.PI / 2; u.y += S[2] / 8; }
    this.units.set(k, u); return u;
  },
  // ---- what the player can reach ----
  pickRay(o, d, maxT) {
    let best = null, bt = Math.min(maxT, ART.take + (Walk.tpD || 0));
    for (const u of this.units.values()) {
      const S = u.it.meta.size, lie = !!u.tilt, h = lie ? Math.max(S[0], S[2]) / 4 : S[1] / 4, r = Math.max(.7, Math.max(S[0], S[2], lie ? S[1] : 0) / 8 * .9);
      const cx = u.x - o[0], cy = u.y + h / 2 - o[1], cz = u.z - o[2], tc = cx * d[0] + cy * d[1] + cz * d[2];
      if (tc < 0 || tc - r > bt) continue; const q = cx * cx + cy * cy + cz * cz - tc * tc; if (q > r * r) continue;
      const t = tc - Math.sqrt(r * r - q); if (t < bt) { bt = Math.max(0, t); best = u; }
    }
    return best ? { art: best, t: bt } : null;
  },
  // a tap on a lying thing: a chest opens, a telescope set up is looked through, anything else goes into the backpack
  tap(u) {
    const A = u.it.def.meta.art;
    if (A.m === 'chest') return ArtUI.open(u);
    if (A.stand && A.m === 'look') return this.look(u.s, u);
    this.take(u);
  },
  take(u, quiet) {
    if (!this.units.has(u.k)) return false;
    const A = u.it.def.meta.art; let got = [u.s];
    if (A.m === 'chest') got = got.concat(this.inside(u.k));
    this.lose(u.k, true);
    for (const s of got) this.add(s);
    if (!quiet) { Sfx.play('ok', u); toast('🎒 ' + got.map(s => this.name(s)).join(' · '), 1800); }
    // something taken from somebody else's home in front of a witness is a theft (79_law.js)
    if (u.src === 'h' && this.w.inf && !Law.own(u.x, u.z) && Law.folks(u.x, u.z, 20).length) Law.offend('theft', u.x, u.y, u.z, 30);
    return true;
  },
  // a lying thing is gone from the world: its nest stays empty, or what was put down is no more
  lose(k, send) {
    const u = this.units.get(k); if (u) { if (this.view && this.view.u === u) this.unlook(); this.units.delete(k); }
    if (this.drops.has(k)) this.drops.delete(k); else this.gone.add(k);
    this.box.delete(k); Save.touch(); if (send) Net.art(['t', k]);
  },
  // what is inside a chest: changed contents are stored, else they follow from its key (two to four things and often a map)
  inside(k) {
    const b = this.box.get(k); if (b) return b.slice(); const d = this.drops.get(k); if (d) return d.c ? d.c.slice() : [];
    const n = 2 + Math.floor(this.hk(k, 7) * 3), out = [];
    for (let i = 0; i < n; i++) { const it = this.pick('c', this.hk(k + '#' + i, 8)); if (it && it.id !== 'art_chest') out.push(it.id.slice(4) + (it.id === 'art_tmap' ? '@' + this.mapFor(k + '#' + i) : '')); }
    if (this.hk(k, 9) < .45 && !out.some(s => s.startsWith('tmap'))) out.push('tmap@' + this.mapFor(k));
    return out;
  },
  setBox(k, c, send) { const d = this.drops.get(k); if (d) d.c = c.slice(); else this.box.set(k, c.slice()); Save.touch(); if (send) Net.art(['b', k, c.join(',')]); },
  // ---- the backpack ----
  add(s) { const e = this.bag.find(e => e[0] === s); if (e) e[1]++; else this.bag.unshift([s, 1]); store.set('bag', this.bag); ArtUI.refresh(); },
  has(s) { const e = this.bag.find(e => e[0] === s); return e ? e[1] : 0; },
  sub(s) { const i = this.bag.findIndex(e => e[0] === s); if (i < 0) return false; if (--this.bag[i][1] <= 0) this.bag.splice(i, 1); store.set('bag', this.bag); if (this.hand === s && !this.has(s)) this.free(); ArtUI.refresh(); return true; },
  // put a thing from the backpack down in front of the player
  put(s, c) {
    if (!this.has(s)) return null; const w = this.w, p = Walk.p; if (!w) return null;
    const x = p.x + Math.sin(p.yaw) * 3, z = p.z + Math.cos(p.yaw) * 3, y = (w.inf ? Ground.at(x, z, p.y + 2) : null) ?? Ground.drop(x, z, p.y + 2, 12);
    if (y == null) { Sfx.play('err'); toast(tr('🚫 Сюда не положить', '🚫 Cannot put it here'), 1400); return null; }
    this.sub(s); const A = this.A(s); this.dropSeq = (this.dropSeq | 0) + 1; const k = 'd' + Net.pid + '_' + ((this.w ? this.w.seed | 0 : 1) >>> 0).toString(36) + '_' + this.dropSeq.toString(36);
    const d = { k, s, x, y, z, yaw: p.yaw + Math.PI, c: A && A.m === 'chest' ? (c || []) : null };
    this.dropIn(d); Net.art(['d', k, s, +x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +d.yaw.toFixed(2), d.c ? d.c.join(',') : '']); Sfx.play('place', [x, y, z]); Save.touch();
    return this.units.get(k);
  },
  dropIn(d) { this.drops.set(d.k, d); this.gone.delete(d.k); this.spawn(d.k, d.s, d.x, d.y, d.z, d.yaw, 'd'); },
  // ---- the hand ----
  hold(s) { if (!this.has(s)) return; this.unlook(); this.hand = s; this.fpT = null; if (Build.mode !== 'art') Walk.setMode('art'); else { Walk.refreshSub(); Walk.refreshActs(); } toast(this.name(s), 1100); },
  // the line under the menu button: what the green button does with the thing in the hand
  hint() {
    const A = this.A(this.hand); if (!A) return ''; const n = this.name(this.hand) + ' · ';
    return n + ({ look: tr('E — посмотреть', 'E to look through'), spray: tr('держи E — брызгать', 'hold E to spray'), bub: tr('держи E — пускать пузыри', 'hold E to blow bubbles'), dig: tr('держи E — копать', 'hold E to dig'),
      chest: tr('E — поставить и открыть', 'E to put it down and open'), map: tr('E — развернуть карту', 'E to unfold the map') }[A.m] || tr('🎒 в рюкзаке', '🎒 in the backpack'));
  },
  free() { this.unlook(); this.hand = ''; if (Build.mode === 'art') Walk.setMode('look'); },
  // the hand model for 79_fp.js: the thing held, its grip and nozzle
  fpTool() {
    const s = this.hand, it = this.it(s); if (!it || this.view) return null; const A = it.def.meta.art; if (A.stand || A.m === 'chest') return null;
    let t = this.fpT; if (!t || t.s !== s) t = this.fpT = { s, inst: makeInst(it, 0, 0, 0, 0), g: A.g, tau: A.tau, phi: A.phi, tip: A.tip, key: '', sc: Math.min(1, 16 / Math.max(...it.meta.size)) };   // a giant bubble ring or a fire hose is held smaller: it would hide the view
    return t;
  },
  // the green button: the mechanic of what is held (a held button repeats every 0.17 s: switches act on a press, not on its repeats)
  use(hit) {
    const s = this.hand, A = this.A(s); if (!A) return this.free();
    const t = now(), fresh = t - this.lastUse > 300; this.lastUse = t;
    const f = ART_USE[A.m]; if (f) f(this, s, A, hit, fresh);
  },
  // ---- looking through ----
  look(s, u) {
    const A = this.A(s); if (!A) return;
    if (A.stand && !u) { u = this.put(s); if (!u) return; this.hand = ''; Walk.setMode('look'); }   // a telescope is set up on its legs first
    this.view = { s, A, u, t: 0, ex: Walk.p.x, ez: Walk.p.z };
    this.zoom = A.z || 1; this.lift = A.up || 0; this.heat = A.fx === 'th' ? 1 : 0;
    Optic.set(A); Sfx.play('click'); Walk.refreshActs();
    if (A.sky && !Walk.night && Render.day > .5) toast(tr('🔭 Звёзды и планеты видно ночью: 🌙', '🔭 Stars and planets show at night: 🌙'), 2200);
  },
  unlook() { if (!this.view) return; this.view = null; this.zoom = 1; this.lift = 0; this.heat = 0; Optic.set(null); if (Walk.hud) Walk.refreshActs(); },
  // ---- every frame ----
  tick(dt) {
    const w = this.w; if (!w || Game.state !== 'walk') return;
    if ((this.scanT -= dt) <= 0) { this.scanT = ART.scan; this.scan(); }
    const v = this.view, p = Walk.p;
    if (v && (v.u ? Math.hypot(v.u.x - p.x, v.u.z - p.z) > 5 : Build.mode !== 'art' || this.hand !== v.s)) this.unlook();
    else if (v && !v.u && Math.hypot(p.x - v.ex, p.z - v.ez) > 1.5 && v.A.fx === 'flip') this.unlook();
    // things that work by themselves while they lie (a bubble machine)
    for (const u of this.units.values()) { const A = u.it.def.meta.art; if (A.auto && A.m === 'bub' && Math.hypot(u.x - p.x, u.z - p.z) < 60 && Sim.rnd(this.w ? this.w.seed | 0 : 1, u.k, this._rn = (this._rn | 0) + 1, 1) < dt * 2.5) ArtFx.blow(u.x, u.y + u.it.meta.size[1] / 4, u.z, Math.sin(u.yaw), 0, Math.cos(u.yaw), A, 1); }
    // a trail of bubbles behind a running player with a bubble saber or crown
    if (Build.mode === 'art') { const A = this.A(this.hand); if (A && A.run && Walk.me && Walk.me.gait > .5 && Sim.rnd(this.w ? this.w.seed | 0 : 1, 'run', this._rn = (this._rn | 0) + 1, 2) < dt * 8) ArtFx.blow(p.x, p.y + 6, p.z, 0, .4, 0, A, 1); }
    // what the crosshair rests on: the green button offers to take it
    const a = Build.mode === 'look' && Walk.fhit && Walk.fhit.art || null; if (a !== this.aim) { this.aim = a; Walk.refreshActs(); }
  },
  // the green button and its petals (Walk.focus)
  focus() {
    if (this.view) return { e: '❌', a: 'art-unlook', l: this.name(this.view.s) };
    const u = this.aim; if (Build.mode === 'look' && u && this.units.has(u.k)) { const A = u.it.def.meta.art; return { e: A.m === 'chest' ? '🧰' : A.stand ? '🔭' : '🤲', a: 'art-tap', l: this.name(u.s), pet: A.m === 'chest' || A.stand ? [['art-take', '🎒', '']] : null }; }
    if (Build.mode === 'art') { const A = this.A(this.hand); return { e: this.it(this.hand) ? this.it(this.hand).emoji : '👆', hold: A && (A.m === 'spray' || A.m === 'bub' || A.m === 'dig') ? 'act' : null, a: 'art-use', l: this.name(this.hand), pet: [['art-put', '⬇️', ''], ['art-bag', '🎒', ''], ['art-free', '👆', '']] }; }
    return null;
  },
  act(a, b) {
    switch (a) {
      case 'art-bag': ArtUI.toggle(); break;
      case 'art-use': Build.tap(Build.hit); break;
      case 'art-unlook': this.unlook(); break;
      case 'art-tap': if (this.aim) this.tap(this.aim); break;
      case 'art-take': if (this.aim) this.take(this.aim); break;
      case 'art-put': if (this.hand) { const s = this.hand; this.unlook(); this.put(s); } break;
      case 'art-free': this.free(); break;
      default: ArtUI.act(a, b);
    }
  },
  // ---- the network: the same small events as the store ----
  netIn(e) {
    if (!Array.isArray(e) || typeof e[0] !== 'string' || typeof e[1] !== 'string' || e[1].length > 80) return null;
    const k = e[1];
    if (e[0] === 't') { const u = this.units.get(k); if (u && this.view && this.view.u === u) this.unlook(); this.units.delete(k); if (this.drops.has(k)) this.drops.delete(k); else this.gone.add(k); this.box.delete(k); }
    else if (e[0] === 'd') { if (!this.A(e[2]) || !e.slice(3, 7).every(Number.isFinite)) return null; this.dropIn({ k, s: String(e[2]).slice(0, 40), x: e[3], y: e[4], z: e[5], yaw: e[6], c: this.A(e[2]).m === 'chest' ? this.list(e[7]) : null }); }
    else if (e[0] === 'b') { const d = this.drops.get(k), c = this.list(e[2]); if (d) d.c = c; else this.box.set(k, c); ArtUI.refresh(); }
    else if (e[0] === 'q') this.dug.add(k);
    else return null;
    Save.touch(); return e.slice(0, 8);
  },
  list(s) { return String(s || '').split(',').filter(x => x && this.it(x)).slice(0, 200); },
  // ---- treasure ----
  // the cache of grid cell (gx, gz), or null: one in a third of the cells, somewhere inside it
  cache(gx, gz) { const k = gx + ',' + gz; if (this.hk('q' + k, 9) > .34) return null; const C = ART.cache; return { k, x: Math.floor((gx + .15 + .7 * this.hk('q' + k, 10)) * C), z: Math.floor((gz + .15 + .7 * this.hk('q' + k, 11)) * C) }; },
  // the cache a map found at key k leads to: one of the caches around that place (the map is drawn for it)
  mapFor(k) {
    const p = Walk.p, C = ART.cache, cx = Math.floor((p ? p.x : 0) / C), cz = Math.floor((p ? p.z : 0) / C);
    for (let i = 0; i < 40; i++) { const gx = cx + Math.floor((this.hk(k + '/' + i, 12) - .5) * 7), gz = cz + Math.floor((this.hk(k + '/' + i, 13) - .5) * 7), c = this.cache(gx, gz); if (c && !this.dug.has(c.k)) return c.k; }
    return cx + ',' + cz;
  },
  // what a cache holds: rare things and often the next map
  hoard(k) {
    const out = ['coin', 'coin'];
    for (let i = 0; i < 3; i++) { const it = this.pick('c', Math.pow(this.hk(k + '!' + i, 14), .35)); if (it && it.id !== 'art_chest' && it.id !== 'art_tmap') out.push(it.id.slice(4)); }
    if (this.hk(k, 15) < .6) out.push('tmap@' + this.mapFor(k + '>'));
    return out;
  },
  // a hole was dug at (x, y, z) to depth: a cache there comes up as a chest; a find now and then
  dugAt(x, y, z, A) {
    const C = ART.cache, c = this.cache(Math.floor(x / C), Math.floor(z / C));
    if (c && !this.dug.has(c.k) && Math.abs(c.x + .5 - x) < 2.6 && Math.abs(c.z + .5 - z) < 2.6) {
      this.dug.add(c.k); Net.art(['q', c.k]);
      const k = 'd' + Net.pid + '_q' + c.k.replace(',', '_'), d = { k, s: 'chest', x: c.x + .5, y, z: c.z + .5, yaw: this.hk(c.k, 16) * TAU, c: this.hoard(c.k) };
      this.dropIn(d); Net.art(['d', k, 'chest', d.x, d.y, d.z, +d.yaw.toFixed(2), d.c.join(',')]);
      Sfx.play('bell', [d.x, d.y, d.z]); toast(tr('💰 Клад! Под лопатой сундук', '💰 Treasure! A chest under the spade'), 3200); Save.touch(); return;
    }
    const fk = 'u' + Math.floor(x) + '_' + Math.floor(z);
    if (this.gone.has(fk) || this.hk(fk, 17) > .025 * (A.find || 1)) return;
    const it = this.pick('u', this.hk(fk, 18)); if (!it) return;
    this.gone.add(fk); Net.art(['t', fk]);
    const s = it.id.slice(4); this.add(s); Sfx.play('bell', [x, y, z]); toast(tr('✨ Находка: {0}', '✨ A find: {0}', this.name(s)), 2400);
  },
};

// ---------- the mechanics: what the green button does with the thing in the hand ----------
const ART_USE = {
  look(a, s, A, hit, fresh) { if (!fresh) return; if (a.view) a.unlook(); else a.look(s); },
  spray(a, s, A, h) {
    const left = a.tank[s] == null ? A.tank : a.tank[s];
    if (A.tank && left <= 0) {   // empty: filled at any water within reach, or standing in it
      const w = a.w, wet = Walk.wet || h && h.x != null && w.get(h.x, h.y, h.z) && w.pm[w.get(h.x, h.y, h.z)] === MAT.water;
      if (wet) { a.tank[s] = A.tank; Sfx.splash(.4, Walk.p); toast(tr('💧 Набрано воды', '💧 Filled with water'), 1200); }
      else if (now() - (a.emptyT || 0) > 2500) { a.emptyT = now(); toast(tr('💧 Пусто: набери воды (наведи на воду)', '💧 Empty: fill it up (aim at water)'), 2000); }
      return;
    }
    ArtFx.spray(A); Jet.press('art');
  },
  bub(a, s, A) { const c = Walk.cam, f = c.f, o = Jet.from(); ArtFx.blow(o[0], o[1], o[2], f[0], f[1], f[2], A, 0); if (A.toot && ArtFx.rnd(3) < .3) Sfx.play('honk', Walk.p); },
  dig(a, s, A, hit) { ArtFx.dig(A, hit); },
  chest(a, s, A, hit, fresh) { if (fresh) { const u = a.put(s, []); if (u) ArtUI.open(u); } },
  map(a, s, A, hit, fresh) { if (fresh) ArtUI.map(s); },
  keep(a, s, A, hit, fresh) { if (fresh) toast(a.name(s), 1400); },
};

// ---------- the effects: jets, bubbles, holes ----------
const ArtFx = {
  _n: 0,
  rnd(s) { return Sim.rnd(Art.w ? Art.w.seed | 0 : 1, 'artfx', ++this._n, s | 0); },
  ids(w, pal, glow) { const K = '_ap' + pal + (glow ? 'g' : ''); return w[K] || (w[K] = ART_PAL[pal].map(c => w.bid(glow ? MAT.glow : MAT.plain, c))); },
  // the jet of what is held: Jet carries it like the water cannon, with the numbers of the thing (79_jet.js: Jet.spec)
  spray(A) {
    const w = Art.w, col = A.col || 'w';
    Jet.spec = { rate: A.rate || 60, v: A.v || 30, cone: A.cone || .03, drag: col === 'm' || col === 'p' ? 3.2 : col === 'f' ? 1.8 : 1, g: A.grav != null ? A.grav : col === 'm' || col === 'p' ? 3 : 22, lift: 0,
      T: col === 'm' || col === 'p' ? [.7, 1.2] : [1, 1.4], s: col === 'f' ? [.4, 1.4] : col === 'm' || col === 'p' ? [.25, .9] : [.25, .8], pal: this.ids(w, col), jets: A.jets || 1, foam: col === 'f', fun: A.fun, mist: col === 'm', douse: col === 'w' || col === 'f' };
    const s = Art.hand; if (A.tank) Art.tank[s] = Math.max(0, (Art.tank[s] == null ? A.tank : Art.tank[s]) - .17);
  },
  // n bubbles from (x, y, z) towards (dx, dy, dz)
  blow(x, y, z, dx, dy, dz, A, lazy) {
    const w = Art.w; if (!w) return; const col = A.col || 'soap', glow = col === 'glow';
    const ids = this.ids(w, col, glow), n = lazy ? Math.max(1, Math.round((A.n || 3) / 3)) : A.n || 3;
    for (let i = 0; i < n; i++) {
      const r = () => this.rnd(4), sp = (A.big ? 2 : 5) * (.6 + .6 * r()), s = (A.s || .5) * (.7 + .6 * r());
      if (col === 'smoke') { Smoke.puff('fume', x + (r() - .5) * .6, y + (r() - .5) * .4, z + (r() - .5) * .6, dx * sp + (r() - .5) * 2, dy * sp + 1 + r(), dz * sp + (r() - .5) * 2, s, (A.life || 6) * (.6 + .7 * r())); continue; }   // smoke is a puff of the one law (24_smoke.js), not a bubble
      Jet.bubble({ x: x + (r() - .5) * .6, y: y + (r() - .5) * .4, z: z + (r() - .5) * .6, vx: dx * sp + (r() - .5) * 2, vy: dy * sp + 1 + r() * (A.low ? .3 : 1.5), vz: dz * sp + (r() - .5) * 2, T: (A.life || 6) * (.6 + .7 * r()), s, pal: ids, bounce: !!A.bounce, frost: col === 'frost', smoke: col === 'smoke', face: !!A.face, pair: A.pair && i === 0 });
    }
  },
  // a hole where the spade goes in (only what it digs: earth, sand, snow, stone for picks); a mould leaves a shape of sand
  dig(A, hit) {
    const w = Art.w, B = Build; if (!hit || hit.x == null || hit.art || hit.npc || hit.crt) return;
    if (A.pan) return this.pan(hit);
    const id0 = w.get(hit.x, hit.y, hit.z); if (!id0) return; const m0 = w.pm[id0];
    if (A.mold) return this.mold(A, hit, m0);
    const soft = A.soft || 'g', ok = m => m === MAT.sand || (soft !== 's' && (m === MAT.dirt || m === MAT.grass || m === MAT.leaves || m === MAT.petal)) || (soft === 'h' && (m === MAT.stone || m === MAT.concrete)) || (soft === 'n' && m === MAT.plain && this.snowy(w, id0));
    if (!ok(m0) && !(soft === 'n' && this.snowy(w, id0))) { if (now() - (this.errT || 0) > 1500) { this.errT = now(); Sfx.play('err'); toast(soft === 's' ? tr('🏖️ Это копает только песок', '🏖️ This digs only sand') : soft === 'n' ? tr('❄️ Это для снега и льда', '❄️ This is for snow and ice') : tr('🪨 Слишком твёрдо', '🪨 Too hard'), 1400); } return; }
    if (A.slow && (this.slowN = (this.slowN || 0) + 1) % A.slow) { Sfx.play('step', [hit.x, hit.y, hit.z]); return; }
    const r = A.rad || 0, d = A.d || 1, cells = [];
    for (let dy = 0; dy < d; dy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dz * dz > r * r + r) continue; const x = hit.x + dx, y = hit.y - dy, z = hit.z + dz, id = w.get(x, y, z); if (!id || !w.inb(x, y, z)) continue;
      const m = w.pm[id]; if (!ok(m)) continue; cells.push([x, y, z, 0]);
    }
    if (!cells.length) return;
    const mode = B.mode; B.mode = 'del'; try { B.setBlocks(cells); } finally { B.mode = mode; }
    for (let i = 0; i < 6; i++) { const c = cells[i % cells.length]; Crash.dust(c[0], c[1] + .6, c[2], id0, (this.rnd(5) - .5) * 5, 5 + this.rnd(6) * 4, (this.rnd(7) - .5) * 5, .6, .3 + this.rnd(8) * .3); }
    Art.dugAt(hit.x + .5, hit.y - d + 1, hit.z + .5, A);
  },
  snowy(w, id) { const r = w.pr[id], g = w.pg[id], b = w.pb[id]; return r > 220 && g > 225 && b > 230; },
  // a sand shape: a mould pressed into the sand, upside down: the shape stands on the sand around the aimed cell
  mold(A, hit, m0) {
    const w = Art.w; if (m0 !== MAT.sand) { if (now() - (this.errT || 0) > 1500) { this.errT = now(); Sfx.play('err'); toast(tr('🏖️ Формочки любят песок', '🏖️ Moulds like sand'), 1400); } return; }
    const S = ART_MOLDS[A.mold] || ART_MOLDS.pie, sid = w.bid(MAT.sand, '#e2cf96'), y0 = hit.y + 1, cells = [];
    for (let z = 0; z < 5; z++) for (let x = 0; x < 5; x++) { const c = S[z][x]; if (c === '.') continue; const X = hit.x + x - 2, Z = hit.z + z - 2; if (!w.get(X, y0, Z) && !Walk.overlaps(X, y0, Z, 1, 1, 1)) cells.push([X, y0, Z, sid]); if (c === 'X' && !w.get(X, y0 + 1, Z) && !Walk.overlaps(X, y0 + 1, Z, 1, 1, 1)) cells.push([X, y0 + 1, Z, sid]); }
    if (!cells.length) return;
    const mode = Build.mode; Build.mode = 'add'; try { Build.setBlocks(cells); } finally { Build.mode = mode; }
  },
  // the gold pan: river or sea sand under water gives a nugget now and then
  pan(hit) {
    const w = Art.w, id = w.get(hit.x, hit.y, hit.z), wet = id && w.pm[id] === MAT.water || Walk.wet;
    if (!wet) { if (now() - (this.errT || 0) > 1500) { this.errT = now(); toast(tr('🥇 Промывают в реке: наведи на воду', '🥇 Pan in a river: aim at the water'), 1600); } return; }
    Splash.at(hit.x + .5, hit.y + 1, hit.z + .5, .25);
    if (this.rnd(9) < .12) { Art.add(this.rnd(10) < .8 ? 'nugget' : 'coin'); Sfx.play('bell', Walk.p); toast(tr('✨ В лотке блестит золото!', '✨ Gold glitters in the pan!'), 2000); }
  },
};
const ART_MOLDS = { castle: ['X.X.X', 'XXXXX', 'XXXXX', 'XXXXX', 'X.X.X'], star: ['..X..', '.XXX.', 'XXXXX', '.XXX.', '.X.X.'], fish: ['.XX..', 'XXXX.', 'XXXXX', 'XXXX.', '.XX.X'], shell: ['.XXX.', 'XXXXX', 'XXXXX', '.XXX.', '..X..'], pie: ['.XXX.', 'XXXXX', 'XXXXX', 'XXXXX', '.XXX.'] };

// ---------- looking through: one post pass over the finished picture ----------
// Spyglasses and binoculars narrow the camera (Art.zoom in Walk.draw) and this pass puts their frame round the view; kaleidoscopes fold
// the picture into mirrored wedges, fly-eye glasses repeat it in facets, the night vision and the thermal camera remap brightness to their
// palettes, the prism and the 3D glasses split the
// colours, the door viewer bulges it, the upside-down glasses turn it over. The stars in the sky stay points at any zoom and the planets
// show their discs only through a telescope (20_gl.js, FS_SKY). Nothing runs while nothing is looked through.
const FS_OPT = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec2 uRes; uniform vec4 uO; uniform float uGrid, uNight;
out vec4 o;
vec3 at(vec2 s){ return texture(uTex, clamp(s, vec2(.001), vec2(.999))).rgb; }
float hh(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
void main(){
  vec2 uv = gl_FragCoord.xy/uRes, A = vec2(uRes.x/uRes.y, 1.), q = (uv - .5)*A, s = uv;
  int fr = int(uO.x + .5), fx = int(uO.y + .5); float t = uO.w;
  if (fx == 6) s = vec2(1. - s.x, 1. - s.y);
  if (fx == 10) { float r = length(q); s = .5 + q/A*(.55 + .9*r*r); }
  if (fr == 4) { float n = uO.z, w = 6.2831853/n, a = atan(q.y, q.x) + (fx == 9 ? t*.15 : 0.), r = length(q); a = mod(a, w); if (a > w*.5) a = w - a; s = .5 + vec2(cos(a + .4), sin(a + .4))*r/A*.9; }
  if (fx == 7) { vec2 g = q*8.; float row = floor(g.y); g.x += mod(row, 2.)*.5; vec2 c = fract(g) - .5; s = .5 + c/A*1.6 + (floor(g) - vec2(mod(row, 2.)*.5, 0.))/8./A*.25; if (length(c) > .5) { o = vec4(.02, .03, .02, 1.); return; } }
  vec3 c = at(s);
  if (fx == 5) { c = vec3(at(s + vec2(.012, .002)).r, at(s).g, at(s - vec2(.012, .002)).b); c += .12*vec3(sin(q.x*40.), sin(q.x*40. + 2.1), sin(q.x*40. + 4.2))*step(.3, abs(q.x)); }
  if (fx == 4) c = vec3(at(s + vec2(.007, 0.)).r, at(s - vec2(.007, 0.)).gb);
  float L = dot(c, vec3(.3, .59, .11));
  if (fx == 1) { float b = clamp(L*(2.5 + 5.*uNight) + .04, 0., 1.); c = vec3(.15, 1., .3)*b + (hh(gl_FragCoord.xy + t*60.) - .5)*.12; c *= .82 + .18*sin(gl_FragCoord.y*1.6); }
  else if (fx == 2) { float h = clamp(pow(L, 1.6)*1.4, 0., 1.); c = h < .25 ? mix(vec3(.02, .0, .12), vec3(.25, .05, .5), h*4.) : h < .5 ? mix(vec3(.25, .05, .5), vec3(.85, .1, .25), h*4. - 1.) : h < .75 ? mix(vec3(.85, .1, .25), vec3(1., .65, .05), h*4. - 2.) : mix(vec3(1., .65, .05), vec3(1., 1., .85), h*4. - 3.); }
  else if (fx == 3) c = clamp(c*vec3(1.12, .84, .94) + vec3(.13, .02, .07), 0., 1.);
  else if (fx == 8) c = vec3(L*1.07 + .05, L*.94 + .03, L*.74)*(1. - .35*dot(q, q));
  else if (fx == 9) { float a = t*.6; mat3 m = mat3(.299, .587, .114, .299, .587, .114, .299, .587, .114); c = mix(c, c.gbr, .5 + .5*sin(a)); }
  float m = 1.;
  if (fr == 1 || fr == 4) m = step(length(q), .47);
  else if (fr == 2) m = max(step(length(q - vec2(.27, 0.)), .36), step(length(q + vec2(.27, 0.)), .36));
  else if (fr == 3) { vec2 e = abs(q) - vec2(.62, .4); m = step(length(max(e, 0.)), .04); }
  if (uGrid > .5 && m > 0.) { vec2 g = abs(q); if (g.x < .0016 || g.y < .0016) c = mix(c, vec3(.05), .8); if (g.y < .012 && fract(q.x*20. + .5) < .06) c = mix(c, vec3(.05), .8); }
  if (fr > 0 && fr != 3) c *= 1. - .35*smoothstep(.3, .47, length(q));
  o = vec4(c*m, 1.);
}`;
const Optic = {
  P: null, A: null, on: false,
  set(A) { this.A = A; this.on = !!A && (ART_FR[A.f || 'c'] > 0 || !!ART_FX[A.fx]); },
  // the finished picture of this frame (rt.out) → the screen through the instrument; false when nothing is looked through
  draw(rt) {
    if (!this.on || VR.two) return false;
    const P = this.P || (this.P = compile(VS_FS, FS_OPT)), A = this.A, u = P.u, W = rt.w * rt.ck, H = rt.h * rt.ck;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rt.out); gl.uniform1i(u.uTex, 0);
    gl.uniform2f(u.uRes, W, H); gl.uniform4f(u.uO, ART_FR[A.f || 'c'] || 0, ART_FX[A.fx] || 0, A.n || 6, Render.time || 0); gl.uniform1f(u.uGrid, A.grid ? 1 : 0); gl.uniform1f(u.uNight, 1 - (Render.day || 0));
    gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
    return true;
  },
};

// ---------- the planets of the night sky: where they stand follows the world clock ----------
// Five wanderers on a band across the sky (between the arcs of the sun and the moon), each going round in its own number of days, so the
// sky of a night is the same for every player and differs from night to night. The sky shader draws them as bright stars to the eye
// and as discs (Saturn with its rings, Jupiter with bands and moons) through a telescope. [colour r, g, b, days for a turn, phase, kind]
const ART_PLANETS = [[1, .93, .75, 9, .1, 0], [1, .45, .3, 27, .5, 1], [.95, .82, .62, 61, .8, 2], [.95, .88, .62, 113, .3, 3], [.6, .85, 1, 190, .65, 4]];
const Planets = {
  u: new Float32Array(20), c: new Float32Array(20), n: 0,
  tick() {
    const E = Sky.E, N = Sky.N, N2 = Sky.N2; if (!E || !N) { this.n = 0; return; }
    const B = [N[0] + N2[0], N[1] + N2[1], N[2] + N2[2]], l = Math.hypot(B[0], B[1], B[2]); B[0] /= l; B[1] /= l; B[2] /= l;
    const days = (Life.T || 0) / 24 + (((Art.seed >>> 0) % 997) / 997) * 300; let n = 0;
    for (const P of ART_PLANETS) {
      const a = Math.PI * (.12 + .76 * ((P[4] + days / P[3]) % 1)), c = Math.cos(a), s = Math.sin(a), d = [E[0] * c + B[0] * s, E[1] * c + B[1] * s + .04 * Math.sin(P[4] * 9), E[2] * c + B[2] * s], dl = Math.hypot(d[0], d[1], d[2]);
      this.u[n * 4] = d[0] / dl; this.u[n * 4 + 1] = d[1] / dl; this.u[n * 4 + 2] = d[2] / dl; this.u[n * 4 + 3] = P[5];
      this.c[n * 4] = P[0]; this.c[n * 4 + 1] = P[1]; this.c[n * 4 + 2] = P[2]; this.c[n * 4 + 3] = 1; n++;
    }
    this.n = n;
  },
};

// ---------- the panels: the backpack, a chest, a treasure map ----------
const ArtUI = {
  el: null, chest: null, mode: 'hand',
  thumb(s) { const it = Art.it(s); if (!it) return ''; let t = Art.thumbs.get(it.id); if (!t) { try { t = Thumb.render(it, null, 56); } catch (e) { t = ''; } Art.thumbs.set(it.id, t); } return t; },
  cell(s, n, act) { const it = Art.it(s); if (!it) return ''; const t = this.thumb(s); return `<button class="it ab" data-act="${act}" data-s="${esc(s)}">${t ? `<img src="${t}" alt="">` : `<i>${it.emoji}</i>`}${n > 1 ? `<mark>${n}</mark>` : ''}<span>${esc(it.name)}</span></button>`; },
  isOpen() { return !!this.el && !this.el.classList.contains('hidden'); },
  toggle() { if (this.isOpen() && !this.chest) this.close(); else { this.chest = null; this.render(); } },
  open(u) { this.chest = u; this.render(); Sfx.play('door', u); },
  close() { if (this.el) this.el.classList.add('hidden'); this.chest = null; },
  refresh() { if (this.isOpen()) this.render(); },
  render() {
    const hud = Walk.hud; if (!hud) return;
    if (!this.el) { this.el = el('<div id="bagp" class="px hidden"></div>'); hud.appendChild(this.el); }
    const u = this.chest; if (u && !Art.units.has(u.k)) this.chest = null;
    const bag = Art.bag.map(e => this.cell(e[0], e[1], this.chest ? 'art-in' : this.mode === 'put' ? 'art-drop' : 'art-hold')).join('');
    let h = `<div class="hd"><b>🎒 ${tr('Рюкзак', 'Backpack')} · ${Art.bag.reduce((a, e) => a + e[1], 0)}</b>${this.chest ? '' : `<button class="btn sm${this.mode === 'put' ? ' on' : ''}" data-act="art-mode">⬇️</button>`}<button class="btn sm red" data-act="art-x">✕</button></div>`;
    if (this.chest) { const c = Art.inside(this.chest.k); h = `<div class="hd"><b>🧰 ${tr('Сундук', 'Wooden chest')} · ${c.length}</b><button class="btn sm" data-act="art-all">⏬</button><button class="btn sm" data-act="art-take">🎒</button><button class="btn sm red" data-act="art-x">✕</button></div><div class="grid3 ag">${c.map((s, i) => this.cell(s, 1, 'art-out').replace('data-s=', `data-i="${i}" data-s=`)).join('') || `<p class="mt">${tr('Пусто', 'Empty')}</p>`}</div>` + h.replace('<div class="hd">', '<div class="hd hd2">'); }
    h += `<div class="grid3 ag">${bag || `<p class="mt">${tr('Пусто. Вещи лежат в домах, на лавочках, на остановках и просто на земле: тапни по вещи, чтобы взять', 'Empty. Things lie in homes, on benches, at bus stops and on the ground: tap one to take it')}</p>`}</div>`;
    if (!this.chest && this.mode !== 'put') h += `<p class="mt">${tr('Тап по вещи: взять в руку · ⬇️ положить на землю', 'Tap a thing to hold it · ⬇️ to put it down')}</p>`;
    this.el.innerHTML = h; this.el.classList.remove('hidden');
  },
  act(a, b) {
    const s = b && b.dataset ? b.dataset.s : '';
    switch (a) {
      case 'art-x': this.close(); break;
      case 'art-mode': this.mode = this.mode === 'put' ? 'hand' : 'put'; this.render(); break;
      case 'art-hold': this.close(); Art.hold(s); break;
      case 'art-drop': Art.put(s); this.render(); break;
      case 'art-in': { const u = this.chest; if (!u || !Art.sub(s)) break; const c = Art.inside(u.k); c.push(s); Art.setBox(u.k, c, true); Sfx.play('place', u); this.render(); break; }
      case 'art-out': { const u = this.chest; if (!u) break; const c = Art.inside(u.k), i = +b.dataset.i; if (c[i] !== s) break; c.splice(i, 1); Art.setBox(u.k, c, true); Art.add(s); Sfx.play('ok', u); this.render(); break; }
      case 'art-all': { const u = this.chest; if (!u) break; const c = Art.inside(u.k); for (const x of c) Art.add(x); Art.setBox(u.k, [], true); Sfx.play('ok', u); this.render(); break; }
      case 'art-take': { const u = this.chest; this.close(); if (u) Art.take(u); break; }
      case 'art-mapx': this.close(); break;
    }
  },
  // a treasure map: the land around the cache seen from above with an X, and where it is from here
  map(s) {
    const k = String(s).split('@')[1] || '', q = k.split(',').map(Number), c = q.length === 2 && q.every(Number.isFinite) ? Art.cache(q[0], q[1]) : null, p = Walk.p;
    const hud = Walk.hud; if (!this.el) { this.el = el('<div id="bagp" class="px hidden"></div>'); hud.appendChild(this.el); }
    if (!c || Art.dug.has(c.k)) { toast(tr('🗺️ Этот клад уже выкопан', '🗺️ This treasure was dug up already'), 2000); return; }
    const dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) * .2, a = Math.atan2(dx, dz), rel = _wrap(a - p.yaw), arrow = ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'][((Math.round(-rel / (Math.PI / 4)) % 8) + 8) % 8];
    this.chest = null; this.el.innerHTML = `<div class="hd"><b>🗺️ ${tr('Карта сокровищ', 'Treasure map')}</b><button class="btn sm red" data-act="art-mapx">✕</button></div><canvas class="tmap" width="160" height="160"></canvas><p class="mt">${arrow} ${tr('Клад в {0} м отсюда. Копай там, где крест', 'The treasure is {0} m from here. Dig where the cross is', Math.round(d))}</p>`;
    this.el.classList.remove('hidden'); this.drawMap($('canvas', this.el), c);
  },
  // the paper: the land of the cache from the colours of the far map (sea, sand, grass, forest), the player's arrow and the cross
  drawMap(cv, c) {
    const g = cv.getContext('2d'), w = Art.w, T = w.T, S = 160, span = 360, p = Walk.p;
    g.fillStyle = '#e8d8a8'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) {
      const x = c.x + (i / 40 - .5) * span, z = c.z + (j / 40 - .5) * span, h = T.at(x, z), sea = h < (typeof WL0 !== 'undefined' ? WL0 : 0);
      g.fillStyle = sea ? '#9cc4c8' : h < (WL0 || 0) + 3 ? '#e2cf96' : hash2(Math.floor(x / 8), Math.floor(z / 8), 5) < .3 ? '#8aa66a' : '#c8c08a'; g.fillRect(i * 4, j * 4, 4, 4);
    }
    g.strokeStyle = '#8a6a2a'; g.lineWidth = 3; g.strokeRect(2, 2, S - 4, S - 4);
    g.strokeStyle = '#c8281e'; g.lineWidth = 4; g.beginPath(); g.moveTo(S / 2 - 9, S / 2 - 9); g.lineTo(S / 2 + 9, S / 2 + 9); g.moveTo(S / 2 + 9, S / 2 - 9); g.lineTo(S / 2 - 9, S / 2 + 9); g.stroke();
    const px = S / 2 + (p.x - c.x) / span * S, pz = S / 2 + (p.z - c.z) / span * S;
    g.fillStyle = '#2a2a30'; if (px > 4 && px < S - 4 && pz > 4 && pz < S - 4) { g.beginPath(); g.arc(px, pz, 4, 0, TAU); g.fill(); } else { const a = Math.atan2(pz - S / 2, px - S / 2), r = S / 2 - 8; g.beginPath(); g.arc(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, 4, 0, TAU); g.fill(); }
  },
};

// only what differs from the seed is stored: emptied nests, things put down (with what a chest holds), changed chests, treasures dug up
Ent.reg('art', { v: 1, q: { x: 8, y: 8, z: 8, yaw: 40 },
  save() {
    const out = [];
    for (const k of Art.gone) out.push({ t: 'g', k });
    for (const d of Art.drops.values()) out.push({ t: 'd', k: d.k, s: d.s, x: d.x, y: d.y, z: d.z, yaw: _ang(d.yaw), c: d.c ? d.c.join(',') : '' });
    for (const [k, c] of Art.box) out.push({ t: 'b', k, c: c.join(',') });
    for (const k of Art.dug) out.push({ t: 'q', k });
    return out;
  },
  load(rows) {
    for (const r of rows) {
      if (r.t === 'g') Art.gone.add(r.k); else if (r.t === 'q') Art.dug.add(r.k); else if (r.t === 'b') Art.box.set(r.k, Art.list(r.c));
      else if (r.t === 'd' && r.s) Art.drops.set(r.k, { k: r.k, s: r.s, x: r.x, y: r.y, z: r.z, yaw: r.yaw, c: Art.A(r.s) && Art.A(r.s).m === 'chest' ? Art.list(r.c) : null });
    }
  },
});
