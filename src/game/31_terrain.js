// ---------- endless landscape: a deterministic function of the coordinates and the world seed ----------
// Everything is computed with integer hashes: the same world on any device. The unit is a 20 cm cell.
const LSY = 384, LNCY = 24;     // height of the endless world (76.8 m) and the number of chunks vertically
const LG = 64, WL0 = LG - 4, WLB = LG - 44;
// RD_FIT_GW: worlds since it fit the network to what it meets (35_roads.js, where the rule is told; docs/ARCHITECTURE.md "The network
// fits what it meets"). Here: the road to town reaches the middle of a home street that is a track and 4 cells into the ground of its
// town (Terr.at), and lies level across the ring of a city (mkLink)
const RD_FIT_GW = 104;
const CUT_DRY_GW = 82;   // since CUT_DRY_GW an earthwork never floods the land it lowers (Terr.at)
const SPRING_GW = 93;   // springs on the slopes with brooks of their own (Terr.spring), boulders where running water steps down (32_land.js)
const BROOK_GW = 82;   // since BROOK_GW the stream of a waterfall ends in its pond before the earthwork of a way (Terr.stream)
const WL_EVEN_GW = 82;   // since WL_EVEN_GW the water level has no jump where the basin under the cliff ends (Terr.nat)
const OUT_GW = 86;   // since OUT_GW a lake of the top that the rim of the basin holds has an outlet (Terr.outlet), and a pad never lowers land under the water of its place
// since FALL_GW a waterfall is a step of the mountain it stands on, never higher than the land behind it (Terr.fallOn). FALL_MIN: the
// least height of a fall, FALL_D: how far the ledge reaches into the slope, cells; MELT_H: the line of the permanent snow over the
// ground level, where the ice of the heights feeds a stream (Terr.melt); FLOW_HOLD: how far under its water the land round the pond
// at the dry end of a stream may stand (Terr.flow)
const FALL_GW = 117, FALL_MIN = 25, FALL_D = 56, MELT_H = 236, FLOW_HOLD = 3;
const SEAWAY_GW = 107;   // since SEAWAY_GW the ways let the ships of the sea lanes through (38_seaway.js): a harbour and its lanes come from the land without ways, a way over a lane is a high bridge or a bascule span
const OUT_G = 160;   // one outlet of the water of the top at most per OUT_G cells of the line where the rise of the basin begins (Terr.outlet)
const OUT_CUT = 5;   // the deepest notch an outlet cuts through the bank that holds its lake (cells over the water)
const OUT_DROP = 8;   // an outlet runs down that many cells at least
const OUT_W = 4;   // half the width of the water of an outlet (a brook of a waterfall: 2.6)
// WL0 is the water level of the world. Under the cliff a house may stand on there is a local basin whose water lies lower (WLB): that gives
// the cliff its height without touching the world outside. WL is the water level of the column Terr looked at last (Terr.at / Terr.nat set it,
// Land sets it per column inside its own loops), so code that asks for a height and then compares it with WL gets the right level everywhere.
let WL = WL0;     // ground level at the house and water level in lakes
function hash2(x, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z, s) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(xi, zi, s), b = hash2(xi + 1, zi, s), c = hash2(xi, zi + 1, s), d = hash2(xi + 1, zi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// keep — how many octaves are really computed (see Terr.oc); the rest contribute their mean, so the level of the relief does not shift
function fbm(x, z, s, oct, keep) { let a = .5, sum = 0, n = 0; for (let i = 0; i < oct; i++) { sum += a * (i >= keep ? .5 : vnoise(x, z, s + i * 17)); n += a; a *= .5; x *= 2.03; z *= 2.03; } return sum / n; }
function ridged(x, z, s, oct, keep) { let a = .5, sum = 0, n = 0; for (let i = 0; i < oct; i++) { if (i >= keep) { sum += a / 3; n += a; a *= .5; continue; } const v = 1 - Math.abs(2 * vnoise(x, z, s + i * 17) - 1); sum += a * v * v; n += a; a *= .5; x *= 2.1; z *= 2.1; } return sum / n; }
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// open water of the snow biome (b 1) is frozen over: Land.gen puts a sheet of ice on it (32_land.js, near and far), the sea sheet of
// waves leaves it still (23_sea.js), the ice itself lives in 79_ice.js. A pool is never frozen. One rule for all of them.
const frozen = (b, pool) => b === 1 && !pool;
const dRect = (x, z, x0, z0, x1, z1) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
// the road in front of the lot: along the x axis, endless. The home lot: x ∈ [0, lx), z ∈ [0, lz); the facade faces −z.
// The carriageway has two lanes of about 4 m (a car is 2.1 m wide). c — the centre line, ln — the lane centres by driving direction (+x next
// to the houses), ed — the edges kept by cyclists, fw — the walking line on the far sidewalk.
// The dirt tracks and footpaths are 6 m and 2.4 m wide (the home street of the 'track' kind here, the roads in RD_CLS of 35_roads.js).
// The road from the home street to town (Terr.mkLink) and the avenue it becomes (Settle.plan, P.ave) have lanes of 4 m too: the link 40 cells
// between its edge lines, the avenue lane centres 10 cells off the middle. The link climbs evenly to a town that stands high or near: the flats
// at its two ends are 3 steps and the grade grows to what the height asks, instead of a wall where the slope ran out.
// The roads of a snowy land lie under a cell of snow, on the land and on the deck of a bridge alike (35_span.js DKSNOW_GW; a snowplough
// clears it, 79_till.js). The island bridge deck spans the whole width of the
// street, a level street lies exactly at LG.
// worlds since CLEAR_GW grow no tree, bush or fallen trunk on a road or a footpath: the generators leave the corridor out (Terr.clear),
// so the far tiles (which do not cut what the near land cuts, Land._kp) show the same road as the land up close (Anton: a trunk in the middle
// of a forest road, seen from afar)
const CLEAR_GW = 69;
// worlds since TRUNK_GW: no crown is left hanging without its trunk. A tree (a giant, an ordinary one, a young one of the undergrowth) does
// not grow where a cave opens to the sky (Land.gen keeps every wild thing out of such a column, _kp = LSY: the trunk went, the crown
// stayed), and no animal digs its cave, den or burrow by the trunk of a tree (the hollow cut the trunk through). Found by Anton's mountain
// screenshot of 2026-12-02; tools/gen/land.mjs looks for hanging pieces by the roads that dig deepest
const TRUNK_GW = 88;
const KARST_GW = 84;   // deep cave systems inside the high ground (31_terrkarst.js), longer sea caves, skylights of lava tubes
// More that glows at night (since BIO_GW): moss on cave walls and trunks, lianas, the bed of the sea (32_land.js, 33_species.js), the glowing sea (23_sea.js)
const BIO_GW = 87;
const MOOR_GW = 69, MOOR = [16, 7];   // boats are moored over open water for their whole hull (Terr.moor, Terr.open); the rowing boat's hull, cells
// since QUAY_GW the turning place at a ferry quay is as big as the longest vehicle of the bus line needs: the line turns round there on a
// circle of QUAY_L cells (the rear axle of the bus turns no tighter than Kin.rmin ≈ 41.6) and leaves it on a bend of the same radius into the lane
// back (Terr.rdc.L, .bx, .D). The paving reaches QUAY_SW past the circle, where the front corner of the bus swings out (its reach from the rear axle
// and half its width: √((46 + 7)² + 48²) − 46 ≈ 25), and QUAY_W inside the bend; it stops at the edge of the street by the houses, where the bus
// still drives straight. tools/quay.test.mjs checks the radius and that no body reaches over the quay. Before, the circle was 28 and the bend 14:
// a bus could not follow them, drove wide, and its nose hung over the water
const QUAY_GW = 91, QUAY_L = 46, QUAY_SW = 25, QUAY_W = 9;
// The creatures of fairy tales are a find, not a sight: they never wander in out of nowhere (Fauna.spawn), each lives in a home of its own
// on a coarse grid with one roll of the dice per cell, where the land fits (1 km = 5000 cells):
//   a dragon's hoard (a cave big enough for it, with gold) on a mountain: a cell of 1 km² in three holds one if its mountains are there (one per ~10 km² of a world, tools/rare.test.mjs)
//   a unicorn's glade (a ring of flowers) in a wood or a meadow: a cell of 0.64 km² in four
//   three fairies over a fairy ring (one of the odds of the land, 33_odds.js; older worlds: a spot in the wood): a cell of 0.16 km² in four
// G — the grid, p — the chance of a cell, odd — lives at a thing of this kind of the odds (Odds), n — residents, r — how far the den reaches from its middle, st — how uneven the spot may be (cells), ok — the land at the spot (Terr fields of at())
// The decisions of the coarse levels (where a town, an airport, the line of a road or a footpath goes) read the land
// through Terr.natC, without what the finer levels add to it (docs/WORLDGEN.md rule 1)
const RARE_GX = 30000;   // keys of the rare homes: gx shifted by RARE_GX + 900 per kind, beyond every cell of the 64-cell grid
const RARE_LAIR = [
  { G: 5000, p: .34, sp: 'dragon', kind: 'hoard', n: 1, r: 24, st: 9, ok: T => T.m > .3 && T.b !== 2 && T.b !== 6 },
  { G: 4000, p: .25, sp: 'unicorn', kind: 'glade', n: 1, r: 9, st: 3, ok: T => T.m <= .3 && (T.b === 0 || T.b === 3 || T.b === 4 || T.b === 5) },   // meadows and woods: temperate, tropical, autumn, sakura
  { G: 2000, p: .25, sp: 'fairy', kind: 'ring', odd: 'fairy', n: 3, r: 7, st: 3, ok: T => T.m <= .3 && (T.f > .45 || T.b === 3 || T.b === 4 || T.b === 5 || T.b === 8) },
];
const ROAD = { z0: -48, z1: -7, side0: -54, side1: -1, c: -27.5, ln: { 1: -17.25, '-1': -37.75 }, ed: { 1: -6.9, '-1': -47.1 }, fw: -53.5 };
const SLOT = 176;   // step of the lots along the street
// zebra crossings: one at every border between street slots (x ≡ 0 mod SLOT), 10 cells wide
const crossAt = x => { const m = ((x % SLOT) + SLOT) % SLOT; return m < 5 || m >= SLOT - 5; };
// biomes. The first six can be chosen for the home surroundings, the others are met while travelling.
const BIOMES = ['meadow', 'snow', 'desert', 'tropic', 'autumn', 'sakura', 'savanna', 'swamp', 'mushroom'];
const BIO = {}; BIOMES.forEach((k, i) => BIO[k] = i);
const BIOME_UI = {
  meadow: ['🌳', tr('Луга', 'Meadows')], snow: ['❄️', tr('Снега', 'Snow')], desert: ['🏜️', tr('Пустыня', 'Desert')], tropic: ['🌴', tr('Тропики', 'Tropics')], autumn: ['🍂', tr('Осень', 'Autumn')],
  sakura: ['🌸', tr('Сакура', 'Sakura')], savanna: ['🦒', tr('Саванна', 'Savanna')], swamp: ['🐸', tr('Болото', 'Swamp')], mushroom: ['🍄', tr('Грибной лес', 'Mushroom forest')],
};
// location of the house: what lies beyond the garden
const SITES = ['town', 'river', 'lake', 'sea', 'cliff', 'mount', 'forest', 'island'];
const SITE_UI = { town: ['🏘️', tr('Улица', 'Street')], river: ['🏞️', tr('У реки', 'By a river')], lake: ['🛶', tr('У озера', 'By a lake')], sea: ['🏖️', tr('У моря', 'By the sea')], cliff: ['⛰️', tr('На утёсе', 'On a cliff')], mount: ['🏔️', tr('У горы', 'By a mountain')], forest: ['🌲', tr('В лесу', 'In a forest')], island: ['🏝️', tr('На острове', 'On an island')] };
// The location is a set of independent features: a street with next-door neighbours, water (a river, a lake, the sea — any of them together),
// a cliff with a waterfall, a forest. `site` is a list of the features that are on; a single name (old saves) is a list of one.
// Together the features describe one scene the house stands in (see the layout in Terr): the sea alone is a house on the beach,
// a cliff is a house on a cliff top (above the sea, a lake, a river gorge or a valley), a forest is a clearing in the woods, and so on.
function siteSet(site, seed) {
  const a = Array.isArray(site) ? site.filter(k => SITES.includes(k)) : [SITES.includes(site) ? site : 'town'], o = {};
  for (const k of SITES) o[k] = a.includes(k);
  o.wat = o.sea ? 'sea' : o.lake ? 'lake' : o.river ? 'river' : '';   // the water behind the garden
  return o;
}
// the scene the features make together, in words: [emoji, name]
function siteScene(site) {
  const s = siteSet(site), w = s.sea ? 0 : s.lake ? 1 : s.river ? 2 : -1, f = s.forest;
  if (s.island) return ['🏝️', s.cliff ? tr('На скалистом острове', 'On a rocky island') : [tr('На острове в море', 'On an island in the sea'), tr('На острове посреди озера', 'On an island in a lake'), tr('На речном острове', 'On a river island')][w] || (f ? tr('На лесистом острове', 'On a wooded island') : tr('На острове', 'On an island'))];
  if (s.cliff) return ['⛰️', [tr('На утёсе над морем', 'On a cliff above the sea'), tr('На утёсе над озером', 'On a cliff above a lake'), tr('Над речным ущельем', 'Above a river gorge')][w] || (f ? tr('На лесистом утёсе над долиной', 'On a wooded cliff above a valley') : tr('На утёсе над долиной', 'On a cliff above a valley'))];
  if (w === 0) return f ? ['🌲', tr('На лесистом берегу моря', 'On a wooded sea coast')] : ['🏖️', tr('На пляже', 'On the beach')];
  if (w === 1) return ['🛶', f ? tr('У лесного озера', 'By a forest lake') : tr('На берегу озера', 'On a lake shore')];
  if (w === 2) return ['🏞️', f ? tr('У лесной реки', 'By a forest river') : tr('На берегу реки', 'On a river bank')];
  return f ? ['🌲', tr('На поляне в лесу', 'In a forest clearing')] : s.town ? ['🏘️', tr('На улице', 'On a street')] : ['🌾', tr('В чистом поле', 'In an open field')];
}
// the features that are there, in the SITES order (for labels)
function siteList(site, seed) { const s = siteSet(site, seed); return SITES.filter(k => s[k]); }
// density of ordinary trees per biome (for meadows it comes from the "forestness")
const TREE_DENS = [0, .3, .035, .34, .34, .3, .07, .2, .16];

const _tillH = new Float64Array(11 * 19);   // (Terr.tillable)
class Terr {
  constructor(seed, lx, lz, opt) {
    opt = opt || {};
    this.s = seed | 0; this.lx = lx; this.lz = lz;
    // site — the water beyond the garden ('river' | 'lake' | 'sea' | ''), street / cliff / wood — the other location features
    const ss = siteSet(opt.site, seed); this.site = ss.wat; this.street = ss.town; this.cliff = ss.cliff; this.wood = ss.forest;
    this.wS = ss.sea; this.wL = ss.lake && !ss.island; this.wR = ss.river;
    // An island: the lot with its piece of the street stands on a small island, a ring of water iw wide lies around it (with a lake that ring
    // is the lake; on a cliff the ring is a basin with low water and the island is a rock), and the street crosses the water on a bridge.
    this.isl = ss.island ? 1 : 0; this.iw = 190 + hash2(this.s, 33, 977) * 70;
    this.hb = BIO[opt.biome] || 0; this.town = opt.town == null ? 1 : opt.town;
    this.bx = opt.bx == null ? Math.round(lx / 2) : opt.bx;       // axis of the back gate: the boardwalk to the water starts there
    const cliff = this.cliff;
    WL = WL0; this.wl = WL0;
    // the neighbourhood differs from seed to seed: which side the mountain is on and how far, where the forest across the road lies and how big it is,
    // the size of the lake, how hilly and how wet the land is, how much the river and the shore wind, how many people live around
    const v = k => hash2(this.s, k, 977), ms = v(1) < .5 ? -1 : 1;
    this.ms = ms;
    this.mx = lx / 2 + ms * (400 + v(2) * 260); this.mz = lz + 620 + v(3) * 260;   // the mountain behind the house
    this.fx = lx / 2 - 340 + v(4) * 520; this.fz = -300 - v(5) * 160; this.fr = 280 + v(6) * 200;   // the forest across the road
    // Layout of the waters. The biggest one lies behind the garden: the sea, else the lake, else the river (it runs along the back).
    // A lake together with a river: the river flows through the lake. With the sea behind, the lake (a small one) and the river move to one side
    // of the lot (ws: -1 left, 1 right; away from the cliff): the coast steps back there, the river runs between the street and the sea and falls into it behind the garden.
    // The lot stands right on the shore: the water starts a few metres behind the back fence.
    // The composer of the scene. The switches say what is there; the seed says where everything lies and how the pieces meet, so the same
    // switches give different topologies from seed to seed. It picks, under compatibility rules (a side of the lot holds one thing):
    //   rv — the river: 0 — along the back (parallel to the street), ∓1 — across the street under a bridge and past the left / right fence,
    //        into the sea or the lake behind when there is one (the mouth is at the corner of the garden);
    //   cs[left, right] — the coast of the sea on each side: 0 — runs on straight, 1 — steps back (the lot lies in a cove; the side of the lake
    //        and of a river along the back), 2 — an inlet comes up to the street (the lot stands on a cape with the sea on two sides);
    //   mt — mountain walls rising right at the fence (the 'mount' switch): bits 1 left, 2 right, 4 behind: a wall at one side, a valley
    //        between two, a corner, an amphitheatre. A wall never takes a side that holds water, and stands behind only on dry land.
    // nbl / nbr — how many lots next door on the left / right are taken by a wall, an inlet or the river (never built up).
    const plain = !this.isl && !cliff, pick = (a, k) => a[Math.min(a.length - 1, Math.floor(v(k) * a.length))];
    this.rv = this.wR && plain && v(40) < .55 ? (this.wS && this.wL ? 2 : v(41) < .5 ? -1 : 1) : 0;
    const bw = this.site && !(this.site === 'river' && this.rv);   // is there water behind the garden
    this.shore = bw ? 1 : 0;
    this.ws = this.wS && (this.wL || (this.wR && !this.rv)) || this.rv === 2 ? (v(20) < .5 ? -1 : 1) : 0; if (this.rv === 2) this.rv = -this.ws;
    this.ls = this.wL ? this.ws : 0; this.rs = this.wR && !this.rv ? this.ws : 0;
    this.cs = [0, 0]; this.nbl = 0; this.nbr = 0; this.mt = 0; this.mtw = null;
    { const side = [0, 0];   // what holds a side: 1 the lake / the back river, 2 the side river, 3 an inlet, 4 a wall
      for (let i = 0; i < 2; i++) { const e = i ? 1 : -1; if (this.ws === e && (this.ls || this.rs)) { side[i] = 1; this.cs[i] = 1; } else if (this.rv === e) side[i] = 2; }
      if (this.wS && plain) for (let i = 0; i < 2; i++) if (!side[i]) { const r = v(42 + i); if (r < .3 && !(ss.town && (side[1 - i] > 1)) ) { this.cs[i] = 2; side[i] = 3; } else if (r < .55) this.cs[i] = 1; }
      if (ss.mount && !this.isl) {
        const L = !side[0], R = !side[1], B = !bw && !cliff, two = !ss.town, c = [];
        if (L) c.push(1); if (R) c.push(2); if (B) c.push(4, 4); if (L && B) c.push(5); if (R && B) c.push(6); if (L && R && two) c.push(3); if (L && R && B && two) c.push(7);
        if (ss.town && c.length) { const ok = c.filter(m => !((m & 1) && side[1] > 1) && !((m & 2) && side[0] > 1)); if (ok.length) c.length = 0, c.push(...ok); }
        this.mt = c.length ? pick(c, 44) : 0;
        if (this.mt & 1) side[0] = 4; if (this.mt & 2) side[1] = 4;
        this.mtw = [];
        for (let i = 0; i < 3; i++) if (this.mt >> i & 1) { const r = 270 + v(45 + i) * 90, o = r * (.5 + v(48 + i) * .12), hh = 210 + v(51 + i) * 80;
          this.mtw.push(i === 0 ? { x: -22 - o, z: lz * .5 + 70 + v(54) * 60, r, h: hh } : i === 1 ? { x: lx + 22 + o, z: lz * .5 + 70 + v(55) * 60, r, h: hh } : { x: lx / 2 + (this.rv ? -this.rv * 120 : (v(56) - .5) * 160), z: lz + 22 + o, r: r + 40, h: hh }); }
        if (!this.mtw.length) this.mtw = null;
      }
      this.nbl = side[0] > 2 ? 3 : side[0] === 2 ? 1 : 0; this.nbr = side[1] > 2 ? 3 : side[1] === 2 ? 1 : 0;
    }
    if (this.ls) { this.lkr = .42 + v(7) * .1; this.lkx = this.ls < 0 ? -24 - 150 * this.lkr : lx + 24 + 150 * this.lkr; this.lkz = lz - 30 + v(8) * 20; }
    else { this.lkr = .8 + v(7) * .5; this.lkx = this.bx + (v(8) - .5) * 70; this.lkz = lz + (cliff ? 40 : 16) + 150 * this.lkr; }   // the lake beyond the garden (its near shore stays at the garden)
    this.amp = 80 + v(9) * 70; this.wet = .41 + v(10) * .08; this.wind = .6 + v(11) * .9;
    this.pop = (.45 + v(12) * 1.1) * (this.town > 1 ? 1.3 : 1);   // how lively the street is (see Town)
    this.n0 = -(this.town > 1 ? 4 : 1) - Math.floor(v(14) * 4); this.n1 = (this.town > 1 ? 6 : 3) + Math.floor(v(15) * 4);   // the row of houses near home: from lot n0 to lot n1
    this.dens = this.town > 1 ? .8 + v(13) * .2 : .5 + v(13) * .5;   // share of the lots near home that are built up
    // A forest is a clearing in the woods: the trees come right up to every fence that is free (fl, fr, fb: left, right, behind).
    // A side is taken by next-door neighbours or by the lake, the back by the water or the cliff edge; the forest always grows around as well.
    this.fl = this.wood && !this.street && this.ls !== -1 && !this.nbl ? 1 : 0; this.fr = this.wood && !this.street && this.ls !== 1 && !this.nbr ? 1 : 0; this.fb = this.wood && !bw && !cliff && !(this.mt & 4) ? 1 : 0;
    this.fs = this.fl || this.fr || this.fb ? 1 : 0;
    // the sea alone is a beach: sand all around the lot
    this.beach = this.wS && !cliff && !this.wood ? 1 : 0;
    // The street near home differs from seed to seed (rdk): 'through' — it passes by; 'dead' — it ends at a turning circle next to the home;
    // 'loop' — it ends in a ring around a green; 'grid' — cross streets and a back street cut the row of lots into blocks;
    // 'track' — a dirt track through the trees instead of asphalt. rdx0..rdx1 — where the street exists along x, rdc — the circle or the ring
    // { x, z, R, ring }, rdi0..rdi1 — the lots that can be built up. Everything reads the street through road() / built() / flatAt().
    this.rdk = 'through'; this.rdx0 = -1e9; this.rdx1 = 1e9; this.rdi0 = -1e9; this.rdi1 = 1e9; this.rdc = null; this.rz0 = ROAD.side0; this.rz1 = ROAD.side1; this.gz = Math.max(SLOT, lz);
    this.ed = 0;
    // The river mouth. With the sea behind the garden the river runs along the far side of the neighbours' lots and falls into the sea right
    // beside the home: rm = { x, z — where its channel meets the shore line, e — the direction of the flow along x }. The channel widens
    // into a funnel there, a sand bar lies in the sea in front of it (the swell breaks on it), the water behind the bar is the calm water of the river.
    this.rm = null;
    if (this.rs && !cliff && !this.isl) {
      const e = -this.rs; let x = this.rs < 0 ? -20 : lx + 20; for (let i = 0; i < 300 && this.river(x) > this.coast(x); i++) x -= e;
      this.rm = { x: x + 14 * e, z: this.river(x), e };
    }
    if (this.rv && this.wS) { let z = lz; for (let i = 0; i < 300 && z < this.coast(this.rx(z)); i++) z++; this.rm = { x: this.rx(z), z: z + 14, e: 0 }; }
    this.q = 0; this.falls = new Map(); this.cn = new Map(); this.lc = new Map(); this.pc = new Map(); this.smc = new Map(); this.gc = new Map(); this.uc = new Map(); this.gw = opt.gw | 0; this._c = [0, 0, 0, 0, 0]; if (this.geoInit) this.geoInit();
    // result of the last at() call
    this.rd = 0; this.rdl = 0; this.rdt = 0; this.rdb = 0; this.rdr = null; this.se0 = 0; this.se1 = 0; this.h = 0; this.m = 0; this.f = 0; this.flat = 0; this.pool = 0; this.rk = 0; this.b = 0; this.sand = 0; this.sw = 0; this.ds = 0; this.sea = 0;
    // The way to the house (opt.road, the option of the start screen): 'none': no street at all, the house stands in the wild (no road to town, no bridge,
    // the neighbours near home stay as a hamlet); 'track': the dirt track; 'road': an asphalt street, the seed picks its form; 'highway': a wide through road with shoulders
    // instead of sidewalks and fast, dense traffic. Nothing given: the seed decides between the track and the streets, as before.
    this.noRoad = opt.road === 'none' ? 1 : 0; this.hw = opt.road === 'highway' ? 1 : 0; if (this.hw) this.pop *= 1.8;
    this.formInit(opt.relief); this.fer = null; this.roadPlan(opt.road, opt.ferry); this.formHome();
    this.home = this.fall(0, 0, true);                 // the waterfall on the slope of the mountain behind the house
    // boardwalk from the back gate: a footbridge over the river, a pier on the lake or the sea
    const z1 = cliff ? lz + 32 : this.site === 'river' ? (this.rv ? 0 : this.river(this.bx) + 40) : this.site === 'lake' ? lz + 118 : this.site === 'sea' ? this.coast(this.bx) + 46 : 0;
    const zi = this.isl ? lz + (cliff ? 62 : 96) : 0;   // on an island: a jetty over its shore   // on a cliff: a lookout deck over the edge
    this.walk = z1 || zi ? { x: this.bx, z0: lz, z1: Math.round(zi ? (cliff ? zi : Math.max(zi, Math.min(z1, lz + 130))) : z1), head: cliff || this.site !== 'river' } : null;
    this.hutOn = opt.hut == null ? 1 : opt.hut ? 1 : 0;   // the fishing hut on the water: the 🎣 switch of the lot (worlds saved before it was a switch keep theirs)
  }
  // what the composer made of the switches, in words (for the start screen)
  topo() {
    const o = [], m = this.mt;
    if (m) o.push(m === 7 ? tr('горный амфитеатр', 'a mountain amphitheatre') : m === 3 ? tr('долина между двух гор', 'a valley between two mountains') : m & 4 ? tr('гора за садом', 'a mountain behind the garden') : tr('скальная стена сбоку', 'a rock wall at the side'));
    if (this.rv) o.push(tr('река под мостом у забора', 'a river under a bridge beside the fence'));
    if (this.cs[0] === 2 || this.cs[1] === 2) o.push(tr('дом на мысу', 'the house on a cape')); else if (this.wS && this.cs[0] === 1 && this.cs[1] === 1) o.push(tr('дом в бухте', 'the house in a cove'));
    return o;
  }
  // The fishing hut stands in the real water at the edge of the lot, on stilts beside the boardwalk. On a cliff a wooden stair runs
  // down from the lookout deck to a low walkway at the foot, and the hut stands where that reaches the water.
  // { x — the axis of the boardwalk, hx, hz — the corner of the hut (13 × 11), fy — its floor, s0..s1 — the stair, w1 — the end of the walkway }
  hutPlan() {
    if (this._hut !== undefined) return this._hut;
    this._hut = null; const wk = this.walk; if (!this.hutOn || !(this.site || this.isl)) return null;   // no water (a dry cliff): the fishing hut stays on the lot
    // Two waters by the house (the sea or a lake behind the garden and a river past the side fence): the seed picks which one the hut stands on
    if (this.rv && this.wR && (!wk || hash2(this.s, 63, 977) < .5)) {   // the river: a low walkway from the bank, across the fence line, and the boathouse where it reaches the water
      const e = this.rv, ox = e < 0 ? -4 : this.lx + 4, oz = Math.round(this.lz * .55); let zw = -1;
      for (let w = 4; w < 70; w++) if (this.at(ox + e * w, oz + 10) < this.wl - 1.5) { zw = w; break; }
      if (zw >= 0) return this._hut = { x: 0, hx: 4, hz: zw + 1, fy: WL0 + 2, s0: zw - 12, s1: zw - 12, w1: zw + 13, cliff: 0, way: 1, rot: { ox, oz, e } };
    }
    if (this.rm && this.rs && hash2(this.s, 63, 977) < .5) {   // the river that runs past the side of the garden into the sea: the hut stands on it upstream of the mouth, a walkway from its near bank
      const x = Math.round(this.rm.x - this.rm.e * 46), z0 = Math.round(this.river(x)) - 60; let zw = -1;
      for (let z = z0; z < z0 + 60; z++) if (this.at(x + 10, z) < this.wl - 1.5 && this.at(x, z) < this.wl - 1.5) { zw = z; break; }
      if (zw > z0 + 12) return this._hut = { x, hx: x + 4, hz: zw + 1, fy: WL0 + 2, s0: zw - 12, s1: zw - 12, w1: zw + 13, cliff: 0, way: 1, rot: null };
    }
    if (!wk) return null;
    const x = wk.x, cl = this.cliff; let fy = LG - 1, s0 = 0, s1 = 0, zs = wk.z0 + 5, zm = wk.z1 - 24;
    if (cl) { fy = WLB + 3; s0 = wk.z1 + 1; s1 = s0 + (LG - 1 - fy); zs = s1 + 2; zm = s1 + 200; }
    let zw = -1; for (let z = zs; z <= zm; z++) { const h = this.at(x + 10, z); if (h < this.wl - 1.5) { zw = z; break; } }
    if (zw < 0) zw = cl ? s1 + 4 : Math.max(zs, zm);
    return this._hut = { x, hx: x + 4, hz: zw + 1, fy, s0, s1, w1: zw + 13, cliff: cl, way: 0, rot: null };
  }
  // the box the boathouse with its walkway and berth takes in the world [x0, z0, x1, z1] (Land.gen builds inside it; the start-screen preview
  // gives exact voxels to the tiles under it, so the hut on the water is seen there too)
  // the hut itself with its porch [x0, z0, x1, z1] (a box for the far tiles, the roof on the minimap)
  hutRect() {
    const hp = this.hutPlan(); if (!hp) return null;
    const A = this.hutW(hp.hx - 1, hp.hz - 1), B = this.hutW(hp.hx + 13, hp.hz + 14);
    return [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(A[1], B[1])];
  }
  hutBox() {
    const hp = this.hutPlan(); if (!hp) return null;
    const A = this.hutW(hp.x - 3, hp.s0 || hp.hz - 4), B = this.hutW(hp.hx + 26, hp.w1 + 6);
    return [Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[0], B[0]), Math.max(A[1], B[1])];
  }
  // The boathouse is laid out in its own frame: u across the walkway, w along it towards the water. In the world w runs along z,
  // or along x (towards the river) for a boathouse on a river beside the lot.
  hutW(u, w) { const r = this._hut.rot; return r ? [r.ox + r.e * w, r.oz + u] : [u, w]; }
  // the covered berth beside the boathouse, where the rowing boat lies: [x, z, yaw] of the boat and the box [x0, z0, x1, z1] kept clear for it
  berth() {
    if (this._ber !== undefined) return this._ber;
    const hp = this.hutPlan(); if (!hp || hp.cliff) return this._ber = null;
    const c = this.hutW(hp.hx + 19, hp.hz + 7), a = this.hutW(hp.hx + 14, hp.hz - 3), b = this.hutW(hp.hx + 24, hp.hz + 18);
    return this._ber = { x: c[0] + .5, z: c[1] + .5, yaw: hp.rot ? Math.PI / 2 : 0, box: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] };
  }
  // open water a hull floats on at (x, z): deeper than a cell under the water level of the world, not frozen (ice in the cold biome), not a
  // pond of its own level and not the inside of a sand bar
  open(x, z) { return this.at(x, z) < this.wl - 1 && !frozen(this.b, this.pool) && !this.pool; }
  // where the rowing boat of the home lies (Boat.home): the covered berth of the boathouse, or (no boathouse) beside the end of the boardwalk.
  // Since MOOR_GW the second is chosen, not assumed: the nearest place in a fixed order of tries where open water lies under the whole
  // hull and a cell round it (MOOR: its length and width) and the hull stays clear of the boardwalk; null: none (a frozen river, a pond too
  // small): no boat. { x, z, yaw, box } — Land.gen keeps the box clear (no reeds, rocks or ice); the runtime checks again (Occ.fit).
  moor() {
    if (this._moor !== undefined) return this._moor;
    const b = this.berth(), k = this.walk; if (b) return this._moor = b;
    if (!k || this.cliff) return this._moor = null;
    if (this.gw < MOOR_GW) return this._moor = { x: k.x - 9.5, z: k.z1 - 10, yaw: 0, box: [k.x - 15, k.z1 - 22, k.x - 7, k.z1 + 6] };
    const hl = MOOR[0] / 2 + 1, hw = MOOR[1] / 2 + 1;
    const ok = (x, z) => {
      if (x + hw > k.x - 7 && x - hw < k.x + 7 && z - hl < k.z1 + 1) return false;   // not over the boardwalk
      for (let a = -hl; a <= hl + 1e-6; a += hl / Math.ceil(hl)) for (let c = -hw; c <= hw + 1e-6; c += hw / Math.ceil(hw)) if (!this.open(x + c, z + a)) return false;
      return true;
    };
    for (let r = 0; r <= 40; r++) for (const sd of [-1, 1]) for (const dz of r ? [r, -r] : [0]) {   // nearest first: off the boardwalk on the left, then the right; out over the water, then back
      const x = k.x + sd * (7.5 + hw + (r >> 1)), z = k.z1 - 10 + dz; if (!ok(x, z)) continue;
      return this._moor = { x, z, yaw: 0, box: [Math.floor(x - hw), Math.floor(z - hl), Math.ceil(x + hw), Math.ceil(z + hl)] };
    }
    return this._moor = null;
  }
  // Hierarchical generation: the same function of the seed serves every scale. q is the sampling step of the caller (0 — full detail);
  // an octave whose wavelength is shorter than two steps cannot be represented at that scale, so coarse levels skip it
  // (cheaper and no aliasing), and finer levels add it back. With q = 0 nothing changes.
  oc(scale, oct, mul) { if (!this.q) return oct; let k = 0; for (let w = scale; k < oct && w >= 2 * this.q; w /= mul) k++; return k; }
  bump(x, z, cx, cz, r) { const t = clamp(1 - Math.hypot(x - cx, z - cz) / r, 0, 1); return t * t * (3 - 2 * t); }
  // the climate (temperature, humidity and two "special" noises) changes slowly: computed on a sparse grid and interpolated
  cnode(gx, gz) {
    const k = (gx + 32768) * 65536 + (gz + 32768); let n = this.cn.get(k);
    if (!n) {
      const x = gx * 48, z = gz * 48, s = this.s; n = [fbm(x / 2600, z / 2600, s + 50, 3), fbm(x / 2300, z / 2300, s + 51, 3), fbm(x / 1700, z / 1700, s + 52, 2), fbm(x / 1500, z / 1500, s + 53, 2), fbm(x / 3200, z / 3200, s + 110, 3)];   // the last one: where the table lands rise (31_terrforms.js)
      if (this.cn.size > 40000) this.cn.clear(); this.cn.set(k, n);
    }
    return n;
  }
  // biome at a point → this.b; plus "swampiness" and "desertness" (smooth, for the shape of the relief)
  biome(x, z) {
    const G = 48, gx = Math.floor(x / G), gz = Math.floor(z / G), fx = x / G - gx, fz = z / G - gz;
    const a = this.cnode(gx, gz), b = this.cnode(gx + 1, gz), c = this.cnode(gx, gz + 1), d = this.cnode(gx + 1, gz + 1), o = this._c;
    for (let i = 0; i < 5; i++) o[i] = (a[i] * (1 - fx) + b[i] * fx) * (1 - fz) + (c[i] * (1 - fx) + d[i] * fx) * fz;
    const M = this.macro, j = (vnoise(x / 70, z / 70, this.s + 54) - .5) * .045, t = o[0] + j + (M ? this.climB(x, z) * sstep(GEO_H0, GEO_H1, Math.hypot(x - this.lx / 2, z - this.lz / 2)) : 0), w = o[1] - j, v = o[2] + j, u = o[3] - j;   // the climate belt of the region (31_terrgeo.js)
    const hd = Math.hypot(x - this.lx / 2, z - this.lz / 2) + (vnoise(x / 130, z / 130, this.s + 55) - .5) * 240, far = sstep(840, 980, hd);
    let bi;
    if (hd < 900) bi = this.hb;                        // around the house: the chosen nature
    else if (t < .39) bi = 1;
    else if (t > .61) bi = w < .475 ? 2 : w < .53 ? 6 : 3;
    else if (w > .63) bi = 7;
    else if (u > .7) bi = 8;
    else if (v > .65) bi = 5;
    else if (v < .35) bi = 4;
    else bi = 0;
    if (M && hd >= 900) {   // an island of the open sea has its own nature (and a polar one its pack ice); the open ocean itself never freezes
      const I = this.isleAt(x, z), d = I ? this.isleD(I, x, z) : 9;
      if (d < (I && I.k === 5 ? 1.7 : 1.25)) { bi = I.b; this.b = bi; this.sw = 0; this.ds = 0; return bi; }
      if (bi === 1 && this.geoE(x, z) < -.01) bi = 0;
    }
    this.b = bi;
    this.sw = far * sstep(.615, .665, w) * sstep(.38, .42, t) * (1 - sstep(.59, .63, t));
    this.ds = Math.max(this.hb === 2 ? 1 - far : 0, far * sstep(.595, .64, t) * (1 - sstep(.45, .5, w)));
    return bi;
  }
  // 0 at the house → 1 far along the street: the shore and the river come up to the garden but go around the neighbours
  kx(x) { return sstep(20, 170, Math.max(-20 - x, 0, x - this.lx - 20)); }
  // the forest edge along one side of the lot: 1 in a strip that starts right at the fence, fading out further away
  edge(x, z) {
    const lx = this.lx, lz = this.lz; let e = 0; if (!this.fs) return 0;
    if (this.fb && z >= lz + 1) e = 1 - sstep(0, 40, dRect(x, z, -30, lz + 1, lx + 30, lz + 120));
    if (z >= 3) { if (this.fl && x <= -2) e = Math.max(e, 1 - sstep(0, 40, dRect(x, z, -120, 3, -2, lz + 40))); if (this.fr && x >= lx + 1) e = Math.max(e, 1 - sstep(0, 40, dRect(x, z, lx + 1, 3, lx + 120, lz + 40))); }
    return e;
  }
  // the edge of the cliff the house stands on: right behind the garden, further along the street it goes around the neighbours
  // distance to the shore of the island: negative on the island, positive out in the water
  idist(x, z) { return dRect(x, z, 12, -28, this.lx - 12, this.lz - 12) - 57 - (vnoise(x / 60, z / 60, this.s + 85) - .5) * 26; }
  // is the street a bridge at x (over the water around the island)
  // a cell on the bridge of the street or within m cells of it: nothing wild stands there
  // is (x, z) clear of every road and footpath by pad cells (always, in worlds before CLEAR_GW): where a wild thing may stand
  // Night gardens (since BIO_GW): lands where living things glow more than elsewhere. There the moss on the trunks glows, lianas and beards
  // of lichen carry beads of light, the caves below are mossy and the bed of the water is a garden. One field of the seed: 0 outside,
  // up to 1 in the middle of a garden (about a fifth of the land), so the glowing kinds are found together and a place is known by them.
  glow(x, z) { return this.gw >= BIO_GW ? sstep(.6, .72, vnoise(x / 170, z / 170, this.s + 779)) : 0; }
  clear(x, z, pad) { return this.gw < CLEAR_GW || !Roads.on(this, x, z, pad, true); }
  deck(x, z, m) { return !!(this.isl || this.rv) && z >= ROAD.side0 - 1 - m && z <= ROAD.side1 + 1 + m && (this.brg(x - m) || this.brg(x) || this.brg(x + m)); }
  // the deck of the bridge over a river by the lot spans the whole bed that flatAt keeps unlevel across the wide street
  brg(x) { if (this.noRoad) return false; if (this.rv) return Math.abs(x - this.rx(ROAD.c)) < (this._bw || (this._bw = 46 + Math.abs(this.rx(ROAD.side0) - this.rx(ROAD.side1)) / 2)); if (!this.isl || this.fer) return false;
    // over the whole width of the street, not only its middle: the island's shore is curved, and wherever flatAt leaves the
    // street unlevel there must be deck, or a strip of bank with reeds is left between the deck and the asphalt (the deck covers only cells
    // that are not level, Land.gen)
    const a = this.idist(x, ROAD.side0 - 1), b = this.idist(x, ROAD.c), c = this.idist(x, ROAD.side1 + 1); return Math.max(a, b, c) > -8 && Math.min(a, b, c) < this.iw + 72; }
  cedge(x) { const k = this.kx(x); return lerp(this.lz + 14, SLOT + 72, k) + (fbm(x / 180, 5.1, this.s + 73, 2) - .5) * (10 + 50 * k) * this.wind; }
  coast(x) {
    if (this.cliff) return this.cedge(x) + 12; const k = this.kx(x), c = this.cs[x < this.lx / 2 ? 0 : 1];
    let z = lerp(this.lz + (this.shore ? 20 : 58), SLOT + (c === 1 ? 300 : 66), k) + (fbm(x / 260, 7.7, this.s + 70, 2) - .5) * 60 * this.wind * k;
    if (c === 2) { const dx = Math.max(-x, x - this.lx), w = sstep(26, 120, dx) * (1 - sstep(400, 540, dx)); z = lerp(z, 30 + (fbm(x / 90, 2.2, this.s + 75, 2) - .5) * 14, w); }   // the inlet beside a cape
    return z;
  }
  // the axis of a river that runs across the street and past the side fence (rv): x at a given z
  rx(z) { const k = sstep(40, 300, Math.max(-70 - z, 0, z - this.lz - 40)); return (this.rv < 0 ? -54 : this.lx + 54) + (fbm(z / 300, 3.3, this.s + 71, 2) - .5) * 110 * this.wind * k; }
  // With next-door neighbours (a street) the river cannot bend in between their level lots to come up to the garden: it runs straight behind the row
  river(x) { if (this.cliff && !this.rs) return this.cedge(x) + 62; const k = this.kx(x); return lerp(this.lz + (this.rs && !this.cliff && !this.isl ? 96 : this.shore ? 42 : 74), SLOT + 112, this.street && !this.isl ? 1 : k) + (fbm(x / 300, 3.3, this.s + 71, 2) - .5) * 90 * this.wind * k; }
  // "natural" height without buildings and waterfalls (also fills this.m, this.f, this.b, this.sand)
  nat(x, z) {
    if (!this._nf) this.lavaReady(x, z);
    const s = this.s, e = fbm(x / 700, z / 700, s + 1, 4, this.oc(700, 4, 2.03)), st = this.site;
    let h = LG + (e - this.wet) * this.amp + (fbm(x / 64, z / 64, s + 7, 3, this.oc(64, 3, 2.03)) - .5) * 8;
    // random mountains start some distance away from the house; nearby there is only the "home" mountain
    let m = sstep(.56, .76, fbm(x / 2200, z / 2200, s + 20, 3)) * sstep(500, 1100, Math.hypot(x - this.lx / 2, z - this.lz / 2)); m = Math.max(m, this.bump(x, z, this.mx, this.mz, 560));
    this.biome(x, z);
    if (this.sw > 0) h = lerp(h, WL0 + .6 + (fbm(x / 36, z / 36, s + 57, 2, this.oc(36, 2, 2.03)) - .5) * 7, this.sw * .9 * (1 - m));                 // swamp: flat, right at the water
    if (this.ds > 0) h += this.ds * (ridged(x / 120, z / 120, s + 56, 2, this.oc(120, 2, 2.1)) * 14 + Math.max(0, WL0 + 3 - h) * .8);                 // desert: dunes and almost no water
    if (m > 0) h += Math.pow(m, 1.4) * (40 + ridged(x / 420, z / 420, s + 30, 4, this.oc(420, 4, 2.1)) * 290);
    const fb = this.bump(x, z, this.fx, this.fz, this.fr);   // the forest across the road from the house: always dry land there
    if (fb > 0 && h < LG + 3) h += (LG + 3 - h) * Math.min(1, fb * 4);
    let f = sstep(.5, .62, fbm(x / 800, z / 800, s + 40, 3, this.oc(800, 3, 2.03))); f = Math.max(f, Math.min(1, fb * 3));
    if (this.rdk === 'track') f = Math.max(f, (1 - sstep(50, 220, Math.abs(z + 20))) * (1 - sstep(1300, 1500, Math.abs(x - this.lx / 2))));   // the track runs through the trees
    if (this.wood) f = Math.max(f, Math.min(1, this.bump(x, z, this.lx / 2, this.lz / 2, 1000) * 3));
    f *= 1 - sstep(.3, .7, m);
    const ed = this.fs ? this.edge(x, z) : 0;   // the forest at the fence: level ground with dense trees
    if (ed > 0) { h = lerp(h, LG + .2 + fbm(x / 22, z / 22, s + 58, 2) * 1.4, ed); m *= 1 - ed; f = Math.max(f, ed); }
    // The cliff: behind its edge the land drops in a rock face into a local basin about 8 m deep (a gorge when a river runs there: the far side
    // rises again). The basin has its own, lower water level; a rim of dry land where it meets the rest of the world keeps the two waters apart,
    // and beyond the rim the world is the same as without the cliff.
    let wrk = 0;
    if (this.mtw) {   // mountain walls at the fence: the body of the mountain is a rounded hill, cut sheer where it meets the lot (a ledge part of the way up) and sloping to the street
      let hb = 0; for (const c of this.mtw) { const b = c.r - Math.hypot(x - c.x, z - c.z) + (vnoise(x / 70, z / 70, s + 86) - .5) * 60; if (b > 0) hb = Math.max(hb, c.h * sstep(0, c.r * .85, b)); }
      if (hb > 0 && this.wR) hb *= sstep(34, 120, Math.abs(this.rv ? x - this.rx(z) : z - this.river(x)));   // the river keeps its way: a gorge through the mountain
      if (hb > 0) {
        const a = dRect(x, z, -22, -1e5, this.lx + 22, this.lz + 22), dj = a + (vnoise(x / 13, z / 13, s + 82) - .5) * 4, lg = 3 + 7 * vnoise(x / 31, z / 31, s + 84);
        const cf = Math.min(dj <= 0 ? 0 : dj < 2 ? dj * .22 : dj < 2 + lg ? .44 : dj < 6 + lg ? .44 + (dj - 2 - lg) * .14 : 1, sstep(2, 80, z));
        const t = LG + hb * cf * (.72 + .56 * ridged(x / 150, z / 150, s + 87, 3, this.oc(150, 3, 2.1)));
        if (t > h) { h = t; const mm = sstep(6, 36, t - LG); if (mm > m) m = mm; f *= 1 - sstep(.3, .7, mm); if (a < 30 && cf > 0) wrk = 1; }
      }
    }
    let ck = 1, wl = WL0, wu = 0, wd = 0; this.crk = wrk;   // wu: how far the water level has come down from WL0 here (cells, before rounding), wd: how far it comes down at the foot of the face here
    const isl = this.isl, di = isl ? this.idist(x, z) : 0, iw = this.iw;
    if (isl && di <= 0) { h = lerp(clamp(h, WL0 + 3, LG + 5), WL0 + 3.2, sstep(-12, 0, di) * (this.cliff ? 0 : .8)); m = 0; }   // the island itself: low and dry
    if (this.cliff) {
      const d = isl ? di : z - this.cedge(x); if (d < 7 && h > LG + 1) h = lerp(LG + 1, h, sstep(8, 60, -d));   // a hill never towers over the edge
      // the face is sheer, its edge is ragged, and in places a ledge runs part of the way down
      let cf = 0;
      if (d > -3) {
        const dj = d + (vnoise(x / 13, z / 13, s + 82) - .5) * 4, a = 3 + 6 * vnoise(x / 31, 7.7, s + 84);
        cf = dj <= 0 ? 0 : vnoise(x / 70, 3.3, s + 83) < .45 ? sstep(0, 4, dj) : dj < 2 ? dj * .2 : dj < 2 + a ? .4 : dj < 4 + a ? .4 + (dj - 2 - a) * .3 : 1;
      }
      const ca = isl ? 1 - sstep(iw, iw + 90, d) : this.near(x) * (1 - sstep(1500, 2300, d)), even = this.gw >= WL_EVEN_GW;   // how much of the basin is left this far from home
      if (even) wd = (WL0 - WLB) * sstep(0, .4, ca);
      ck = cf * ca;
      if (ck > 0) {
        let lo = WLB + 8 + (h - LG) * .4; if (isl) lo = lerp(WLB - 9, lo, sstep(iw * .5, iw * .8, d)); else if (st === 'river') lo = lerp(lo, Math.max(h, WL0 + 3), sstep(190, 330, d));
        h = lerp(h, lo, ck); if (d < 17) this.crk = 1;
        // The water level is one field without a jump. Where the basin under the cliff fades back into the world (1400 cells to the
        // sides of the home, 1900 beyond the edge, around an island) it climbs from WLB to WL0 a cell at a time, ahead of the land
        // (all of it by ck = .4, where the land has gone less than half its way down), and the land of that rise stands over it (see
        // below, after the waters of the place): the basin has a rim all round; the water of the top that the rim holds leaves over
        // it by its outlets (Terr.outlet: a stream down the rise). Before, the level jumped at ck = .5 along a straight line: water
        // and its bed stood there as a wall of 40 cells, behind a thin bank that the waters of the place and of the world cut through
        if (even) { wu = (WL0 - WLB) * sstep(0, .4, ck); wl = WL0 - Math.round(wu); }
        else { if (ck > .5) wl = WLB; const rim = 1 - sstep(.08, .2, Math.abs(ck - .5)); if (rim > 0 && h < WL0 + 3) h += (WL0 + 3 - h) * rim; }
      }
    }
    if (this.geo) { h = this.geo(x, z, h, m); m = this.gm; }   // seas and rivers far from home (31_terrgeo.js)
    { const h1 = this.form(x, z, h, m, wl); if (h1 !== h || this.fm !== m) { h = h1; if (this.fm > m) { m = this.fm; f *= 1 - sstep(.3, .7, m); } if (this.fk) this.crk = 1; if (this.lf > 1) f = 0; } }   // landforms (31_terrforms.js)
    if (this.geo && (this.igf >= 0 || this.ick)) { if (this.ilf && !this.lf) this.lf = this.ilf; if (this.ick) this.crk = 1; if (this.igf >= 0) f = this.igf * (1 - sstep(.3, .7, m)); }   // an island of the open sea (31_terrgeo.js)
    const hd = this.dry ? h : -1, even = this.gw >= WL_EVEN_GW;
    this.wl = wl; WL = wl;
    this.m = m; this.f = f; this.sand = 0; this.sea = 0; this.ed = ed;
    if (this.gs && h < wl) this.sea = 1; if (this.gsd) this.sand = 1;   // the sea and the beaches of 31_terrgeo.js
    if (this.beach && z > 2 && dRect(x, z, -70, 2, this.lx + 70, this.lz + 20) < 30) this.sand = 1;
    if (isl && !this.cliff) {   // the water around the island: a sandy shore, then depth, then the far shore
      if (di > 0) { const k = 1 - sstep(iw, iw + 70, di), t = Math.min(di, iw - di + 8); h = lerp(h, Math.max(WL0 - 12, WL0 + 1.5 - t * .3), k); if (k > .5 && t < 16) this.sand = 1; if (k > .5 && this.wS) this.sea = 1; }
      else if (di > -7) this.sand = 1;
    }
    if (this.wS) {            // the sea beyond the garden: a beach, then depth; mountains remain as islands
      const dz = z - this.coast(x);
      // where the coast steps back for the lake and the river the land between the street and the sea stays dry
      if (this.ws && !isl && dz < 0 && h < wl + 3) h += (wl + 3 - h) * (this.ws < 0 ? 1 - sstep(-80, -10, x) : sstep(this.lx + 10, this.lx + 80, x)) * this.near(x);
      if (dz > -100) {
        const mk = sstep(-100, -50, dz) * (1 - sstep(.12, .4, m)) * (1 - sstep(2800, 3200, dz)) * this.near(x) * ck;
        if (mk > 0) { const t = lerp(h, dz < 0 ? wl + 1.5 - dz / 60 * (this.cliff ? 12 : 2.6) : Math.max(wl - (this.gw >= WL_EVEN_GW ? 42 - 26 * sstep(0, 8, WL0 - wl) : wl < WL0 ? 16 : 42), wl + 1.5 - dz * .18), mk); h = isl && dz < 0 ? Math.min(h, t) : t;   // around an island the sea only deepens the water, it builds no beach across it
          if (mk > .5 && dz > -64 && dz < 40 && !(isl && di > 0 && di < iw)) this.sand = 1; if (mk > .5 && dz > -12) this.sea = 1; }
      }
    }
    if (this.wL) {    // a lake with a sandy shore
      const d = (Math.hypot(x - this.lkx, z - this.lkz) + (vnoise(x / 40, z / 40, s + 72) - .5) * 24) / this.lkr;
      if (d < 225) { const t = lerp(h, d < 150 ? Math.max(wl - 16, wl + 1 - (150 - d) * .22) : wl + 1 + (d - 150) * .06, (1 - sstep(160, 225, d)) * (this.ls ? 1 : ck)); h = this.sea ? Math.min(h, t) : t; if (d < 162) { this.sand = 1; this.sea = 0; } }
    }
    // the rim of the basin under the cliff: where the water level is on its way between the two, the land stands above it (the seas and
    // the lakes of both sides end at a shore; only the river below cuts through, its bed following the level down)
    if (wu > 0 && wl > WLB && h < wl + 3 && !(hd >= 0 && Math.abs(hd - h) < .5)) h = lerp(h, wl + 3, sstep(0, 3, wd) * (1 - sstep(WL0 - WLB - 3, WL0 - WLB, wu)));   // (wd: on the face the level falls all the way within a few cells, so all of the face is dry)
    if (this.wR) {   // a river in a wide valley; it fades out in the mountains. Next to the sea it runs on one side only
      // u — along the flow from the mouth (seaward > 0), lat — across it; the funnel of the mouth is up to twice as wide as the river
      const R = this.rm, sd = this.rv; let d, u = 0, lat = 0, mk0;
      if (sd) { lat = x - this.rx(z); d = Math.abs(lat); u = R ? z - R.z : 0; mk0 = sstep(-1000, -700, z) * (R ? 1 - sstep(20, 80, u) : 1 - sstep(1100, 1700, z)); }
      else { d = Math.abs(z - this.river(x)); if (R) { u = (x - R.x) * R.e; lat = z - R.z; }
        mk0 = this.near(x) * (this.rs ? 1 : ck) * (R ? 1 - sstep(20, 80, u) : this.rs ? (this.rs < 0 ? 1 - sstep(-70, 0, x) : sstep(this.lx, this.lx + 70, x)) : 1); }
      const fn = R ? sstep(-110, 0, u) : 0; d /= 1 + .9 * fn;
      if (d < 95) { const k = d / 20, mk = (1 - sstep(25, 95, d)) * (sd ? 1 - sstep(.5, .8, m) : 1 - sstep(.1, .35, m)) * mk0;
        const t = lerp(h, d < 20 ? wl - .5 - 7 * (1 - k * k) * (1 - .45 * fn) : wl - .5 + (d - 20) * .07, mk); if (st === 'river' && !isl) h = t; else if (t < h) h = t; if (d < 25 && mk > .5 && h > wl - 9) this.sand = 1;
        if (R && d < 30 && (u < 0 || Math.hypot(u - 4, lat * .8) < 46)) this.sea = 0; }   // up to the bar it is river water: no swell
      if (R) {   // the bar: a crescent of sand under the water around the mouth
        const r = Math.hypot(u - 4, lat * .8), b = (1 - sstep(0, 13, Math.abs(r - 46))) * sstep(-18, 12, u) * (.75 + .25 * vnoise(x / 17, z / 17, s + 74));
        if (b > 0 && h < wl - 1.6) { h = lerp(h, wl - 1.6, b); if (b > .5) this.sand = 1; }
      }
    }
    // the water of the world never reaches the cliff edge (it would hang there as a wall): the last metres before the edge stay dry
    // (since WL_EVEN_GW: wherever the level falls at the foot by more than a step, not by how near the home it is: where the cliff fades
    // out, half of that rise left the water of the top a cell under its level, over a face that is dry; the crack of a rift stays as it is)
    if (this.cliff && wl === WL0 && h < WL0 + 3 && !(even && hd >= 0 && Math.abs(hd - h) < .5)) { const d = isl ? di : z - this.cedge(x); if (d > -34 && d < 12) h = lerp(h, WL0 + 3, sstep(-34, -14, d) * (even ? sstep(0, 3, wd) : isl ? 1 : this.near(x))); }
    const F = this.fer;   // the fairway of the ferry between its two quays: deep enough everywhere
    if (F && (x - F.xi) * F.e > 0 && (x - F.xm) * F.e < 0) { const k = 1 - sstep(15, 22, Math.abs(z - F.z)); if (k > 0 && h > WL0 - 6) h = lerp(h, WL0 - 6, k); }
    // the crack of a rift is dry, unless other water took its place (since WL_EVEN_GW: took it, not touched it: where a sea or the rise
    // of the cliff top fades out it moved the floor by a hair, and the crack filled to the brim there, 40 cells of water with a wall)
    if (even ? hd >= 0 && Math.abs(hd - h) < .5 : hd === h) { this.wl = 0; WL = 0; } else if (hd >= 0) { this.lf = 0; this.lq = 0; }
    if (this.dl > 0) {   // lava met this water: black stone stands in it (see Terr.lavaPlan)
      const t = this.dw + .6 + 2.6 * Math.sqrt(this.dl); if (t > h) { h = t; if (this.lf !== 4) { this.lf = 4; this.lq = 2; } this.sand = 0; this.f = 0; }
    }
    return h;
  }
  // The land as the decisions of the coarse levels see it (where a town, an airport, the line of a road or a footpath goes;
  // docs/WORLDGEN.md rule 1): nat without what a finer level adds. The lava flows of an awake volcano are traced from its crater
  // (Terr.lavaPlan: a flow is hundreds of samples of the land) and only shape its own flanks, which no town or road line takes.
  // Heights (a road's profile, the columns) still read nat: the bed of a flow is there.
  natC(x, z) { const n = this._nf; this._nf = 1; const h = this.nat(x, z); this._nf = n; return h; }
  // 1 near the home → 0 far along the street: the chosen location (sea, river) only shapes the neighbourhood,
  // the rest of the world depends on the seed alone
  near(x) { return 1 - sstep(1100, 1700, Math.abs(x - this.lx / 2)); }
  // is there a building on this street slot? The home neighbourhood follows the "Neighbours" option,
  // further away towns come and go along the street depending on the seed only
  // The road to town (mkLink) needs the street from the far side of the home up to its junction, so a dead end or a ring lies just
  // beyond that junction, and only when the junction is close to home; without a road to town the street ends a lot or two from the home.
  roadPlan(force, ferry) {
    const v = k => hash2(this.s, k, 977), rv = v(30), re = Math.floor(v(32) * 3), lz = this.lz;
    if (this.link === undefined) this.mkLink();
    // no street anywhere; the neighbours of the row near home stay as a hamlet in the wild (the towns further along the street are gone with it)
    if (this.noRoad) { this.rdk = 'none'; this.rdx0 = 1e9; this.rdx1 = -1e9; this.rdi0 = this.n0; this.rdi1 = this.n1; return; }
    if (force === 'road') force = rv < .3 ? 'through' : rv < .56 ? 'dead' : rv < .78 ? 'loop' : 'grid'; else if (force === 'highway') force = 'through';
    const k = this.link, hx = this.lx / 2;
    let rdk = force || (rv < .24 ? 'through' : rv < .46 ? 'dead' : rv < .64 ? 'loop' : rv < .84 ? 'grid' : 'track');
    // An island with a ferry instead of the bridge (about half of the islands that have a road to town far enough from the water; ferry: 1 / 0 forces it
    // in tests): the street comes from the junction with that road and ends on the shore in a quay with a turning place, where the bus has its last stop.
    // The island keeps a short lane from its own quay past the house. e — the direction from the home to the mainland quay, xi / xm — the faces of the
    // two quays, z — the line the ferry sails along, i0 — where the lane of the island ends, cx — the middle of the turning place, slot — the lot of
    // the ferrymen's house (always built).
    if (this.isl && !this.cliff && k && Math.abs(k.x - hx) > this.lx / 2 + this.iw + 260 && (ferry == null ? v(34) < .5 : ferry)) {
      const e = -k.sg, fz = Math.round(ROAD.c + .5); let xi = hx, xm, i0 = hx, n = 0;
      while (this.idist(xi, fz) < -3 && n++ < 400) xi += e; xm = xi; n = 0;
      while (this.idist(xm, fz) < this.iw + 15 && n++ < 600) xm += e; n = 0;
      while (this.idist(i0, fz) < -16 && n++ < 400) i0 -= e;
      // the turning place: a paved circle of R by the street on the far side (since QUAY_GW the top of its loop on the lane next to the houses), its loop L (the circle the bus line drives) and, since QUAY_GW,
      // the bend of the same radius from the loop into the lane back: centre D, and bx — how far from cx (towards town) it meets that lane
      const q = this.gw >= QUAY_GW, L = q ? QUAY_L : 28, R = L + (q ? QUAY_SW + 2 : 8), cx = xm + e * (R + 2), zl = (ROAD.ln[1] - ROAD.ln[-1]) / (2 * L);
      const bx = q ? 2 * L * Math.sqrt(1 - zl * zl) : 42; let slot = Math.floor((xm + e * 82) / SLOT) + (e > 0 ? 1 : -1);
      this.fer = { e, xi, xm, z: fz - .5, i0, cx, slot };
      rdk = rdk === 'track' ? 'track' : 'through';
      this.rdc = { x: cx, z: q ? ROAD.ln[1] - L : ROAD.z1 + 1 - R, R, L, bx, ring: 0, side: -e, term: 1 }; this.rz0 = this.rdc.z - R - 8;
      if (q) this.rdc.D = [cx + e * bx, this.rdc.z - 2 * L * zl];
      if (e > 0) { this.rdx0 = xm; this.rdi0 = Math.ceil(xm / SLOT); } else { this.rdx1 = xm; this.rdi1 = Math.floor(xm / SLOT) - 1; }
      let hs = Math.round(cx + e * (bx + 20)); while (crossAt(hs - 12) || crossAt(hs + 12) || Math.abs(((hs - 32) % 64 + 64) % 64 - 32) > 20) hs += e * 4;   // the last stop of the bus: right behind the turning place
      k.hs = hs;
    }
    if (rdk === 'grid' && (this.shore || this.cliff || this.fb || !this.town || this.isl)) rdk = 'through';
    if (rdk !== 'track' && (this.rv || this.mt || this.nbl || this.nbr)) rdk = 'through';   // a wall, an inlet or a river beside the lot: the street simply passes by   // the back street needs free land behind the gardens
    if ((rdk === 'dead' || rdk === 'loop') && k && Math.abs(k.x - hx) > 900) rdk = 'through';
    this.rdk = rdk;
    if (rdk === 'dead' || rdk === 'loop') {
      const Rr = rdk === 'dead' ? 24 : 64, sd = k ? -k.sg : v(31) < .5 ? -1 : 1, E = k ? k.x + sd * (2 * Rr + 42) : sd > 0 ? (re + 1) * SLOT : -re * SLOT, cx = E - sd * (Rr + 2);
      this.rdc = { x: cx, z: ROAD.z1 - Rr, R: Rr, ring: rdk === 'loop' ? 1 : 0, side: sd };
      if (sd > 0) { this.rdx1 = cx; this.rdi1 = Math.floor(E / SLOT) - 1; } else { this.rdx0 = cx; this.rdi0 = Math.ceil(E / SLOT); }
      this.rz0 = this.rdc.z - Rr - 8;
    }
    if (rdk === 'grid') this.rz1 = this.gz + 51;
    // The street is a finite piece, and each open end runs on as a road to the nearest settlement
    // on its side (Roads.spurs). se0 / se1: the end at rdx0 / rdx1 is such an open end.
    const far = 1400, lo = Math.round(Math.min(hx - far, k ? k.x - 220 : 1e9)), hi = Math.round(Math.max(hx + far, k ? k.x + 220 : -1e9));
    if (this.rdx0 < -1e8) { this.rdx0 = lo; this.rdi0 = Math.max(this.rdi0, Math.ceil(lo / SLOT)); this.se0 = 1; }
    if (this.rdx1 > 1e8) { this.rdx1 = hi; this.rdi1 = Math.min(this.rdi1, Math.floor(hi / SLOT) - 1); this.se1 = 1; }
  }
  // is the street a dirt track at x (the 'track' kind, around home only: far away it is the usual asphalt)
  trk(x) { return this.rdk === 'track' && Math.abs(x - this.lx / 2) < 1500; }
  // does a cross street of the 'grid' kind run through lot i instead of a house
  gridX(i) { return this.rdk === 'grid' && i >= -12 && i <= 13 && ((i - 3) % 5 + 5) % 5 === 0; }
  // does another road meet the home street at x, so that a street lamp would stand in its mouth: the link road to the nearest town (mkLink)
  // or a road of the world (35_roads.js) crossing the sidewalk at (x, z)
  joins(x, z) {
    if (this.link === undefined) this.mkLink(); const k = this.link; if (k && Math.abs(x - k.x) <= k.w + 4) return true;
    return typeof Roads !== 'undefined' && !!Roads.on && Roads.on(this, x + .5, z + .5, 4);
  }
  // the street surface at a cell: 0 — none (the usual ground), 1 asphalt, 2 sidewalk, 3 curb, 4 marking, 5 bare earth of the track
  road(x, z) {
    if (z < this.rz0 || z > this.rz1) return 0;
    let s = 0;
    const F = this.fer;
    if (z >= ROAD.side0 && z <= ROAD.side1 && (x >= this.rdx0 && x <= this.rdx1 || F && (x - F.i0) * F.e >= 0 && (x - F.xi) * F.e <= 0)) {
      if (this.trk(x) && !this.brg(x)) { const d = z - ROAD.c + .5; s = d >= -10 && d <= 11 && (d >= 4 && d <= 6 || d >= -5 && d <= -3) || d >= -10 && d <= 11 && hash2(x, z, 5) < .3 ? 5 : 0; }   // two ruts with grass between
      else if (this.hw) s = z === ROAD.z0 || z === ROAD.z1 || Math.abs(z - ROAD.c) < 1 && ((x % 20) + 20) % 20 < 10 ? 4 : 1;   // a highway: shoulders instead of sidewalks, solid edge lines, no crossings
      else if (z < ROAD.z0 || z > ROAD.z1) s = z === ROAD.z0 - 1 || z === ROAD.z1 + 1 ? 3 : 2;
      else if (crossAt(x)) s = (((x % 3) + 3) % 3) < 2 && z > ROAD.z0 && z < ROAD.z1 ? 4 : 1;   // zebra crossing
      else s = Math.abs(z - ROAD.c) < 1 && ((x % 20) + 20) % 20 < 10 ? 4 : 1;
    }
    const c = this.rdc;
    if (c && (!c.D || z <= ROAD.z1)) {   // (a big turning place of QUAY_GW stops at the edge of the street by the houses)
      const d = c.D ? Math.min(Math.hypot(x - c.x, z - c.z), this.rdcBend(x, z)) : Math.hypot(x - c.x, z - c.z);
      if (d <= c.R + 1) s = d > c.R ? (s === 1 || s === 4 ? s : 3) : !c.ring || d >= c.R - 27 ? 1 : d >= c.R - 28 ? 3 : 0;   // the turning circle; the ring keeps a green in the middle
      else if (d <= c.R + 7 && !s) s = 2;
    }
    if (F && (x - F.xi) * F.e > 0 && (x - F.xm) * F.e < 0) return 0;   // the water between the two quays of the ferry
    if (this.rdk === 'grid') {
      const gx0 = -12 * SLOT + 68, gx1 = 13 * SLOT + 108, zb = z - this.gz;
      if (zb >= 10 && zb <= 51 && x >= gx0 && x <= gx1) s = zb < 17 || zb > 44 ? (zb === 16 || zb === 45 ? 3 : 2) : (zb === 30 || zb === 31) && ((x % 20) + 20) % 20 < 10 ? 4 : 1;   // the back street
      const i = Math.floor(x / SLOT);
      if (this.gridX(i) && z > ROAD.z1 && zb < 17) {   // a cross street in the middle of its lot
        const dx = Math.abs(x - i * SLOT - 88);
        if (dx <= 13) s = 1; else if (dx <= 20 && z >= 0 && !s) s = dx === 14 ? 3 : 2;
      }
    }
    return s;
  }
  // the bend out of the loop of a ferry turning place (Terr.rdc.D, QUAY_GW) as a distance comparable with the one to the middle of the circle: R at
  // the paved edge, less inside. The bend is the quarter of a circle L round D, on the side of the water above D; it is paved from QUAY_W inside
  // its arc out to R round D (the swing of the front of a bus on its outer side)
  rdcBend(x, z) {
    const c = this.rdc, D = c.D, dx = (x - D[0]) * c.side, dz = z - D[1];
    if (dx < 0 || dz < 0) return 1e9;
    const r = Math.hypot(dx, dz); return c.R + Math.max(c.L - QUAY_W - r, r - c.R);
  }
  built(i) {
    if (i === 0) return false;
    if (this.fer && i === this.fer.slot) return true;   // the house of the ferrymen by the quay
    if (i < this.rdi0 || i > this.rdi1 || this.gridX(i)) return false;
    if (this.isl && (i + 1) * SLOT > -this.iw - 190 && i * SLOT < this.lx + this.iw + 190) return false;   // the island and the water around it   // the street does not reach there, or a cross street runs through
    // near home: how far the row of houses reaches and how many gaps it has depends on the seed; the grocery two lots down is always there
    const n0 = this.n0, n1 = this.n1;
    if (i === this.ls || (i < 0 && i >= -this.nbl) || (i > 0 && i <= this.nbr)) return false;   // the lake, a mountain wall, an inlet of the sea or the river lies instead of that neighbour
    if (i >= n0 && i <= n1) return !!this.town && (i === 1 || i === -1 ? this.street : i === 2 || hash2(i, 16, this.s + 977) < this.dens);
    if (Math.abs(i) < 10) return false;
    const v = Math.floor(i / 16), k = ((i % 16) + 16) % 16; return k < 3 + Math.floor(hash2(v, 7, this.s + 90) * 6);
  }
  // flatness: 1 — a level area at LG (lot, road, town)
  flatAt(x, z) {
    let fl = 1 - sstep(0, 70, dRect(x, z, -20, ROAD.side0 - 4, this.lx + 20, this.lz + 20));
    if ((this.shore || this.cliff) && z > this.lz + 3) fl = Math.min(fl, 1 - sstep(0, this.cliff ? 9 : 20, z - this.lz - 3));   // on the shore the beach starts right behind the fence
    if (this.trk(x)) fl = Math.max(fl, 1 - sstep(0, 22, dRect(x, z, this.rdx0, ROAD.c - 14, this.rdx1, ROAD.c + 14)));   // a track is narrow: the trees stand right at it
    else fl = Math.max(fl, 1 - sstep(0, 46, dRect(x, z, this.rdx0, ROAD.side0 - 2, this.rdx1, 2)));
    const F = this.fer; if (F) fl = Math.max(fl, 1 - sstep(0, 46, dRect(x, z, Math.min(F.i0, F.xi), ROAD.side0 - 2, Math.max(F.i0, F.xi), 2)));   // the lane of a ferry island
    const c = this.rdc; if (c) fl = Math.max(fl, 1 - sstep(0, 46, (c.D ? Math.min(Math.hypot(x - c.x, z - c.z), this.rdcBend(x, z)) : Math.hypot(x - c.x, z - c.z)) - c.R - 8));
    if (this.rdk === 'grid' && z > -50 && z < this.gz + 100) {
      fl = Math.max(fl, 1 - sstep(0, 46, dRect(x, z, -12 * SLOT + 66, this.gz + 8, 13 * SLOT + 110, this.gz + 53)));
      const i = Math.floor(x / SLOT); for (let k = i - 1; k <= i + 1; k++) if (this.gridX(k)) fl = Math.max(fl, 1 - sstep(0, 46, dRect(x, z, k * SLOT + 66, -1, k * SLOT + 110, this.gz + 53)));
    }
    if (this.fs) fl *= 1 - this.edge(x, z);   // no clearing between the lot and the forest at its fence
    if (this.mtw && z > 2 && fl > 0 && dRect(x, z, -22, -1e5, this.lx + 22, this.lz + 22) > 0) for (const c of this.mtw) fl *= 1 - sstep(10, 50, c.r - Math.hypot(x - c.x, z - c.z));   // a wall starts right there, with no level apron
    // the slots of the street are level; the home slot with the sea or a lake behind the garden only as deep as the lot, so the shore comes up
    // to the back fence (a level slot used to fill in the water right behind a shallow lot). A river with neighbours runs behind the row (see river)
    if (z > -80 && z < SLOT + 80) { const i = Math.floor(x / SLOT), sh = this.shore && !(this.site === 'river' && this.street && !this.isl);
      for (let k = i - 1; k <= i + 1; k++) if ((k === 0 && this.street) || this.built(k)) fl = Math.max(fl, k === 0 && sh ? 1 - sstep(0, 20, dRect(x, z, 0, 0, SLOT, this.lz + 3)) : 1 - sstep(0, 60, dRect(x, z, k * SLOT, 0, k * SLOT + SLOT, SLOT))); }
    const fl0 = fl;
    if (this.rv) fl *= sstep(22, 44, Math.abs(x - this.rx(z)));   // the river beside the lot keeps its bed, under the street too
    if (this.isl) { const d = this.idist(x, z), w = this.iw; fl = d < 0 ? fl * (1 - sstep(-7, -1, d)) : d < w + 30 ? 0 : fl * sstep(w + 30, w + 70, d); }   // level ground ends at the shore of the island
    if (F) {   // the quays of the ferry: level ground right up to their faces, on the island a pad as wide as the lane, on the mainland the street with its turning place
      const a = (x - F.xi) * F.e, b = (x - F.xm) * F.e;
      if (b >= 0) fl = Math.max(fl, fl0);
      else if (a <= 0 && a > -30) fl = Math.max(fl, 1 - sstep(0, 5, Math.max(ROAD.side0 - 2 - z, z - 2)));
    }
    return fl;
  }
  // waterfall: a rock ledge with a stream and a pool. One per 900×900 "square" in the mountains (+ the home one on the nearest mountain)
  // Its water goes on down the slope: the plunge pool and the stream are laid by Terr.stream (31_terrforms.js) the first time a point near it is asked for.
  fall(gx, gz, home) {
    const key = home ? 'h' : gx + ',' + gz; let w = this.falls.get(key); if (w !== undefined) return w;
    if (this.gw >= FALL_GW) { w = this.fallOn(gx, gz, home); if (this.falls.size > 4000) this.falls.clear(); this.falls.set(key, w); return w; }
    // The ledge faces -z, so the fall wants a place where the land drops away that way: the water then has a slope to run down.
    // A few candidate spots, the one with the steepest drop in front wins (the home fall always stands, the others need a real drop).
    const q = this.q; this.q = 0;   // cached: always at full detail
    let x = 0, z = 0, best = -1e9, ok = 0, x0, z0;
    if (home) { const st = this.site; x0 = Math.round(this.mx - this.ms * (st === 'sea' ? 150 : 250)); z0 = Math.round(this.mz - (st === 'sea' ? 250 : 330)); }
    for (let i = 0; i < (home ? 16 : 6); i++) {   // the home fall: its old place first, then a 5 × 3 grid of spots around it
      const cx = home ? x0 + (i ? ((i - 1) % 5 - 2) * 55 : 0) : Math.round((gx + .2 + hash2(gx, gz, this.s + 61 + i * 7) * .6) * 900), cz = home ? z0 + (i ? (Math.floor((i - 1) / 5) - 1) * 60 : 0) : Math.round((gz + .2 + hash2(gx, gz, this.s + 62 + i * 7) * .6) * 900);
      const h = this.nat(cx, cz), good = home || !(this.m < .5 || this.vo || this.lf || this.flatAt(cx, cz) > 0); if (!good) continue;
      if (home && (this.m < .3 || this.flatAt(cx, cz) > 0) && !(cx === x0 && cz === z0)) continue;
      const d = h - Math.max(this.nat(cx, cz - 22), this.nat(cx, cz - 44)) + (home && cx === x0 && cz === z0 ? 3 : 0);   // the old place of the home fall keeps a small edge
      if (d > best) { best = d; x = cx; z = cz; ok = 1; }
    }
    const base = ok ? Math.max(WL0, Math.round(this.nat(x, z))) : 0; this.q = q;
    const hm = this.home; if (!home && hm && Math.abs(x - hm.x) < 900 && Math.abs(z - hm.z) < 900) ok = 0;   // the home fall has its valley to itself
    w = !ok || (!home && (best < 5 || hash2(gx, gz, this.s + 63) > .65)) ? null : { x, z, base, top: Math.min(LSY - 40, base + 110 + Math.floor(hash2(gx, gz, this.s + 64) * 60)), half: 30 };
    if (this.falls.size > 4000) this.falls.clear(); this.falls.set(key, w); return w;   // (a pure cache: the home fall is kept in this.home)
  }
  // Worlds since FALL_GW: a waterfall is a step of the mountain itself. Before, the ledge was a block of rock 110 to 170 cells over its
  // foot wherever the land in front of it dropped by 5 cells, and the home one stood without any condition: on a gentle slope (and
  // every slope here is gentler than that block) it was a tower of 20 to 35 m with water running off it, the land behind it far below
  // its top. Now the top of the ledge is the lowest land along its back edge (across its whole width, so the ledge is cut into the
  // slope and nothing of it stands over what is behind), a fall is at least FALL_MIN high, and a place is found where the mountain
  // gives that: of a grid of spots in the square (the home fall: around its place on the mountain behind the house) the one with the
  // highest real step wins. One law for the home fall and the wild ones: where no slope is steep enough there is no waterfall.
  fallOn(gx, gz, home) {
    const q = this.q, hm = this.home, half = 30; this.q = 0; let w = null, x0 = 0, z0 = 0;
    if (home) { const st = this.site; x0 = Math.round(this.mx - this.ms * (st === 'sea' ? 150 : 250)); z0 = Math.round(this.mz - (st === 'sea' ? 250 : 330)); }
    for (let i = 0; i < (home ? 35 : 25); i++) {   // the home fall: a 7 × 5 grid of spots on the mountain behind the house; a wild one: a spot in each cell of a 5 × 5 grid of its square
      const u = home ? i % 7 : i % 5, v = home ? Math.floor(i / 7) : Math.floor(i / 5);
      const cx = home ? x0 + (u - 3) * 55 : Math.round((gx + .1 + (u + hash2(gx * 5 + u, gz * 5 + v, this.s + 61)) * .16) * 900), cz = home ? z0 + (v - 1) * 60 : Math.round((gz + .1 + (v + hash2(gx * 5 + u, gz * 5 + v, this.s + 62)) * .16) * 900);
      if (!home && hm && Math.abs(cx - hm.x) < 900 && Math.abs(cz - hm.z) < 900) continue;   // the home fall has its valley to itself
      const h = this.nat(cx, cz); if (this.m < .5 || this.vo || this.lf || this.flatAt(cx, cz) > 0) continue;   // in the mountains, on rock that is no volcano and no table land
      const base = Math.max(WL0, Math.round(h)); let back = LSY - 40;
      if (this.nat(cx, cz + FALL_D + 2) < base + FALL_MIN) continue;   // (the cheap look first)
      for (let dx = -half; dx <= half && back >= base + FALL_MIN; dx += 10) for (let dz = 0; dz <= 8; dz += 4) back = Math.min(back, this.nat(cx + dx, cz + FALL_D + dz));
      // open ground in front of it (no slope that climbs again before the pool), and the mountain goes on up behind it: the water of a fall comes from above
      const top = Math.min(Math.floor(back), base + 170), d = top - base; if (d < FALL_MIN || Math.max(this.nat(cx, cz - 22), this.nat(cx, cz - 44)) > base + 4 || this.nat(cx, cz + FALL_D + 64) < top) continue;
      if (!w || d > w.top - w.base) w = { x: cx, z: cz, base, top, half };
    }
    this.q = q; return w;
  }
  fallNear(x, z) {
    const h = this.home; if (h && Math.abs(x - h.x) < 80 && z > h.z - 60 && z < h.z + 90) return h;
    const gx = Math.floor(x / 900), gz = Math.floor(z / 900), w = this.fall(gx, gz, false);
    return w && Math.abs(x - w.x) < 80 && z > w.z - 60 && z < w.z + 90 ? w : null;
  }
  // A spring: ground water comes out on a slope and runs down as a brook (the same traced stream as under a waterfall, Terr.stream).
  // One per 900 × 900 square at most (the squares of the waterfalls: a brook stays inside its square), on high ground with a real drop
  // below it; of a few candidate spots the one over the steepest drop wins.
  spring(gx, gz) {
    const key = 's' + gx + ',' + gz; let w = this.falls.get(key); if (w !== undefined) return w;
    const q = this.q, rdk = Roads.ok(this); this.q = 0; let x = 0, z = 0, best = 5, hb = 0;
    if (hash2(gx, gz, this.s + 931) < .55) for (let i = 0; i < 5; i++) {
      const cx = Math.round((gx + .2 + hash2(gx, gz, this.s + 932 + i * 7) * .6) * 900), cz = Math.round((gz + .2 + hash2(gx, gz, this.s + 933 + i * 7) * .6) * 900);
      const h = this.nat(cx, cz); if (h < this.wl + 24 || this.vo || this.lf || this.cl || this.dry || this.flatAt(cx, cz) > 0 || dRect(cx, cz, 0, 0, this.lx, this.lz) < 260 || this.wstop(cx, cz, h, rdk) || rdk && (Roads.reach(this, cx, cz, 20) || [0, -16, 16].some(ox => [0, -16, 16].some(oz => Roads.on(this, cx + ox, cz + oz, 16, 1))))) continue;   // (not where its own brook would stop: on a way, a path, by a village)
      let lo = h; for (let a = 0; a < 8; a++) lo = Math.min(lo, this.nat(cx + Math.cos(a * TAU / 8) * 30, cz + Math.sin(a * TAU / 8) * 30));
      if (h - lo > best) { best = h - lo; x = cx; z = cz; hb = h; }
    }
    this.q = q; w = best > 5 ? { x, z, base: Math.round(hb), spring: 1 } : null;
    if (this.gw >= FALL_GW) { const g = this.melt(gx, gz, rdk); if (g) w = g; }   // the ice of the heights is a source too, and one that never fails: it comes before the spring of its square
    const f = w && this.fall(gx, gz, false), hm = this.home; if (f && Math.hypot(f.x - x, f.z - z) < 160 || w && hm && Math.hypot(hm.x - x, hm.z - z) < 260) w = null;   // a waterfall keeps its valley
    this.falls.set(key, w); return w;
  }
  springAt(x, z) {
    if (this.q || this._nr || this.gw < SPRING_GW) return null;   // (_nr: the ground of a harbour, as in fallAt below)
    const w = this.spring(Math.floor(x / 900), Math.floor(z / 900)); if (!w) return null;
    const S = this.stream(w); if (!(S.n >= 12)) return null;   // a spring whose water has nowhere to run does not come out
    return Math.hypot(x - w.x, z - w.z) < 9 || S.n && x >= S.x0 - 9 && x <= S.x1 + 9 && z >= S.z0 - 9 && z <= S.z1 + 9 ? w : null;
  }
  // Melt water (worlds since FALL_GW): where a mountain stands in the permanent snow (the line Land.surf whitens the heights from), the
  // ice feeds a stream at the lower edge of that snow, the snout: a source by the law of the springs (the same basin, the same traced
  // brook, the same places it keeps off), only it draws no lot, since the ice does not run out: every square whose land reaches the
  // snow has its stream. Of a grid of spots under the snow line with snow in reach above, the snout over the steepest drop wins.
  melt(gx, gz, rdk) {
    const q = this.q, SL = LG + MELT_H; this.q = 0; let w = null, best = 5;
    for (let i = 0; i < 25; i++) {
      const u = i % 5, v = Math.floor(i / 5), px = Math.round((gx + .1 + (u + hash2(gx * 5 + u, gz * 5 + v, this.s + 951)) * .16) * 900), pz = Math.round((gz + .1 + (v + hash2(gx * 5 + u, gz * 5 + v, this.s + 952)) * .16) * 900);
      const h0 = this.nat(px, pz); if (h0 >= SL || h0 < SL - 60 || this.m < .5) continue;   // a spot just under the snow of a mountain
      let qx = 0, qz = 0, hq = SL; for (let a = 0; a < 8; a++) { const x = px + Math.cos(a * TAU / 8) * 90, z = pz + Math.sin(a * TAU / 8) * 90, h = this.nat(x, z); if (h > hq) { hq = h; qx = x; qz = z; } }
      if (hq <= SL) continue;
      let t0 = 0, t1 = 1; for (let k = 0; k < 6; k++) { const t = (t0 + t1) / 2; if (this.nat(px + (qx - px) * t, pz + (qz - pz) * t) < SL) t0 = t; else t1 = t; }   // where the line from the spot up to the snow crosses the snow line
      const cx = Math.round(px + (qx - px) * t0), cz = Math.round(pz + (qz - pz) * t0), h = this.nat(cx, cz);
      if (this.vo || this.lf || this.cl || this.dry || this.flatAt(cx, cz) > 0 || this.wstop(cx, cz, h, rdk) || rdk && (Roads.reach(this, cx, cz, 20) || [0, -16, 16].some(ox => [0, -16, 16].some(oz => Roads.on(this, cx + ox, cz + oz, 16, 1))))) continue;
      let lo = h; for (let a = 0; a < 8; a++) lo = Math.min(lo, this.nat(cx + Math.cos(a * TAU / 8) * 30, cz + Math.sin(a * TAU / 8) * 30));
      if (h - lo > best) { best = h - lo; w = { x: cx, z: cz, base: Math.round(h), spring: 1, melt: 1 }; }
    }
    this.q = q; if (!w) return null;
    const f = this.fall(gx, gz, false), hm = this.home; return f && Math.hypot(f.x - w.x, f.z - w.z) < 160 || hm && Math.hypot(hm.x - w.x, hm.z - w.z) < 260 ? null : w;   // a waterfall keeps its valley
  }
  // the waterfall whose ledge, plunge pool or stream may reach a point (the stream is only laid at full detail)
  fallAt(x, z) {
    if (this._nr) return null;   // the ground a harbour is worked out from (Port.h) has no ways and none of the waters that wait on the ways
    const h = this.home, gx = Math.floor(x / 900), gz = Math.floor(z / 900);
    for (let i = 0; i < 2; i++) {
      const w = i ? this.fall(gx, gz, false) : h; if (!w) continue;
      if (Math.abs(x - w.x) < 80 && z > w.z - 60 && z < w.z + 90) { this.stream(w); return w; }
      if (!this.q) { const S = this.stream(w); if (S.n && x >= S.x0 - 9 && x <= S.x1 + 9 && z >= S.z0 - 9 && z <= S.z1 + 9) return w; }
    }
    return null;
  }
  // final surface height (fractional) + this.m/f/b/flat/pool/rk/sand
  // ---- the road to town ----
  // From the far side of the home street a road runs straight across the country (along z, at the x of the town) to the nearest
  // settlement on that side and enters it as its main avenue (see Settle.plan). Its height follows the land with a limited slope:
  // it cuts through hills, crosses water on a causeway, and meets the street at LG and the town at its level.
  mkLink() {
    this.link = null; if (!Settle.on || this.noRoad) return;
    const q = this.q, hx = this.lx / 2, g0 = Math.floor(hx / ST_G); this.q = 0;
    let best = null, bd = Infinity;
    for (let gz = -1; gz >= -2 && !best; gz--) for (let gx = g0 - 2; gx <= g0 + 2; gx++) {
      const s = Settle.cell(this, gx, gz).s; if (!s) continue;
      const d = Math.hypot(s.x - hx, s.z) * (s.kind ? 1 : 2.2); if (d >= 3600) continue;   // a town or a city rather than a village
      const g = (Math.abs(s.y - LG) + 2) / Math.max(1, Math.ceil((ROAD.side0 - s.z - s.R + 10) / 8) - 4), e = g > 1 ? d * g * g : d;   // and one the road climbs to gently
      if (e < bd) { bd = e; best = s; }
    }
    if (best) {
      const s = best, x = s.x, z0 = ROAD.side0, z1 = s.z + s.R - 10, n = Math.ceil((z0 - z1) / 8), pr = new Float32Array(n + 1);
      // fa, fb — the flat steps at the street and at the town end, u — the steepest grade (cells up per 8 cells). With 6 + 14 flat steps and
      // 1 per 8 a high or near town did not fit: the two ends pulled apart and the land between them kept a wall (half the worlds)
      // (worlds since RD_FIT_GW: at a city the flat reaches across its ring road, 22 steps. With 14 the road was still climbing under the
      // outer half of the ring, 3 cells under it: where the ring passed on a viaduct its parapet stood across the road, seed 1548020161)
      let fa = 6, fb = this.gw >= RD_FIT_GW && s.kind === 2 ? 22 : 14, u = 1; const dy = Math.abs(s.y - LG);
      if (n - fa - fb + 2 < dy + 2) { fa = fb = 3; u = Math.max(1, (dy + 2) / Math.max(1, n - fa - fb + 2)); }
      const pin = i => i < fa ? LG : i > n - fb ? s.y : null;
      for (let i = 0; i <= n; i++) { const p = pin(i); pr[i] = p != null ? p : Math.max(WL + 3, this.nat(x, z0 - i * 8)); }
      // at most u cells up or down per 8 cells: first never above the land (cuttings), then never below what the two ends allow
      for (let i = 1; i <= n; i++) pr[i] = Math.min(pr[i], pr[i - 1] + u);
      for (let i = n - 1; i >= 0; i--) pr[i] = Math.min(pr[i], pr[i + 1] + u);
      for (let i = 0; i <= n; i++) pr[i] = Math.max(pr[i], LG - Math.max(0, i - fa + 1) * u, s.y - Math.max(0, n - fb + 1 - i) * u, WL + 3 - Math.max(0, 5 - i) * 9);
      for (let it = 0; it < 2; it++) { let a = pr[0], b = pr[0]; for (let i = 0; i <= n; i++) { const c = pr[i], d = pr[Math.min(n, i + 1)], e = pr[Math.min(n, i + 2)]; pr[i] = (a + b + c + d + e) / 5; a = b; b = c; } }
      const ka = fa > 3 ? 3 : 1, kb = fb > 14 ? 18 : fb > 10 ? 10 : 1;   // the ends kept level after the smoothing (only the very ends when the flats are short: no kink)
      for (let i = 0; i <= n; i++) { const p = pin(i); if (p != null && (i < ka || i > n - kb)) pr[i] = p; }
      const sg = hx >= x ? 1 : -1; let hs = Math.round(hx + sg * 30); while (crossAt(hs - 12) || crossAt(hs + 12) || Math.abs(((hs - 32) % 64 + 64) % 64 - 32) > 20) hs += sg * 4;   // the home bus stop: clear of the zebra and of the street lamps
      this.link = { s, x, z0, z1, n, pr, w: 20, sg, hs };
    }
    this.q = q;
  }
  linkH(z) { const k = this.link, t = clamp((k.z0 - z) / 8, 0, k.n - 1e-6), i = Math.floor(t); return lerp(k.pr[i], k.pr[i + 1], t - i); }
  at(x, z) {
    if (this.link === undefined) this.mkLink();
    const rn = Roads.on && this.q <= 64 && !this._nr ? Roads.near(this, x, z) : undefined;   // the road network (35_roads.js); looked up first as well
    const ap = this.q <= 400 ? Air.at(this, x, z) : null;   // an airport (38_air.js); looked up first as well
    const pt = this.q <= 400 ? Port.at(this, x, z) : null;   // a sea port (38_port.js); looked up first as well
    const wf = this.fallAt(x, z);   // looked up first: finding a waterfall for the first time samples other points
    const os = this.outsAt(x, z, this._os || (this._os = []));
    const sp = this.springAt(x, z);
    // the flags of the point are cleared after every lookup above: finding a port, an airport, a waterfall or an outlet for the first time
    // asks the world at other points, and what those leave in the flags is theirs (cleared before the lookups, the first ask of a point
    // off every way came back with the road class of the last point a search for a sea port had sampled; tools/gen/determinism.mjs)
    this.rd = 0; this.rdb = 0; this.dk = null; this.rdg = 0; this.rrl = 99; this.rtn = 0; this.tn = 0; this.tnc = 0;
    let h = this.nat(x, z), wl = this.wl; const hn = h;
    const fl = this.flatAt(x, z); this.flat = fl; this.pool = 0; this.run = 0; this.rk = this.crk;   // run: the water of this point runs (Terr.bed): its level steps down along the stream
    if (fl > 0) { h = fl > .999 ? LG : h + (LG - h) * fl;   // level means level: the street (Land: flat > .999) lies at LG, not a cell lower where deep water is under the ramp
      if (fl > .97 && !(this.beach && z > 2)) this.sand = 0; if (fl > .5) { this.lf = 0; this.lq = 0; this.cl = 0; } }
    else if (this.q <= 400 && !this._nr && Settle.pad(this, x, z, h)) { h = this.h; if (this.flat) { this.lf = 0; this.lq = 0; this.cl = 0; } }   // a levelled town or village
    else {
      const w = wf;
      if (w) { const m = this.m, f = this.f, b = this.b, sd = this.sand, se = this.sea, dx = Math.abs(x - w.x);
        if (this.gw >= FALL_GW) {   // the ledge is a nose of rock: level across the middle, its flanks fall away to the sides and stand back from the face (it was a box)
          const e = Math.max(0, dx - 10); if (z >= w.z + e * .7 && z < w.z + 56 && dx <= w.half) { const t = w.top - (dx < 5 ? 3 : Math.round(e * 1.3 + (e ? hash2(x >> 1, z >> 1, 5) * 3 : 0))); if (t > h) { h = t; this.rk = 1; } } }
        else if (z >= w.z && z < w.z + 56 && dx <= w.half) { const t = w.top - (dx < 5 ? 3 : 0) + (dx < 5 ? 0 : hash2(x >> 2, z >> 2, 5) * 4 | 0); if (t > h) { h = t; this.rk = 1; } }     // the rock ledge (the channel at the top is 3 lower)
        // the plunge pool: a stone bowl sunk to the level of the lowest ground around it; its rim never stands lower than the water
        const S = w.st, lp = w.lp, pd = Math.hypot(x - w.x, z - (w.z - 11));
        if (pd < 11) { h = Math.min(h, lp - 6 + sstep(3, 11, pd) * 5); this.pool = lp; this.rk = 1; }
        else if (pd < 14 && h < lp) { h = lp; this.rk = 1; }
        else if (S.n && !this.q && !(z >= w.z && z < w.z + 56 && dx <= w.half)) {
          h = this.bed(S, x, z, h);   // the stream (Terr.bed); on dry land it ends in a pond the ground holds
        }
        this.m = m; this.f = f; this.b = b; this.sea = se; this.sand = this.rk ? 0 : sd; }
      if (sp) { const m = this.m, f = this.f, b = this.b, sd = this.sand, se = this.sea, S = sp.st, lp = sp.lp, pd = Math.hypot(x - sp.x, z - sp.z);
        // the spring: a small basin of stones the water wells up in, its rim never under the water; then the brook
        if (pd < 4) { h = Math.min(h, lp - 2 + sstep(1, 4, pd)); this.pool = lp; this.rk = 1; }
        else if (pd < 6 && h < lp) { h = lp; this.rk = 1; }
        else if (S.n) h = this.bed(S, x, z, h);
        this.m = m; this.f = f; this.b = b; this.sea = se; this.sand = this.rk ? 0 : sd; }
      if (os.length) { this.shut = 0; this.wl = wl; for (const o of os) { h = this.bed(o.st, x, z, h); if (this.rk) this.sand = 0; } if (this.shut && this.pool < wl) wl = this.pool; }   // the outlets of the waters of the top (Terr.outlet)
    }
    // the road to town: the land is levelled to the road across its width and blends back over the next 40 cells
    if (this.cl) { this.pool = this.cl; this.rk = 1; }   // the lake of a sleeping volcano
    const k = this.link; this.lk = 0;
    // (worlds since RD_FIT_GW: where the home street is a track, level only 14 cells either side of its middle, the road to town is
    // levelled up to that middle. It began at the far edge of a full street, 12 cells beyond what a track levels: where the track lies in
    // a cutting its bank stood across the mouth of the road, a ridge 15 cells high, seed 567378838 at 810,-53.
    // And at its town the road reaches 4 cells into the town's own ground. It ended at R - 10 while the ground of a grown town ends at
    // R - 12, and the skirt of a town leaves water alone: over a river the two rows between were a moat 27 deep across the avenue,
    // seed 1548020161 at 2207,-1967)
    const lg = this.gw >= RD_FIT_GW;
    if (k && z <= (lg && this.trk(k.x) ? ROAD.c : k.z0 + 1) && z >= k.z1 - (lg ? 4 : 0) && x > k.x - 56 && x < k.x + 56) {
      const d = Math.abs(x - k.x), w = 1 - sstep(k.w + 2, k.w + 42, d);
      if (w > 0) { h += (this.linkH(z) - h) * w; if (w > .5 && d > k.w && this.gw >= CUT_DRY_GW && h < wl + 1) h = wl + 1;   // (the bank of a way, as Span.lay)
        if (w > .5) { this.pool = 0; this.rk = 0; this.sand = 0; if (w > this.flat) this.flat = w; } if (d <= k.w) this.lk = 1; }
    }
    this.wl = wl; WL = wl;   // (the hooks above may have asked other points: the ways below look at the level of this one)
    const hp = h, fp = this.flat;   // the land as the pads left it, before the ways
    if (rn) h = Roads.apply(this, x, z, rn, h);
    if (ap) h = Air.pad(this, ap, x, z, h);
    if (pt) h = Port.pad(this, pt, x, z, h);
    // An earthwork makes no water and lets none out, and no way lies under water. A way whose cells lie under the water level of their
    // place and under no deck (a road under the cliff that reaches with its width over the edge, where the water of the top stands 40
    // cells higher; a road held low by the village it leaves, across a marsh) is drained: its cells take the level under it, and the
    // inner half of its skirt is a bank (Span.lay). Any other land an earthwork took down, dry by nature, never goes under the water
    // of its place: the bank that held a lake still holds it. Before, such land filled: a wedge of water that ended in a wall at the road
    // Since OUT_GW "dry" is the land as it lay before the earthwork that took it down, not only as nature had it: a levelled lot that
    // stood over the shallows of a lake and that the skirt of a railway cutting then lowered used to be half drained (where nature was
    // a hair over the level) and half flooded (where it was a hair under): water over dry land along a line. A levelled place is drained
    // only when it is itself what lies under the level (a yard of a way, a pad in a hollow), never because a way's skirt dipped into it
    if (Math.floor(h) < wl && this.gw >= CUT_DRY_GW && !this.pool) {
      const way = (this.rd && this.rd !== 5 || this.lk) && !this.rdb && !this.rtn && !this.tn, hd = this.gw >= OUT_GW ? Math.max(hn, hp) : hn;
      if (way || this.flat >= .99 && hd >= wl && (this.gw < OUT_GW || fp < .99 || hp < wl)) wl = wl > WLB && h >= WLB ? WLB : 0;
      else if (hd >= wl) h = Math.min(hd, wl + 1);
    }
    this.wl = wl; WL = wl; this.h = h; return h;
  }
  // giant trees (giant mushrooms in the mushroom forest) around a column: a 56×56 grid, at most one per cell
  giants(x0, z0, x1, z1, out) {
    const G = 56, R = 110;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      let g;
      {   // the giant of a cell is remembered (the trees under its crown ask for it again and again)
        const key = (gx + 32768) * 65536 + (gz + 32768); g = this.gc.get(key);
        if (g === undefined) { const q0 = this.q, w0 = WL; this.q = 0; g = this.giant1(gx, gz); this.q = q0; WL = w0; if (this.gc.size > 20000) this.gc.clear(); this.gc.set(key, g); }
      }
      if (g && !(g.x + g.H * .5 < x0 || g.x - g.H * .5 > x1 || g.z + g.H * .5 < z0 || g.z - g.H * .5 > z1)) out.push(g);
    }
    return out;
  }
  giant1(gx, gz) {
    const G = 56, s = this.s, r = hash2(gx, gz, s + 101), x = Math.floor((gx + .15 + hash2(gx, gz, s + 102) * .7) * G), z = Math.floor((gz + .15 + hash2(gx, gz, s + 103) * .7) * G);
    const h = this.at(x, z), b = this.b;
    if (this.flat > 0 || h < WL + 3 || this.m > .45 || this.pool || this.sand || this.rk || this.lf > 1 || this.deck(x, z, 16) || !this.clear(x, z, 18)) return null;   // (its roots reach 16 cells)
    if (this.ed > 0 && dRect(x, z, 0, 0, this.lx, this.lz) < 44) return null;   // the crown of a giant would hang over the house
    if (b === 8 ? r > .3 : (b === 1 || b === 2 || b === 6 || b === 7 || r > this.f * .92)) return null;
    if (this.gw >= TRUNK_GW && this.cavOpen(x, z, h, 8)) return null;   // (the trunk is up to 7.5 cells; asked last: it asks other points)
    const H = (b === 8 ? 60 : 110) + Math.floor(hash2(gx, gz, s + 104) * (b === 8 ? 70 : 95));
    return { x, z, y: Math.floor(h), H, r: 4 + hash2(gx, gz, s + 105) * 3.5, seed: (gx * 73856093) ^ (gz * 19349663) ^ s, kind: hash2(gx, gz, s + 106) < .3 ? 1 : 0, b };
  }
  // cloud-like crowns of a giant tree: [cx, cy, cz, rx, ry] (ellipsoids, rz = rx)
  clumps(t) {
    const R = RNG(t.seed), n = 6 + R.int(0, 3), out = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + R() * .8, rho = i === 0 ? 0 : t.H * (.07 + R() * .12), rx = t.H * (.13 + R() * .07);
      out.push([t.x + Math.cos(a) * rho, t.y + t.H * (.72 + (i === 0 ? .14 : R() * .2 - .06)), t.z + Math.sin(a) * rho, rx, rx * (.62 + R() * .2)]);
    }
    // spreading lower limbs (not for the slim birch-like giants): a few flatter lobes further out
    if (!(t.b === 0 && t.kind)) for (let i = 0, m = 3 + R.int(0, 2), a0 = R() * TAU; i < m; i++) {
      const a = a0 + i / m * TAU + R() * .5, rho = t.H * (.22 + R() * .1), rx = t.H * (.1 + R() * .05);
      out.push([t.x + Math.cos(a) * rho, t.y + t.H * (.48 + R() * .14), t.z + Math.sin(a) * rho, rx, rx * (.5 + R() * .2)]);
    }
    return out;
  }
  // the branching skeleton of a giant tree (memoised): the crown volume is the union of its clumps
  giant(t) {
    return Flora.get('g' + Flora.wid(this) + ':' + t.seed + ':' + t.H + ':' + t.b + ':' + (t.kind || 0) + ':' + t.r + ':' + t.x + ',' + t.y + ',' + t.z, () => {
      const H = t.H, sak = t.b === 5, aut = t.b === 4, slim = t.b === 0 && t.kind;
      const env = this.clumps(t).map(c => [c[0], c[1], c[2], c[3] * (sak ? 1.25 : slim ? .95 : 1.08), c[4] * (sak ? .8 : 1.05)]);
      return Flora.grow({ x: t.x, y: t.y, z: t.z, seed: t.seed, top: H * (sak ? .28 : slim ? .46 : .33), env, n: 720, D: 4, di: H * .2, dk: 7, r0: t.r,
        lean: .05, tropism: [0, sak ? -.08 : aut ? .05 : .12, 0], leaf: sak ? 7 : 6.2, roots: 7 + (t.seed >>> 5) % 4, rootL: H * .3, rootR: t.r * .55, ground: (x, z) => Math.floor(this.at(x, z)) });
    });
  }
  // the skeleton of an ordinary broadleaf tree (oak, maple, birch, sakura, acacia, jungle and swamp trees), memoised
  tree(t, kind) {
    return Flora.get('t' + Flora.wid(this) + ':' + t.seed + kind + ':' + t.H + ':' + t.x + ',' + t.y + ',' + t.z, () => {
      const H = t.H, x = t.x + .5, z = t.z + .5, y = t.y, R = RNG(t.seed + 5);
      const r0 = H > 26 ? 1.25 : H > 17 ? .9 : .6;
      let env, top = H * .38, tropism = [0, .1, 0], leaf = 2.6 + H * .05, n = 70 + H * 3;
      if (kind === 'acacia') { const hh = 6 + (H >> 1), rx = Math.max(6, H * .42); env = [[x, y + hh + 1, z, rx, 2.6], [x + (R() - .5) * rx * .7, y + hh, z + (R() - .5) * rx * .7, rx * .6, 2.2]]; top = hh * .55; tropism = [0, -.05, 0]; leaf = 2.3; }
      else if (kind === 'jungle') { env = [[x, y + H * .82, z, Math.max(4, H * .27), Math.max(3, H * .2)]]; top = H * .6; }
      else if (kind === 'birch') { env = [[x, y + H * .64, z, Math.max(3.5, H * .19), H * .34]]; top = H * .36; tropism = [0, .25, 0]; leaf = 2.2; }
      else if (kind === 'swamp') { const rx = Math.max(4, H * .3); env = [[x, y + H * .66, z, rx, rx * .65]]; top = H * .42; tropism = [0, -.06, 0]; }
      else { const rx = Math.max(4, H * .32), cy = y + H * .7; env = [[x, cy, z, rx, rx * .78]]; if (H > 20) env.push([x + (R() - .5) * rx, cy + (R() - .3) * rx * .4, z + (R() - .5) * rx, rx * .7, rx * .6]); }
      return Flora.grow({ x: t.x, y, z: t.z, seed: t.seed, top, env, n, D: 2, di: Math.max(7, H * .32), dk: 2.4, r0, lean: .06, tropism, leaf,
        roots: H > 15 ? 3 + (t.seed >>> 7) % 3 : 0, rootL: H * .24, rootR: r0 * .8, ground: (x, z) => Math.floor(this.at(x, z)) });
    });
  }
  // homes of wild animals: burrows, dens, caves, nests, hives, sheds... A 64×64 grid, at most one per cell, the kind depends on the habitat.
  // { key, x, z, y, kind, sp — species id, n — residents, d — entrance direction 0..3 (+x, +z, −x, −z), top — height of a nest, wx, wz — water for swimmers, seed }
  lairs(x0, z0, x1, z1, out) { return this.rares(x0, z0, x1, z1, this.lairs0(x0, z0, x1, z1, out)); }
  // the ordinary homes only (the odds of the land keep off them; the rare homes in turn keep off the odds, see rare)
  lairs0(x0, z0, x1, z1, out) {
    const G = 64, R = 14, s = this.s;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const key = (gx + 32768) * 65536 + (gz + 32768); let l = this.lc.get(key);
      if (l === undefined) { l = this.lair(gx, gz, key); if (this.lc.size > 4000) this.lc.clear(); this.lc.set(key, l); }
      if (l && l.x + R >= x0 && l.x - R <= x1 && l.z + R >= z0 && l.z - R <= z1) out.push(l);
    }
    return out;
  }
  // the homes of the creatures of fairy tales: a coarse grid per kind (RARE_LAIR), keys after every key of the 64-cell grid
  rares(x0, z0, x1, z1, out) {
    const R = 24;   // the widest of them (a hoard) reaches this far from its middle
    for (let j = 0; j < RARE_LAIR.length; j++) {
      const q = RARE_LAIR[j], G2 = q.G;
      for (let gz = Math.floor((z0 - R) / G2); gz <= Math.floor((z1 + R) / G2); gz++) for (let gx = Math.floor((x0 - R) / G2); gx <= Math.floor((x1 + R) / G2); gx++) {
        const key = (RARE_GX + j * 900 + gx + 32768) * 65536 + (gz + 32768), M = this.rc || (this.rc = new Map()); let l = M.get(key);   // (a cache of their own: the 64-cell homes keep theirs as it was)
        if (l === undefined) { const q0 = this.q; this.q = 0; l = this.rare(j, gx, gz, key); this.q = q0; if (M.size > 2000) M.clear(); M.set(key, l); }   // always at full detail, whatever scale asked
        if (l && l.x + R >= x0 && l.x - R <= x1 && l.z + R >= z0 && l.z - R <= z1) out.push(l);
      }
    }
    return out;
  }
  // a town or a village within m cells of its edge at (x, z)
  nearTown(x, z, m) {
    if (typeof Settle === 'undefined' || !Settle.on) return false;
    const cx = Math.floor(x / ST_G), cz = Math.floor(z / ST_G);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = Settle.cell(this, cx + a, cz + b).s; if (s && Math.hypot(s.x - x, s.z - z) < s.R + m) return true; }
    return false;
  }
  // a rare home in cell (gx, gz) of the grid of RARE_LAIR[j]: one roll of the dice for the cell, then a few spots in it for land that fits
  rare(j, gx, gz, key) {
    const q = RARE_LAIR[j], G = q.G, s = this.s, H = k => hash2(gx, gz, s + 900 + j * 37 + k);
    if (H(0) > q.p) return null;
    const odds = typeof Odds !== 'undefined';   // worlds with the odds and ends of the land (33_odds.js)
    for (let t = 0; t < 6; t++) {
      let x = Math.floor((gx + .1 + H(1 + t * 2) * .8) * G), z = Math.floor((gz + .1 + H(2 + t * 2) * .8) * G), ring = null;
      if (q.odd && odds) {   // fairies live over a fairy ring of the odds near the spot (the ring is drawn there)
        ring = Odds.over(this, x - 120, z - 120, x + 120, z + 120, []).filter(o => o.kind === q.odd).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
        if (!ring || Math.floor(ring.x / G) !== gx || Math.floor(ring.z / G) !== gz) continue; x = ring.x; z = ring.z;   // (a ring of this cell only)
      }
      if (x > -300 && z > ROAD.side0 - 300 && x < this.lx + 300 && z < this.lz + 300) continue;             // never by the home: a find is far away
      if (z > ROAD.side0 - 60 && z < SLOT + 60) continue;                                                  // nor by the street
      if (this.nearTown(x, z, 250)) continue;                                                                // nor in or by a town or a village
      const h = this.at(x, z); if (this.flat > 0 || this.pool || this.lf > 1 || h < WL + 3 || this.deck(x, z, 16)) continue;
      if (ring) { this.at(x, z); return this.rareAt(j, q, key, gx, gz, x, z, ring.y, H); }   // (the odds chose its land)
      if (!q.ok(this)) continue;
      if (odds && Odds.over(this, x - q.r, z - q.r, x + q.r, z + q.r, []).length) continue;               // no well or ruin inside a den
      let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) { const v = this.at(x + Math.cos(i * .785) * q.r * .7, z + Math.sin(i * .785) * q.r * .7); lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (hi - lo > q.st) continue;                                                                        // a ledge or a level spot, not a cliff face
      let shade = false; for (const g of this.giants(x - q.r, z - q.r, x + q.r, z + q.r, [])) if (Math.hypot(g.x - x, g.z - z) < g.r + q.r) shade = true; if (shade) continue;
      if (this.gw >= TRUNK_GW && q.kind === 'hoard' && this.trunks(x, z, q.r + 2)) continue;   // nor where the hollow of the dragon's cave would cut a tree off its trunk
      this.at(x, z); return this.rareAt(j, q, key, gx, gz, x, z, Math.floor(h), H);
    }
    return null;
  }
  rareAt(j, q, key, gx, gz, x, z, y, H) {
    return { key, x, z, y, kind: q.kind, sp: q.sp, n: q.n, d: Math.floor(H(30) * 4), top: y, wx: 0, wz: 0, seed: (gx * 73856093) ^ (gz * 19349663) ^ this.s ^ (j + 1) * 83492791, b: this.b, rare: 1, r: q.r };
  }
  // (worlds since TRUNK_GW) the trunk of an ordinary tree stands within r of (x, z): a hollow dug there would cut it through
  trunks(x, z, r) { const q0 = this.q, w0 = WL; let hit = false; for (const t of this.smalls(x - r, z - r, x + r, z + r, [])) if (Math.hypot(t.x - x, t.z - z) < r) { hit = true; break; } this.q = q0; WL = w0; return hit; }
  // (worlds since TRUNK_GW) a cave opens to the sky within m cells of (x, z), whose ground is h: the sphere of a passage comes within three
  // cells of the surface there (Land.gen cuts a sphere out to r × 1.14, the jitter of its rim). Asks other points: the state at(x, z) set is gone
  cavOpen(x, z, h, m) {
    const q0 = this.q, w0 = WL; let hit = false;
    for (const c of this.caves(x - m, z - m, x + m, z + m, [])) { const n = c.n; for (let j = 0; j < n.length && !hit; j += 4) { const r = n[j + 3] * 1.14; if (n[j + 1] + r >= h - 3 && Math.hypot(n[j] - x - .5, n[j + 2] - z - .5) < r + m) hit = true; } if (hit) break; }
    this.q = q0; WL = w0; return hit;
  }
  lair(gx, gz, key) {
    const G = 64, s = this.s, H = k => hash2(gx, gz, s + 300 + k);
    if (H(0) > .62) return null;
    let x = Math.floor((gx + .2 + H(1) * .6) * G), z = Math.floor((gz + .2 + H(2) * .6) * G);
    if (x > -40 && z > ROAD.side0 - 30 && x < this.lx + 40 && z < this.lz + 40) return null;             // not next to the home lot
    if (z > ROAD.side0 - 24 && z < SLOT + 24 && (this.built(Math.floor(x / SLOT)) || z < 24)) return null;   // not on the street or on a neighbour's lot
    for (const t of this.giants(x - 14, z - 14, x + 14, z + 14, [])) if (Math.hypot(t.x - x, t.z - z) < t.r + 13) return null;   // not under a giant tree
    if (this.gw >= PEN_GW && this.penNear(x, z, 18)) return null;   // nor in a pen or on its pasture (79_pen.js)
    let h = this.at(x, z); if (this.flat > 0 || this.pool || this.lf > 1 || this.deck(x, z, 14)) return null;
    let wx = 0, wz = 0, shore = false;
    if (h < WL + 3) {   // near the water: look for the shoreline (dry land next to water)
      let found = false;
      for (let t = 0; t < 12 && !found; t++) { const a = H(20 + t) * TAU, r = 3 + t * 2.2, px = Math.floor(x + Math.cos(a) * r), pz = Math.floor(z + Math.sin(a) * r), ph = this.at(px, pz);
        if (ph >= WL && ph < WL + 2.5 && !this.flat && !this.pool) for (let q = 0; q < 8; q++) { const b = q / 8 * TAU, qx = px + Math.cos(b) * 9, qz = pz + Math.sin(b) * 9; if (this.at(qx, qz) < WL - 1.5) { x = px; z = pz; wx = qx; wz = qz; found = true; break; } } }
      if (!found) return null;
      h = this.at(x, z); shore = true;
    }
    const b = this.b, m = this.m, f = this.f, sea = this.sea, y = Math.floor(h), r = H(3), r2 = H(4);
    const pick = list => { let t = 0; for (const e of list) t += e[3]; let u = r * t; for (const e of list) { u -= e[3]; if (u <= 0) return e; } return list[0]; };
    let e;
    if (shore) e = b === 1 ? null : sea ? pick([['rocknest', 'seagull', 2, 3], ['crabs', 'crab', 3, 3], ['sandnest', 'turtle', 1, 2]]) : pick([['reednest', 'duck', 3, 4], ['reednest', 'swan', 2, 2], ['reeds', 'frog', 2, 3], ['sandnest', 'turtle', 1, 1]]);
    else if (m > .3) e = pick([['eyrie', 'eagle', 1, 3], ['cave', 'wolf', 2, 2], ['cave', 'bear', 1, 2], ['bed', 'goat', 2, 2], ['bed', 'sheep', 3, 1]]);
    else if (b === 2 || b === 6) {   // the dry lands: camels live there, by an oasis in the desert and on a bed of dry grass in the savanna
      if (r > (b === 2 ? .55 : .3)) return null;
      if (b === 2) { let lo = 1e9, hi = -1e9; for (let i = 0; i < 8; i++) { const q = this.at(x + Math.cos(i * .785) * 8, z + Math.sin(i * .785) * 8); lo = Math.min(lo, q); hi = Math.max(hi, q); } this.at(x, z); if (hi - lo > 5) return null; }   // an oasis wants a hollow, not the crest of a dune
      e = b === 2 ? ['oasis', 'camel', 3, 1] : ['bed', 'camel', 2, 1];
    }
    else if (b === 1) e = pick([['cave', 'wolf', 2, 2], ['rookery', 'penguin', 5, 3]]);
    else if (f > .45 || b === 3 || b === 4 || b === 7 || b === 8) e = pick([['den', 'fox', 2, 3], ['cave', 'bear', 1, 2], ['cave', 'wolf', 2, 1.5], ['hollow', 'squirrel', 2, 3], ['leafpile', 'hedgehog', 1, 2], ['burrow', 'rabbit', 2, 2], ['snag', 'sparrow', 3, 2], ['hive', 'bee', 3, 2], ['bed', 'deer', 2, 2]]);
    else e = pick([['burrow', 'rabbit', 3, 4], ['hive', 'bee', 3, 2], ['leafpile', 'hedgehog', 1, 1.5], ['shed', 'cow', 2, 1.5], ['shed', 'sheep', 3, 1.5], ['shed', 'horse', 2, 1.5], ['shed', 'goat', 2, 1], ['shed', 'pig', 2, 1], ['coop', 'chicken', 3, 2], ['den', 'fox', 1, 1.5], ['snag', 'sparrow', 3, 2], ['bed', 'deer', 2, 1.5]]);
    if (!e) return null;
    if (this.gw >= TRUNK_GW && (e[0] === 'cave' || e[0] === 'den' || e[0] === 'burrow') && this.trunks(x, z, 16)) return null;   // its hollow would cut a tree off its trunk
    if (this.gw >= FARM_HL_GW && this.onField(x, z, 12)) return null;   // (not on a field: its machines work all of it, 79_farm.js — a den or a leaf pile in the wheat would stop a combine)
    const kind = e[0], hh = kind === 'snag' ? 9 + Math.floor(r2 * 7) : kind === 'eyrie' ? 13 + Math.floor(r2 * 6) : kind === 'rocknest' ? 3 : 0;
    return { key, x, z, y, kind, sp: e[1], n: Math.max(1, e[2] - (r2 < .35 ? 1 : 0)), d: Math.floor(H(5) * 4), top: y + hh, wx, wz, seed: (gx * 73856093) ^ (gz * 19349663) ^ s, b };
  }
  // landscape props that span several cells (so they are not cut at column borders): fallen logs, stumps, berry bushes, boulders,
  // flower patches, termite mounds, ice spikes, pumpkins, stone lanterns, driftwood, rocks in the surf. A 26×26 grid, at most one per cell.
  props(x0, z0, x1, z1, out) {
    const G = 26, R = 8, s = this.s;
    for (let gz = Math.floor((z0 - R) / G); gz <= Math.floor((z1 + R) / G); gz++) for (let gx = Math.floor((x0 - R) / G); gx <= Math.floor((x1 + R) / G); gx++) {
      const key = (gx + 32768) * 65536 + (gz + 32768); let p = this.pc.get(key);
      if (p === undefined) { p = this.prop(gx, gz); if (this.pc.size > 20000) this.pc.clear(); this.pc.set(key, p); }
      if (p && p.x + R >= x0 && p.x - R <= x1 && p.z + R >= z0 && p.z - R <= z1) out.push(p);
    }
    return out;
  }
  // is a field plot (crop) within r cells of (x, z)? Worlds since FARM_HL_GW keep the plots free of rocks and trees: the machines of the
  // farming year drive every cell of them (79_farm.js). Moves the probe (this.at): ask before at() of the spot itself
  onField(x, z, r) { for (const [dx, dz] of [[0, 0], [-r, -r], [r, -r], [-r, r], [r, r]]) { this.at(x + dx, z + dz); if (!this.flat && this.crop(x + dx, z + dz, this.b, this.m, this.f)) return true; } return false; }
  prop(gx, gz) {
    const G = 26, s = this.s, H = k => hash2(gx, gz, s + 400 + k);
    if (H(0) > .6) return null;
    const x = Math.floor((gx + .15 + H(1) * .7) * G), z = Math.floor((gz + .15 + H(2) * .7) * G);
    if (x > -12 && z > ROAD.side0 - 8 && x < this.lx + 12 && z < this.lz + 12) return null;
    if (this.deck(x, z, 8)) return null;
    if (this.gw >= PEN_GW && this.penNear(x, z, 10)) return null;   // pens and pastures stay clear (79_pen.js)
    const F = this.fer; if (F && Math.abs(z - F.z) < 26 && (x - F.xi) * F.e > -10 && (x - F.xm) * F.e < 10) return null;
    { const q = this.berth(); if (q && x >= q.box[0] - 3 && x <= q.box[2] + 3 && z >= q.box[1] - 3 && z <= q.box[3] + 3) return null; }   // the berth of the boathouse stays clear   // the fairway of the ferry stays clear
    if (this.gw >= FARM_HL_GW && this.onField(x, z, 8)) return null;
    const h = this.at(x, z); if (this.flat > 0 || this.pool || this.lf > 1) return null;
    const b = this.b, m = this.m, f = this.f, r = H(3), y = Math.floor(h);
    const pick = list => list[Math.floor(r * list.length) % list.length];
    let kind;
    if (h < WL) { if (h < WL - 7 || b === 7 || b === 1) return null; kind = 'searock'; }
    else if (this.sand) kind = b === 2 ? 'spire' : pick(['driftwood', 'boulder', 'driftwood']);
    else if (h < WL + 2) return null;
    else if (m > .3) kind = 'boulder';
    else if (b === 1) kind = pick(['boulder', 'ice', 'drift', 'drift']);
    else if (b === 2) kind = pick(['spire', 'boulder', 'bones']);
    else if (b === 3) kind = pick(['bush', 'patch', 'boulder', 'log']);
    else if (b === 4) kind = pick(['log', 'pumpkin', 'stump', 'bush', 'pumpkin']);
    else if (b === 5) kind = pick(['lantern', 'boulder', 'patch', 'bush']);
    else if (b === 6) kind = pick(['spire', 'spire', 'boulder']);
    else if (b === 7) kind = pick(['log', 'stump', 'driftwood']);
    else if (b === 8) kind = pick(['shrooms', 'shrooms', 'boulder', 'log']);
    else if (f > .45) kind = pick(['log', 'stump', 'bush', 'boulder', 'log']);
    else kind = pick(['bush', 'patch', 'patch', 'boulder']);
    return { x, z, y, kind, b, d: Math.floor(H(4) * 4), seed: (gx * 83492791) ^ (gz * 19349663) ^ s, r: H(5) };
  }
  // The tree of a cell of the 30×30 grid (memoised), or null. The rules, in order:
  //   where — as before: dry level ground off the roads; how dense — the biome, thinned and thickened by a noise (glades and
  //     dense woods), and every cell is taken in a thicket (th: a slow noise over wooded land);
  //   who — the species that rules the stand (a slow noise walks through the list of the biome), others mix in; willows at the
  //     water, the mountain species higher up, the dark one in a thicket; palms, cacti and mushrooms stay as they were (no sp);
  //   how tall — the age of the stand (a slow noise), older in a thicket, plus the tree's own luck; one in eight is a youngster;
  //     under the crown of a giant and beside the lot a tree stays low.
  small(gx, gz) {
    const key = (gx + 32768) * 65536 + (gz + 32768); let t = this.smc.get(key); if (t !== undefined) return t;
    const G = 30, s = this.s, q0 = this.q, w0 = WL, U = k => hash2(gx, gz, s + k); this.q = 0; t = null;
    const r = U(111), x = Math.floor((gx + .1 + U(112) * .8) * G), z = Math.floor((gz + .1 + U(113) * .8) * G);
    const fld = this.gw >= FARM_HL_GW && this.onField(x, z, 5);
    const pn = this.gw >= PEN_GW && this.penNear(x, z, this.gw >= PEN_WAY_GW ? 20 : 14);   // no tree in a pen, on the pasture of a fold or on the way between them; further back since gw 83: no crown over the fence (79_pen.js)
    const h = this.at(x, z), b = this.b, f = this.f, m = this.m, ed = this.ed, sand = this.sand, wl = WL, beach = sand && (b === 0 || b === 2 || b === 3 || b === 6);
    if (!(fld || pn || this.flat > 0 || h < wl + 2 || m > .5 || this.pool || this.rk || this.lf > 1 || this.deck(x, z, 3) || !this.clear(x, z, 4) || this.gw >= TRUNK_GW && this.cavOpen(x, z, h, 2))) {
      const BS = SP_BIOME[b], wood = !BS || b === 6 ? 0 : b ? 1 : sstep(.3, .5, f), th = wood * sstep(.6, .72, vnoise(x / 230, z / 230, s + 131));
      const dens = sand ? (beach ? .16 : 0) : Math.max(!BS ? TREE_DENS[b] : b ? TREE_DENS[b] * (.45 + 1.5 * vnoise(x / 90, z / 90, s + 134)) : .08 + f * .7, ed * .6, th);
      if (r <= dens) {
        const k = Math.floor(U(115) * 5), palm = beach || (b === 2 && h < wl + 5) ? 1 : 0, y = Math.floor(h), seed = (gx * 83492791) ^ (gz * 19349663) ^ s;
        let sp = null, H = 12 + Math.floor(U(114) * 26), R = 17;
        if (BS && !palm && !sand && !(b === 3 && k < 1)) {
          const L = BS.t, n = L.length, r2 = U(116);
          sp = BS.w && h < wl + 4 && r2 < .7 ? BS.w : BS.a && m > .3 && r2 < .75 ? BS.a : BS.d && th > .5 && r2 < .6 ? BS.d : r2 < .62 ? L[Math.floor(vnoise(x / 190, z / 190, s + 132) * 4.3 * n) % n] : L[Math.floor(U(117) * n)];
          const S = SP[sp]; let cap = LSY - y - 28, a = clamp(vnoise(x / 260, z / 260, s + 133) * 1.7 - .35 + th * .35 + (U(114) - .5) * .6, 0, 1);
          if (wood < .5) a = a * .55 + .15;   // open land: a middling tree with room around it
          if (U(118) < .13) a *= .15;
          const dl = dRect(x, z, 0, 0, this.lx, this.lz); if (ed > 0 || dl < 70) cap = Math.min(cap, 14 + dl * 2.2);
          if (b !== 1 && b !== 7) for (const g of this.giants(x, z, x, z, [])) { const d = Math.hypot(g.x - x, g.z - z); if (d < g.r + 5) cap = 0; else if (d < g.H * .36) cap = Math.min(cap, g.H * .3); }
          H = Math.round(Math.min(cap, S.H[0] + (S.H[1] - S.H[0]) * Math.pow(a, 1.25)));
          if (H < 6) sp = null; else R = Math.ceil(Sp.reach(sp, H));
        }
        if (sp || !BS || palm || sand || (b === 3 && k < 1)) t = { x, z, y, H: sp ? H : 12 + Math.floor(U(114) * 26), k: !sp && b === 3 ? 0 : k, seed, b, palm, sp, th, R };
        if (t && sp && this.gw >= FARM_HL_GW && R > 5 && this.onField(x, z, R)) t = null;   // (nor a crown over a field: the header of a combine turning on the headland would run into it)
      }
    }
    this.q = q0; WL = w0; if (this.smc.size > 30000) this.smc.clear(); this.smc.set(key, t); return t;
  }
  // The undergrowth: a 10×10 grid, at most one thing per cell (memoised). In a wood: ferns, bushes,
  // young trees of the stand, stumps and fallen trunks, all of it denser in a thicket; in open land a few bushes and tussocks.
  unders(x0, z0, x1, z1, out) {
    for (let gz = Math.floor((z0 - 24) / 10); gz <= Math.floor((z1 + 24) / 10); gz++) for (let gx = Math.floor((x0 - 24) / 10); gx <= Math.floor((x1 + 24) / 10); gx++) {
      const p = this.under(gx, gz); if (p && p.x + p.R >= x0 && p.x - p.R <= x1 && p.z + p.R >= z0 && p.z - p.R <= z1) out.push(p);
    }
    return out;
  }
  under(gx, gz) {
    const key = (gx + 32768) * 65536 + (gz + 32768); let p = this.uc.get(key); if (p !== undefined) return p;
    const s = this.s, U = k => hash2(gx, gz, s + 500 + k), r = U(0); p = null;
    const x = Math.floor((gx + .1 + U(1) * .8) * 10), z = Math.floor((gz + .1 + U(2) * .8) * 10);
    if (r < .66 && !(x > -8 && z > ROAD.side0 - 8 && x < this.lx + 8 && z < this.lz + 8)) {
      const q0 = this.q, w0 = WL; this.q = 0;
      const pn = this.gw >= PEN_GW && this.penNear(x, z, 6);   // the inside of a pen and the pasture of a fold stay clear (79_pen.js)
      const h = this.at(x, z), b = this.b, f = this.f, m = this.m, BS = SP_BIOME[b];
      if (BS && !(pn || this.flat > 0 || h < WL + 2 || m > .5 || this.pool || this.rk || this.sand || this.lf > 1 || this.deck(x, z, 5) || this.crop(x, z, b, m, f) || !this.clear(x, z, 3) || this.gw >= FARM_HL_GW && this.onField(x, z, 4) || this.gw >= TRUNK_GW && this.cavOpen(x, z, h, 1))) {
        const wood = b === 6 ? 0 : b ? TREE_DENS[b] * (.45 + 1.5 * vnoise(x / 90, z / 90, s + 134)) > .2 ? 1 : .4 : sstep(.3, .5, f), th = (b === 6 ? 0 : b ? 1 : wood) * sstep(.6, .72, vnoise(x / 230, z / 230, s + 131));
        if (r < (wood > .3 ? .2 * wood + th * .46 : .045)) {
          const v = U(3), y = Math.floor(h), seed = (gx * 2654435761) ^ (gz * 40503) ^ s, o = { x, z, y, b, th, seed, v: U(4), a: U(5) * TAU, R: 6, kind: 'bush' };
          if (wood <= .3) { if (v > .7 && b !== 1) { o.kind = 'tuss'; o.R = 4; } }
          else if (v < .07 + th * .07) {
            o.kind = 'log'; o.len = 5 + U(6) * 8 + th * 5; o.rad = 1 + U(7) * (1 + th); o.R = Math.ceil(o.len + o.rad * 3 + 3);
            o.y0 = Math.floor(this.at(x - Math.cos(o.a) * o.len, z - Math.sin(o.a) * o.len)); o.y1 = Math.floor(this.at(x + Math.cos(o.a) * o.len, z + Math.sin(o.a) * o.len));
            if (Math.abs(o.y0 - o.y1) > o.len || Math.min(o.y0, o.y1) < WL + 1) o.kind = 'fern';   // too steep for a trunk to lie, or it would lie in the water
            else if (!this.clear(x - Math.cos(o.a) * o.len, z - Math.sin(o.a) * o.len, o.rad + 2) || !this.clear(x + Math.cos(o.a) * o.len, z + Math.sin(o.a) * o.len, o.rad + 2) || !this.clear(x, z, o.rad + 2)) o.kind = 'fern';   // nor across a road or a path
          }
          else if (v < .12 + th * .08) { o.kind = 'stump'; o.R = 4; }
          else if (v < .26 + th * .1) { const L = BS.t, n = L.length; o.kind = 'sap'; o.sp = L[Math.floor(vnoise(x / 190, z / 190, s + 132) * 4.3 * n) % n]; o.H = Math.round(Math.max(6, Math.min(18, SP[o.sp].H[0] * (.35 + U(6) * .5)))); o.R = Math.ceil(Sp.reach(o.sp, o.H)); o.lot = 1; }
          else if (v < .66) { o.kind = 'fern'; o.R = 8; }
          p = this.gw >= PEN_WAY_GW && o.R > 6 && this.penNear(x, z, o.R) ? null : o;   // nothing reaches the fence of a pen or the drove way of a fold: a trunk lay across it (79_pen.js)
        }
      }
      this.q = q0; WL = w0;
    }
    if (this.uc.size > 60000) this.uc.clear(); this.uc.set(key, p); return p;
  }
  // Crops: farmland comes in districts on open level land of the mild biomes, cut into plots laid like
  // bricks with a balk between them. 0 — no field, 1 wheat, 2 green rye, 3 sunflowers, 4 lavender, 5 a ploughed field, 6 a hay meadow
  crop(x, z, b, m, f) {
    if ((b !== 0 && b !== 4 && b !== 5) || f > .2 || m > .08) return 0;
    const s = this.s; if (vnoise(x / 420, z / 420, s + 140) < .56) return 0;
    const gz = Math.floor(z / 112), xo = x + (gz & 1) * 32, gx = Math.floor(xo / 64); if (xo - gx * 64 < 2 || z - gz * 112 < 2) return 0;
    if (this.gw >= FARM_HL_GW && !this.tillable(gx, gz)) return 0;
    return 1 + Math.floor(hash2(gx, gz, s + 141) * 6);
  }
  // can plot (gx, gz) of the fields be worked (since FARM_HL_GW): its machines are vehicles with the physics of all of them, so no part of a
  // field slopes more than 3 in 10 (the land on a 6-cell grid from edge to edge: a tenth of the plots of a hilly land is steeper) and none of it is under water; such a plot stays a meadow. Once per plot; the sample this land was
  // asked for before is left as it was
  tillable(gx, gz) {
    const M = this._till || (this._till = new Map()), key = gx * 100003 + gz; let v = M.get(key); if (v !== undefined) return v;
    const sv = [this.crk, this.ed, this.f, this.lf, this.lq, this.m, this.sand, this.sea, this.wl, this.b], wl0 = WL, H = _tillH, n = 11, x0 = gx * 64 + 2 - (gz & 1) * 32, z0 = gz * 112 + 2;
    v = true;   // (and dry all over: a plot that runs down into a lake or the sea is no field — a machine would drive into the water)
    for (let k = 0; k < 19; k++) for (let i = 0; i < n; i++) { const h = H[k * n + i] = this.natC(x0 + Math.round(i * 6.1), z0 + Math.round(k * 109 / 18)); if (h < this.wl + 1) v = false; }
    for (let k = 0; k < 19 && v; k++) for (let i = 0; i < n; i++) { const h = H[k * n + i]; if (i && Math.abs(h - H[k * n + i - 1]) > 1.8 || k && Math.abs(h - H[(k - 1) * n + i]) > 1.8) { v = false; break; } }
    [this.crk, this.ed, this.f, this.lf, this.lq, this.m, this.sand, this.sea, this.wl, this.b] = sv; WL = wl0;
    if (M.size > 8192) M.clear(); M.set(key, v); return v;
  }
  // ordinary trees, cacti, palms, mushrooms: a 30×30 grid. b — biome, palm — a palm on the beach
  smalls(x0, z0, x1, z1, out) {
    // species with sizes of their own: a tree knows how far it reaches (t.R)
    for (let gz = Math.floor((z0 - 64) / 30); gz <= Math.floor((z1 + 64) / 30); gz++) for (let gx = Math.floor((x0 - 64) / 30); gx <= Math.floor((x1 + 64) / 30); gx++) {
      const t = this.small(gx, gz); if (t && t.x + t.R >= x0 && t.x - t.R <= x1 && t.z + t.R >= z0 && t.z - t.R <= z1) out.push(t);
    }
    return out;
  }
}
