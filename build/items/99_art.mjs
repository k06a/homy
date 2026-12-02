import { item } from '../dsl.mjs';

// ---------- things to pick up and use: the artifacts of the world (src/game/79_art.js) ----------
// An artifact is not drawn by hand one by one: it is a line of the table below. A line names a form (an archetype: a spyglass, a pair of
// binoculars, a water pistol, a spade…), its colours, the mechanic it uses (a verb: look, spray, bubbles, dig…) with the numbers of that
// mechanic, how rare it is and where it lies in the world. The form draws the model at the size the line asks for, so a hundred things
// are a hundred lines plus a few dozen small drawings, and nothing of them is stored: the game draws a model when it is first seen.
// Batches of a hundred follow the same table (the list of all thousand is in the design document of the artifacts).
//
// meta.art = { m: mechanic, r: rarity 1 common … 5 legendary, at: places, hold: 'z' (held pointing ahead: a tube, a pistol) | 'y' (held
//   upright by its lower end: a spade, a wand), g: the point held in the fist, tip: where a jet or bubbles leave, tau / phi: tilt and turn
//   in the hand (79_fp.js), …the numbers of the mechanic (79_art.js: ART_MECH) }
// Places (one letter each): h — in homes (on tables, shelves, beds, desks), b — on town benches, s — at bus stops, p — on playgrounds,
//   g — on the ground (fields, forests, lawns), e — on beaches, u — under the ground (found by digging), c — in chests and treasure caches
// Model axes as everywhere (build/dsl.mjs): x across, y up, z ahead; the voxel is 5 cm, a person is about 34 voxels tall.

// slots: body, accent, glass (lenses, nozzles), detail. Every form says which material each of them is
const ART_SLOT = ['Корпус', 'Акцент', 'Стекло', 'Детали'];
// a line of voxels from a to b (inclusive)
const artLine = (m, a, b, s) => { const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2]), 1); for (let i = 0; i <= n; i++) m.set(Math.round(a[0] + (b[0] - a[0]) * i / n), Math.round(a[1] + (b[1] - a[1]) * i / n), Math.round(a[2] + (b[2] - a[2]) * i / n), s); };
// a ring in the xy plane (centre cx, cy; radius r; at depth z), filled with `fill` inside when it is given
const artRing = (m, cx, cy, z, r, s, fill) => { for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y++) for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) { const d = Math.hypot(x + .5 - cx, y + .5 - cy); if (x < 0 || y < 0 || x >= m.W || y >= m.H) continue; if (d <= r + .5 && d > r - .7) m.set(x, y, z, s); else if (fill != null && d <= r - .7) m.set(x, y, z, fill); } };
// a round tube along z (centre cx, cy; radius r) from z0, len long
const artTube = (m, cx, cy, z0, len, r, s) => m.cyl(cx, z0, cy, r, len, s, 4, 'z');

// The forms: [size (or a function of the line's numbers), materials of the four slots, hold, grip, tip, drawing (m, P, W, H, D)]
const ART_FORMS = {
  // ---- looking ----
  tube: [P => [3, 3, P.L || 9], ['leather', 'metal', 'glass', 'metal'], 'z', [1.5, 1.5, 2.5], null, (m, P, W, H, D) => {
    m.box(1, 1, 0, 1, 1, 2, 1); m.box(0, 1, 2, 3, 1, D - 2, 0); m.box(1, 0, 2, 1, 3, D - 2, 0);
    for (const z of P.seg ? [2, 2 + ((D - 2) / 3 | 0), 2 + (2 * (D - 2) / 3 | 0), D - 1] : [2, D - 1]) m.box(0, 0, z, 3, 3, 1, 1);
    m.set(1, 1, D - 1, 2); m.set(1, 1, 0, 2);
  }],
  bino: [P => P.big ? [7, 4, 6] : P.small ? [5, 2, 3] : [6, 3, 5], ['plain', 'metal', 'glass', 'plain'], 'z', [3, 1, 1.5], null, (m, P, W, H, D) => {
    const tw = 2, a = 0, b = W - tw;
    for (const x of [a, b]) { m.box(x, 0, 0, tw, H, D, 0); m.box(x, 0, D - 1, tw, H, 1, 1); m.set(x + (tw > 2 ? 1 : 0), H > 2 ? 1 : 0, D - 1, 2); m.set(x + (tw > 2 ? 1 : 0), H > 2 ? 1 : 0, 0, 2); }
    m.box(tw, H > 2 ? 1 : 0, 1, W - 2 * tw, 1, Math.max(1, D - 3), 1);
    if (P.grid) m.box(W >> 1, H - 1, 0, 1, 1, 2, 3);
  }],
  goggle: [[6, 4, 4], ['plain', 'plain', 'glow', 'fabric'], 'z', [3, 1.5, 1.5], null, (m, P, W, H, D) => {
    m.box(0, 0, 0, 6, 4, 3, 0); m.box(1, 1, 3, 4, 2, 1, 1); m.box(2, 1, 3, 2, 2, 1, 2); m.box(0, 3, 0, 6, 1, 1, 3);
  }],
  thermo: [[4, 4, 5], ['plain', 'plain', 'screen', 'glass'], 'z', [2, 1.5, 2.5], null, (m, P, W, H, D) => {
    m.box(0, 0, 0, 4, 4, 5, 0); m.box(1, 1, 0, 2, 2, 1, 2); m.box(1, 1, 4, 2, 2, 1, 3); m.box(0, 4 - 1, 1, 4, 1, 1, 1);
  }],
  tele: [[9, 28, 14], ['plain', 'plain', 'glass', 'metal'], 'y', [4.5, 4, 7], null, (m, P, W, H, D) => {
    const ap = [4, 18, 7];
    for (const f of [[0, 0, 2], [8, 0, 2], [4, 0, 13]]) artLine(m, f, ap, 3);
    m.box(3, 18, 6, 3, 1, 3, 1);
    artTube(m, 4.5, 21, 0, 14, 1.6, 0); m.box(3, 19, 12, 3, 4, 2, 1); m.set(4, 21, 13, 2);
    m.box(4, 23, 3, 1, 2, 1, 1); m.set(4, 25, 3, 2);   // the eyepiece on top at the back, the finder beside it
    m.box(6, 22, 4, 1, 1, 4, 1);
  }],
  refl: [[11, 26, 12], ['plain', 'plain', 'glass', 'wood'], 'y', [5.5, 4, 6], null, (m, P, W, H, D) => {
    m.box(1, 0, 1, 9, 2, 10, 3); m.box(1, 2, 3, 1, 9, 6, 3); m.box(9, 2, 3, 1, 9, 6, 3);   // the box mount (a dobsonian)
    for (let y = 8; y < 26; y++) { const z = 5 + Math.round((y - 8) * .2); m.box(2, y, z, 7, 1, 4, y === 25 || y === 8 ? 1 : 0); }
    m.box(3, 25, 9, 5, 1, 1, 2); m.box(8, 22, 7, 2, 1, 1, 1); m.set(9, 23, 7, 2);
  }],
  lens: [[5, 10, 1], ['wood', 'metal', 'glass', 'glow'], 'y', [2.5, 2, .5], null, (m, P, W, H, D) => {
    m.box(2, 0, 0, 1, 5, 1, 0); artRing(m, 2.5, 7.5, 0, 2, P.lit ? 3 : 1, 2);
  }],
  micro: [[5, 10, 5], ['plain', 'plain', 'metal', 'glass'], 'y', [2.5, 1, 2.5], null, (m, P, W, H, D) => {
    m.box(0, 0, 0, 5, 1, 5, 0); m.box(2, 1, 0, 1, 7, 1, 1); m.box(1, 3, 1, 3, 1, 3, 0); m.box(2, 5, 1, 1, 4, 2, 2); m.set(2, 9, 1, 2); m.set(2, 4, 2, 3);
  }],
  kal: [P => [3, 3, P.L || 8], ['plain', 'metal', 'glass', 'plain'], 'z', [1.5, 1.5, 2.5], null, (m, P, W, H, D) => {
    const tri = P.n === 3;
    for (let z = 0; z < D - (P.ball ? 3 : 0); z++) for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) {
      if (tri ? y === 2 && x !== 1 : (x !== 1 && y !== 1)) continue;
      m.set(x, y, z, (x + y + z) % 3 === 0 ? 3 : 0);
    }
    m.box(tri ? 0 : 1, tri ? 0 : 1, 0, tri ? 3 : 1, 1, 1, 1);
    if (P.ball) m.ell(1.5, 1.5, D - 1.5, 1.5, 1.5, 1.5, 2); else if (P.box) m.box(0, 0, D - 2, 3, 3, 2, 2); else m.set(1, tri ? 1 : 1, D - 1, 2);
  }],
  peri: [P => [3, P.tall ? 20 : 14, 5], ['plain', 'plain', 'glass', 'plain'], 'y', [1.5, 2, 2.5], null, (m, P, W, H, D) => {
    m.box(0, 0, 1, 3, H, 3, 0); m.box(0, 0, 0, 3, 3, 1, 1); m.set(1, 1, 0, 2); m.box(0, H - 3, 4, 3, 3, 1, 1); m.set(1, H - 2, 4, 2);
    for (let y = 3; y < H - 3; y += 4) m.box(0, y, 1, 3, 1, 3, 3);
  }],
  glasses: [[7, 2, 4], ['plain', 'glass', 'glass', 'plain'], 'z', [3.5, 1, 1.5], null, (m, P, W, H, D) => {
    m.box(0, 0, 3, 7, 2, 1, 0); m.box(0, 1, 0, 1, 1, 3, 0); m.box(6, 1, 0, 1, 1, 3, 0);
    for (let y = 0; y < 2; y++) { m.box(1, y, 3, 2, 1, 1, P.fly ? (y & 1 ? 2 : 3) : 1); m.box(4, y, 3, 2, 1, 1, P.fly ? (y & 1 ? 3 : 2) : 2); }
  }],
  prism: [[4, 4, 4], ['glass', 'glass', 'glass', 'glass'], 'z', [2, 1, 2], null, (m, P, W, H, D) => {
    for (let y = 0; y < 4; y++) { const a = Math.floor(y / 2), b = 4 - Math.ceil(y / 2); m.box(a, y, 0, b - a, 1, 4, y === 3 ? 1 : 0); }
    m.box(0, 0, 0, 4, 1, 1, 2);
  }],
  peep: [[2, 2, 3], ['metal', 'metal', 'glass', 'metal'], 'z', [1, 1, 1.5], null, (m, P, W, H, D) => { m.box(0, 0, 0, 2, 2, 3, 0); m.box(0, 0, 2, 2, 2, 1, 1); m.set(0, 1, 2, 2); m.set(1, 0, 0, 2); }],
  stereo: [[6, 4, 7], ['wood', 'metal', 'glass', 'plain'], 'z', [3, 1.5, 1.5], null, (m, P, W, H, D) => {
    m.box(0, 1, 0, 6, 3, 2, 0); m.set(1, 2, 0, 2); m.set(4, 2, 0, 2); m.box(2, 2, 2, 2, 1, 3, 1); m.box(0, 0, 5, 6, 4, 1, 3); m.box(2, 0, 0, 2, 1, 2, 0);
  }],
  monocle: [[3, 5, 1], ['metal', 'metal', 'glass', 'metal'], 'y', [1.5, .5, .5], null, (m, P, W, H, D) => { artRing(m, 1.5, 3.5, 0, 1.2, 0, 2); m.set(1, 0, 0, 3); m.set(0, 1, 0, 3); }],
  // ---- spraying ----
  pistol: [P => P.long ? [3, 6, 12] : P.big ? [4, 8, 9] : P.dbl ? [4, 6, 8] : [3, 6, 7], ['plain', 'plain', 'plain', 'plain'], 'z', [1.5, 1, 2], P => [P.dbl ? 2 : 1.5, 3, (P.long ? 12 : P.big ? 9 : P.dbl ? 8 : 7) + .3], (m, P, W, H, D) => {
    const cx = W >> 1;
    m.box(0, 2, 0, W, 2, D - 1, 0); m.box(cx, 0, 1, 1, 2, 2, 1);   // the body and the grip
    if (P.dbl) { m.box(0, 3, D - 1, 1, 1, 1, 1); m.box(W - 1, 3, D - 1, 1, 1, 1, 1); } else m.box(cx, 3, D - 1, 1, 1, 1, 1);
    m.box(0, 4, 1, W, P.big ? 4 : 2, P.big ? 4 : 3, 2);   // the tank
    if (P.pump) m.box(cx, 1, D - 4, 1, 1, 3, 3);
  }],
  shark: [[3, 6, 9], ['plain', 'plain', 'plain', 'plain'], 'z', [1.5, 1, 2], [1.5, 2.5, 9.3], (m, P, W, H, D) => {
    m.ell(1.5, 3, 4.5, 1.5, 1.8, 4.5, 0); m.box(1, 4, 3, 1, 2, 2, 0); m.box(1, 0, 1, 1, 2, 2, 1); m.box(0, 2, 7, 3, 1, 1, 1); m.set(0, 3, 6, 3); m.set(2, 3, 6, 3);
  }],
  octo: [[7, 6, 6], ['plain', 'plain', 'plain', 'plain'], 'z', [3.5, 1, 2], [3.5, 3, 6.3], (m, P, W, H, D) => {
    m.ell(3.5, 3.5, 2.5, 2.5, 2.5, 2.5, 0); m.box(3, 0, 1, 1, 2, 2, 1);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; m.set(Math.round(3 + Math.cos(a) * 2.6), Math.round(3 + Math.sin(a) * 2.4), 5, i & 1 ? 1 : 3); }
  }],
  duck: [P => P.big ? [5, 6, 6] : [4, 5, 5], ['plain', 'plain', 'plain', 'plain'], 'z', [2, 1, 2], P => [2, 3.5, (P.big ? 6 : 5) + .3], (m, P, W, H, D) => {
    m.ell(W / 2, 1.6, D / 2 - .5, W / 2, 1.6, D / 2 - .5, 0); m.ell(W / 2, H - 1.5, D - 2, 1.4, 1.4, 1.4, 0); m.box((W >> 1) - 1, H - 2, D - 1, 2, 1, 1, 1); m.set((W >> 1) - 1, H - 1, D - 2, 3); m.set(W >> 1, H - 1, D - 2, 3);
  }],
  flower: [[5, 7, 3], ['plain', 'plain', 'plain', 'plain'], 'y', [2.5, 1, 1.5], [2.5, 6, 3.3], (m, P, W, H, D) => {
    m.box(2, 0, 1, 1, 4, 1, 1); for (const [x, y] of [[1, 5], [3, 5], [2, 4], [2, 6], [1, 4], [3, 4], [1, 6], [3, 6]]) m.set(x, y, 1, 0); m.set(2, 5, 2, 3); m.set(0, 5, 1, 0); m.set(4, 5, 1, 0);
  }],
  bottle: [P => P.small ? [2, 4, 2] : [3, 7, 3], ['glass', 'plain', 'plain', 'plain'], 'y', P => [P.small ? 1 : 1.5, 1.5, P.small ? 1 : 1.5], P => P.small ? [1, 3.5, 2.3] : [1.5, 6.5, 3.3], (m, P, W, H, D) => {
    if (P.small) { m.box(0, 0, 0, 2, 3, 2, 0); m.box(0, 3, 0, 2, 1, 2, 1); return; }
    m.box(0, 0, 0, 3, 5, 3, 0); m.box(1, 5, 1, 1, 1, 1, 1); m.box(0, 6, 0, 3, 1, 3, 1); m.set(1, 6, 2, 3); m.box(1, 4, 2, 1, 1, 1, 2);
  }],
  tankwand: [[4, 9, 10], ['plain', 'plain', 'metal', 'plain'], 'z', [2, 2, 4], [2, 6.5, 10.3], (m, P, W, H, D) => {
    m.box(0, 0, 0, 4, 7, 4, 0); m.box(1, 7, 1, 2, 1, 2, 1); m.box(1, 8, 1, 2, 1, 1, 3); m.box(2, 6, 4, 1, 1, 6, 2); m.set(2, 5, 4, 3);
  }],
  siphon: [[3, 9, 4], ['glass', 'metal', 'metal', 'plain'], 'y', [1.5, 2, 1.5], [1.5, 7.5, 4.3], (m, P, W, H, D) => {
    m.box(0, 0, 0, 3, 6, 3, 0); m.box(0, 6, 0, 3, 2, 3, 1); m.box(1, 7, 3, 1, 1, 1, 2); m.box(1, 8, 0, 1, 1, 3, 1);
  }],
  hose: [[5, 4, 9], ['plain', 'metal', 'metal', 'plain'], 'z', [2.5, 1.5, 2.5], [2.5, 1.5, 9.3], (m, P, W, H, D) => {
    m.box(1, 0, 0, 3, 3, 1, 0); m.box(2, 1, 1, 1, 1, 3, 0); m.box(1, 0, 4, 3, 3, 3, 1); m.box(2, 1, 7, 1, 1, 2, 2); m.box(0, 3, 0, 5, 1, 3, 0);
  }],
  ext: [[4, 10, 6], ['plain', 'plain', 'metal', 'plain'], 'y', [2, 2, 2], [2, 8.5, 6.3], (m, P, W, H, D) => {
    m.cyl(2, 0, 2, 2, 8, 0); m.box(1, 8, 1, 2, 1, 2, 2); m.box(1, 9, 1, 2, 1, 4, 3); m.box(2, 8, 4, 1, 1, 2, 2); m.box(1, 4, 0, 2, 2, 1, 1);
  }],
  cannon: [[6, 7, 12], ['plain', 'plain', 'metal', 'plain'], 'z', [3, 1, 3], [3, 4, 12.3], (m, P, W, H, D) => {
    m.box(2, 0, 1, 2, 3, 2, 3); m.box(0, 2, 0, 6, 4, 6, 0); m.cyl(3, 6, 4, 1.8, 6, 1, 4, 'z'); m.box(2, 3, 11, 2, 2, 1, 2); m.box(1, 6, 1, 4, 1, 4, 3);
  }],
  fan: [[6, 7, 4], ['plain', 'plain', 'metal', 'plain'], 'y', [3, 1, 2], [3, 4, 4.3], (m, P, W, H, D) => {
    m.box(2, 0, 1, 2, 2, 2, 0); artRing(m, 3, 4.5, 2, 2.6, 0, 2); m.box(0, 2, 0, 6, 5, 2, 0); m.box(1, 3, 3, 4, 3, 1, 1);
  }],
  watch: [[3, 2, 4], ['leather', 'metal', 'glass', 'plain'], 'z', [1.5, .5, 2], [1.5, 1.5, 4.3], (m, P, W, H, D) => { m.box(0, 0, 0, 3, 1, 4, 0); m.box(0, 1, 1, 3, 1, 2, 1); m.set(1, 1, 1, 2); m.set(1, 1, 3, 3); }],
  camera: [[5, 3, 3], ['plain', 'plain', 'glass', 'plain'], 'z', [2.5, 1, 1.5], [2.5, 1.5, 3.3], (m, P, W, H, D) => { m.box(0, 0, 0, 5, 3, 2, 0); m.box(1, 0, 2, 3, 3, 1, 1); m.set(2, 1, 2, 2); m.set(4, 2, 1, 3); }],
  // ---- bubbles ----
  jar: [[3, 9, 3], ['glass', 'plain', 'plain', 'plain'], 'y', [1.5, 1.5, 1.5], [1.5, 8, 1.5], (m, P, W, H, D) => {
    m.box(0, 0, 0, 3, 4, 3, 0); m.box(0, 4, 0, 3, 1, 3, 1); m.box(1, 5, 1, 1, 2, 1, 3); artRing(m, 1.5, 7.5, 1, 1.1, 3);
  }],
  loop: [P => P.big ? [9, 16, 1] : P.sq ? [5, 10, 1] : P.two ? [7, 10, 1] : [3, 10, 1], ['plain', 'plain', 'plain', 'plain'], 'y', P => [(P.big ? 9 : P.sq ? 5 : P.two ? 7 : 3) / 2, 2, .5], P => [(P.big ? 9 : P.sq ? 5 : P.two ? 7 : 3) / 2, P.big ? 12 : 8, .5], (m, P, W, H, D) => {
    const cx = W / 2; m.box(W >> 1, 0, 0, 1, H - (P.big ? 8 : P.sq ? 5 : 3), 1, 0);
    if (P.sq) { m.box(0, H - 5, 0, 5, 1, 1, 1); m.box(0, H - 1, 0, 5, 1, 1, 1); m.box(0, H - 5, 0, 1, 5, 1, 1); m.box(4, H - 5, 0, 1, 5, 1, 1); }
    else if (P.two) { artRing(m, 1.5, H - 2, 0, 1.2, 1); artRing(m, 5.5, H - 2, 0, 1.2, 1); m.box(1, H - 4, 0, 5, 1, 1, 0); }
    else artRing(m, cx, H - (P.big ? 4.5 : 1.6), 0, P.big ? 4 : 1.2, 1);
  }],
  sticks: [[9, 12, 1], ['wood', 'fabric', 'plain', 'plain'], 'y', [4.5, 1, .5], [4.5, 9, .5], (m, P, W, H, D) => {
    m.box(0, 0, 0, 1, 12, 1, 0); m.box(8, 0, 0, 1, 12, 1, 0); m.box(1, 11, 0, 7, 1, 1, 1); for (let x = 1; x < 8; x++) m.set(x, 6 + Math.round(Math.abs(x - 4) * .8), 0, 1);
  }],
  saber: [[3, 14, 1], ['plain', 'plain', 'plain', 'plain'], 'y', [1.5, 1.5, .5], [1.5, 10, .5], (m, P, W, H, D) => { m.box(1, 0, 0, 1, 5, 1, 0); m.box(0, 4, 0, 3, 1, 1, 3); m.box(0, 5, 0, 1, 9, 1, 1); m.box(2, 5, 0, 1, 9, 1, 1); m.box(1, 13, 0, 1, 1, 1, 1); }],
  bubgun: [[4, 7, 7], ['plain', 'plain', 'glass', 'plain'], 'z', [2, 1, 2], [2, 4.5, 7.3], (m, P, W, H, D) => { m.box(1, 0, 1, 2, 3, 2, 1); m.box(0, 3, 0, 4, 2, 5, 0); artRing(m, 2, 4.5, 6, 1.6, 0, 2); m.box(0, 5, 1, 4, 2, 2, 2); }],
  machine: [[6, 6, 6], ['plain', 'plain', 'glass', 'plain'], 'y', [3, 1, 3], [3, 3.5, 6.3], (m, P, W, H, D) => { m.box(0, 0, 0, 6, 5, 5, 0); artRing(m, 3, 3, 5, 2.2, 1, 2); m.box(2, 5, 1, 2, 1, 3, 3); m.box(0, 0, 0, 1, 1, 1, 3); m.box(5, 0, 0, 1, 1, 1, 3); }],
  harm: [[7, 2, 2], ['plain', 'plain', 'metal', 'plain'], 'z', [3.5, 1, 1], [3.5, 1, 2.3], (m, P, W, H, D) => { m.box(0, 0, 0, 7, 2, 2, 0); for (let x = 0; x < 7; x += 2) m.set(x, 1, 1, 1); m.box(0, 0, 1, 7, 1, 1, 2); }],
  crown: [[7, 5, 7], ['metal', 'plain', 'glass', 'plain'], 'y', [3.5, 1, 3.5], [3.5, 5, 3.5], (m, P, W, H, D) => {
    for (let z = 0; z < 7; z++) for (let x = 0; x < 7; x++) if ((x === 0 || x === 6 || z === 0 || z === 6) && !((x === 0 || x === 6) && (z === 0 || z === 6))) { m.box(x, 0, z, 1, 2, 1, 0); if ((x + z) % 3 === 0) m.set(x, 2, z, 1); }
    artRing(m, 3.5, 4, 3, 1, 2);
  }],
  gum: [[2, 1, 2], ['plain', 'plain', 'plain', 'plain'], 'z', [1, .5, 1], [1, .5, 2.3], (m, P, W, H, D) => { m.box(0, 0, 0, 2, 1, 2, 0); }],
  racket: [[5, 12, 1], ['plain', 'plain', 'plain', 'fabric'], 'y', [2.5, 1.5, .5], [2.5, 8, .5], (m, P, W, H, D) => { m.box(2, 0, 0, 1, 5, 1, 0); artRing(m, 2.5, 8.5, 0, 2.1, 1, 3); }],
  // ---- digging ----
  spade: [P => [P.w || 3, P.h || 20, 1], ['wood', 'metal', 'metal', 'plain'], 'y', P => [(P.w || 3) / 2, 2.5, .5], null, (m, P, W, H, D) => {
    const cx = W >> 1, bl = P.bl || 6; m.box(cx, 0, 0, 1, H - bl, 1, 0); m.box(Math.max(0, cx - 1), 0, 0, Math.min(3, W), 1, 1, 0);
    m.box(0, H - bl, 0, W, bl - (P.pt ? 1 : 0), 1, 1); if (P.pt) m.box(1, H - 1, 0, W - 2, 1, 1, 1);
  }],
  pail: [[5, 5, 5], ['plain', 'plain', 'plain', 'plain'], 'y', [2.5, 4, 2.5], null, (m, P, W, H, D) => { m.box(0, 0, 0, 5, 4, 5, 0); m.del(1, 1, 1, 3, 3, 3); m.box(0, 3, 0, 5, 1, 5, 1); m.del(1, 3, 1, 3, 1, 3); m.box(0, 4, 2, 1, 1, 1, 3); m.box(4, 4, 2, 1, 1, 1, 3); m.box(1, 4, 2, 3, 1, 1, 3); m.del(1, 4, 2, 3, 1, 1); m.box(2, 4, 2, 1, 1, 1, 3); }],
  mold: [[5, 2, 5], ['plain', 'plain', 'plain', 'plain'], 'y', [2.5, 1, 2.5], null, (m, P, W, H, D) => {
    const S = ART_MOLD[P.mold] || ART_MOLD.castle; for (let z = 0; z < 5; z++) for (let x = 0; x < 5; x++) if (S[z][x] !== '.') { m.set(x, 0, z, 0); if (S[z][x] === 'X') m.set(x, 1, z, 1); }
  }],
  cone: [[3, 8, 3], ['metal', 'plain', 'metal', 'plain'], 'y', [1.5, 6, 1.5], null, (m, P, W, H, D) => { m.box(0, 5, 0, 3, 1, 3, 1); m.box(1, 6, 1, 1, 2, 1, 1); m.box(0, 2, 0, 3, 3, 3, 0); m.box(1, 0, 1, 1, 2, 1, 0); }],
  hoe: [P => [P.fork ? 5 : 5, 18, 2], ['wood', 'metal', 'metal', 'plain'], 'y', [2.5, 2.5, .5], null, (m, P, W, H, D) => {
    m.box(2, 0, 0, 1, 16, 1, 0);
    if (P.fork) { m.box(0, 13, 0, 5, 1, 1, 1); for (const x of [0, 2, 4]) m.box(x, 14, 0, 1, 4, 1, 1); } else { m.box(2, 16, 0, 1, 1, 2, 1); m.box(0, 17, 1, 5, 1, 1, 1); m.box(0, 15, 1, 5, 2, 1, 1); }
  }],
  pick: [P => [9, P.h || 13, 1], ['wood', 'metal', 'metal', 'plain'], 'y', [4.5, 2.5, .5], null, (m, P, W, H, D) => {
    m.box(4, 0, 0, 1, H - 1, 1, 0); m.box(1, H - 2, 0, 7, 1, 1, 1); m.box(3, H - 1, 0, 3, 1, 1, 1);
    if (P.flat) { m.box(0, H - 3, 0, 2, 2, 1, 1); } else m.set(0, H - 3, 0, 1); m.set(8, H - 3, 0, 1);
  }],
  auger: [P => [P.motor ? 7 : 5, P.h || 14, 3], ['plain', 'metal', 'metal', 'plain'], 'y', P => [P.motor ? 3.5 : 2.5, 1, 1.5], null, (m, P, W, H, D) => {
    const cx = W >> 1; if (P.motor) { m.box(1, 0, 0, 5, 4, 3, 0); m.box(0, 2, 1, 7, 1, 1, 3); } else m.box(0, 0, 1, W, 1, 1, 0);
    m.box(cx, P.motor ? 4 : 1, 1, 1, H - (P.motor ? 4 : 1), 1, 2);
    for (let y = P.motor ? 6 : 4; y < H - 1; y++) m.set(cx + [1, 0, -1, 0][y & 3], y, 1 + [0, 1, 0, -1][y & 3], 1);
  }],
  pan: [[7, 2, 7], ['metal', 'metal', 'metal', 'plain'], 'z', [3.5, 1, 1], null, (m, P, W, H, D) => { m.box(1, 0, 1, 5, 1, 5, 0); for (let z = 0; z < 7; z++) for (let x = 0; x < 7; x++) { const d = Math.hypot(x - 3, z - 3); if (d > 2.4 && d < 3.6) m.set(x, 1, z, 1); } }],
  digger: [[5, 6, 9], ['plain', 'plain', 'glass', 'plain'], 'z', [2.5, 1, 3], null, (m, P, W, H, D) => {
    m.box(0, 0, 0, 5, 1, 6, 3); m.box(0, 1, 0, 5, 2, 5, 0); m.box(1, 3, 0, 3, 2, 3, 0); m.box(1, 4, 1, 3, 1, 1, 2);
    artLine(m, [2, 3, 4], [2, 5, 6], 1); artLine(m, [2, 5, 6], [2, 2, 8], 1); m.box(1, 0, 7, 3, 2, 2, 1);
  }],
  sieve: [[5, 8, 2], ['plain', 'plain', 'plain', 'plain'], 'y', [2.5, 1, .5], null, (m, P, W, H, D) => { m.box(2, 0, 0, 1, 3, 1, 0); m.box(0, 3, 0, 5, 5, 1, 0); for (let y = 4; y < 7; y++) for (let x = 1; x < 4; x++) if ((x + y) & 1) m.del(x, y, 0, 1, 1, 1); m.box(0, 3, 1, 5, 1, 1, 1); }],
  spoon: [[2, 8, 1], ['metal', 'metal', 'metal', 'metal'], 'y', [1, 1.5, .5], null, (m, P, W, H, D) => { m.box(0, 0, 0, 1, 5, 1, 0); m.box(0, 5, 0, 2, 3, 1, 0); }],
  // ---- the core: a chest, a treasure map, a coin, a nugget ----
  chest: [[10, 8, 7], ['wood', 'metal', 'metal', 'wood'], 'y', [5, 3, 3.5], null, (m, P, W, H, D) => {
    m.box(0, 0, 0, 10, 5, 7, 0); m.box(0, 5, 0, 10, 2, 7, 3); m.box(1, 7, 1, 8, 1, 5, 3);
    for (const x of [1, 8]) { m.box(x, 0, 0, 1, 7, 1, 1); m.box(x, 0, 6, 1, 7, 1, 1); m.box(x, 7, 1, 1, 1, 5, 1); }
    m.box(4, 3, 6, 2, 3, 1, 2);
  }],
  map: [[6, 1, 5], ['plain', 'plain', 'plain', 'plain'], 'z', [3, .5, 1], null, (m, P, W, H, D) => {
    m.box(0, 0, 0, 6, 1, 5, 0); m.box(0, 0, 0, 1, 1, 5, 3); m.box(5, 0, 0, 1, 1, 5, 3); m.set(3, 0, 1, 1); m.set(4, 0, 2, 1); m.set(3, 0, 3, 1); m.set(2, 0, 2, 1); m.set(2, 0, 3, 2); m.set(1, 0, 2, 2);
  }],
  coin: [[3, 1, 3], ['metal', 'metal', 'metal', 'metal'], 'z', [1.5, .5, 1.5], null, (m, P, W, H, D) => { m.box(0, 0, 1, 3, 1, 1, 0); m.box(1, 0, 0, 1, 1, 3, 0); m.set(1, 0, 1, 1); }],
  nugget: [[3, 2, 2], ['metal', 'metal', 'metal', 'metal'], 'z', [1.5, 1, 1], null, (m, P, W, H, D) => { m.box(0, 0, 0, 3, 1, 2, 0); m.box(1, 1, 0, 1, 1, 1, 1); m.set(2, 1, 1, 0); }],
};
// the shapes of the sand moulds, seen from above (X — a tooth one voxel higher)
const ART_MOLD = {
  castle: ['X.X.X', 'XXXXX', 'XXXXX', 'XXXXX', 'X.X.X'], star: ['..X..', '.XXX.', 'XXXXX', '.XXX.', '.X.X.'], fish: ['.XX..', 'XXXX.', 'XXXXX', 'XXXX.', '.XX.X'],
  shell: ['.XXX.', 'XXXXX', 'XXXXX', '.XXX.', '..X..'], pie: ['.XXX.', 'XXXXX', 'XXXXX', 'XXXXX', '.XXX.'],
};

// [id, name, English name, emoji, form, colours, mechanic, numbers, rarity, places]
// look: z — zoom, f — frame (c circle, b binoculars, k kaleidoscope, n none), fx — filter, n — kaleidoscope mirrors, sky — sharper
//   stars and planets, stand — set up on its legs, grid — a reticle, up — periscope height (cells), near — the microscope
// spray: v — speed (cells/s), rate — drops/s, cone, tank — seconds of spraying (0 — endless), jets, col — w water, f foam, s snow,
//   p perfume, m mist, grav — gravity, fun — people around smile
// bubbles: n — bubbles a puff, s — size (cells), life — seconds, col — soap, glow, rain, smoke, frost; bounce, auto (blows by itself
//   while it lies), run (a trail while running), face (one bubble that bursts on the face)
// dig: r — radius of the hole (cells), d — depth, soft — what it digs (g earth, s sand, n snow, h also stone), mold — a sand shape,
//   find — how much likelier finds are, pan — gold from river sand, sieve — finds on beaches, slow — taps per cell
const ART_LIST = [
  // ---- batch 1: look (30) ----
  ['spy_pirate', 'Подзорная труба пиратская', 'Pirate spyglass', '🔭', 'tube', ['#6b4426', '#d8b040', '#9fd0e8', '#8a6a2a'], 'look', { z: 6, f: 'c', L: 9 }, 2, 'hec'],
  ['spy_brass', 'Подзорная труба латунная', 'Brass spyglass', '🔭', 'tube', ['#c9a040', '#8a6a2a', '#9fd0e8', '#6b4426'], 'look', { z: 10, f: 'c', L: 10, seg: 1 }, 3, 'hc'],
  ['spy_fold', 'Складная подзорная труба', 'Folding spyglass', '🔭', 'tube', ['#2a2a30', '#b4bcc8', '#9fd0e8', '#b4bcc8'], 'look', { z: 8, f: 'c', L: 8, seg: 1 }, 2, 'hbs'],
  ['bino_field', 'Полевой бинокль', 'Field binoculars', '🔭', 'bino', ['#4a5a3a', '#2a2a30', '#9fd0e8', '#2a2a30'], 'look', { z: 8, f: 'b' }, 1, 'hbg'],
  ['bino_opera', 'Театральный бинокль', 'Opera glasses', '🎭', 'bino', ['#f1ead8', '#d8b040', '#9fd0e8', '#d8b040'], 'look', { z: 3, f: 'b', small: 1 }, 2, 'h'],
  ['bino_sea', 'Морской бинокль с сеткой', 'Marine binoculars', '⚓', 'bino', ['#1b1b1f', '#3a5fa8', '#9fd0e8', '#e43b44'], 'look', { z: 12, f: 'b', big: 1, grid: 1 }, 3, 'he'],
  ['bino_kid', 'Детский бинокль', 'Toy binoculars', '🧸', 'bino', ['#e43b44', '#feae34', '#9fd0e8', '#3fa7f5'], 'look', { z: 2, f: 'b' }, 1, 'hpb'],
  ['bino_night', 'Бинокль ночного видения', 'Night vision goggles', '🌃', 'goggle', ['#2f3a2a', '#1b1b1f', '#4ade80', '#1b1b1f'], 'look', { z: 2, f: 'b', fx: 'nv' }, 4, 'hc'],
  ['thermal', 'Тепловизор', 'Thermal camera', '🌡️', 'thermo', ['#3a3a40', '#feae34', '#e8604c', '#9fd0e8'], 'look', { z: 2, f: 'r', fx: 'th' }, 4, 'hc'],
  ['mono', 'Монокуляр', 'Monocular', '🔭', 'tube', ['#2a2a30', '#b4bcc8', '#9fd0e8', '#b4bcc8'], 'look', { z: 10, f: 'c', L: 5 }, 2, 'hb'],
  ['tele_tri', 'Телескоп на треноге', 'Telescope on a tripod', '🔭', 'tele', ['#f4f4f0', '#2a2a30', '#9fd0e8', '#6a7480'], 'look', { z: 40, f: 'c', sky: 1, stand: 1 }, 3, 'hc'],
  ['tele_refl', 'Большой телескоп-рефлектор', 'Large reflector telescope', '🪐', 'refl', ['#2f4f8f', '#1b1b1f', '#d8d8d8', '#8a5a34'], 'look', { z: 100, f: 'c', sky: 2, stand: 1 }, 5, 'c'],
  ['loupe', 'Лупа', 'Magnifying glass', '🔍', 'lens', ['#3a2a22', '#b4bcc8', '#cfeaf7', '#feae34'], 'look', { z: 4, f: 'c', near: 1 }, 1, 'hb'],
  ['loupe_lit', 'Лупа с подсветкой', 'Lighted magnifier', '🔎', 'lens', ['#1b1b1f', '#b4bcc8', '#cfeaf7', '#fff2b0'], 'look', { z: 4, f: 'c', near: 1, lit: 1 }, 2, 'h'],
  ['micro', 'Игрушечный микроскоп', 'Toy microscope', '🔬', 'micro', ['#f4f4f0', '#3fa7f5', '#b4bcc8', '#cfeaf7'], 'look', { z: 20, f: 'c', near: 2 }, 2, 'h'],
  ['kal_classic', 'Калейдоскоп', 'Kaleidoscope', '🌈', 'kal', ['#c8281e', '#d8b040', '#cfeaf7', '#3a5fa8'], 'look', { f: 'k', n: 6 }, 1, 'hpb'],
  ['kal_tri', 'Треугольный калейдоскоп', 'Triangular kaleidoscope', '🔺', 'kal', ['#3a5fa8', '#feae34', '#cfeaf7', '#f77bba'], 'look', { f: 'k', n: 3 }, 2, 'h'],
  ['kal_tele', 'Телейдоскоп', 'Teleidoscope', '🔮', 'kal', ['#2a2a30', '#c9a040', '#cfeaf7', '#7a4ac8'], 'look', { f: 'k', n: 8, ball: 1, L: 9 }, 3, 'hc'],
  ['kal_bead', 'Калейдоскоп с бусинами', 'Bead kaleidoscope', '📿', 'kal', ['#7a4ac8', '#feae34', '#e43b44', '#4ade80'], 'look', { f: 'k', n: 6, box: 1, fx: 'bead' }, 2, 'hp'],
  ['peri', 'Перископ', 'Periscope', '🪞', 'peri', ['#3fa7f5', '#feae34', '#cfeaf7', '#2a2a30'], 'look', { f: 'r', up: 4 }, 2, 'hp'],
  ['peri_sub', 'Перископ подлодки', 'Submarine periscope', '⚓', 'peri', ['#6a7480', '#2a2a30', '#cfeaf7', '#e43b44'], 'look', { f: 'c', up: 8, z: 3, tall: 1, grid: 1 }, 4, 'ce'],
  ['g3d', 'Очки 3D', '3D glasses', '🕶️', 'glasses', ['#f4f1ea', '#e43b44', '#3fa7f5', '#f4f1ea'], 'look', { f: 'n', fx: '3d' }, 1, 'hsb'],
  ['grose', 'Розовые очки', 'Rose-tinted glasses', '🌸', 'glasses', ['#f77bba', '#ffc0d8', '#ffc0d8', '#f77bba'], 'look', { f: 'n', fx: 'rose' }, 2, 'hb'],
  ['prism', 'Призма', 'Prism', '🌈', 'prism', ['#cfeaf7', '#e8f4fa', '#b8dcef', '#cfeaf7'], 'look', { f: 'n', fx: 'prism' }, 3, 'hc'],
  ['peep', 'Дверной глазок', 'Door viewer', '🚪', 'peep', ['#c9a040', '#8a6a2a', '#cfeaf7', '#c9a040'], 'look', { f: 'c', fx: 'fish' }, 2, 'h'],
  ['gflip', 'Перевёрнутые очки', 'Upside-down glasses', '🙃', 'glasses', ['#2a2a30', '#9fd0e8', '#9fd0e8', '#2a2a30'], 'look', { f: 'n', fx: 'flip' }, 3, 'h'],
  ['gfly', 'Очки «мушиный глаз»', 'Fly-eye glasses', '🪰', 'glasses', ['#4ade80', '#1b1b1f', '#9fd0e8', '#4ade80'], 'look', { f: 'n', fx: 'fly' }, 3, 'hp'],
  ['stereo', 'Стереоскоп', 'Stereoscope', '🖼️', 'stereo', ['#6e4a2a', '#c9a040', '#cfeaf7', '#e8d8a8'], 'look', { z: 2, f: 'b', fx: 'old' }, 3, 'h'],
  ['tube_card', 'Картонная труба', 'Cardboard tube', '📜', 'tube', ['#c8a070', '#b08850', '#c8a070', '#b08850'], 'look', { z: 1, f: 'c', L: 7 }, 1, 'hsbg'],
  ['monocle', 'Монокль', 'Monocle', '🧐', 'monocle', ['#d8b040', '#d8b040', '#cfeaf7', '#d8b040'], 'look', { z: 1.5, f: 'c', fx: 'old' }, 3, 'h'],
  // ---- batch 1: spray (22) ----
  ['sq_small', 'Водный пистолет', 'Water pistol', '🔫', 'pistol', ['#3fa7f5', '#feae34', '#e43b44', '#feae34'], 'spray', { v: 28, rate: 45, tank: 6 }, 1, 'phbe'],
  ['sq_pump', 'Водный пистолет-помпа', 'Pump water gun', '🔫', 'pistol', ['#4ade80', '#feae34', '#3fa7f5', '#feae34'], 'spray', { v: 34, rate: 60, tank: 9, pump: 1 }, 1, 'phe'],
  ['sq_blast', 'Бластер с баком', 'Water blaster', '💦', 'pistol', ['#f77bba', '#3fa7f5', '#7ad0ff', '#feae34'], 'spray', { v: 40, rate: 95, tank: 16, big: 1 }, 2, 'phe'],
  ['sq_rifle', 'Водная винтовка', 'Water rifle', '🎯', 'pistol', ['#feae34', '#2a2a30', '#3fa7f5', '#2a2a30'], 'spray', { v: 54, rate: 70, cone: .012, tank: 14, long: 1 }, 3, 'he'],
  ['sq_double', 'Двуствольный бластер', 'Double-barrel blaster', '💦', 'pistol', ['#e43b44', '#2a2a30', '#7ad0ff', '#feae34'], 'spray', { v: 38, rate: 110, tank: 14, jets: 2, dbl: 1 }, 3, 'hp'],
  ['sq_shark', 'Пистолет-акула', 'Shark squirter', '🦈', 'shark', ['#7a8a9a', '#f4f4f0', '#3fa7f5', '#1b1b1f'], 'spray', { v: 32, rate: 60, tank: 10 }, 2, 'ep'],
  ['sq_octo', 'Пистолет-осьминог', 'Octopus squirter', '🐙', 'octo', ['#c45ac8', '#feae34', '#3fa7f5', '#f4f4f0'], 'spray', { v: 26, rate: 160, tank: 12, jets: 8, cone: .03 }, 4, 'ec'],
  ['sq_duck', 'Брызгалка-уточка', 'Squirting duck', '🦆', 'duck', ['#ffd23a', '#ff8a1a', '#3fa7f5', '#1b1b1f'], 'spray', { v: 16, rate: 35, tank: 4 }, 1, 'hp'],
  ['sq_flower', 'Цветок-брызгалка', 'Squirting flower', '🌼', 'flower', ['#f4f4f0', '#4ade80', '#3fa7f5', '#feae34'], 'spray', { v: 16, rate: 30, tank: 3, fun: 1 }, 2, 'hb'],
  ['mister', 'Пульверизатор', 'Plant mister', '🪴', 'bottle', ['#7ad0ff', '#4ade80', '#f4f4f0', '#2a2a30'], 'spray', { v: 13, rate: 50, cone: .12, tank: 10, col: 'm' }, 1, 'h'],
  ['sprayer', 'Садовый опрыскиватель', 'Garden sprayer', '🌿', 'tankwand', ['#3fa7f5', '#e8d8a8', '#b4bcc8', '#2a2a30'], 'spray', { v: 22, rate: 70, cone: .07, tank: 30, col: 'm' }, 1, 'hg'],
  ['siphon', 'Сифон с газировкой', 'Soda siphon', '🥤', 'siphon', ['#9fd0e8', '#b4bcc8', '#b4bcc8', '#2a2a30'], 'spray', { v: 30, rate: 80, tank: 5, col: 'f' }, 3, 'h'],
  ['hose_fire', 'Пожарный шланг', 'Fire hose', '🚒', 'hose', ['#c8281e', '#d8b040', '#b4bcc8', '#c8281e'], 'spray', { v: 60, rate: 150, tank: 0, cone: .02 }, 4, 'cs'],
  ['hose_garden', 'Садовый шланг с душем', 'Garden hose', '🚿', 'hose', ['#4ade80', '#feae34', '#b4bcc8', '#4ade80'], 'spray', { v: 24, rate: 120, cone: .1, tank: 0 }, 1, 'hg'],
  ['ext_water', 'Водяной огнетушитель', 'Water extinguisher', '🧯', 'ext', ['#c8281e', '#2a2a30', '#b4bcc8', '#1b1b1f'], 'spray', { v: 38, rate: 110, tank: 12 }, 2, 'hs'],
  ['ext_foam', 'Пенный огнетушитель', 'Foam extinguisher', '🧯', 'ext', ['#c8281e', '#f4f4f0', '#b4bcc8', '#1b1b1f'], 'spray', { v: 30, rate: 120, tank: 12, col: 'f' }, 3, 'hs'],
  ['foam_cannon', 'Пенная пушка', 'Foam cannon', '🫧', 'cannon', ['#feae34', '#f4f4f0', '#b4bcc8', '#2a2a30'], 'spray', { v: 26, rate: 180, cone: .08, tank: 25, col: 'f', fun: 1 }, 4, 'c'],
  ['mist_fan', 'Туманный распылитель', 'Misting fan', '🌈', 'fan', ['#3fa7f5', '#f4f4f0', '#b4bcc8', '#2a2a30'], 'spray', { v: 10, rate: 90, cone: .2, tank: 20, col: 'm', fun: 1 }, 3, 'he'],
  ['snow_gun', 'Снежная пушка', 'Snow cannon', '❄️', 'cannon', ['#f4f4f0', '#3fa7f5', '#b4bcc8', '#2a2a30'], 'spray', { v: 30, rate: 140, cone: .1, tank: 25, col: 's', grav: 6, fun: 1 }, 4, 'c'],
  ['perfume', 'Флакон духов', 'Perfume bottle', '🌸', 'bottle', ['#f77bba', '#d8b040', '#f4f4f0', '#d8b040'], 'spray', { v: 8, rate: 40, cone: .2, tank: 6, col: 'p', small: 1, fun: 1 }, 2, 'h'],
  ['watch_sq', 'Часы-брызгалка', 'Squirting watch', '⌚', 'watch', ['#2a2a30', '#b4bcc8', '#cfeaf7', '#e43b44'], 'spray', { v: 14, rate: 25, tank: 2 }, 3, 'hb'],
  ['cam_prank', 'Фотоаппарат-шутка', 'Prank camera', '📸', 'camera', ['#2a2a30', '#e43b44', '#9fd0e8', '#f4f4f0'], 'spray', { v: 14, rate: 50, tank: 2, fun: 1 }, 3, 'hp'],
  // ---- batch 1: bubbles (20) ----
  ['bub_jar', 'Баночка мыльных пузырей', 'Bubble jar', '🫧', 'jar', ['#cfeaf7', '#f77bba', '#7ad0ff', '#f77bba'], 'bub', { n: 4, s: .5, life: 6 }, 1, 'phbs'],
  ['bub_ring', 'Кольцо для гигантских пузырей', 'Giant bubble ring', '⭕', 'loop', ['#feae34', '#e43b44', '#7ad0ff', '#feae34'], 'bub', { n: 1, s: 3, life: 9, big: 1 }, 2, 'pe'],
  ['bub_rope', 'Палки с верёвкой для пузырей', 'Bubble sticks with a rope', '🪢', 'sticks', ['#c9a46a', '#f4f4f0', '#7ad0ff', '#c9a46a'], 'bub', { n: 2, s: 2.2, life: 10, long: 1 }, 2, 'pe'],
  ['bub_saber', 'Пузырная сабля', 'Bubble saber', '⚔️', 'saber', ['#4ade80', '#7ad0ff', '#7ad0ff', '#feae34'], 'bub', { n: 6, s: .4, life: 5, run: 1 }, 3, 'p'],
  ['bub_gun', 'Пузырный пистолет', 'Bubble gun', '🔫', 'bubgun', ['#7a4ac8', '#feae34', '#cfeaf7', '#f4f4f0'], 'bub', { n: 10, s: .35, life: 5 }, 2, 'ph'],
  ['bub_machine', 'Пузырная машина', 'Bubble machine', '🫧', 'machine', ['#3fa7f5', '#f4f4f0', '#cfeaf7', '#2a2a30'], 'bub', { n: 6, s: .4, life: 6, auto: 1 }, 3, 'phc'],
  ['bub_harm', 'Пузырная гармошка', 'Bubble harmonica', '🎵', 'harm', ['#e43b44', '#f4f4f0', '#b4bcc8', '#f4f4f0'], 'bub', { n: 26, s: .2, life: 3 }, 2, 'p'],
  ['bub_glow', 'Светящиеся пузыри', 'Glowing bubbles', '✨', 'jar', ['#cfeaf7', '#4ade80', '#4ade80', '#4ade80'], 'bub', { n: 4, s: .5, life: 8, col: 'glow' }, 3, 'ph'],
  ['bub_color', 'Цветные пузыри', 'Coloured bubbles', '🌈', 'jar', ['#cfeaf7', '#feae34', '#e43b44', '#3fa7f5'], 'bub', { n: 5, s: .5, life: 6, col: 'rain' }, 2, 'pb'],
  ['bub_bouncy', 'Прыгучие пузыри', 'Bouncy bubbles', '🏀', 'jar', ['#cfeaf7', '#3fa7f5', '#7ad0ff', '#3fa7f5'], 'bub', { n: 4, s: .45, life: 12, bounce: 1 }, 3, 'p'],
  ['bub_square', 'Квадратная рамка для пузырей', 'Square bubble frame', '🟦', 'loop', ['#2a2a30', '#3fa7f5', '#7ad0ff', '#2a2a30'], 'bub', { n: 2, s: 1.1, life: 7, sq: 1 }, 2, 'p'],
  ['bub_double', 'Двойные пузыри', 'Double bubbles', '♾️', 'loop', ['#f77bba', '#f77bba', '#7ad0ff', '#f77bba'], 'bub', { n: 2, s: .9, life: 7, two: 1, pair: 1 }, 2, 'p'],
  ['bub_duck', 'Утка-дудка с пузырями', 'Bubble duck whistle', '🦆', 'duck', ['#ffd23a', '#ff8a1a', '#cfeaf7', '#1b1b1f'], 'bub', { n: 6, s: .35, life: 5, toot: 1 }, 2, 'hp'],
  ['bub_frost', 'Морозные пузыри', 'Frost bubbles', '🧊', 'jar', ['#cfeaf7', '#7ad0ff', '#e8f4fa', '#7ad0ff'], 'bub', { n: 4, s: .55, life: 8, col: 'frost' }, 4, 'c'],
  ['bub_smoke', 'Дымные пузыри', 'Smoke bubbles', '💨', 'jar', ['#9a9aa0', '#4a4a50', '#6a6a70', '#4a4a50'], 'bub', { n: 4, s: .55, life: 7, col: 'smoke' }, 4, 'c'],
  ['bub_crown', 'Корона с пузырями', 'Bubble crown', '👑', 'crown', ['#d8b040', '#e43b44', '#7ad0ff', '#3fa7f5'], 'bub', { n: 3, s: .4, life: 5, run: 1 }, 4, 'pc'],
  ['gum', 'Жвачка', 'Bubble gum', '🍬', 'gum', ['#f77bba', '#f77bba', '#f77bba', '#f77bba'], 'bub', { n: 1, s: .7, life: 2.2, face: 1, col: 'gum' }, 1, 'sbh'],
  ['bath_foam', 'Пена для ванны', 'Bath foam', '🛁', 'bottle', ['#7ad0ff', '#f4f4f0', '#f77bba', '#f4f4f0'], 'bub', { n: 14, s: .25, life: 4, low: 1 }, 1, 'h'],
  ['bub_racket', 'Пузырная ракетка', 'Bubble racket', '🏸', 'racket', ['#feae34', '#7ad0ff', '#7ad0ff', '#f4f4f0'], 'bub', { n: 3, s: .6, life: 9, bounce: 1 }, 3, 'p'],
  ['bub_house', 'Пузырь-домик', 'Bubble house', '🏠', 'loop', ['#f4f4f0', '#7ad0ff', '#7ad0ff', '#f4f4f0'], 'bub', { n: 1, s: 8, life: 20, big: 1 }, 5, 'c'],
  // ---- batch 1: dig (28) ----
  ['spade', 'Штыковая лопата', 'Spade', '🪏', 'spade', ['#8a5a34', '#b4bcc8', '#b4bcc8', '#2a2a30'], 'dig', { r: 1, d: 2, soft: 'g', pt: 1 }, 1, 'hg'],
  ['shovel', 'Совковая лопата', 'Scoop shovel', '🪏', 'spade', ['#8a5a34', '#6a7480', '#6a7480', '#2a2a30'], 'dig', { rad: 1, d: 1, soft: 'g', w: 5 }, 1, 'hg'],
  ['sapper', 'Сапёрная лопатка', 'Entrenching tool', '🪖', 'spade', ['#4a5a3a', '#6a7480', '#6a7480', '#2a2a30'], 'dig', { rad: 0, d: 1, soft: 'g', h: 12, bl: 4 }, 2, 'hc'],
  ['shovel_fold', 'Складная походная лопата', 'Folding camp shovel', '⛺', 'spade', ['#2a2a30', '#b4bcc8', '#b4bcc8', '#e43b44'], 'dig', { rad: 1, d: 1, soft: 'g', h: 14, bl: 5 }, 2, 'h'],
  ['shovel_snow', 'Лопата для снега', 'Snow shovel', '☃️', 'spade', ['#3fa7f5', '#2a2a30', '#3fa7f5', '#2a2a30'], 'dig', { rad: 2, d: 1, soft: 'n', w: 8, bl: 6 }, 1, 'h'],
  ['scoop_kid', 'Детский совочек', 'Toy scoop', '🧒', 'spade', ['#e43b44', '#feae34', '#feae34', '#e43b44'], 'dig', { rad: 0, d: 1, soft: 's', h: 7, bl: 3 }, 1, 'pe'],
  ['spade_beach', 'Пляжная лопатка', 'Beach spade', '🏖️', 'spade', ['#3fa7f5', '#feae34', '#feae34', '#3fa7f5'], 'dig', { rad: 1, d: 1, soft: 's', h: 10, bl: 4 }, 1, 'ep'],
  ['pail', 'Ведёрко для куличиков', 'Sand pail', '🪣', 'pail', ['#feae34', '#e43b44', '#e43b44', '#e43b44'], 'dig', { mold: 'pie' }, 1, 'ep'],
  ['mold_castle', 'Формочка-замок', 'Castle mould', '🏰', 'mold', ['#e43b44', '#feae34', '#feae34', '#e43b44'], 'dig', { mold: 'castle' }, 2, 'ep'],
  ['mold_star', 'Формочка-звезда', 'Star mould', '⭐', 'mold', ['#feae34', '#f4f4f0', '#f4f4f0', '#feae34'], 'dig', { mold: 'star' }, 1, 'ep'],
  ['mold_fish', 'Формочка-рыбка', 'Fish mould', '🐟', 'mold', ['#3fa7f5', '#7ad0ff', '#7ad0ff', '#3fa7f5'], 'dig', { mold: 'fish' }, 1, 'ep'],
  ['mold_shell', 'Формочка-ракушка', 'Shell mould', '🐚', 'mold', ['#f77bba', '#ffc0d8', '#ffc0d8', '#f77bba'], 'dig', { mold: 'shell' }, 1, 'ep'],
  ['trowel', 'Садовый совок', 'Garden trowel', '🌱', 'spade', ['#4ade80', '#b4bcc8', '#b4bcc8', '#4ade80'], 'dig', { rad: 0, d: 1, soft: 'g', h: 8, bl: 4 }, 1, 'hg'],
  ['bulb', 'Посадочный конус для луковиц', 'Bulb planter', '🌷', 'cone', ['#b4bcc8', '#feae34', '#b4bcc8', '#feae34'], 'dig', { rad: 0, d: 2, soft: 'g' }, 2, 'h'],
  ['hoe', 'Мотыга', 'Hoe', '👨‍🌾', 'hoe', ['#8a5a34', '#6a7480', '#6a7480', '#2a2a30'], 'dig', { rad: 1, d: 1, soft: 'g', flat: 1 }, 1, 'hg'],
  ['fork', 'Вилы', 'Pitchfork', '🔱', 'hoe', ['#8a5a34', '#b4bcc8', '#b4bcc8', '#2a2a30'], 'dig', { rad: 1, d: 1, soft: 'g', fork: 1 }, 1, 'hg'],
  ['pick_miner', 'Шахтёрская кирка', "Miner's pick", '⛏️', 'pick', ['#8a5a34', '#6a7480', '#6a7480', '#2a2a30'], 'dig', { rad: 0, d: 1, soft: 'h' }, 2, 'hc'],
  ['mattock', 'Кайло', 'Mattock', '⚒️', 'pick', ['#6e4a2a', '#4a4e58', '#4a4e58', '#2a2a30'], 'dig', { rad: 1, d: 1, soft: 'h', flat: 1, h: 14 }, 3, 'hc'],
  ['ice_axe', 'Ледоруб', 'Ice axe', '🧗', 'pick', ['#3fa7f5', '#b4bcc8', '#b4bcc8', '#2a2a30'], 'dig', { rad: 0, d: 1, soft: 'n', h: 14 }, 3, 'c'],
  ['ice_drill', 'Ледобур', 'Ice auger', '🎣', 'auger', ['#e43b44', '#b4bcc8', '#b4bcc8', '#2a2a30'], 'dig', { rad: 0, d: 5, soft: 'n' }, 3, 'hc'],
  ['hand_drill', 'Ручной бур', 'Hand auger', '🌀', 'auger', ['#8a5a34', '#6a7480', '#6a7480', '#2a2a30'], 'dig', { rad: 0, d: 4, soft: 'g', h: 12 }, 2, 'h'],
  ['motor_drill', 'Мотобур', 'Power auger', '⚙️', 'auger', ['#feae34', '#2a2a30', '#b4bcc8', '#2a2a30'], 'dig', { rad: 0, d: 7, soft: 'g', motor: 1, h: 16 }, 4, 'c'],
  ['arch_kit', 'Набор археолога', 'Archaeology kit', '🏺', 'spade', ['#c9a46a', '#b4bcc8', '#b4bcc8', '#6b4426'], 'dig', { rad: 0, d: 1, soft: 'g', find: 4, h: 8, bl: 3 }, 3, 'hc'],
  ['gold_pan', 'Лоток старателя', 'Gold pan', '🥇', 'pan', ['#6a7480', '#4a4e58', '#4a4e58', '#4a4e58'], 'dig', { pan: 1 }, 3, 'hc'],
  ['excavator', 'Игрушечный экскаватор', 'Toy excavator', '🚜', 'digger', ['#feae34', '#2a2a30', '#9fd0e8', '#2a2a30'], 'dig', { rad: 1, d: 1, soft: 's', auto: 1 }, 3, 'pc'],
  ['sieve', 'Совок-сито', 'Sieve scoop', '🐚', 'sieve', ['#3fa7f5', '#7ad0ff', '#7ad0ff', '#3fa7f5'], 'dig', { rad: 0, d: 1, soft: 's', sieve: 1 }, 2, 'e'],
  ['shovel_giant', 'Лопата великана', "Giant's shovel", '🏔️', 'spade', ['#6e4a2a', '#6a7480', '#6a7480', '#2a2a30'], 'dig', { rad: 3, d: 3, soft: 'g', w: 7, h: 44, bl: 12 }, 5, 'c'],
  ['spoon', 'Ложка', 'Spoon', '🥄', 'spoon', ['#b4bcc8', '#b4bcc8', '#b4bcc8', '#b4bcc8'], 'dig', { rad: 0, d: 1, soft: 's', slow: 3 }, 1, 'hbs'],
  // ---- the core: what holds things and what is found ----
  ['chest', 'Сундук', 'Wooden chest', '🧰', 'chest', ['#8a5a34', '#4a4e58', '#d8b040', '#6e4a2a'], 'chest', {}, 3, 'hgec'],
  ['tmap', 'Карта сокровищ', 'Treasure map', '🗺️', 'map', ['#e8d8a8', '#c8281e', '#6e4a2a', '#8a6a2a'], 'map', {}, 4, 'c'],
  ['coin', 'Старинная монета', 'Old coin', '🪙', 'coin', ['#d8b040', '#a88020', '#d8b040', '#d8b040'], 'keep', {}, 2, 'uec'],
  ['nugget', 'Золотой самородок', 'Gold nugget', '🥇', 'nugget', ['#e8c040', '#c89a20', '#e8c040', '#e8c040'], 'keep', {}, 4, 'uc'],
];

for (const [id, name, en, emoji, form, cols, mech, P, r, at] of ART_LIST) {
  const F = ART_FORMS[form], size = typeof F[0] === 'function' ? F[0](P) : F[0], g = typeof F[3] === 'function' ? F[3](P) : F[3], tip = typeof F[4] === 'function' ? F[4](P) : F[4];
  const hold = F[2], art = Object.assign({}, P, { m: mech, r, at, hold, g, tip: tip || (hold === 'z' ? [g[0], g[1] + .5, size[2] + .3] : [g[0], size[1] - .5, g[2]]), tau: hold === 'z' ? 0 : .35, phi: hold === 'z' ? .15 : 1.05, form });   // the numbers of the mechanic never shadow these
  item('art_' + id, { name, en, cat: 'art', emoji, size, art, slots: cols.map((c, i) => [ART_SLOT[i], c, F[1][i]]) }, m => F[5](m, P, m.W, m.H, m.D));
}
