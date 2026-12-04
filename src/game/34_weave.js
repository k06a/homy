// ---------- towns that grew: the street network of a town or a city (worlds made since GENV.gw WEAVE_GW) ----------
// Before, every town was a levelled disc filled by one of four global templates (grid, rings, random walks, a mix), so all of them looked
// alike: an even circle with straight lines. Real towns are the sum of their history on their land: an old core that grew along the roads
// that met at a ford, a market or a castle, a wall line that became a boulevard, newer quarters laid out as grids aligned with the road
// they grew from, streets along the contour lines of a hill and parallel to the quay, culs-de-sac of a medina or of a suburb.
// THE METHOD (what is used, and from where):
//  · the land and the roads that come in are the "global goals" of Parish & Müller, Procedural Modeling of Cities (SIGGRAPH 2001): the
//    arterials are the roads of the network (Roads.into) winding to the core over the land, as in 34_vill.js;
//  · the street pattern of every district is a tensor field (Chen, Esch, Wonka, Müller, Zhang, Interactive Procedural Street Modeling,
//    SIGGRAPH 2008): a weighted sum of basis fields: a grid of its own angle, a radial field round a square, fields along the arterials,
//    along the shore and along the contour lines (the height field), rotated by a noise for an organic core; streets are its major and
//    minor hyperstreamlines;
//  · the streamlines are spaced evenly (Jobard & Lefer, Creating Evenly-Spaced Streamlines, 1997): a seed every d_sep along a street, a
//    new street rejected next to a parallel one closer than d_sep, stopped at d_test;
//  · the town grows in epochs (Weber, Müller, Wonka, Gross, Interactive Geometric Simulation of 4D Cities, EG 2009): core first, then the
//    extensions, every one with its own planning tradition, so a town keeps its history in its plan; the edge of the town follows what was
//    built (the land between the arms keeps its relief, the town stretches along its roads), never a circle;
//  · the planning traditions of the cultures (36_cult.js): a burg of the north (deformed grid, T junctions: Hillier & Hanson, The Social
//    Logic of Space, 1984), a Roman castrum, a medina with its dead-end alleys, the grid round a plaza mayor of the Laws of the Indies,
//    a baroque star of avenues, a street village stretched along a shore or a valley; and of the extensions: grids between the radial roads,
//    one big ensanche grid, curvilinear suburbs with loops and culs-de-sac, ribbons along the roads;
//  · variety is measured, not judged by eye (Boeing, Urban Spatial Order: Street Network Orientation, Configuration, and Entropy, Applied
//    Network Science 2019): orientation entropy and order φ, the share of bent streets, T / X junctions and dead ends, how round the town
//    is (tools/weave.lib.mjs, tools/weave.test.mjs).
// THE RECORD (Weave.make) is a pure function of the settlement (its seed, size, culture, place), the land (Terr.natC sampled on a 32-cell
// grid within R + ST_SK) and the roads that come in (Roads.into): plain data (polylines and typed arrays, no references to T or a plan),
// made once per settlement (s.wv) without a Land, so a worker can make it and another can read it (docs/WORLDGEN.md, level B). Trigonometry
// is dsin / dcos / datan2 and every choice is a hash of (seed, stream, index), so every device and the Rust core get the same bits.
// From the streets a distance field D (8-cell grid, negative inside) as in 34_vill.js: Settle.pad levels only where the town stands.
const WEAVE_GW = 66;
// WVS_GW: towns to the measure of real small towns (Anton 2026-12-02: more roads than cars, far too many streets for a small town;
// a town of WEAVE_GW was 44-48 % asphalt where a small historic town is 15-25 % streets, UN-Habitat 2013): the streets as far apart
// as a block of two rows of lots (WV_DSK: the spacing of a pattern ×, so an edge between junctions is 40-70 m as in old cores, Boeing 2019),
// two streets alongside no closer than most of a block, the lanes of an old core narrow and without sidewalks (Street.set), the square
// to the size of the town
const WVS_GW = 79;
const WV_DSK = { burg: 1.15, castrum: 1.4, medina: 1, indies: 1.6, star: 1.5, strip: 1.2, wedges: 1.5, ensanche: 1.6, loops: 1.3, ribbon: 1.3 };
const WV_FRONT = 46;   // the farthest the middle of a lot may lie from a street (cells): a house and its front yard
const WV_NFK = .6;
// WV_RIM_GW: the way of a road that comes in stays on the ground a street may stand on. The ground of a town ends 12 cells inside R (the
// field D of `grow`) and its own streets keep 24 cells inside (`ext`), but the way in was searched as far out as R − 4: over hilly land the
// cheapest path ran along the very edge, the plan of the town (34_settle.js) drew no street there, and the road in was left cut off from the
// streets (seed 20261139 Millworth: 437 cells of such street; tools/weave.test.mjs rule 11, tools/navi.test.mjs). Now it is searched within
// R − WV_RIM, the limit of the town's own streets, and leaves that only on its first step in from the road
const WV_RIM_GW = 90;
const WV_RIM = 24;   // cells inside R: the limit of the streets of a town (`ext`)
// FOOT_IN_GW: a footpath of the network that ends at a town is brought in like a road. A town levels the ground of its streets and
// blocks alone and its plan paints nothing off that ground, so the path Settle.plan ran on from the gate was painted only on its last
// run of level ground: the footpath stopped at the edge of the town, up to 260 cells from the first street, and the navigator crossed
// the land between them in a straight line (footgate.test: 19 of 62 footpaths; navi.test, seed 20261140, North Harbor at 887,-1936).
// A village has brought its footpaths in by a lane since VIL_NET_GW (34_vill.js). Now Weave.grow finds the cheapest way over the land
// from the gate to the street that is the cheapest to come to (the search of the roads, `way`, with many goals; round the estates),
// levels the ground along it (W.feet, the distance field), the plan paints it as a path and names its pieces (P.fp), and the navigator
// takes them into the ways of the town (Navi.tg) like the lanes of an estate.
const FOOT_IN_GW = 117;
const WV_FOOT = 8;   // cells of level ground each side of the line of a footpath that comes in (a path of 3 cells and the blend of the field's 8-cell grid)
// SQP_GW: the square of a town is the walker's in every net. The streets that come to the square have always met on the street round it
// (`sqr`), and the square was laid over the middle of the ways for people alone; but the car nets (Navi.tg, Urban.net) still counted its
// paving as a carriageway and joined the ways across it, through the fountain, the trees and the stalls (the critics of the worlds: a
// way to nearly every town ended in a wall on its square). The nets of every town that grew now keep off the paving (the plan says
// P.sqp, whatever the world version: a net is made anew each time, it is no land); worlds since SQP_GW also join their one-way lanes
// (Street.joinG in 34_settle.js, which is land) by that net
const SQP_GW = 95;
// WV_BODY_GW: a street is there along its whole body. The streets find each other by the points of their lines (the grid `OG`): to stop
// at a street, to keep away from one alongside, and to tell what hangs together as one network. A traced street has a point every 12
// cells, but the avenue from home is one straight piece of two points, R long: nothing saw it but at its two ends. In a star town its
// axes start at the edge of the square, 30-42 cells from the middle, so nothing was joined to the avenue, and "one network" kept the
// part of the first arterial, the avenue alone: the city lost every street it had grown, with the ways in of its roads (seed 20261140,
// Gouhuizen: 22 streets made, 1 kept; tools/weave.test.mjs rule 12). Now a piece longer than a step is marked along its body, and what
// hangs together is told from every street within reach of a point, not from the nearest one alone
const WV_BODY_GW = 95;
// SQ_THRU_GW: where the street round the square is not whole, a way crosses the square. The square is the walker's and the ways that
// come to it meet on the street round it; but that street is laid in pieces between the ways, off the water and off the land the town
// cannot level. Where a piece was missing on both sides of the square (a lens of a square on a ridge: seed 99, Isby), the high street
// that came in from the north and the one from the south ended at the kerb of the square with no way for a car between them: the town
// was two towns. As in a street market (the Straßenmarkt of a burg town: the market is the high street made broad, and the traffic
// goes through it), the ways that are not joined round the square keep their carriageway across it (sq.thru, q.thru)
const SQ_THRU_GW = 95;
const WV_WG = 16, WV_WF = .25;   // the way of a road in (WVS_GW): its grid (cells) and the cost of a block of height off the town level per cell   // the wider spacing of WVS_GW leaves fewer, longer streets: the field turns over a shorter run so that they still wind
const WV_ORG = { burg: 1, medina: 1, strip: 1, loops: 1, ribbon: 1 };   // organic patterns: every street that is not a way in or out is a lane
const WV_FS = 32, WV_G = 8, WV_TOL = ST_TOL;   // how far (blocks) the land may lie from the town level and still be levelled: a village, a town, a city
const WV_CORE = ['burg', 'castrum', 'medina', 'indies', 'star', 'strip'];
const WV_EXT = ['wedges', 'ensanche', 'loops', 'ribbon'];
// the planning traditions of a culture (36_cult.js id, else its family): [weights of the cores in the order of WV_CORE], [weights of the
// extensions in the order of WV_EXT], the chance of an old wall (a ring boulevard where it stood)
const WV_TW = {
  fachwerk: [[6, 0, 0, 0, 1, 1], [4, 1, 1, 2], .7], hanse: [[4, 0, 0, 0, 0, 3], [3, 2, 1, 1], .6], paris: [[3, 1, 0, 0, 3, 0], [2, 4, 1, 0], .6],
  dutch: [[3, 0, 0, 1, 1, 3], [2, 3, 1, 1], .5], baroque: [[2, 1, 0, 0, 5, 0], [2, 3, 1, 0], .5], georgian: [[2, 2, 0, 3, 1, 0], [1, 4, 1, 0], .2],
  cotswold: [[3, 0, 0, 0, 0, 4], [1, 0, 2, 4], .1], croft: [[2, 0, 0, 0, 0, 5], [0, 0, 2, 5], 0], tuscan: [[5, 2, 0, 0, 0, 1], [2, 1, 1, 3], .8],
  cycladic: [[3, 0, 4, 0, 0, 1], [0, 0, 2, 3], .1], andalus: [[3, 0, 4, 1, 0, 0], [2, 2, 1, 1], .5], lusitan: [[4, 0, 1, 1, 0, 2], [2, 1, 1, 2], .3],
  provence: [[5, 1, 0, 0, 0, 1], [2, 1, 1, 2], .5], adriatic: [[3, 3, 0, 0, 0, 1], [2, 1, 1, 1], .6], fjord: [[2, 0, 0, 0, 0, 5], [0, 0, 2, 3], 0],
  alpine: [[4, 0, 0, 0, 0, 3], [1, 0, 1, 3], .1], slavic: [[4, 0, 0, 0, 2, 2], [3, 2, 1, 1], .5], iceland: [[1, 0, 0, 2, 0, 3], [0, 1, 2, 2], 0],
  svea: [[2, 0, 0, 2, 0, 2], [1, 2, 2, 1], .1], machiya: [[2, 5, 0, 0, 0, 0], [1, 3, 0, 1], .2], huizhou: [[4, 0, 1, 0, 0, 2], [1, 0, 1, 3], .3],
  chinese: [[1, 5, 0, 0, 0, 0], [1, 3, 1, 1], .8], hanok: [[4, 0, 0, 0, 0, 2], [1, 0, 2, 2], .3], siam: [[2, 2, 0, 0, 0, 3], [1, 1, 1, 3], .3],
  kowloon: [[3, 0, 0, 2, 0, 0], [1, 3, 0, 1], 0], medina: [[1, 0, 6, 0, 0, 0], [1, 1, 2, 1], .8], yemen: [[2, 0, 5, 0, 0, 0], [0, 0, 1, 2], .8],
  pueblo: [[0, 0, 1, 3, 0, 1], [0, 2, 1, 2], .1], persian: [[0, 2, 4, 0, 1, 0], [2, 2, 1, 0], .7], rajput: [[3, 1, 3, 0, 0, 0], [1, 1, 1, 2], .7],
  downtown: [[0, 0, 0, 4, 1, 0], [0, 3, 3, 0], 0], panel: [[1, 0, 0, 2, 1, 0], [0, 2, 3, 0], 0], brutal: [[0, 0, 0, 2, 2, 0], [0, 2, 3, 0], 0],
  deco: [[0, 0, 0, 3, 2, 0], [0, 3, 2, 0], 0], nordmod: [[2, 0, 0, 1, 0, 2], [0, 1, 4, 1], 0], mill: [[1, 0, 0, 3, 0, 2], [1, 3, 0, 2], 0],
  brownstone: [[0, 0, 0, 5, 0, 0], [0, 4, 1, 0], 0], loft: [[0, 0, 0, 3, 0, 2], [0, 3, 1, 1], 0], farm: [[0, 0, 0, 2, 0, 4], [0, 1, 1, 4], 0],
  frontier: [[0, 0, 0, 3, 0, 4], [0, 2, 0, 3], 0], kraal: [[3, 0, 0, 0, 2, 1], [0, 0, 1, 3], 0], stilts: [[1, 0, 0, 0, 0, 5], [0, 0, 1, 4], 0],
  colonial: [[0, 1, 0, 5, 0, 0], [0, 3, 0, 1], .2], latin: [[1, 0, 0, 6, 0, 0], [0, 3, 1, 1], 0], antilles: [[1, 0, 0, 3, 0, 3], [0, 2, 0, 2], 0],
  pacific: [[2, 0, 0, 0, 0, 4], [0, 0, 2, 3], 0],
  euro: [[5, 1, 0, 0, 1, 1], [3, 2, 1, 1], .6], medit: [[4, 1, 2, 0, 0, 1], [2, 1, 1, 2], .5], nordic: [[2, 0, 0, 1, 0, 3], [1, 1, 2, 2], .1],
  asian: [[3, 3, 0, 0, 0, 1], [1, 2, 1, 2], .4], adobe: [[1, 0, 5, 1, 0, 0], [1, 1, 1, 2], .7], modern: [[0, 0, 0, 3, 1, 0], [0, 3, 3, 0], 0],
  brick: [[1, 0, 0, 4, 0, 1], [1, 3, 1, 1], 0], rustic: [[2, 0, 0, 1, 0, 4], [0, 1, 1, 4], 0], tropic: [[1, 0, 0, 2, 0, 4], [0, 1, 1, 3], 0],
};
// a pattern: nz noise turn (radians) and its scale (cells), rad weight of the radial field round the square, art weight of the fields along
// the arterials, grid weight of a grid of the district's own angle, ds spacing of the streets (cells, between the middles), T the chance a
// street ends at the first street it meets (a T junction instead of a crossing), dead the chance a street that ends nowhere stays a dead end
const WV_PAT = {
  burg: { nz: .5, nf: 210, rad: .6, art: 1.4, grid: 0, ds: 125, T: .6, dead: .1 },
  castrum: { nz: .03, nf: 300, rad: 0, art: .1, grid: 4, ds: 150, T: .08, dead: 0 },
  medina: { nz: .75, nf: 160, rad: .35, art: 1, grid: 0, ds: 115, T: .8, dead: .6 },
  indies: { nz: 0, nf: 300, rad: 0, art: 0, grid: 5, ds: 175, T: 0, dead: 0 },
  star: { nz: .04, nf: 300, rad: 4, art: .3, grid: 0, ds: 170, T: .25, dead: 0 },
  strip: { nz: .15, nf: 240, rad: 0, art: 4, grid: 0, ds: 140, T: .75, dead: .25 },
  wedges: { nz: .05, nf: 300, rad: 0, art: .5, grid: 2, ds: 185, T: .15, dead: 0 },
  ensanche: { nz: 0, nf: 300, rad: 0, art: .15, grid: 3, ds: 195, T: .05, dead: 0 },
  loops: { nz: 1.1, nf: 330, rad: .2, art: .3, grid: .3, ds: 175, T: .85, dead: .4 },
  ribbon: { nz: .2, nf: 260, rad: 0, art: 2.5, grid: 0, ds: 165, T: .7, dead: .3 },
};
const Weave = {
  force: null,   // tests: { core, ext, wall } fixes the traditions
  on(T, s) { return s && s.kind > 0 && (T.gw | 0) >= WEAVE_GW; },
  make(T, s) {
    s.wt = Settle.now; if (s.wv) return s.wv; if (typeof Land !== 'undefined' && Land.fr) Settle.late++;   // (grown inside a frame: no worker had sent it, Settle.warm)
    const q0 = T.q, w0 = WL; T.q = 0;
    try { s.wv = this.grow(T, s); Settle.took(T, s, s.wv); } finally { T.q = q0; WL = w0; }
    return s.wv;
  },
  // Settle.pad for a grown town: level where it stands, blend over VIL_SK cells, leave the rest of the land as it is (as Vill.pad)
  pad(T, s, x, z, h) {
    let V = s.wv; if (!V) { V = this.make(T, s); T.nat(x, z); } else s.wt = Settle.now;   // making it sampled other points: restore the fields of this one
    const d = Vill.d(V, x, z); if (d >= VIL_SK) return false;
    if (d > 0 && h < WL - .5) return false;   // the water round a town stays (its edge is a quay, not a filled shore)
    const w = d <= 0 ? 1 : 1 - sstep(0, VIL_SK, d);
    T.flat = w > .5 ? w : 0; T.h = w >= 1 ? s.y : h + (s.y - h) * w; if (w > .97) T.sand = 0;
    return true;
  },
  // the traditions of a settlement: { core, ext, wall } (pure function of its culture, place and seed)
  pick(s, hk, site) {
    const tw = WV_TW[s.cu] || WV_TW[s.style] || WV_TW.euro, C = tw[0].slice(), E = tw[1].slice();
    if (site.shore) { C[5] *= 2.5; E[3] *= 1.5; }   // by the water: a town stretches along the shore
    if (site.hill > 1.6) { C[1] *= .3; C[3] *= .3; E[1] *= .3; E[2] *= 1.5; C[5] *= 1.5; }   // a grid does not climb a hill; curves and ribbons do
    const roll = (W, r) => { let t = 0; for (const w of W) t += w; if (!t) return 0; r *= t; for (let i = 0; i < W.length; i++) { r -= W[i]; if (r < 0) return i; } return W.length - 1; };
    const f = this.force || {};
    return { core: f.core || WV_CORE[roll(C, hk(1, 0))], ext: f.ext || WV_EXT[roll(E, hk(1, 1))], wall: f.wall != null ? f.wall : hk(1, 2) < tw[2] };
  },

  grow(T, s) {
    const R = s.R, X = s.x, Z = s.z, Y = s.y, kind = s.kind, sd = (s.seed | 0) ^ 0x2545f491, natC = typeof T.natC === 'function' ? T.natC.bind(T) : typeof T.nat === 'function' ? T.nat.bind(T) : null;
    const hk = (a, b) => hash2(a, b, sd);   // a choice: stream a, index b
    const adf = (a, b) => Math.abs(((a - b) % TAU + 3 * Math.PI) % TAU - Math.PI), adf2 = (a, b) => { const d = Math.abs(((a - b) % Math.PI + 1.5 * Math.PI) % Math.PI - .5 * Math.PI); return d; };   // adf2: between two undirected lines (0..π/2)
    // ---- the land on a 32-cell grid (on the disc the town may cover): height, how far from the town level (99 water), slope, distance to the water ----
    const FN = Math.ceil(2 * (R + 32) / WV_FS) + 1, fx0 = X - R - 32, fz0 = Z - R - 32, NN = FN * FN, H = new Float32Array(NN), F = new Float32Array(NN), WD = new Float32Array(NN);
    const RS2 = (R + 32 + 2 * WV_FS) ** 2;   // the land is read on the disc the town may cover and the reach of the contour baseline: not the corners
    for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const k = j * FN + i, x = fx0 + i * WV_FS, z = fz0 + j * WV_FS; if ((x - X) ** 2 + (z - Z) ** 2 > RS2) { H[k] = Y; F[k] = 0; continue; } const h = natC ? natC(x, z) : Y; H[k] = h; F[k] = h < WL + 1.5 ? 99 : Math.abs(h - Y); }
    { const B = 1e6; for (let k = 0; k < NN; k++) WD[k] = F[k] > 90 ? 0 : B;   // chamfer distance to the water (cells)
      for (let pass = 0; pass < 2; pass++) for (let j0 = 0; j0 < FN; j0++) for (let i0 = 0; i0 < FN; i0++) { const j = pass ? FN - 1 - j0 : j0, i = pass ? FN - 1 - i0 : i0, k = j * FN + i, sg = pass ? 1 : -1; let v = WD[k];
        if (i + sg >= 0 && i + sg < FN) v = Math.min(v, WD[k + sg] + WV_FS); if (j + sg >= 0 && j + sg < FN) v = Math.min(v, WD[k + sg * FN] + WV_FS);
        if (i + sg >= 0 && i + sg < FN && j + sg >= 0 && j + sg < FN) v = Math.min(v, WD[k + sg * FN + sg] + WV_FS * 1.4142); WD[k] = v; } }
    const bil = (A, x, z) => { const fx = (x - fx0) / WV_FS, fz = (z - fz0) / WV_FS, i = Math.floor(fx), j = Math.floor(fz); if (i < 0 || j < 0 || i >= FN - 1 || j >= FN - 1) return 99; const u = fx - i, v = fz - j, k = j * FN + i; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + FN] * (1 - u) + A[k + FN + 1] * u) * v; };
    const fit = (x, z) => bil(F, x, z), wet = (x, z) => fit(x, z) > 40;
    let slope = 0, nsl = 0, shoreN = 0;
    for (let j = 1; j < FN - 1; j++) for (let i = 1; i < FN - 1; i++) { const x = fx0 + i * WV_FS - X, z = fz0 + j * WV_FS - Z; if (x * x + z * z > R * R) continue; const k = j * FN + i; if (F[k] > 90) { shoreN++; continue; } slope += Math.sqrt((H[k + 1] - H[k - 1]) ** 2 + (H[k + FN] - H[k - FN]) ** 2) / (2 * WV_FS); nsl++; }
    const site = { hill: nsl ? slope / nsl * 8 : 0, shore: shoreN > nsl * .06 || /coast|river|lake|mouth|bay|island|conf/.test(s.geo || '') };   // hill: about 1 on open land (its bumps), 1.6 and more in the hills
    const TOL = WV_TOL[kind], TR = this.pick(s, hk, site), CP = WV_PAT[TR.core], EP = WV_PAT[TR.ext], NS = (T.gw | 0) >= WVS_GW, ksc = (kind === 2 ? 1 : .86) * (.86 + hk(2, 6) * .34);   // a town (kind 1) has narrower streets: closer; every town its own size of blocks
    // how far the land stays near the town level in 32 directions (the reach of the land)
    const NA = 32, RC = []; for (let k = 0; k < NA; k++) { const a = k / NA * TAU, ca = dcos(a), sa = dsin(a); let d = 12; for (; d < R - 20; d += 12) if (fit(X + ca * d, Z + sa * d) > TOL + 2) break; RC.push(d); }
    // the sizes: the old core and how far the town grew, with a slow wobble round it (never a circle)
    const Rc = R * (kind === 2 ? .36 + hk(2, 0) * .14 : .3 + hk(2, 0) * .14), Rx = R * (kind === 2 ? .52 + hk(2, 1) * .22 : .44 + hk(2, 1) * .2), ph = [hk(2, 2) * TAU, hk(2, 3) * TAU, hk(2, 4) * TAU, hk(2, 5) * TAU];
    const wob = (a, A) => 1 + A * (.55 * dsin(2 * a + ph[0]) + .3 * dsin(3 * a + ph[1]) + .15 * dsin(5 * a + ph[2]));
    // the quarters the town grew into: some sectors far, some only to the core (a lobe of 1-3 per town, a slow wave of 2-4 round it)
    const lob = a => clamp(.5 + .5 * dsin(2 * a + ph[3]) * (.6 + .4 * dsin(3 * a + ph[1])), 0, 1);
    const rcOf = a => { const k = ((Math.round(a / TAU * NA) % NA) + NA) % NA; return RC[k]; };

    // ---- streets: polylines in world cells; an occupancy grid with the direction of every point ----
    const st = [], OG = new Map(), ok = (x, z) => ((Math.floor(x / 32) + 4096) << 13) + (Math.floor(z / 32) + 4096);
    const BODY = (T.gw | 0) >= WV_BODY_GW, og = (x, z, i, ang) => { const key = ok(x, z); let a = OG.get(key); if (!a) OG.set(key, a = []); a.push(x, z, i, ang); };
    const reg = (q, from) => { const p = q.p; for (let k = from || 0; k < p.length; k += 2) { const k2 = k + 2 < p.length ? k + 2 : k - 2, ang = k2 >= 0 ? datan2(p[k2 + 1] - p[k + 1], p[k2] - p[k]) : 0; og(p[k], p[k + 1], q.i, ang);
      if (BODY && k + 2 < p.length) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], d = Math.sqrt(dx * dx + dz * dz); for (let t = 12; t < d - 6; t += 12) og(p[k] + dx * t / d, p[k + 1] + dz * t / d, q.i, ang); } } };   // WV_BODY_GW: a long straight piece is there along its whole body
    // the nearest point of another street within r; par: only one running alongside (its direction within .5 rad of ang)
    const near = (x, z, r, self, ang, par) => {
      let best = null, bd = r * r; const n = Math.ceil(r / 32), ca = par ? dcos(ang) : 0, sa = par ? dsin(ang) : 0;
      for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) { const a = OG.get(ok(x + dx * 32, z + dz * 32)); if (a) for (let k = 0; k < a.length; k += 4) {
        if (a[k + 2] === self) continue; const d = (a[k] - x) ** 2 + (a[k + 1] - z) ** 2; if (d >= bd) continue;
        if (par && (adf2(a[k + 3], ang) > .5 || Math.abs((a[k] - x) * ca + (a[k + 1] - z) * sa) > .7 * Math.sqrt(d))) continue;   // alongside: the same way, and beside, not ahead
        bd = d; best = [a[k], a[k + 1], a[k + 2], a[k + 3]]; } }
      return best;
    };
    const add = (p, lv, o) => { if (p.length < 4) return null; const q = Object.assign({ p, lv, i: st.length }, o || {}); st.push(q); reg(q); return q; };
    const len = p => { let L = 0; for (let k = 2; k < p.length; k += 2) L += Math.sqrt((p[k] - p[k - 2]) ** 2 + (p[k + 1] - p[k - 1]) ** 2); return L; };
    const rev = p => { const q = []; for (let k = p.length - 2; k >= 0; k -= 2) q.push(p[k], p[k + 1]); return q; };
    const dC = (x, z) => Math.sqrt((x - X) ** 2 + (z - Z) ** 2);

    // ---- the arterials: the roads that come in wind to the core over the land; the core's own axes ----
    const E = []; if (typeof Roads !== 'undefined' && Roads.ok && Roads.ok(T)) for (const e of Roads.into(T, s)) E.push({ x: e.x, z: e.z, cls: e.cls, a: datan2(e.z - Z, e.x - X), used: 0 });
    const lk = T.link && T.link.s === s ? 1 : 0;
    // a way over the land: every step takes, of five headings, the one whose ground stays nearest the town level, turning as little as it
    // can, drawn to `to`; straight: a planned axis (it keeps its heading and only stops where the land does)
    const art = (x, z, a, Lmax, o) => {
      o = o || {}; const p = [x, z], stp = 12, self = st.length; let x0 = x, z0 = z;
      for (let d = 0; d < Lmax; d += stp) {
        let ba = a, bc = 1e9;
        for (const da of o.straight ? [0] : [-.3, -.15, 0, .15, .3]) {
          const b = a + da, nx = x + dcos(b) * stp, nz = z + dsin(b) * stp;
          let c = Math.max(0, fit(nx, nz) - 2) + .5 * Math.max(0, fit(x + dcos(b) * stp * 3, z + dsin(b) * stp * 3) - 2) + Math.abs(da) * (o.stiff || 5) + (hk(3, self * 977 + (d | 0)) - .5) * (o.jit || 1);
          if (o.to) c += adf(b, datan2(o.to[1] - nz, o.to[0] - nx)) * (o.pull || 6);
          if (c < bc) { bc = c; ba = b; }
        }
        a = ba; const nx = x + dcos(a) * stp, nz = z + dsin(a) * stp;
        if (!o.road && (fit(nx, nz) > TOL + 3 || dC(nx, nz) > R - 30)) break;
        if (o.road && dC(nx, nz) > R - 8 && d > 24) break;
        if (d >= 24) { const j = near(nx, nz, o.jr || 22, self); if (j) { p.push(j[0], j[1]); o.joined = j[2]; return p; } }
        p.push(nx, nz); x = nx; z = nz;
        if (o.to && Math.sqrt((o.to[0] - x) ** 2 + (o.to[1] - z) ** 2) < stp) { p.push(o.to[0], o.to[1]); break; }
      }
      return p;
    };
    // WVS_GW: the way of a road that comes in is the cheapest path over the land from where it meets the town to `to` (Dijkstra on a grid
    // of WV_WG cells with 16 headings; cost = length × (1 + how far the ground leaves the town level) and water dear: Galin et al. 2010,
    // Beneš et al. 2014), so it always reaches the road; it joins the first street it meets on the way in (jr). The greedy walk of `art`
    // pulled to the road could wander off and stop at the edge of the town, short of the road (seed 20261129: 13 of 31 roads).
    const way = (fx, fz, tx, tz, o) => {
      o = o || {}; const G = WV_WG, N = Math.ceil((R + 2 * G) / G), W = 2 * N + 1, NW = W * W, cx = i => X + (i - N) * G;
      const at = (x, z) => [clamp(Math.round((x - X) / G) + N, 0, W - 1), clamp(Math.round((z - Z) / G) + N, 0, W - 1)];
      const [si, sj] = at(fx, fz), [ti, tj] = at(tx, tz), S0 = sj * W + si, RW2 = (R - ((T.gw | 0) >= WV_RIM_GW ? WV_RIM : 4)) ** 2;
      let T0 = tj * W + ti;   // (o.stop: the search ends at the first cell it says so, the cheapest to come to: its answer [x, z] is the end of the way)
      const C = new Float64Array(NW).fill(Infinity), B = new Int32Array(NW).fill(-1), Hp = [], Hc = [];
      const push = (k, c) => { let i = Hp.length; Hp.push(k); Hc.push(c); while (i) { const u = (i - 1) >> 1; if (Hc[u] <= c) break; Hp[i] = Hp[u]; Hc[i] = Hc[u]; i = u; } Hp[i] = k; Hc[i] = c; };
      const pop = () => { const k = Hp[0], lk = Hp.pop(), lc = Hc.pop(); if (Hp.length) { let i = 0; const n = Hp.length; for (;;) { let m = 2 * i + 1; if (m >= n) break; if (m + 1 < n && Hc[m + 1] < Hc[m]) m++; if (Hc[m] >= lc) break; Hp[i] = Hp[m]; Hc[i] = Hc[m]; i = m; } Hp[i] = lk; Hc[i] = lc; } return k; };
      const step = (x, z) => { const f = fit(x, z); return f > 40 || o.shun && o.shun(x, z) ? 60 : 1 + WV_WF * Math.max(0, f - 2) + (o.jit ? o.jit * hk(9, ((x | 0) * 7919 + (z | 0)) & 0xfffff) : 0); };
      const D16 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2], [1, -2], [2, -1]];
      C[S0] = 0; push(S0, 0);
      while (Hp.length) {
        const k = pop(), c = C[k]; if (k === T0) break; const i = k % W, j = (k - i) / W;
        if (o.stop) { const e = o.stop(cx(i), cx(j) - X + Z); if (e) { T0 = k; tx = e[0]; tz = e[1]; break; } }
        for (const [di, dj] of D16) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= W) continue; const nx = cx(ni), nz = cx(nj) - X + Z, x0 = cx(i), z0 = cx(j) - X + Z;
          if ((nx - X) ** 2 + (nz - Z) ** 2 > RW2) continue;   // (inside the town: the road meets it at R − 14; WV_RIM_GW: and on the ground a street may stand on)
          const L = Math.sqrt(di * di + dj * dj) * G, nc = c + L * .5 * (step((x0 + nx) / 2, (z0 + nz) / 2) + step(nx, nz)), nk = nj * W + ni;
          if (nc < C[nk]) { C[nk] = nc; B[nk] = k; push(nk, nc); } }
      }
      const q = []; for (let k = T0; k >= 0; k = B[k]) { if (k === S0 || B[k] < 0) break; q.push(k); }
      const p = [fx, fz]; for (let n = q.length - 1; n >= 1; n--) { const k = q[n], i = k % W; p.push(cx(i), cx((k - i) / W) - X + Z); } p.push(tx, tz);
      // smooth (Chaikin, the ends kept) and resample at most 12 cells a step
      let P = p; for (let it = 0; it < 2; it++) { const Q = [P[0], P[1]]; for (let k = 2; k < P.length; k += 2) { const ax = P[k - 2], az = P[k - 1], bx = P[k], bz = P[k + 1]; if (k > 2) Q.push(ax * .75 + bx * .25, az * .75 + bz * .25); if (k < P.length - 2) Q.push(ax * .25 + bx * .75, az * .25 + bz * .75); } Q.push(P[P.length - 2], P[P.length - 1]); P = Q; }
      const out = [P[0], P[1]]; for (let k = 2; k < P.length; k += 2) { const ax = out[out.length - 2], az = out[out.length - 1], L = Math.hypot(P[k] - ax, P[k + 1] - az), n = Math.ceil(L / 12); for (let m = 1; m <= n; m++) out.push(ax + (P[k] - ax) * m / n, az + (P[k + 1] - az) * m / n); }
      // from the road in: the first street met (past the first 24 cells and off the square) takes it
      if (o.jr) { let d = 0; for (let k = 2; k < out.length; k += 2) { d += Math.hypot(out[k] - out[k - 2], out[k + 1] - out[k - 1]); if (d < 24 || dC(out[k], out[k + 1]) < sq.r + 20) continue; const j = near(out[k], out[k + 1], o.jr, -1); if (j) return out.slice(0, k).concat([j[0], j[1]]); } }
      return out;
    };
    // the main axis of the town: through two roads from opposite sides, along the shore, or the way the land stays level the farthest
    let a0 = 0, thr = null;
    { let bd = 0; for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const d = adf(E[i].a, E[j].a); if (d > 2.1 && d > bd) { bd = d; thr = [E[i], E[j]]; } } }
    if (lk) a0 = HALF_PI;
    else if (thr) a0 = thr[0].a;
    else if (E.length) a0 = E.reduce((u, v) => v.cls > u.cls ? v : u).a;
    else if (site.shore && TR.core === 'strip') { let bw = 1e9, bk = 0; for (let k = 0; k < NA; k++) { const a = k / NA * TAU, w = bil(WD, X + dcos(a) * R * .6, Z + dsin(a) * R * .6); if (w < bw) { bw = w; bk = k; } } a0 = bk / NA * TAU + HALF_PI; }
    else { let bv = -1; for (let k = 0; k < NA / 2; k++) { const v = RC[k] + RC[k + NA / 2] + hk(4, k) * 30; if (v > bv) { bv = v; a0 = k / NA * TAU; } } }
    const sqW = TR.core === 'indies' || TR.core === 'castrum';
    // the square: a lens of the market street (burg, strip), a rectangle of a planned core (castrum, indies), a disc (medina, star; the
    // roundabout of the avenue from home)
    const sq = lk || TR.core === 'medina' || TR.core === 'star' ? { t: 'disc', x: X, z: Z, r: Math.round(TR.core === 'star' ? 30 + hk(5, 0) * 12 : NS ? 24 + hk(5, 0) * 10 : 16 + hk(5, 0) * 10), a: a0 }
      : sqW ? { t: 'rect', x: X, z: Z, a: a0, w: Math.round(60 + hk(5, 0) * 30), d: Math.round(44 + hk(5, 1) * 26) } : NS ? { t: 'lens', x: X, z: Z, a: a0, w: Math.round((96 + hk(5, 0) * 44) * (kind === 2 ? 1.15 : 1)), d: Math.round((42 + hk(5, 1) * 14) * (kind === 2 ? 1.15 : 1)) } : { t: 'lens', x: X, z: Z, a: a0, w: Math.round(70 + hk(5, 0) * 60), d: Math.round(26 + hk(5, 1) * 16) };
    // (WVS_GW: the market street widens into a square that holds a market: three stalls with their customers on either side, 19-28 × 8-11 m;
    //  a lens of WEAVE_GW, 5-8 m across, held a fair in too few towns once the walks along the streets were gone)
    sq.r = sq.t === 'disc' ? sq.r : Math.round(Math.max(sq.w, sq.d) / 2);
    const arts = [];
    if (lk) arts.push(add([X, Z, X, Z + R - 10], 0, { ave: 1, art: 1 }));
    // the ways out of the core: the planned axes of its tradition; a road that comes in near an axis becomes it (a planned axis runs straight
    // through the core and then winds to the road), the other roads wind in and join the first street they meet
    const armOk = a => !(lk && adf(a, HALF_PI) < .5), plan = [];
    if (TR.core === 'star') { const n = 5 + Math.floor(hk(6, 0) * 4); for (let i = 0; i < n; i++) plan.push({ a: a0 + i / n * TAU, st: 1, tol: Math.PI / n }); }
    else if (sqW) { for (let i = 0; i < 4; i++) plan.push({ a: a0 + i * HALF_PI, st: 1, tol: .6 }); if (TR.core === 'indies' && hk(6, 7) < .4) { const d = a0 + Math.PI / 4 * (hk(6, 8) < .5 ? 1 : 3); plan.push({ a: d, st: 1, tol: .3 }, { a: d + Math.PI, st: 1, tol: .3 }); } }   // a diagonal avenue across the grid (Buenos Aires, Washington)
    else { plan.push({ a: a0, tol: .5 }, { a: a0 + Math.PI, tol: .5 }); if (TR.core !== 'strip') { const n = (TR.core === 'medina' ? 2 : 1) + (kind === 2 ? 1 : 0); for (let i = 0; i < n; i++) plan.push({ a: a0 + HALF_PI * (i & 1 ? -1 : 1) + (hk(6, i) - .5) * 1.2, tol: .9 }); } }
    for (const e of E.slice().sort((u, v) => v.cls - u.cls)) { let bp = null, bd = 9; for (const q of plan) if (!q.e && adf(q.a, e.a) < Math.min(bd, q.tol)) { bd = adf(q.a, e.a); bp = q; } if (bp) { bp.e = e; e.used = 1; if (!bp.st) bp.a = e.a; } }
    for (const q of plan) {
      if (!armOk(q.a)) continue; const x0 = q.st && TR.core === 'star' ? X + dcos(q.a) * sq.r : X, z0 = q.st && TR.core === 'star' ? Z + dsin(q.a) * sq.r : Z;
      let p;
      if (q.e && q.st) { p = art(x0, z0, q.a, Rc * .9, { straight: 1 }); const n = p.length; p = p.concat(NS ? rev(way(q.e.x, q.e.z, p[n - 2], p[n - 1])).slice(2) : art(p[n - 2], p[n - 1], q.a, R * 1.6, { road: 1, to: [q.e.x, q.e.z], pull: 5 }).slice(2)); }
      else if (q.e) p = NS ? rev(way(q.e.x, q.e.z, x0, z0, { jit: WV_ORG[TR.core] ? .4 : 0, jr: 22 })) : art(x0, z0, q.a, R * 1.6, { road: 1, to: [q.e.x, q.e.z], pull: 5, stiff: TR.core === 'strip' ? 7 : 5 });
      else p = art(x0, z0, q.a, R, q.st ? { straight: 1 } : { stiff: TR.core === 'strip' ? 7 : 5 });
      if (Math.hypot(p[p.length - 2] - X, p[p.length - 1] - Z) < sq.r + 60) continue;   // a way out that stops at once (water, the edge) would be a stub under the square
      arts.push(add(p, TR.core === 'star' && kind === 2 || q.e && q.e.cls > 2 ? 0 : 1, { art: 1 }));   // a high street, a cardo is a street; the avenues of a star city and a motorway that comes in are main streets (a town of 80 m has no boulevards of four lanes)
    }
    // (worlds since GATE_IN_GW, 34_vill.js) a road is brought in by the way that reaches it: one given to an axis that was not built (the
    // axis beside the avenue of the road from home, an axis that stopped under the square) or that stopped short of it winds in by itself
    if (T.gw >= GATE_IN_GW) for (const e of E) if (e.used && !arts.some(q => { if (!q) return false; const p = q.p; for (let k = 0; k < p.length; k += 2) if (Math.hypot(p[k] - e.x, p[k + 1] - e.z) < 14) return true; return false; })) e.used = 0;
    for (const e of E) if (!e.used) { e.used = 1; const q = add(rev(NS ? way(e.x, e.z, X, Z, { jit: WV_ORG[TR.core] ? .4 : 0, jr: 40 }) : art(e.x, e.z, datan2(Z - e.z, X - e.x), R * 1.6, { road: 1, to: [X, Z], pull: 4, jr: 40 })), e.cls > 2 ? 0 : 1, { art: 1, cin: 1 }); if (q) arts.push(q); }
    const AR = arts.filter(Boolean);
    // the street round the square: the ways that meet at the square meet on it (the square itself is for people, not cars); its carriageway
    // and sidewalk lie wholly outside the square
    const SW = Street.set(kind, T.gw | 0);
    { const m = SW[1].w + SW[1].sw + 2, W2 = (sq.w || 0) / 2 + m, D2 = (sq.d || 0) / 2 + m, to = (u, v) => [X + u * dcos(a0) - v * dsin(a0), Z + u * dsin(a0) + v * dcos(a0)], P = [];
      if (sq.t === 'rect') for (const [u0, v0, u1, v1] of [[-W2, -D2, W2, -D2], [W2, -D2, W2, D2], [W2, D2, -W2, D2], [-W2, D2, -W2, -D2]]) { const n = Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 12); for (let k = 0; k < n; k++) P.push(to(u0 + (u1 - u0) * k / n, v0 + (v1 - v0) * k / n)); }
      else { const n = Math.ceil(TAU * Math.max(W2, D2, sq.r + m) / 12); for (let k = 0; k < n; k++) { const t = k / n * TAU; P.push(sq.t === 'disc' ? to((sq.r + m) * dcos(t), (sq.r + m) * dsin(t)) : to(W2 * dcos(t), D2 * dsin(t))); } }
      // pieces between the ways that cross it (each meets them in a T, as the frontages of a market place do) and off the water
      const cut = ([x, z]) => { if (wet(x, z)) return 1; for (const q of AR) for (let k = 2; k < q.p.length; k += 2) { const ax = q.p[k - 2], az = q.p[k - 1], ux = q.p[k] - ax, uz = q.p[k + 1] - az, ll = ux * ux + uz * uz || 1, t = clamp(((x - ax) * ux + (z - az) * uz) / ll, 0, 1); if ((x - ax - ux * t) ** 2 + (z - az - uz * t) ** 2 < (SW[1].w * .8) ** 2) return [ax + ux * t, az + uz * t]; } return 0; };   // 1: water, [x, z]: the point of the way it meets
      let k0 = P.findIndex(cut); if (k0 < 0) add([...P, P[0]].flat(), 1, { sqr: 1 });
      else { let run = [], c0 = cut(P[k0]); if (c0 !== 1) run.push(c0); for (let k = 1; k <= P.length; k++) { const pt = P[(k0 + k) % P.length], c = cut(pt); if (c) { if (c !== 1 && run.length) run.push(c); if (run.length >= 3) add(run.flat(), 1, { sqr: 1 }); run = c !== 1 ? [c] : []; } else run.push(pt); } } }   // a piece runs from the way it leaves to the way it meets

    // ---- the extent: where the town grew (core, then the extension, then ribbons along the arterials), only where the land lets it ----
    const ext = (x, z) => {
      const dx = x - X, dz = z - Z, d = Math.sqrt(dx * dx + dz * dz), a = datan2(dz, dx); if (d > R - 24 || fit(x, z) > TOL) return 0;
      if (d < Rc * wob(a, .16)) return 1;   // the old core
      if (d < Math.max(Rc * 1.1, Rx * wob(a + 1, .25) * (.45 + .7 * lob(a)) * (TR.ext === 'ribbon' ? .6 : 1))) return 2;   // the extension (a ribbon town keeps close to its core)
      return 0;
    };
    const ribW = TR.ext === 'ribbon' || TR.core === 'strip' ? 150 : 95;
    const AD = new Float32Array(NN).fill(1e4);   // the distance to the nearest arterial (filled with the field below)
    const inA = (x, z) => { const e = ext(x, z); if (e) return e; if (dC(x, z) > R - 24 || fit(x, z) > TOL) return 0; return bil(AD, x, z) < ribW ? 3 : 0; };   // 3: a ribbon along an arterial

    // ---- the tensor field (Chen et al. 2008) on the 32-cell grid: Σ w·(cos 2θ, sin 2θ) of the basis fields, then the noise turn ----
    const FC = new Float32Array(NN), FS = new Float32Array(NN), CM = new Float32Array(NN);
    const gridEl = []; if (CP.grid) gridEl.push({ x: X, z: Z, a: a0 + (TR.core === 'indies' && !lk ? (hk(7, 0) < .4 ? Math.PI / 4 : 0) : 0), w: CP.grid, dec: Rc * 1.4, core: 1 });   // the Laws of the Indies set the corners to the winds
    if (TR.ext === 'wedges') for (const q of AR) { const P = Vill.at(q.p, Math.min(len(q.p) - 1, Rc * 1.25)); if (P) gridEl.push({ x: P[0], z: P[1], a: datan2(P[3], P[2]), w: EP.grid, dec: R * .45, core: 0 }); }   // a grid aligned with the road it grew from
    else if (EP.grid) gridEl.push({ x: X + dcos(a0) * Rc, z: Z + dsin(a0) * Rc, a: CP.grid ? gridEl[0].a : a0 + (hk(7, 1) - .5) * .5, w: EP.grid, dec: R * 2, core: 0 });   // a planned core is continued by its own grid
    gridEl.push({ x: X, z: Z, a: a0, w: .04, dec: R * 4, core: -1 });   // a whisper of the main axis everywhere: the field is never empty
    // the segments of the arterials (for the fields along them)
    const AS = []; for (const q of AR) for (let k = 2; k < q.p.length; k += 2) AS.push(q.p[k - 2], q.p[k - 1], q.p[k], q.p[k + 1]);
    const SB = new Map(), sbk = (x, z) => ((Math.floor(x / 128) + 4096) << 13) + (Math.floor(z / 128) + 4096);   // the segments by 128-cell buckets
    for (let n = 0; n < AS.length; n += 4) { const mx = (AS[n] + AS[n + 2]) / 2, mz = (AS[n + 1] + AS[n + 3]) / 2, key = sbk(mx, mz); let a = SB.get(key); if (!a) SB.set(key, a = []); a.push(n); }
    for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
      const k = j * FN + i, x = fx0 + i * WV_FS, z = fz0 + j * WV_FS, dx = x - X, dz = z - Z, d = Math.sqrt(dx * dx + dz * dz), a = datan2(dz, dx);
      const cm = 1 - sstep(Rc * wob(a, .16) * .85, Rc * wob(a, .16) * 1.15, d); CM[k] = cm;   // how much of the old core this point is
      let C = 0, S = 0; const put = (th, w) => { C += w * dcos(2 * th); S += w * dsin(2 * th); };
      for (const g of gridEl) { const r = Math.sqrt((x - g.x) ** 2 + (z - g.z) ** 2) / g.dec, w = g.w * Math.exp(-r * r) * (g.core === 1 ? cm : g.core === 0 ? 1 - cm : 1); if (w > 1e-3) put(g.a, w); }
      const rad = CP.rad * cm + EP.rad * (1 - cm); if (rad > 0 && d > 1) put(a, rad * Math.exp(-((d / (R * .8)) ** 2)));
      const aw = CP.art * cm + EP.art * (1 - cm);
      if (AS.length) { let bd = 1e18, ba = 0; for (let bz = -3; bz <= 3; bz++) for (let bx = -3; bx <= 3; bx++) { const L2 = SB.get(sbk(x + bx * 128, z + bz * 128)); if (L2) for (const n of L2) { const ax = AS[n], az = AS[n + 1], ux = AS[n + 2] - ax, uz = AS[n + 3] - az, ll = ux * ux + uz * uz || 1, t = clamp(((x - ax) * ux + (z - az) * uz) / ll, 0, 1), qd = (x - ax - ux * t) ** 2 + (z - az - uz * t) ** 2; if (qd < bd) { bd = qd; ba = datan2(uz, ux); } } } AD[k] = Math.sqrt(bd); if (aw > 0) put(ba, aw * Math.exp(-bd / (110 * 110))); }
      if (site.shore && WD[k] < 400 && WD[k] > 0 && i > 0 && j > 0 && i < FN - 1 && j < FN - 1) { const gx = WD[k + 1] - WD[k - 1], gz = WD[k + FN] - WD[k - FN]; if (gx || gz) put(datan2(gz, gx) + HALF_PI, 2.2 * Math.exp(-((WD[k] / 160) ** 2))); }   // along the shore
      if (i > 1 && j > 1 && i < FN - 2 && j < FN - 2 && F[k] < 90) { const gx = H[k + 2] - H[k - 2], gz = H[k + 2 * FN] - H[k - 2 * FN], g = Math.sqrt(gx * gx + gz * gz) / (4 * WV_FS); if (g > .08) put(datan2(gz, gx) + HALF_PI, Math.min(2.5, (g - .08) * 15)); }   // along the contour lines of a real slope (a 128-cell baseline: not the bumps)
      const nz = CP.nz * cm + EP.nz * (1 - cm), nf = (CP.nf * cm + EP.nf * (1 - cm)) * (NS ? WV_NFK : 1), th = .5 * datan2(S, C) + (nz ? nz * (2 * vnoise(x / nf, z / nf, sd & 65535) - 1) * Math.PI / 2 : 0);
      FC[k] = dcos(2 * th); FS[k] = dsin(2 * th);
    }
    // the major direction at a point (radians, mod π); the minor one is +π/2
    const dirAt = (x, z) => { const c = bil(FC, x, z), s2 = bil(FS, x, z); return .5 * datan2(s2, c); };
    const cmAt = (x, z) => { const v = bil(CM, x, z); return v > 1 ? 0 : v; };
    const pat = (x, z) => cmAt(x, z) > .5 ? CP : EP;
    const dkC = NS ? WV_DSK[TR.core] : 1, dkE = NS ? WV_DSK[TR.ext] : 1;
    const dsAt = (x, z) => (CP.ds * dkC * cmAt(x, z) + EP.ds * dkE * (1 - cmAt(x, z))) * ksc;

    // ---- the streets of the districts: hyperstreamlines of the field, spaced evenly (Jobard & Lefer 1997) ----
    // a street from (x, z) heading about a: every step follows the field (the family whose direction is nearest the heading); it stops at
    // the edge of the town, where it would run alongside another street closer than d_test, where it meets a street and the dice of the
    // pattern say T, or where it turns too sharply (a node of the field)
    const trace = (x, z, a, from, Lmax) => {
      const p = [x, z], stp = 10, self = st.length; let last = from, lastD = 0, d = 0, end = 'len'; const jn = [0];
      for (; d < Lmax; d += stp) {
        const f0 = dirAt(x, z); let b = adf(f0, a) <= HALF_PI ? f0 : f0 + Math.PI; if (adf(b + HALF_PI, a) < adf(b, a)) b += HALF_PI; if (adf(b - HALF_PI, a) < adf(b, a)) b -= HALF_PI;   // the field direction nearest the heading
        const mx = x + dcos(b) * stp / 2, mz = z + dsin(b) * stp / 2, f1 = dirAt(mx, mz); let c = f1; for (const t of [f1, f1 + HALF_PI, f1 + Math.PI, f1 - HALF_PI]) if (adf(t, b) < adf(c, b)) c = t;   // RK2
        if (adf(c, a) > .45) { end = 'node'; break; }
        a = c; const nx = x + dcos(a) * stp, nz = z + dsin(a) * stp;
        if (!inA(nx, nz)) { end = 'edge'; break; }
        const dt = dsAt(nx, nz) * (NS ? .6 : .5);
        if (d > 30 && near(nx, nz, dt, self, a, true)) { end = 'par'; break; }
        const j = d > 16 ? near(nx, nz, 14, self) : null;
        if (j && j[2] !== last) {
          if (adf2(j[3], a) < .55) { end = 'par'; break; }
          if (hk(8, self * 131 + jn.length) < pat(nx, nz).T || (d - lastD) < 40) { p.push(j[0], j[1]); jn.push(p.length - 2); end = 'T'; d += stp; break; }   // it ends on the street it met
          last = j[2]; lastD = d; jn.push(p.length);   // it crosses it
        } else if (!j && last !== from && d - lastD > 40) last = -2;
        let loop = false; for (let k = 0; k < p.length - 10; k += 2) if (Math.abs(p[k] - nx) < 20 && Math.abs(p[k + 1] - nz) < 20) { loop = true; break; }
        if (loop) { end = 'loop'; break; }
        p.push(nx, nz); x = nx; z = nz;
      }
      return { p, end, jn };
    };
    // a dead end: joined to the nearest street ahead if one is close, kept as a dead end by the dice of the pattern, else cut back to the
    // last junction
    const finish = (r) => {
      const p = r.p; if (r.end === 'T' || p.length < 4) return p;
      const n = p.length, x = p[n - 2], z = p[n - 1], a = datan2(z - p[n - 3], x - p[n - 4]), self = st.length;
      if (r.end !== 'edge') for (let t = 12; t <= dsAt(x, z) * .7; t += 12) { const nx = x + dcos(a) * t, nz = z + dsin(a) * t; if (wet(nx, nz)) break; const j = near(nx, nz, 16, self); if (j) { p.push(j[0], j[1]); r.end = 'T'; return p; } }
      if (r.end === 'edge' || hk(9, self * 7 + n) < pat(x, z).dead) return p;
      const lj = r.jn[r.jn.length - 1]; return p.slice(0, Math.max(2, lj + 2));
    };
    // seeds, kept in the order the town grew (nearest the core first): [x, z, heading of the street, its index, its class, kind] where kind
    // 0 is a street across it from a point on it, 1 a street alongside it, d_sep to one side (it must meet another street to be kept)
    const Q = [], qd = [];
    const push = sd => { const d = dC(sd[0], sd[1]); let lo = 0, hi = qd.length; while (lo < hi) { const m = (lo + hi) >> 1; if (qd[m] <= d) lo = m + 1; else hi = m; } Q.splice(lo, 0, sd); qd.splice(lo, 0, d); };
    const seeds = q => { const L = len(q.p); for (let t = 16 + hk(10, q.i) * 20, k = 0; t < L - 16; k++) { const P = Vill.at(q.p, t); if (!P) break; const ds = dsAt(P[0], P[1]), ta = datan2(P[3], P[2]); push([P[0], P[1], ta, q.i, q.lv, 0]); if (k % 2 === 0) for (const sg of [1, -1]) push([P[0] - P[3] * ds * sg, P[1] + P[2] * ds * sg, ta, q.i, q.lv, 1]); t += ds * (.3 + hk(10, q.i * 31 + k) * .1); } };   // dense candidates: the spacing test picks among them (Jobard & Lefer)
    for (const q of AR) seeds(q);
    // the wall that was: a ring of the old core (a polygon round a castrum), the boulevard where it stood
    if (TR.wall) {
      const p = [], n = 48, ring = () => { const q = add(p.splice(0), 1, { ring: 1 }); if (q) seeds(q); };
      for (let i = 0; i <= n; i++) { const a = a0 + i / n * TAU; let r = Rc * wob(a, .16) * 1.02; if (sqW) { const u = a - a0, cu = Math.abs(dcos(u)), su = Math.abs(dsin(u)); r = Math.min(Rc * .92 / Math.max(cu, su * 1.12), Rc * 1.25); } const x = X + dcos(a) * r, z = Z + dsin(a) * r; if (inA(x, z)) p.push(x, z); else if (p.length >= 8) ring(); else p.length = 0; }
      if (p.length >= 8) ring();
    }
    const cap = kind === 2 ? 160 : 100;
    while (Q.length && st.length < cap) {
      const [x, z, ta, par, plv, ko] = Q.shift(); qd.shift();
      if (sq.t !== 'disc' ? this.inSq(sq, x, z, 24) : dC(x, z) < sq.r + 28) continue;
      const f = dirAt(x, z), ds = dsAt(x, z); let b = f;
      if (ko === 0) { for (const t of [f + HALF_PI, f + Math.PI, f - HALF_PI]) if (adf2(t, ta) > adf2(b, ta)) b = t; if (adf2(b, ta) < .7) continue; }   // the field direction most across the street (none: the field runs along it here)
      else { for (const t of [f + HALF_PI, f + Math.PI, f - HALF_PI]) if (adf2(t, ta) < adf2(b, ta)) b = t; if (adf2(b, ta) > .5) continue; if (!inA(x, z)) continue; if (near(x, z, ds * .6, -1)) continue; }   // alongside: the field direction nearest the street's, on free ground
      const sides = []; let jn = 0;
      for (const sg of [1, -1]) {
        const a = b + (sg < 0 ? Math.PI : 0), hx = x + dcos(a) * 30, hz = z + dsin(a) * 30;
        if (!inA(hx, hz)) { sides.push(null); continue; } { const jj = near(hx, hz, ds * .8, ko ? -1 : par, a, true); if (jj) { sides.push(null); continue; } }
        const r = trace(x, z, a, ko ? -1 : par, R * 2); if (ko) r.jn.shift(); r.p = finish(r); jn += r.jn.length + (r.end === 'T' ? 1 : 0);
        sides.push(r.p.length >= 8 && len(r.p) > 40 ? r.p : null);
      }
      let p = null; if (sides[0] && sides[1]) p = rev(sides[1]).concat(sides[0].slice(2)); else p = sides[0] || (sides[1] && rev(sides[1]));
      if (!p) continue; if (ko && !jn) continue;   // a street alongside that meets nothing would be an island
      const cm = cmAt(x, z), lv = NS ? (WV_ORG[cm > .5 ? TR.core : TR.ext] || plv > 1 || len(p) < ds * 2.2 ? 2 : 1) : cm > .5 && (TR.core === 'burg' || TR.core === 'medina') ? 2 : plv <= 1 && len(p) > ds * 2.2 ? 1 : 2;   // a street of the old core is a lane
      const q = add(p, lv, { core: cm > .5 ? 1 : 0 }); if (q) seeds(q);
    }

    // one network: a street joined to nothing (a piece of the wall ring between the arterials, …) is dropped with everything grown from it
    { const par = st.map((_, i) => i), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
      if (BODY) { for (const q of st) for (let k = 0; k < q.p.length; k += 2) { const x = q.p[k], z = q.p[k + 1];   // every street within reach, not the nearest alone (two pieces of the street round the square end in one point of the way they meet: each found the other, never the way)
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const a = OG.get(ok(x + dx * 32, z + dz * 32)); if (a) for (let n = 0; n < a.length; n += 4) if (a[n + 2] !== q.i && (a[n] - x) ** 2 + (a[n + 1] - z) ** 2 < 196) { const u = f(q.i), v = f(a[n + 2]); if (u !== v) par[u] = v; } } } }
      else for (const q of st) for (let k = 0; k < q.p.length; k += 2) { const j = near(q.p[k], q.p[k + 1], 14, q.i); if (j) par[f(q.i)] = f(j[2]); }
      const root = f(AR.length ? AR[0].i : 0), keep = st.filter(q => f(q.i) === root); if (keep.length < st.length) { st.length = 0; keep.forEach((q, i) => { q.i = i; st.push(q); }); OG.clear(); for (const q of st) reg(q); } }
    // gw 72: estates (37_estate.js) take a rectangle beside a street each; the side lanes that crossed it now end at its fence
    const est = typeof Estate !== 'undefined' && (T.gw | 0) >= EST_GW ? Estate.parcels({ s, R, X, Z, kind, fit, TOL, dC, st, sq, SW, reindex: () => { st.forEach((q, i) => { q.i = i; }); OG.clear(); for (const q of st) reg(q); } }) : [];
    // (worlds since FOOT_IN_GW) the footpaths of the network that end here come in like the roads: the cheapest way over the land from
    // the gate to a street, whichever street is the cheapest to come to (the search stops at the first cell beside one: Dijkstra with
    // many goals); round the estates (a path does not cross their fence)
    const feet = (T.gw | 0) >= FOOT_IN_GW && NS ? [] : null;   // (null: a world before the rule, Settle.plan runs the paths in as it did)
    if (feet && typeof Roads !== 'undefined' && Roads.ok && Roads.ok(T)) {
      const shun = est.length ? (x, z) => est.some(e => x > e.x0 - 8 && x < e.x1 + 8 && z > e.z0 - 8 && z < e.z1 + 8) : null, got = new Set();
      for (const f of Roads.feetInto(T, s)) {
        const key = Math.round(f.x) + ',' + Math.round(f.z); if (got.has(key)) continue; got.add(key);   // (two footpaths may end in one point)
        let hit = 0; const p = way(f.x, f.z, X, Z, { shun, stop: (x, z) => { const j = near(x, z, 14, -1); if (j) hit = 1; return j; } });
        if (hit) feet.push(p);   // (no street the search could come to: nothing to bring the path to)
      }
    }
    // ---- the distance field: streets (never clipped by the land), the blocks along them clipped by the land (as in 34_vill.js) ----
    const GN = Math.ceil(2 * (R + ST_SK) / WV_G) + 2, gx0 = X - R - ST_SK - WV_G, gz0 = Z - R - ST_SK - WV_G, DR = new Float32Array(GN * GN).fill(1e9), DL = new Float32Array(GN * GN).fill(1e9), M = VIL_SK + WV_G;
    const capsule = (D, ax, az, bx, bz, r) => {
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - r - M - gx0) / WV_G)), x1 = Math.min(GN - 1, Math.ceil((Math.max(ax, bx) + r + M - gx0) / WV_G)), z0 = Math.max(0, Math.floor((Math.min(az, bz) - r - M - gz0) / WV_G)), z1 = Math.min(GN - 1, Math.ceil((Math.max(az, bz) + r + M - gz0) / WV_G));
      const dx = bx - ax, dz = bz - az, ll = dx * dx + dz * dz || 1;
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const x = gx0 + i * WV_G, z = gz0 + j * WV_G, t = clamp(((x - ax) * dx + (z - az) * dz) / ll, 0, 1), d = Math.sqrt((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2) - r, k = j * GN + i; if (d < D[k]) D[k] = d; }
    };
    for (const q of st) {   // (the blocks: pieces of about 40 cells, close enough for a capsule of 120 and more)
      q.w = SW[Math.min(2, q.lv)].w + SW[Math.min(2, q.lv)].sw; const p = q.p, n = p.length;
      for (let k = 2; k < n; k += 2) capsule(DR, p[k - 2], p[k - 1], p[k], p[k + 1], q.w + 5);
      for (let k = 0; k < n - 2; k += 8) { const e = Math.min(n - 2, k + 8); capsule(DL, p[k], p[k + 1], p[e], p[e + 1], q.w + (q.lv === 2 ? 84 : 100) * (kind === 2 ? 1 : .85)); }
    }
    capsule(DL, sq.x, sq.z, sq.x, sq.z, sq.r + 30);
    const EM = est.length ? Estate.land(est, { DL, DR: (T.gw | 0) >= EST_IN_GW ? DR : null, gx0, gz0, GN, G: WV_G, capsule }) : null;   // gw 72: the land of the estates is levelled with the blocks (graded)
    if (feet) for (const p of feet) for (let k = 2; k < p.length; k += 2) capsule(DR, p[k - 2], p[k - 1], p[k], p[k + 1], WV_FOOT);   // the ground of a footpath that comes in
    const D = new Float32Array(GN * GN);
    for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
      const k = j * GN + i, x = gx0 + i * WV_G, z = gz0 + j * WV_G, f = fit(x, z), lnd = EM && EM[k] ? DL[k] : Math.max(DL[k], (f - TOL) * 6);
      D[k] = Math.max(Math.min(DR[k], lnd), dC(x, z) - (R - 12));
    }
    // which ends of a street meet another one (1 the start, 2 the end): a lane joined at both ends may be one-way
    for (const q of st) { q.ends = 0; for (const e of [0, 1]) { const k = e ? q.p.length - 2 : 0, j = near(q.p[k], q.p[k + 1], (q.w || 20) + 8, q.i); if (j) q.ends |= 1 << e; } }
    // SQ_THRU_GW: are the ways that reach into the square joined outside it (round it, or by the streets farther out)? What hangs together
    // is told from the points of the streets off the square (half a car's body and a cell off its kerb)
    if ((T.gw | 0) >= SQ_THRU_GW && BODY) {
      const inq = (x, z) => sq.t === 'disc' ? dC(x, z) <= sq.r + 6 : this.inSq(sq, x, z, 6), par = st.map((q, i) => i), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
      for (const q of st) for (let k = 0; k < q.p.length; k += 2) { const x = q.p[k], z = q.p[k + 1]; if (inq(x, z)) continue;
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const a = OG.get(ok(x + dx * 32, z + dz * 32)); if (a) for (let n = 0; n < a.length; n += 4) if (a[n + 2] !== q.i && (a[n] - x) ** 2 + (a[n + 1] - z) ** 2 < 196 && !inq(a[n], a[n + 1])) { const u = f(q.i), v = f(a[n + 2]); if (u !== v) par[u] = v; } } }
      const inn = st.filter(q => { if (q.sqr || q.ave) return false; for (let k = 0; k < q.p.length; k += 2) if (inq(q.p[k], q.p[k + 1])) return true; return false; });
      if (inn.some(q => f(q.i) !== f(inn[0].i))) { sq.thru = 1; for (const q of inn) q.thru = 1; }
    }
    return { tr: TR, site: { hill: Math.round(site.hill * 100) / 100, shore: site.shore ? 1 : 0 }, cx: X, cz: Z, a0, Rc, sq, lk, st: st.map(q => ({ p: q.p, lv: q.lv, i: q.i, w: q.w, art: q.art ? 1 : 0, ring: q.ring ? 1 : 0, sqr: q.sqr ? 1 : 0, ave: q.ave ? 1 : 0, core: q.core ? 1 : 0, thru: q.thru ? 1 : 0, ends: q.ends })), est, feet, G: { x0: gx0, z0: gz0, n: GN, D } };
  },
  // the distance of every cell of a plan mask m (S × S) to the nearest cell of the kinds `of` (chamfer 3-4 / 3, cells)
  front(m, S, of) { return runG(this.frontG(m, S, of)); },
  // (a generator: a step of the plan ends every 256 rows of each sweep, Settle.step)
  *frontG(m, S, of) {
    const D = new Float32Array(S * S), B = 1e6, is = new Uint8Array(256); for (const v of of) is[v] = 1;
    for (let k = 0; k < S * S; k++) D[k] = is[m[k]] ? 0 : B;
    // (the sweeps are plain functions of a row: a loop in the body of a generator is not compiled as well)
    const fwd = z => { for (let x = 0; x < S; x++) { const k = z * S + x; let v = D[k]; if (x) v = Math.min(v, D[k - 1] + 1); if (z) { v = Math.min(v, D[k - S] + 1); if (x) v = Math.min(v, D[k - S - 1] + 1.414); if (x < S - 1) v = Math.min(v, D[k - S + 1] + 1.414); } D[k] = v; } };
    const bwd = z => { for (let x = S - 1; x >= 0; x--) { const k = z * S + x; let v = D[k]; if (x < S - 1) v = Math.min(v, D[k + 1] + 1); if (z < S - 1) { v = Math.min(v, D[k + S] + 1); if (x < S - 1) v = Math.min(v, D[k + S + 1] + 1.414); if (x) v = Math.min(v, D[k + S - 1] + 1.414); } D[k] = v; } };
    yield 'fronts';
    for (let z = 0; z < S; z++) { if ((z & 255) === 255) yield 'fronts'; fwd(z); }
    for (let z = S - 1; z >= 0; z--) { if ((z & 255) === 255) yield 'fronts'; bwd(z); }
    return D;
  },
  inSq(q, x, z, m) { const u = (x - q.x) * dcos(q.a) + (z - q.z) * dsin(q.a), v = -(x - q.x) * dsin(q.a) + (z - q.z) * dcos(q.a); if (q.t === 'rect') return Math.abs(u) <= q.w / 2 + m && Math.abs(v) <= q.d / 2 + m; const t = u / (q.w / 2 + m); return Math.abs(t) < 1 && Math.abs(v) <= (q.d / 2 + m) * Math.sqrt(1 - t * t); },

  // ---- Settle.plan: the streets and the square (returns the plaza [x, z, r] in plan cells). A generator: a step of the plan ends
  // after every street (Settle.step) ----
  *layG(V, o) {
    const { ox, oz, road, cp, SP, RW, SF, m, S, PLAZA, oneWay } = o;
    for (const q of V.st) {
      if (q.ave) continue;
      const k = q.lv, pf = SP ? cp(SP[k === 2 && oneWay(q) ? 3 : k]) : null;
      for (let i = 2; i < q.p.length; i += 2) { road(q.p[i - 2] - ox, q.p[i - 1] - oz, q.p[i] - ox, q.p[i + 1] - oz, RW[Math.min(2, k)], 0, SF, pf); if ((i & 15) === 0) yield 'streets'; }
      yield 'streets';
    }
    // the square, all of it for people: the streets that come to it meet on the street round it (q.sqr)
    const q = V.sq, cx = Math.round(q.x - ox), cz = Math.round(q.z - oz), r = Math.ceil(q.t === 'disc' ? q.r : Math.max(q.w, q.d) / 2 + 2);
    // (SQ_THRU_GW: but the street of a way that crosses it, q.thru: its carriageway and sidewalks stay as they were laid)
    const TH = q.thru ? V.st.filter(u => u.thru).map(u => { const w = RW[Math.min(2, u.lv)] + 4, g = []; for (let i = 2; i < u.p.length; i += 2) if (Math.hypot(u.p[i] - q.x, u.p[i + 1] - q.z) < r + 40) g.push(u.p[i - 2], u.p[i - 1], u.p[i], u.p[i + 1]); return { w, g }; }) : null;
    const thru = (x, z) => { for (const u of TH) for (let i = 0; i < u.g.length; i += 4) { const ax = u.g[i], az = u.g[i + 1], ux = u.g[i + 2] - ax, uz = u.g[i + 3] - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1), 0, 1); if ((x - ax - ux * t) ** 2 + (z - az - uz * t) ** 2 <= u.w * u.w) return true; } return false; };
    for (let z = Math.max(0, cz - r); z <= Math.min(S - 1, cz + r); z++) for (let x = Math.max(0, cx - r); x <= Math.min(S - 1, cx + r); x++)
      if (q.t === 'disc' ? Math.hypot(x - cx, z - cz) <= q.r : this.inSq(q, x + ox, z + oz, 0)) { if (TH && m[z * S + x] && m[z * S + x] !== PLAZA && thru(x + ox, z + oz)) continue; m[z * S + x] = PLAZA; }
    return [cx, cz, q.r];
  },

};
