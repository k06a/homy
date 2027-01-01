// ---------- town life: street food, street performers, fairs and holidays ----------
// The ice-cream van lives in 79_icevan.js, the travelling circus in 79_circus.js (its caravan in 79_caravan.js), fairs, holidays and
// fireworks in 79_fair.js, the post in 79_post.js; this file holds what they share.
// Like the residents (77_folk.js) nothing here is stored or stepped: every part is a small pure function of the world seed, the
// settlement and the day, so every device sees the same carts, the same acts and the same holidays, and a reload changes nothing:
//   1. the pitches (Fest.site): where a town has room for a cart or for an act. They are taken from the walking grid of the town
//      (Folk.nav) when it is built, so the carts are walls for the walkers from the very first route on every device;
//   2. the day (Fest.carts, Fest.acts): which cart sells what (the food of the town's culture, FEST_FOOD), on which days and hours; which
//      act performs where and when (FEST_ACT);
//   3. the people: the residents want street food, a show, the ice-cream van… like any other wish of their day (the rows 'snack', 'show',
//      'van', 'fair', 'circus' and 'fw' at the end of FOLK_DO). Fest.spot tells the arbiter of the day where and when: a queue in front
//      of a cart, a ring of watchers round an act, the kerb by the van — so the crowd comes from the plans of the people themselves;
//   4. the moment (Fest.tick, near the player only): the carts and their vendors, the performers with their hats, balls and music, the
//      clapping at the end of an act, the labels over the carts. The bodies are made like the builders of 79_fix.js and drawn by Town.draw.
// FEST_FOOD: the street food of the world. [emoji, name, canopy, stripe, food colour, cultures (36_cult.js ids) that love it most, families
// (ST_STYLES) that like it, the hours it is sold]
const FEST_FOOD = {
  hotdog: ['🌭', tr('Хот-доги', 'Hot dogs'), '#e43b44', '#feae34', '#c8783a', 'brownstone,loft,mill,deco,downtown,frontier', 'brick,modern', [10, 20]],
  pretzel: ['🥨', tr('Брецели', 'Pretzels'), '#3a5fa8', '#f4f1ea', '#a8642a', 'fachwerk,alpine,hanse,baroque', 'euro', [8, 18]],
  crepe: ['🥞', tr('Блинчики', 'Crêpes'), '#3a5fa8', '#f4f1ea', '#e8c46a', 'paris,provence,dutch', '', [10, 20]],
  waffle: ['🧇', tr('Вафли', 'Waffles'), '#e43b44', '#f4f1ea', '#d9a35b', 'dutch,hanse,baroque', '', [10, 19]],
  chips: ['🐟', tr('Рыба с картошкой', 'Fish and chips'), '#1f3a8a', '#f4f1ea', '#e8c46a', 'georgian,cotswold,croft,hanse', '', [11, 20]],
  churros: ['🍩', tr('Чуррос', 'Churros'), '#f77622', '#fee761', '#c8783a', 'andalus,lusitan,latin', '', [9, 20]],
  gelato: ['🍨', tr('Джелато', 'Gelato'), '#63c74d', '#f4f1ea', '#f7a8c8', 'tuscan,adriatic,cycladic', 'medit', [11, 20.5]],
  pizza: ['🍕', tr('Пицца кусочками', 'Pizza slices'), '#3e8948', '#e43b44', '#f2c14e', 'tuscan,brownstone', '', [11, 20.5]],
  gyros: ['🥙', tr('Гирос', 'Gyros'), '#2f6fb0', '#f4f1ea', '#c8783a', 'cycladic,adriatic,lusitan', 'medit', [11, 20.5]],
  kebab: ['🥙', tr('Шаурма', 'Kebab wraps'), '#b8443c', '#f2c14e', '#a8642a', 'medina,persian,yemen', 'adobe', [10, 20.5]],
  falafel: ['🧆', tr('Фалафель', 'Falafel'), '#3a9a8a', '#f4f1ea', '#8a6a3a', 'medina,yemen,persian', '', [10, 20]],
  chai: ['🫖', tr('Чай и самоса', 'Chai and samosas'), '#f77622', '#e43b44', '#e8c46a', 'rajput,persian', '', [7.5, 19]],
  tacos: ['🌮', tr('Тако', 'Tacos'), '#e43b44', '#63c74d', '#f2c14e', 'pueblo,latin', '', [11, 20.5]],
  elote: ['🌽', tr('Кукуруза в початках', 'Corn on the cob'), '#feae34', '#3e8948', '#fee761', 'pueblo,latin,farm,frontier', 'rustic', [11, 19]],
  ramen: ['🍜', tr('Рамен', 'Ramen'), '#b8372c', '#1b1b1f', '#f2e4c8', 'machiya,kowloon', 'asian', [11, 20.5]],
  takoyaki: ['🐙', tr('Такояки', 'Takoyaki'), '#1f3a8a', '#f4f1ea', '#a8642a', 'machiya,hanok', '', [12, 20.5]],
  dumpling: ['🥟', tr('Пельмени на пару', 'Steamed dumplings'), '#e43b44', '#feae34', '#f4f1ea', 'chinese,huizhou,kowloon', 'asian', [7.5, 19]],
  skewer: ['🍢', tr('Шашлычки', 'Skewers'), '#3a5fa8', '#e43b44', '#c8783a', 'hanok,siam,chinese', '', [12, 20.5]],
  pirozhki: ['🥟', tr('Пирожки', 'Pirozhki'), '#e43b44', '#f4f1ea', '#d9a35b', 'slavic,panel', '', [8, 18]],
  blini: ['🥞', tr('Блины', 'Blini'), '#3a5fa8', '#e43b44', '#e8c46a', 'slavic,panel,svea', '', [9, 19]],
  sausage: ['🌭', tr('Горячие сосиски', 'Hot sausages'), '#3a5fa8', '#fee761', '#a8642a', 'svea,fjord,iceland,nordmod', 'nordic', [10, 20]],
  bun: ['🥐', tr('Булочки с корицей', 'Cinnamon buns'), '#63c74d', '#f4f1ea', '#d9a35b', 'svea,nordmod,fjord', '', [7.5, 17]],
  chestnut: ['🌰', tr('Жареные каштаны', 'Roast chestnuts'), '#2a2a30', '#e43b44', '#6a4a30', 'baroque,paris,alpine,brutal', '', [12, 20]],
  coconut: ['🥥', tr('Кокосы', 'Coconuts'), '#63c74d', '#feae34', '#8a5a36', 'pacific,antilles,colonial,stilts,kraal', 'tropic', [9, 18]],
  grill: ['🍗', tr('Курица на гриле', 'Grilled chicken'), '#3e8948', '#fee761', '#a8642a', 'antilles,kraal,colonial', '', [11, 20]],
  lemon: ['🍋', tr('Лимонад', 'Lemonade'), '#fee761', '#f4f1ea', '#feae34', '', '*', [10, 19]],
  popcorn: ['🍿', tr('Попкорн', 'Popcorn'), '#e43b44', '#f4f1ea', '#fff2c8', '', '*', [11, 20.5]],
  coffee: ['☕', tr('Кофе с собой', 'Coffee to go'), '#3a2a22', '#f2e4c8', '#6a4a30', '', '*', [7.2, 16]],
};
// the acts of the street: [emoji, who, the hat of the look (PPL.hat), clothes [top, legs, hat], what the hands do (posed() arms), skin]
const FEST_ACT = {
  mime: ['🎭', tr('Мим', 'Mime'), 3, ['#f4f4f0', '#1b1b1f', '#1b1b1f'], 12, '#f4f2ee'],
  juggle: ['🤹', tr('Жонглёр', 'Juggler'), 1, ['#e43b44', '#3a5fa8', '#feae34'], 11],
  music: ['🎻', tr('Уличный музыкант', 'Street musician'), 2, ['#6a4a30', '#2a2a30', '#3a3a40'], 13],
  statue: ['🗿', tr('Живая статуя', 'Living statue'), 2, ['#c9a64a', '#c9a64a', '#c9a64a'], 15, '#c9a64a'],
  bubble: ['🫧', tr('Мастер мыльных пузырей', 'Bubble artist'), 6, ['#3fa7f5', '#f4f1ea', '#f77bba'], 3],
};
// the instrument of a street musician by the culture of the town: [item, voice of 78_jam.js, how it is held, the first note]
const FEST_INST = { accordion: ['accordion', 'reed', 'chest', 55], violin: ['violin', 'bow', 'chin', 67], guitar: ['prop_guitar', 'pluck', 'lap', 52] };
const FEST_INST_CU = { slavic: 'accordion', panel: 'accordion', paris: 'accordion', provence: 'accordion', baroque: 'violin', fachwerk: 'violin', alpine: 'accordion', hanse: 'violin', georgian: 'violin', huizhou: 'violin', chinese: 'violin' };
// tunes of the street: scale steps (78_jam.js: a digit, '-' makes it longer) in a major key
const FEST_TUNES = ['0122-3210-1234-4---4321-2345-5---', '4-3-2-1-0-1-2---2-3-4-5-4-2---', '0-0-4-4-5-5-4---3-3-2-2-1-1-0---', '2-4-5-6-5-4-2-0-1-2-1-0-1---'];
const FEST = { R: 220, cartGap: 34, sound: 34, tag: 26, clap: 9, drop: 120 };
const FEST_AT = { cart: 1, show: 1, van: 1, fair: 1, circus: 1, fw: 1, pbox: 1, parcel: 1 };

// the wishes of the residents (77_folk.js): rows added after all the others (the dice of a row follow from its place in FOLK_DO, 79_bldg.js adds
// its rows before these); the place and its hours come from Fest.spot
(() => {
  const A = (id, e, n, o) => FOLK_DO[id] = Object.assign({ id, e, n, who: 'ako', per: 3, h: [9, 19], d: [.3, .5], pri: 3 }, o);
  A('snack', '🌭', tr('берёт уличную еду', 'is getting street food'), { at: 'cart', per: 3, h: [8, 20], d: [.12, .25], we: 1.8, kid: 1.4, t: 'go' });
  A('show', '🎭', tr('смотрит уличное представление', 'is watching a street show'), { at: 'show', per: 3, h: [10, 20.2], d: [.3, .6], we: 2, kid: 2, t: 'soc' });
})();

const Fest = {
  units: [], s: null, P: null, D: -1, k: new Map(), bubT: 0, noteT: 0, tagBox: null,
  reset() { this.units = []; this.s = this.P = null; this.k = new Map(); this.D = -1; if (this.tagBox) this.tagBox.textContent = ''; if (typeof IceVan !== 'undefined') IceVan.reset(); if (typeof Circus !== 'undefined') Circus.reset(); if (typeof Fair !== 'undefined') Fair.reset(); if (typeof Post !== 'undefined') Post.reset(); },
  // ---- 1. the pitches: called by Folk.nav as soon as the walking grid of a town is made (the carts stand there from the first route on) ----
  // (a generator: the pitches of a city took 60 to 100 ms in one frame of the people, tools/townstart.test.mjs; P.fs is set when all of it is there)
  *onNavG(P, nv) {
    if (P.fs || !P.s) return; const s = P.s, W = nv.W, c = nv.c, S = P.S, m = P.m, R = RNG((s.seed ^ 0xfe57a1) >>> 0);
    // the open ground: squares, sidewalks, paths and lawns a walker may cross (not a road, not a yard)
    // A village has no walks: its paths are its streets (Settle.way), so its feast stands beside them, on the bare level ground (code 0, dearer to
    // walk on). On the paths it stood in the middle of the crossing of every village, and the traffic took the carts for walls
    const vil = s.kind === 0, OK = 1 << SM.PLAZA | 1 << SM.WALK | 1 << SM.PATH | 1 << SM.PARK | (vil ? 1 : 0), open = new Uint8Array(W * W), T = P.L && P.L.T;
    for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { const q = z * W + x; if (!c[q] || c[q] > (vil ? 24 : 13)) continue; const v = m[Math.min(S - 1, 2 * z) * S + Math.min(S - 1, 2 * x)]; if (OK >> v & 1) open[q] = 1; }
    if (vil) for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { const q = z * W + x; if (open[q] && (Settle.way(P, true, 2 * x + P.ox, 2 * z + P.oz) || Settle.way(P, true, 2 * x + 1 + P.ox, 2 * z + 1 + P.oz))) open[q] = 0; }
    // a road of the land or the link road through the place, which the plan does not draw; bare ground that is not on the level of the place
    const off = (x, z) => {
      for (const [a, b] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) if (Settle.way(P, vil, Math.floor(x) + a, Math.floor(z) + b)) return true;
      if (!T || !T.at) return false; const q = T.q; T.q = 0; let bad = false;
      for (const [a, b] of [[0, 0], [-4, -4], [4, -4], [-4, 4], [4, 4]]) { const h = T.at(x + a, z + b); if (T.rd && T.rd !== 5 || T.lk || vil && Math.abs(h - s.y) > .5) { bad = true; break; } }
      T.q = q; return bad;
    };
    // nothing that stands there may be in the way, walkable or not: the steps and porches of a house, its eaves and arcades, a sandpit, a kiosk, a tree
    const busy = (x0, z0, x1, z1) => { for (let z = Math.max(0, (z0 - P.oz) >> 1); z <= Math.min(W - 1, (z1 - P.oz) >> 1); z++) for (let x = Math.max(0, (x0 - P.ox) >> 1); x <= Math.min(W - 1, (x1 - P.ox) >> 1); x++) open[z * W + x] = 0; };
    for (const b of P.boxes) if (b[1] < 40) busy(b[0], b[2], b[3], b[5]);
    for (const b of P.bld) for (const v of b.vols) if (v.y0 < 40) busy(v.x0, v.z0, v.x1, v.z1);
    for (const t of P.trees) { const r = Math.max(2, Math.round(t.H * .3)); busy(t.x - r, t.z - r, t.x + r, t.z + r); }   // under its crown nobody sees a show from above, and the cart's canopy would sit in the leaves
    // room: how many nodes of open ground there are around a node in every direction (a chamfer distance in nodes)
    yield 'ways'; const D = Settle.room(open, W); yield 'ways';
    // the heart of the town: its main square (38_plaza.js), or the middle
    const fl = P.flocks && P.flocks.find(q => q.sq), lp = P.loops && P.loops.find(l => l.sq), cx = fl ? fl.x : s.x, cz = fl ? fl.z : s.z, cr = fl ? fl.r + 6 : 24;
    const X = q => (q % W) * 2 + 1 + P.ox, Z = q => ((q / W) | 0) * 2 + 1 + P.oz;
    // which way a pitch looks: towards the square, else where the open ground is widest
    const face = q => {
      const x = X(q), z = Z(q); if (Math.hypot(x - cx, z - cz) < cr + 70) return Math.atan2(cx - x, cz - z);
      let b = 0, bv = -1;
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU, k = Math.round((x + Math.sin(a) * 8 - P.ox) / 2 - .5) + Math.round((z + Math.cos(a) * 8 - P.oz) / 2 - .5) * W;
        const v = k >= 0 && k < D.length ? D[k] + hash2(q, i, 3) * .3 : 0; if (v > bv) { bv = v; b = a; }
      }
      return b;
    };
    const taken = [], far = (x, z, r) => taken.every(t => Math.hypot(t[0] - x, t[1] - z) > r + t[2]);
    const take = (q, r) => { taken.push([X(q), Z(q), r]); };
    const best = function* (score, need, n, gap, st) {   // (st: how far from the stalls of the fair)
      const L = []; for (let q = 0; q < D.length; q++) { if (D[q] < need || !(OK >> (m[(Z(q) - P.oz) * S + X(q) - P.ox] | 0) & 1)) continue; const v = score(X(q), Z(q), vil ? Math.min(D[q], 5) : D[q]); if (v > -1e8) L.push([v + hash2(q, s.seed & 0xffff, 5) * 2, q]); }
      yield 'ways'; L.sort((a, b) => b[0] - a[0]); yield 'ways'; const out = []; for (const [, q] of L) { if (out.length >= n) break; if (!far(X(q), Z(q), gap) || fs.fair.some(k => Math.hypot(k.x - X(q), k.z - Z(q)) < st) || off(X(q), Z(q))) continue; out.push(q); take(q, gap / 2); } return out;
    };
    const fs = { cx, cz, cr, carts: [], acts: [], fair: [] };
    // the stalls of a fair: a ring round the heart of the square
    // (79_fair.js) each where a whole stall (11 × 6 cells) stands on open ground with room in front for its customers, its back to a wall
    // or an edge where it can; nearest the heart of the square first, never on a cart, an act or another stall and its customers
    // (max: how many the square holds after this call)
    const fairs = function* (max) {
      const on = (x, z) => { const i = Math.floor((x - P.ox) / 2), j = Math.floor((z - P.oz) / 2); if (!(i >= 0 && j >= 0 && i < W && j < W && open[j * W + i] === 1)) return false; const ci = Math.floor(x - P.ox), cj = Math.floor(z - P.oz); return ci >= 0 && cj >= 0 && ci < S && cj < S && (OK >> m[cj * S + ci] & 1) === 1; };
      const frame = (yaw) => [Math.cos(yaw), -Math.sin(yaw), Math.sin(yaw), Math.cos(yaw)];
      let fr = 8;   // how deep the room in front of a stall is (the customers)
      const fits = (x, z, yaw) => { const [sx, sz, fx, fz] = frame(yaw); for (let u = -6; u <= 6; u += .5) for (let w = -3.5; w <= fr; w += w < 3.5 ? .5 : 2) { if (w > 3.5 && Math.abs(u) > 5) continue; if (!on(x + sx * u + fx * w, z + sz * u + fz * w)) return false; } return true; };   // (the body every half cell: a one-cell hole between samples put a stall over the grass)
      const back = (x, z, yaw) => { const [sx, sz, fx, fz] = frame(yaw); let n = 0; for (let u = -4; u <= 4; u += 4) if (!on(x + sx * u - fx * 5.5, z + sz * u - fz * 5.5)) n++; return n; };
      const inR = (k, x, z, du, dw) => { const [sx, sz, fx, fz] = frame(k.yaw), a = (x - k.x) * sx + (z - k.z) * sz, b = (x - k.x) * fx + (z - k.z) * fz; return Math.abs(a) < du && Math.abs(b) < dw; };
      const clash = (x, z, yaw) => {
        const [sx, sz, fx, fz] = frame(yaw);
        for (const k of fs.fair) {
          if (Math.hypot(k.x - x, k.z - z) > 30) continue;
          for (let u = -6; u <= 6; u += 2) for (let w = -3.5; w <= 8; w += 2) if (inR(k, x + sx * u + fx * w, z + sz * u + fz * w, 6.5, 4)) return true;
          const [kx, kz, gx, gz] = frame(k.yaw);
          for (let u = -6; u <= 6; u += 2) for (let w = -3.5; w <= 8; w += 2) if (inR({ x, z, yaw }, k.x + kx * u + gx * w, k.z + kz * u + gz * w, 6.5, 4)) return true;
        }
        return false;
      };
      // the square and the streets round it first; a town with no room there holds its fair where there is room (a park, a wide walk)
      for (const [i, [rr, f0]] of [[cr + 70, 8], [s.R, 8], [s.R, 6]].entries()) {
        if (i && fs.fair.length >= 3) break; fr = f0;
        const C = []; let nq = 0;
        for (let q = 0; q < D.length; q++) {
          if (D[q] < 2) continue; if (!(++nq & 255)) yield 'ways'; const x = X(q), z = Z(q), r = Math.hypot(x - cx, z - cz); if (r > rr || Math.hypot(x - s.x, z - s.z) > s.R) continue;
          const f = face(q); let yaw = null; for (let k = 0; k < 8 && yaw == null; k++) { const a = f + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 4; if (fits(x, z, a)) yaw = a; }
          if (yaw == null) continue; C.push([-r * .1 + back(x, z, yaw) * .6 + hash2(q, s.seed & 0xffff, 9) * .5, x, z, yaw]);
        }
        C.sort((a, b) => b[0] - a[0]); nq = 0;
        for (const [, x, z, yaw] of C) { if (fs.fair.length >= max) break; if (!(++nq & 63)) yield 'ways'; if (fs.fair.some(k => Math.hypot(k.x - x, k.z - z) < 12)) continue; if (fs.carts.some(k => Math.hypot(k.x - x, k.z - z) < 14) || fs.acts.some(k => Math.hypot(k.x - x, k.z - z) < 17) || clash(x, z, yaw) || off(x, z)) continue; fs.fair.push({ x, z, yaw, i: fs.fair.length }); }
      }
    };
    // what needs the most room is laid first: the three stalls a fair cannot do without, then the carts and the act, then the rest of the
    // stalls (a small square with its fountain, benches and beds holds two or three clear places of a stall's size, and the act took the
    // widest of them: a town was left with no fair at all)
    yield* fairs(3);
    // carts: on the square and round it first, then by the parks; never two within FEST.cartGap of each other
    const parks = P.parks || [], nc = [1, 3, 5][s.kind];
    const sc = (x, z, d) => { const r = Math.hypot(x - cx, z - cz); let v = r < cr * .6 ? -1e9 : (r < cr + 40 ? 4 : 0) - r * .02 + Math.min(d, 9); for (const k of parks) if (Math.abs(x - k.x) < k.w / 2 + 12 && Math.abs(z - k.z) < k.d / 2 + 12) v = Math.max(v, 2 + Math.min(d, 9) - Math.hypot(x - k.x, z - k.z) * .02); return r > s.R - 30 ? -1e9 : v; };
    // room all round (a cart is a wall for the walkers: in a passage between two houses it would close it, and the queue needs space)
    const cq = yield* best(sc, 6, nc, FEST.cartGap, 14); for (const need of [5, 4, 3]) if (!cq.length) cq.push(...yield* best(sc, need, 1, FEST.cartGap, 14));   // a crowded town: one cart where there is most room
    for (const q of cq) {
      const x = X(q), z = Z(q), yaw = face(q), i = fs.carts.length; fs.carts.push({ x, z, yaw, i, food: this.food(s, i, R) });
      // the cart is a wall for the walkers: its own 5 × 3 nodes (the customers stand in front of it, the vendor behind)
      const sx = Math.cos(yaw), sz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (let a = -5; a <= 5; a += 1) for (let b = -2.5; b <= 2.5; b += 1) { const px = x + sx * a + fx * b, pz = z + sz * a + fz * b, k = (Math.floor(pz - P.oz) >> 1) * W + (Math.floor(px - P.ox) >> 1); if (k >= 0 && k < c.length) c[k] = 0; }
    }
    // the act of the square: a roomy spot near the middle (a ring of watchers needs some 10 cells all round), keeping clear of the fountain
    const ring = lp ? Math.max(cr, 18) : 22;
    // (a town with no roomy spot by its square: a narrower one, further out — a street act needs a stage more than it needs the square)
    for (const [need, out] of [[5, 60], [4, 120], [3, 200], [2, 600]]) {
      for (const q of yield* best((x, z, d) => { const r = Math.hypot(x - cx, z - cz); return r < ring * .55 || r > ring + out ? -1e9 : -Math.abs(r - ring * .9) * .4 + Math.min(d, 9); }, need, (s.kind ? 2 : 1) - fs.acts.length, 50, 17)) fs.acts.push({ x: X(q), z: Z(q), yaw: face(q), i: fs.acts.length });
      if (fs.acts.length) break;
    }
    yield* fairs([4, 8, 12][s.kind]); yield 'ways';
    // a stall is a wall for the walkers on every day (79_fair.js: on a fair day it stands there; on other days the way round an empty
    // patch of the square is the same, so a route never runs through a stall)
    for (const k of fs.fair) { const sx = Math.cos(k.yaw), sz = -Math.sin(k.yaw), fx = Math.sin(k.yaw), fz = Math.cos(k.yaw); for (let a = -5.5; a <= 5.5; a += 1) for (let b = -3; b <= 3; b += 1) { const px = k.x + sx * a + fx * b, pz = k.z + sz * a + fz * b, q = (Math.floor(pz - P.oz) >> 1) * W + (Math.floor(px - P.ox) >> 1); if (q >= 0 && q < c.length) c[q] = 0; } }
    // post boxes (79_post.js): by the door of the post office, by the square, the bus stops and the parks, on a walk with room all round
    if (typeof Post !== 'undefined') yield* Post.pitchG(P, nv, fs, open, D, X, Z, face); P.fs = fs;
  },
  // what cart i of a town sells: the foods its culture loves are likely, its family's less, a few go everywhere
  food(s, i, R) {
    const cu = s.cu || '', fam = s.style || '', L = [];
    for (const id in FEST_FOOD) { const F = FEST_FOOD[id], w = F[5] && F[5].split(',').includes(cu) ? 6 : F[6] && F[6].split(',').includes(fam) ? 2 : F[6] === '*' ? 1 : .12; L.push([w, id]); }
    if (i) for (const c of (s._fd || [])) { const e = L.find(q => q[1] === c); if (e) e[0] *= .05; }   // a town has several kinds of food
    let t = R() * L.reduce((a, b) => a + b[0], 0), id = L[0][1]; for (const q of L) { t -= q[0]; if (t < 0) { id = q[1]; break; } }
    (s._fd || (s._fd = [])).push(id); return id;
  },
  // (not before the town has its residents and so knows its settlement: a walking grid made without the pitches would keep them out)
  site(P) { if (!P.fs && P.s && typeof Folk !== 'undefined') Folk.nav(P); return P.fs || null; },
  // ---- 2. the day ----
  // is cart k open at hour h of day D? Each has a day off of its own and its own hours around the hours of its food
  cartOpen(P, k, D, h) { const F = FEST_FOOD[k.food], wd = ((D % 7) + 7) % 7, off = (hash2(P.s.seed & 0xffff, k.i, 41) * 7) | 0; if (wd === off && off < 5) return false; const a = F[7][0] + hash2(k.i, D, 43) * .6, b = F[7][1] - hash2(k.i, D, 47) * .8; return h >= a && h <= b; },
  cartHours(P, k, D) { const F = FEST_FOOD[k.food], wd = ((D % 7) + 7) % 7, off = (hash2(P.s.seed & 0xffff, k.i, 41) * 7) | 0; if (wd === off && off < 5) return null; return [F[7][0] + hash2(k.i, D, 43) * .6, F[7][1] - hash2(k.i, D, 47) * .8]; },
  // the act at pitch a on day D: { kind, sets: [[from, to], …] } or null (nobody today). Sets are about an hour with a break, more of them at a weekend
  act(P, a, D) {
    const key = a.i + ',' + D; let r = (P.fsa || (P.fsa = new Map())).get(key); if (r !== undefined) return r;
    const R = RNG((P.s.seed ^ Math.imul(D + 977, 0x9e3779b1) ^ Math.imul(a.i + 1, 0x85ebca6b)) >>> 0), wd = ((D % 7) + 7) % 7, we = wd > 4;
    r = null;
    if (R() < (we ? .9 : .6)) {
      const ks = Object.keys(FEST_ACT), kind = ks[R.int(0, ks.length - 1)], sets = []; let h = R.range(10.2, 12.2);
      while (h < 19.6 && sets.length < (we ? 5 : 3)) { const d = R.range(.7, 1.2); sets.push([h, Math.min(20.2, h + d)]); h += d + R.range(.4, 1.4); }
      r = { kind, sets, seed: R.int(0, 1e9), inst: kind === 'music' ? FEST_INST_CU[P.s.cu] || R.pick(['guitar', 'accordion', 'violin']) : null, tune: R.int(0, FEST_TUNES.length - 1) };
    }
    if (P.fsa.size > 60) P.fsa.delete(P.fsa.keys().next().value);
    P.fsa.set(key, r); return r;
  },
  set(r, h) { if (r) for (const q of r.sets) if (h >= q[0] && h < q[1]) return q; return null; },
  // ---- 3. the residents: where a wish of FOLK_DO takes a person (null: not today). hr — the hours the place is there for,
  // fy — which way to look while there
  spot(P, ag, at, R, wd, D) {
    const fs = this.site(P); if (!fs) return null; const h = ag.hh.home;
    if (at === 'cart') {
      let b = null, bd = 1e9; for (const k of fs.carts) { const d = Math.hypot(k.x - h.x, k.z - h.z) * (.7 + .6 * hash2(k.i, ag.i, 53)); if (d < bd && d < 260) { bd = d; b = k; } }
      if (!b) return null; const hr = this.cartHours(P, b, D); if (!hr) return null;
      // in front of the counter: the queue is a row, the customers' places along it follow from who they are
      const n = ((ag.i * 7 + D) % 4 + 4) % 4, fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), sx = Math.cos(b.yaw), sz = -Math.sin(b.yaw), d = 5 + n * 2.2, o = (hash2(ag.i, D, 55) - .5) * 3;
      return { x: b.x + fx * d + sx * o, z: b.z + fz * d + sz * o, nm: FEST_FOOD[b.food][0] + ' ' + loc(FEST_FOOD[b.food][1]), hr, fy: b.yaw + Math.PI, cart: b };
    }
    if (at === 'show') {
      let b = null, bd = 1e9; for (const a of fs.acts) { const d = Math.hypot(a.x - h.x, a.z - h.z); if (d < bd && d < 300) { bd = d; b = a; } }
      const r = b && this.act(P, b, D); if (!r) return null; const ns = r.sets.length, q = r.sets[((ag.i + D) % ns + ns) % ns];   // the day number is negative before the world's first day
      // a half ring in front of the act, a few cells out; each watcher has a place of their own in it
      const u = hash2(ag.i, D, 59), ang = b.yaw + (u - .5) * 2.6, rr = 7 + hash2(ag.i, D, 61) * 3.5;
      return { x: b.x + Math.sin(ang) * rr, z: b.z + Math.cos(ang) * rr, nm: FEST_ACT[r.kind][0] + ' ' + loc(FEST_ACT[r.kind][1]), hr: [q[0] - .05, q[1] + .1], fy: ang + Math.PI, act: b };
    }
    if (at === 'van') return typeof IceVan !== 'undefined' ? IceVan.spot(P, ag, D) : null;
    if (at === 'circus') return typeof Circus !== 'undefined' ? Circus.spot(P, ag, D) : null;
    if (at === 'fair' || at === 'fw') return typeof Fair !== 'undefined' ? Fair.spot(P, ag, at, D) : null;   // 79_fair.js
    if (at === 'pbox' || at === 'parcel') return typeof Post !== 'undefined' ? Post.spot(P, ag, at, D) : null;   // 79_post.js
    return null;
  },

  // ---- 4. the moment, near the player ----
  tick(dt, p) {
    const w = Walk.w; this.units.length = 0;
    if (!w || !w.inf || !Settle.on || !Town.ready() || !lifeOn(w.opt, 'people')) { if (this.k.size) this.k = new Map(); return; }
    const s = Settle.at(w.T, p.x, p.z), near = s && Math.hypot(p.x - s.x, p.z - s.z) < s.R + FEST.R;
    if (!near) { if (this.s) { this.s = this.P = null; this.k = new Map(); } this.tags(null); return; }
    if (s !== this.s) { this.s = s; this.k = new Map(); }
    const P = this.P = Settle.soon(w, s); if (!P || !Folk.whole(P, s)) return;   // (its people come in steps: the feast waits for them)
    const fs = this.site(P); if (!fs) return;
    const D = Folk.dayN(), h = Life.h, cam = Walk.cam, y = s.y;
    // a body may come or go only where nobody looks (a cart that is there all day needs no such care)
    const unseen = (x, z) => !cam || !cam.boxVisible || !cam.boxVisible(x - 3, y, z - 3, x + 3, y + 10, z + 3);
    for (const k of fs.carts) {
      if (Math.hypot(k.x - p.x, k.z - p.z) > FEST.R) { this.k.delete('c' + k.i); continue; }
      const o = this.cart(k, P, D, h, y, unseen); this.k.set('c' + k.i, o);
      this.units.push(o.cart); if (o.v) this.units.push(o.v);
    }
    for (const a of fs.acts) {
      if (Math.hypot(a.x - p.x, a.z - p.z) > FEST.R) { this.k.delete('a' + a.i); continue; }
      const o = this.show(a, P, D, h, y, dt, p, unseen); if (o) for (const u of o.u) this.units.push(u);
    }
    this.cheer(dt, P, D, h);
    if (typeof IceVan !== 'undefined') IceVan.tick(dt, p, P, D, h);
    if (typeof Circus !== 'undefined') Circus.tick(dt, p, P, D, h, y, unseen, this.units);
    if (typeof Fair !== 'undefined') Fair.tick(dt, p, P, D, h, y, this.units);
    if (typeof Post !== 'undefined') Post.tick(dt, p, P, D, h, y, this.units);
    this.tags(p);
  },
  // a person of the street (a vendor, a performer): a look of their own, made once (like the builders of 79_fix.js)
  look(key, hat, b) {
    const L = this.looks || (this.looks = new Map()); let it = L.get(key); if (it) return it;
    const R = RNG(4000 + key * 31); it = Ppl.bake({ b: b != null ? b : R.pick([2, 2, 3]), h: R.pick([0, 1, 1, 3, 5]), f: R.pick([0, 0, 1, 2, 3]), g: 0, t: hat, s: R.pick([0, 1]), o: R.pick([0, 0, 1]), x: 0 });
    L.set(key, it); return it;
  },
  person(seed, hat, top, legs, hatc, skin) {
    const R = RNG(seed), C = TOWN_COL, it = this.look((seed % 7) * 16 + hat, hat);
    const o = Town.make(it, [skin || R.pick(C.skin), R.pick(C.hair), top, legs, '#2a2a30', '#1b1b1f', hatc, hatc, hatc].map((v, i) => [v, MAT[PPL.slots[i][2]]]), 0, LG, 0, 0);
    o.role = 'a'; o.sex = R.chance(.5) ? 'm' : 'f'; o.name = R.pick(TOWN_NAMES[o.sex]); o.inst.hip = it.hip; o.inst.legs = 0; o.inst.arms = 0; o.ph = R() * 9; o.fest = 1;
    return o;
  },
  prop(id, x, y, z, yaw, col, col2) { const it = Town.it(id); if (!it) return null; const sl = defSlots(it); if (col) sl[0][0] = col; if (col2 && sl[1]) sl[1][0] = col2; const o = Town.make(it, sl, x, y, z, yaw); o.fest = 1; return o; },
  // a cart with its vendor behind the counter while it is open
  cart(k, P, D, h, y, unseen) {
    let o = this.k.get('c' + k.i); const F = FEST_FOOD[k.food];
    if (!o) {
      o = { k, cart: this.prop('fest_cart', k.x, y, k.z, k.yaw, '#f1ece2'), v: null, on: false };
      if (o.cart) { const sl = o.cart.inst.slots; sl[1][0] = F[2]; sl[2][0] = F[3]; sl[3][0] = F[2]; sl[4][0] = F[4]; instColors(o.cart.inst); o.cart.k = k; }
    }
    const open = this.cartOpen(P, k, D, h);
    if (open !== o.on && (o.v ? unseen(o.v.x, o.v.z) : unseen(k.x, k.z))) {
      o.on = open;
      if (open) { const seed = (P.s.seed ^ Math.imul(k.i + 1, 0x2545f491)) >>> 0, v = o.v = this.person(seed, 1, F[2], '#3a3a40', F[3]); v.k = k; v.food = k.food; v.yaw = k.yaw; v.x = k.x - Math.sin(k.yaw) * 4.6; v.z = k.z - Math.cos(k.yaw) * 4.6; v.y = y; }
      else o.v = null;
    }
    if (o.v) { const v = o.v; v.inst.arms = this.busy(k) ? 1 : 0; v.gait = 0; }
    return o;
  },
  // somebody is at the counter now (Folk bodies that came for it)
  busy(k) { for (const c of Folk.act.values()) if (c.aid === 'snack' && !c.away && Math.hypot(c.x - k.x, c.z - k.z) < 8) return true; return false; },
  // an act: the performer, the hat with the coins, the balls, the crate, the music
  show(a, P, D, h, y, dt, p, unseen) {
    const r = this.act(P, a, D), q = this.set(r, h), key = 'a' + a.i; let o = this.k.get(key);
    const want = !!q, here = o && o.D === D;
    if (want !== !!here && unseen(a.x, a.z)) {
      if (want) {
        const A = FEST_ACT[r.kind], c = this.person(r.seed, A[2], A[3][0], A[3][1], A[3][2], A[5]); c.x = a.x; c.z = a.z; c.y = y; c.yaw = a.yaw; c.act = r.kind; c.ra = r; c.inst.arms = A[4];
        if (r.kind === 'statue') { for (const sl of c.inst.slots) sl[1] = MAT.metal; instColors(c.inst); }
        const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), sx = Math.cos(a.yaw), sz = -Math.sin(a.yaw);
        o = { D, c, u: [c], kind: r.kind, r };
        const hat = this.prop('prop_hat', a.x + fx * 3 + sx * 2.2, y, a.z + fz * 3 + sz * 2.2, a.yaw, A[3][2]); if (hat) o.u.push(hat);
        if (r.kind === 'music' || r.kind === 'statue') { const cr = this.prop('fest_crate', a.x, y, a.z, a.yaw); if (cr) { o.u.push(cr); o.crate = cr; } }
        if (r.kind === 'music') { const I = FEST_INST[r.inst]; o.ins = this.prop(I[0], a.x, y, a.z, a.yaw); if (o.ins) o.u.push(o.ins); }
        if (r.kind === 'juggle') { o.balls = []; for (let i = 0; i < 3; i++) { const b = this.prop('prop_jball', a.x, y, a.z, 0, ['#e43b44', '#fee761', '#3fa7f5'][i]); if (b) { o.balls.push(b); o.u.push(b); } } }
        this.k.set(key, o);
      } else { this.k.delete(key); o = null; }
    }
    if (!o || o.D !== D) return o && o.D === D ? o : null;
    this.perform(o, a, y, dt, p, q);
    return o;
  },
  // the act itself: poses, the balls in the air, bubbles, the tune
  perform(o, a, y, dt, p, q) {
    const c = o.c, t = Anim.t + c.ph, k = c.ht ? c.ht / 8.3 : 1, cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), kind = o.kind;
    c.gait = 0; c.y = y; c.inst.legs = 0; c.inst.arms = FEST_ACT[kind][4];
    const end = q && Life.h > q[1] - .04;   // the bow at the end of a set
    if (o.bow > 0) { o.bow -= dt; c.inst.arms = 5; }
    if (kind === 'mime') { c.yaw = a.yaw + Math.sin(t * .35) * .5; c.x = a.x + Math.sin(t * .23) * 1.2 * cs; c.z = a.z - Math.sin(t * .23) * 1.2 * sn; }
    if (kind === 'statue') { c.y = y + 10 / 4; if (!(o.bow > 0)) c.inst.arms = 15; c.ph = o.r.seed % 9; }   // on the crate, still as stone (its clock stands)
    if (kind === 'music') {
      c.inst.legs = 6; c.y = y + (10 - c.inst.hip) / 4 + .1; const I = FEST_INST[o.r.inst], ins = o.ins;
      if (ins) { ins.yaw = c.yaw; ins.tilt = 0;
        const off = Side.off(c);   // the neck of a guitar, a violin: in the hand that does not lead (63_side.js), the other one strums or bows
        if (I[2] === 'lap') { ins.yaw = c.yaw + off * Math.PI / 2; ins.tilt = -1.05; ins.x = c.x + sn * 1.6 * k + cs * 1.4 * k * off; ins.z = c.z + cs * 1.6 * k - sn * 1.4 * k * off; ins.y = c.y + 1.7 * k; c.inst.arms = 1; }
        else if (I[2] === 'chest') { ins.x = c.x + sn * 1.7 * k - cs * 2 * k; ins.z = c.z + cs * 1.7 * k + sn * 2 * k; ins.y = c.y + 2.9 * k; c.inst.arms = 14; }
        else { ins.yaw = c.yaw - .5 * off; ins.tilt = .9; ins.x = c.x + sn * .8 * k + cs * 1.2 * k * off; ins.z = c.z + cs * .8 * k - sn * 1.2 * k * off; ins.y = c.y + 5.4 * k; c.inst.arms = 13; } }
      this.tune(o, c, dt, p);
    }
    if (kind === 'juggle' && o.balls) {   // the cascade: three balls, each from one hand over to the other
      const T = .62, hy = y + 4.6 * k, hx = 1.3 * k;
      o.balls.forEach((b, i) => { const ph = Anim.t / T + i * 2 / 3, n = Math.floor(ph), u = ph - n, sd = n & 1 ? 1 : -1, l = -sd * hx + 2 * sd * hx * u; b.x = c.x + sn * 1.8 * k + cs * l; b.z = c.z + cs * 1.8 * k - sn * l; b.y = hy + 4.2 * k * 4 * u * (1 - u); });
    }
    const ftk = Math.floor((Life.T || 0) * 60), frn = s => Sim.rnd(1, 'fest:' + (o.k && o.k.i || 0), ftk, s);
    if (kind === 'bubble' && Walk.w && frn(0) < dt * 1.6 && Math.hypot(c.x - p.x, c.z - p.z) < 90) {
      const ids = Splash.bids(Walk.w), s0 = 1 + frn(1) * 1.6;
      Crash.dust(c.x + sn * 2.5 - s0 / 2, c.y + 5.5, c.z + cs * 2.5 - s0 / 2, ids[(frn(2) * 2) | 0], sn * 1.2 + (frn(3) - .5), .8 + frn(4) * .8, cs * 1.2 + (frn(5) - .5), 3 + frn(6) * 3, s0, -.6);
    }
    if (end && !o.ended) { o.ended = 1; o.bow = 2.2; o.clap = 3.5; }
    if (!end) o.ended = 0;
    if (o.clap > 0) o.clap -= dt;
  },
  // the beats of the world's clock that are due by T + ahead, each once and in turn: fn(b) for beat number b, o.tb the next one. A beat is
  // counted as a whole number, never found again from its time: (b * beat) / beat can come out a hair under b, and a walk that looks for its
  // next beat that way stands on one for ever (one beat in six did: the game stood still beside a musician)
  beats(o, T, beat, ahead, fn) {
    if (o.tb == null || Math.abs(o.tb * beat - T) > 2) o.tb = Math.ceil(T / beat);
    while (o.tb * beat < T + ahead) fn(o.tb++);
  },
  // the music of a street musician: the notes of a tune in turn from the clock of the world (every device hears the same bar)
  tune(o, c, dt, p) {
    const g = typeof Jam !== 'undefined' && Jam.ready && Jam.ready(); if (!g || Math.hypot(c.x - p.x, c.z - p.z) > FEST.sound * 4) return;
    const I = FEST_INST[o.r.inst], N = o.N || (o.N = this.notes(FEST_TUNES[o.r.tune])), beat = .34, len = N.reduce((a, n) => a + n[1], 0), ctx = g.c;
    const T = Life.T * HOUR_S, now = ctx.currentTime;   // the world clock in seconds of the day
    this.beats(o, T, beat, .4, b => {
      const m = ((b % (len + 4)) + len + 4) % (len + 4); let acc = 0, hit = null;   // 4 beats of rest between the rounds
      for (const n of N) { if (acc === m) { hit = n; break; } acc += n[1]; if (acc > m) break; }
      if (hit) { const d = hit[0], midi = I[3] + 12 * Math.floor(d / 7) + JAM_DEG[d % 7], at = now + Math.max(0, (b * beat - T)), out = Sfx.spot([c.x, c.y + 4, c.z], FEST.sound); if (out) { const sub = Object.create(g); sub.out = out; Jam.note(sub, I[1], midi, at, .55).stop(at + hit[1] * beat * .92); } }
    });
  },
  notes(s) { const r = []; for (const ch of s) if (ch === '-') r[r.length - 1][1]++; else r.push([+ch, 1]); return r; },
  // the end of a set: those who watched clap (Folk bodies at the 'show' of this act), a coin or two lands in the hat
  cheer(dt, P, D, h) {
    for (const o of this.k.values()) {
      if (!o.c || !(o.clap > 0)) continue;
      for (const c of Folk.act.values()) if (c.aid === 'show' && !c.away && Math.hypot(c.x - o.c.x, c.z - o.c.z) < 14) { c.inst.arms = 10; c.yaw = _turn(c.yaw, Math.atan2(o.c.x - c.x, o.c.z - c.z), dt * 6); }
      if ((this.bubT -= dt) <= 0 && o.clap > 3.3) {
        const ck = Math.floor((Life.T || 0) * 60);
        this.bubT = .5; this.shout(o.c, tr('Спасибо! Спасибо!', 'Thank you! Thank you!'));
        Sfx.from([o.c.x, o.c.y + 4, o.c.z], 22, () => { for (let i = 0; i < 14; i++) Sfx.noise(.05, .05 + .03 * Sim.rnd(1, 'clap', ck, i * 2), 2600 + 1400 * Sim.rnd(1, 'clap', ck, i * 2 + 1)); });
      }
    }
  },
  // words over a head (the speech bubbles of 79_mind.js)
  shout(c, txt) {
    if (typeof Mind === 'undefined') return; const B = Mind.bubs; let b = B.find(q => q.c === c); if (!b) { b = {}; if (B.length >= MIND.bubs) B.shift(); B.push(b); }
    b.c = c; b.raw = txt; b.s = txt; b.t = 3.6;
  },
  // a tap on a cart, its vendor or a performer
  tap(c) {
    if (c.circus && typeof Circus !== 'undefined') return Circus.tap(c);
    if (c.fair && typeof Fair !== 'undefined') return Fair.tap(c);
    if (c.pbox && typeof Post !== 'undefined') return Post.tap(c);
    const k = c.k; if (k && FEST_FOOD[k.food]) {
      const F = FEST_FOOD[k.food], o = this.k.get('c' + k.i), v = o && o.v;
      if (!v) return toast(F[0] + ' ' + F[1] + ' · ' + tr('🔒 закрыто', '🔒 closed'), 1800);
      Sfx.play('hi', v); this.shout(v, F[0] + ' ' + tr('Угощайтесь! Самое свежее!', 'Help yourself! Fresh and hot!')); return toast(F[0] + ' ' + F[1], 1800);
    }
    for (const o of this.k.values()) if (o.c === c || o.u && o.u.includes(c)) {
      const A = FEST_ACT[o.kind], hat = o.u.find(u => u.it && u.it.id === 'prop_hat');
      if (hat && Walk.p) { const P0 = Walk.p, T = .7, G = 20, sx = P0.x, sz = P0.z, sy = P0.y + 3, ids = Walk.w._coin || (Walk.w._coin = Walk.w.bid(MAT.metal, '#e8c46a')); Crash.dust(sx - .2, sy, sz - .2, ids, (hat.x - sx) / T, (hat.y + .4 - sy + G * T * T / 2) / T, (hat.z - sz) / T, T, .35, G); }
      Sfx.from([o.c.x, o.c.y + 2, o.c.z], 10, () => Sfx.tone(1800, 2400, .12, 'triangle', .06));
      o.bow = 1.8; this.shout(o.c, A[0] + ' ' + (o.kind === 'mime' ? '🤐🙇' : tr('Спасибо за монетку!', 'Thanks for the coin!')));
      return toast(A[0] + ' ' + A[1], 1600);
    }
  },
  // the labels over the carts near the player
  tags(p) {
    const hud = Walk.hud; if (!hud || IN_WORKER) return;
    let box = this.tagBox; if (!box || !box.isConnected) { box = this.tagBox = el('<div id="festt"></div>'); hud.insertBefore(box, hud.firstChild); }
    const cam = Walk.cam, m = cam && cam.vp, hide = !p || !m || (typeof VR !== 'undefined' && VR.two) || (typeof BigMap !== 'undefined' && BigMap.scr && BigMap.scr());
    let i = 0;
    if (!hide) {
      const W = hud.clientWidth, H = hud.clientHeight;
      for (const o of this.k.values()) {
        const k = o.k; if (!k || Math.hypot(k.x - p.x, k.z - p.z) > FEST.tag) continue; const x = k.x, y = (this.s ? this.s.y : 0) + 13.5, z = k.z;
        const cw = m[3] * x + m[7] * y + m[11] * z + m[15]; if (cw < .5) continue;
        const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / cw * .5 + .5) * W, sy = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw * .5) * H; if (sx < -100 || sy < -30 || sx > W + 100 || sy > H + 30) continue;
        let t = box.children[i++]; if (!t) { t = el('<div class="ntag"></div>'); box.appendChild(t); }
        const F = FEST_FOOD[k.food], txt = F[0] + ' ' + loc(F[1]) + (o.v ? '' : ' · 🔒'); if (t._s !== txt) { t._s = txt; t.textContent = txt; }
        t.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-100%)`; t.style.display = '';
      }
    }
    for (; i < box.children.length; i++) box.children[i].style.display = 'none';
  },
};
