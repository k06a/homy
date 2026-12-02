import { item } from '../dsl.mjs';
import { wheelPair, carDoors } from './70_garden.mjs';
import { steerWheel } from './71_cars.mjs';
import { tractorDraw, TRACTOR_SLOTS } from './96_town.mjs';

// Work vehicles that change the land (src/game/79_till.js): a tractor with a plough, a tractor with a mower, a dump truck, a snowplough.
// Their tool is a moving part that the game turns by a number of the instance: { t: 'open', k: 'tu' } — the implement or the blade lifted
// (inst.tu 0 down, working … 1 up, carried), { k: 'tb' } — the body of the dump truck tipped (0 down … 1 up); vis: 'ld' shows the load
// only while the instance carries one. Drawn in the working pose: a parked one keeps its plough in the furrow and its blade on the road.
// Same conventions as the other vehicles: the front at max z, the driver's side at high x, the ground at y = 0.

// a view of a model shifted by (dx, dy, dz): a smaller drawing (the tractor) put into a bigger box
const shift = (m, dx, dy, dz) => ({
  meta: m.meta, W: m.W, H: m.H, D: m.D,
  box: (x, y, z, w, h, d, s, sh) => m.box(x + dx, y + dy, z + dz, w, h, d, s, sh),
  del: (x, y, z, w, h, d) => m.del(x + dx, y + dy, z + dz, w, h, d),
  set: (x, y, z, s, sh) => m.set(x + dx, y + dy, z + dz, s, sh),
  fn: (x, y, z, w, h, d, f) => m.fn(x + dx, y + dy, z + dz, w, h, d, f),
  ell: (x, y, z, rx, ry, rz, s, sh) => m.ell(x + dx, y + dy, z + dz, rx, ry, rz, s, sh),
  cyl: (a, a0, b, r, len, s, sh, ax = 'y') => ax === 'x' ? m.cyl(a + dy, a0 + dx, b + dz, r, len, s, sh, ax) : ax === 'z' ? m.cyl(a + dx, a0 + dz, b + dy, r, len, s, sh, ax) : m.cyl(a + dx, a0 + dy, b + dz, r, len, s, sh, ax),
  cut: (a, x0, x1, y0, y1, z0, z1, keep) => m.cut(a.p ? Object.assign({}, a, { p: [a.p[0] + dx, a.p[1] + dy, a.p[2] + dz] }) : a, x0 + dx, x1 + dx, y0 + dy, y1 + dy, z0 + dz, z1 + dz, keep && ((x, y, z, s) => keep(x - dx, y - dy, z - dz, s))),
  part: (a, f) => {
    const P = q => [q[0] + dx, q[1] + dy, q[2] + dz], G = a.grip;
    return m.part(a.p ? Object.assign({}, a, { p: P(a.p) }, G ? { grip: { n: G.n, g: G.g && G.g.map(P), r: G.r && G.r.map(P) } } : {}) : a, f);
  },
});
// a bar of voxels from one point to another (a link of the three-point hitch, a frame member), t thick
const rod = (m, x0, y0, z0, x1, y1, z1, s, sh, t = 2) => {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0))) + 1;
  for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) : 0; m.box(Math.round(x0 + (x1 - x0) * k), Math.round(y0 + (y1 - y0) * k), Math.round(z0 + (z1 - z0) * k), t, t, t, s, sh); }
};

// ---------- tractors with an implement on the three-point hitch ----------
// TRACTOR_TOOL: what the game needs to know of the implement (in voxels of the model): x0..x1 — its working width, z — where it meets the
// ground (the plough's last body, the mower's cutter bar). The tractor itself is the 'tractor' of build/items/96_town.mjs moved back by dz.
export const TRACTOR_TOOL = { tractor_plow: { dz: 44, x0: 5, x1: 39, z: 6 }, tractor_mower: { dz: 30, dx: 4, x0: 1, x1: 51, z: 8 } };
const TRS = [...TRACTOR_SLOTS, ['Плуг', '#c8281e', 'metal'], ['Лемех', '#c9ccd2', 'metal']];   // 7, 8
// a three-bottom plough: each body a share (the cutting edge), a curved mouldboard that turns the slice over to the right (low x), a
// landside plate; the bodies step back and to the right along a diagonal beam. Raised about the lower links of the hitch (inst.tu)
item('tractor_plow', { name: 'Трактор с плугом', en: 'Tractor with a plough', cat: 'cars', emoji: '🚜', size: [44, 58, 124], slots: TRS }, M => {
  const T = TRACTOR_TOOL.tractor_plow; tractorDraw(shift(M, 0, 0, T.dz));
  M.part({ t: 'open', k: 'tu', axis: 'x', p: [22, 12, T.dz], ang: .5 }, () => {
    M.box(16, 8, T.dz - 4, 12, 3, 3, 6, 3); M.box(20, 11, T.dz - 4, 4, 12, 3, 6, 3);   // the headstock: the cross bar of the lower links, the mast of the top link
    rod(M, 16, 9, T.dz - 2, 12, 10, T.dz + 6, 6, 3); rod(M, 27, 9, T.dz - 2, 31, 10, T.dz + 6, 6, 3); rod(M, 21, 21, T.dz - 2, 21, 18, T.dz + 4, 6, 3);   // the links up to the tractor
    rod(M, 24, 13, T.dz - 3, 9, 13, 4, 7, 3, 3);   // the beam, along the diagonal of the bodies
    for (let i = 0; i < 3; i++) {
      const x = 26 - i * 9, z = 30 - i * 12;   // the body: from its share at z back to its tail
      M.box(x - 1, 5, z - 2, 3, 9, 3, 7, 2);   // the leg from the beam
      M.box(x + 2, 0, z - 6, 2, 6, 10, 7, 3);   // the landside on the unploughed side
      for (let y = 0; y < 7; y++) for (let k = 0; k < 10; k++) {   // the mouldboard: lower and nearer the share it is upright, higher and further back it leans out over the furrow
        const o = Math.round((y * .35 + (9 - k) * .35) * (k / 9)); M.box(x - 7 + 6 - o, y, z - 6 + k, 3, 1, 1, 7, 4 + (y > 4 ? 1 : 0));
      }
      M.box(x - 6, 0, z + 3, 9, 1, 2, 8, 5);   // the share
    }
    M.box(4, 0, 2, 3, 4, 6, 7, 3); M.box(4, 4, 4, 3, 6, 3, 7, 2);   // the support wheel of the tail, a little disc
  });
});
// a rear mower: a low housing of discs across the whole width, a canvas guard round its edges, skids that slide over the ground
item('tractor_mower', { name: 'Трактор с косилкой', en: 'Tractor with a mower', cat: 'cars', emoji: '🚜', size: [52, 58, 110], slots: [...TRACTOR_SLOTS, ['Косилка', '#e2842a', 'metal'], ['Ножи', '#c9ccd2', 'metal'], ['Брезент', '#2a2a30', 'fabric']] }, M => {
  const T = TRACTOR_TOOL.tractor_mower; tractorDraw(shift(M, T.dx, 0, T.dz));
  M.part({ t: 'open', k: 'tu', axis: 'x', p: [26, 12, T.dz], ang: .55 }, () => {
    M.box(18, 8, T.dz - 4, 16, 3, 3, 6, 3); M.box(24, 11, T.dz - 4, 4, 12, 3, 6, 3);
    rod(M, 18, 9, T.dz - 2, 16, 10, T.dz + 6, 6, 3); rod(M, 33, 9, T.dz - 2, 35, 10, T.dz + 6, 6, 3); rod(M, 25, 21, T.dz - 2, 25, 18, T.dz + 4, 6, 3);
    rod(M, 26, 12, T.dz - 3, 26, 7, 18, 7, 3, 3);   // the frame from the headstock over the housing
    M.box(0, 3, 4, 52, 4, 22, 7, 4); M.box(1, 7, 6, 50, 1, 18, 7, 5);   // the housing with a ridge on top
    for (let x = 0; x < 52; x += 2) { M.box(x, 0, 4, 1, 3, 1, 9, 3); M.box(x, 0, 25, 1, 3, 1, 9, 3); }   // the canvas guard hanging to the ground, in strips
    for (let x = 2; x + 5 <= 50; x += 8) { M.box(x, 1, 12, 5, 1, 6, 8, 5); M.box(x + 2, 2, 14, 1, 1, 2, 7, 2); }   // the discs with their knives, under the housing
    for (const x of [0, 50]) M.box(x, 0, 6, 2, 3, 18, 6, 3);   // the skids
  });
});

// ---------- trucks: a dump truck and a snowplough on the same chassis ----------
// A cab-over truck 2.8 × 3.2 × 7.6 m: the cab in front with a bench for two, a frame, three axles (the front one steers). The dump body
// tips about its rear edge (inst.tb); the snowplough carries a hopper of sand and salt with a spinner instead and pushes a blade in front.
// TRUCK: the measures the game reads: hip — the seats, bed — the inside of the dump body [x0, x1, y0, z0, z1] and its pivot (rear edge).
export const TRUCK = { W: 56, D: 152, hip: 26, seats: [[11, 124], [-11, 124]], wr: 10, bed: [7, 49, 24, 8, 104], piv: [28, 22, 5], blade: 30 };
const TRUCK_SLOTS = [['Кабина', '#f2b21b', 'metal'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Салон', '#34343c', 'fabric', 0], ['Рама', '#2a2a30', 'metal'], ['Кузов', '#7a7f88', 'metal']];   // 0 … 8
const truckDraw = (m, o) => {
  const W = TRUCK.W, cx = W / 2, cz = 112;   // the cab from cz to the front
  m.box(12, 12, 4, 6, 5, 144, 7, 3); m.box(38, 12, 4, 6, 5, 144, 7, 3); for (let z = 10; z < 140; z += 22) m.box(18, 13, z, 20, 3, 3, 7, 2);   // the frame
  m.box(4, 12, 2, 48, 3, 2, 7, 3); m.box(6, 13, 1, 6, 3, 1, 5); m.box(44, 13, 1, 6, 3, 1, 5);   // the rear bar with the tail lights
  // the cab: hollow, a big windscreen, side windows, a bench across with the driver on the left (high x)
  m.box(2, 16, cz, 52, 44, 38, 0); m.del(4, 19, cz + 2, 48, 39, 34);
  // the glass fills the whole thickness of the wall (2 voxels): a pane laid on a solid wall is a dark picture of a window (tools/windows.test.mjs)
  m.box(4, 36, cz + 36, 48, 20, 2, 1); for (const x of [2, 52]) { m.box(x, 38, cz + 6, 2, 17, 26, 1); m.box(x, 38, cz + 22, 2, 17, 1, 0, 3); }
  m.box(2, 60, cz + 1, 52, 2, 36, 0, 5); m.box(14, 62, cz + 30, 28, 2, 6, 0, 3);   // the roof and the sun visor over the screen
  m.box(6, 19, cz + 4, 44, TRUCK.hip - 21, 9, 6); m.box(6, TRUCK.hip - 2, cz + 2, 44, 14, 2, 6, 5);   // the bench and its back
  m.box(6, 19, cz + 26, 44, 12, 8, 6, 3); m.box(cx + 8, 31, cz + 26, 8, 3, 2, 6, 5);   // the dashboard with its dials
  steerWheel(m, cx + 11, 34, cz + 20, 7, 3); m.box(cx + 10, 25, cz + 21, 2, 9, 2, 7);   // the wheel on its column, before the driver
  m.box(2, 14, cz + 36, 52, 8, 3, 7, 3); m.box(6, 24, cz + 38, 8, 5, 1, 4); m.box(42, 24, cz + 38, 8, 5, 1, 4); m.box(16, 24, cz + 38, 24, 9, 1, 7, 2);   // the bumper, the head lamps, the grille
  for (const x of [0, 54]) { m.box(x, 40, cz + 30, 2, 9, 1, 7); m.box(x, 40, cz + 31, 2, 7, 2, 1, 6); }   // the mirrors
  carDoors(m, [[0, 2, 3, 19, 57, cz + 4, cz + 30]]);
  for (const [z, f] of [[134, 1], [54, 0], [30, 0]]) { for (const x0 of [0, 50]) m.del(x0, 16, z - 11, 6, 4, 22); wheelPair(m, z, TRUCK.wr, TRUCK.wr - .1, [[0, 0], [50, 55]], 6, 2, 3, f); }
  m.box(1, 21, 18, 6, 2, 48, 7, 2); m.box(49, 21, 18, 6, 2, 48, 7, 2);   // the mudguards over the rear wheels
  const [bx0, bx1, by, bz0, bz1] = TRUCK.bed;
  if (o.dump) {
    // the dump body: floor, sides, a high headboard with a lip over the cab, the tailgate; it tips about its rear edge, the ram lifts its front
    m.part({ t: 'open', k: 'tb', axis: 'x', p: TRUCK.piv, ang: -.85 }, () => {
      m.box(bx0 - 3, by - 3, bz0 - 3, bx1 - bx0 + 6, 3, bz1 - bz0 + 6, 8, 3);
      for (const x of [bx0 - 3, bx1]) { m.box(x, by, bz0 - 3, 3, 18, bz1 - bz0 + 6, 8); for (let z = bz0 + 8; z < bz1; z += 16) m.box(x + (x < cx ? -1 : 3), by, z, 1, 18, 2, 8, 3); m.box(x, by + 17, bz0 - 3, 3, 1, bz1 - bz0 + 6, 8, 5); }
      m.box(bx0, by, bz1, bx1 - bx0, 24, 3, 8); m.box(bx0 - 3, by + 24, bz1, bx1 - bx0 + 6, 2, 8, 8, 5);   // the headboard and its lip
      m.box(bx0, by, bz0 - 3, bx1 - bx0, 18, 3, 8, 3); m.box(bx0 + 2, by + 6, bz0 - 4, bx1 - bx0 - 4, 2, 1, 8, 2);   // the tailgate
    });
    m.part({ t: 'open', k: 'tb', axis: 'x', p: TRUCK.piv, ang: -.85, vis: 'ld' }, () => {   // the load: a heap of earth heaped in the middle
      m.fn(bx0, by, bz0, bx1 - bx0, 22, bz1 - bz0, (i, j, k) => {
        const u = (i + .5) / (bx1 - bx0) * 2 - 1, v = (k + .5) / (bz1 - bz0) * 2 - 1, h = 13 + 8 * (1 - u * u) * (1 - v * v * .6);
        return j < h && (j >= h - 3 || !i || !k || i === bx1 - bx0 - 1 || k === bz1 - bz0 - 1) ? [9, 3 + ((i * 7 + j * 3 + k * 5) % 3)] : null;   // only its skin: nobody sees inside
      });
    });
    m.box(cx - 3, 16, bz1 - 22, 6, 6, 6, 7, 2);   // the foot of the tipping ram
  } else {
    // the hopper of sand and salt: sloping sides down to a belt, the spinner at the back that throws it across the road
    for (let y = 0; y < 22; y++) { const k = Math.min(18, y); m.box(bx0 + 18 - k, by + y, bz0, 2, 1, bz1 - bz0, 8, 3); m.box(bx1 - 20 + k, by + y, bz0, 2, 1, bz1 - bz0, 8, 3); }
    m.box(bx0 + 16, by - 2, bz0, bx1 - bx0 - 32, 2, bz1 - bz0, 7, 2); m.box(bx0, by + 21, bz0, bx1 - bx0, 2, 3, 8, 5); m.box(bx0, by + 21, bz1 - 3, bx1 - bx0, 2, 3, 8, 5);
    m.fn(bx0 + 2, by + 4, bz0 + 2, bx1 - bx0 - 4, 16, bz1 - bz0 - 4, (i, j, k) => { const d = Math.abs(i + .5 - (bx1 - bx0 - 4) / 2); const t = 15 + ((i * 3 + k * 7) % 2); return d < 3 + j && j < t && (j >= t - 2 || d >= 1 + j) ? [9, 4 + ((i + j + k) % 3)] : null; });
    m.box(cx - 2, by - 8, 1, 4, 6, 4, 7, 2);
    m.part({ t: 'spin', axis: 'y', p: [cx, 0, 2.5], speed: 9 }, () => { m.box(cx - 5, by - 10, 0, 10, 1, 5, 7, 3); m.box(cx - 1, by - 11, 2, 2, 2, 1, 7, 5); });
    m.box(cx - 6, 62, cz + 20, 4, 2, 4, 10); m.box(cx + 2, 62, cz + 20, 4, 2, 4, 10);   // the amber beacons on the cab
  }
};
item('truck_dump', { name: 'Самосвал', en: 'Dump truck', cat: 'cars', emoji: '🚛', size: [TRUCK.W, 64, TRUCK.D], slots: [...TRUCK_SLOTS, ['Грунт', '#7a5a3c', 'dirt']] }, m => truckDraw(m, { dump: 1 }));
// the snowplough: the same truck moved back by 30 for the blade and widened by 4 a side: the blade is wider than the truck. The blade is
// angled (its left end ahead), so the snow slides off to the right, onto the verge; curved like a wave that rolls the snow over
item('truck_plow', { name: 'Снегоуборщик', en: 'Snowplough', cat: 'cars', emoji: '🚜', size: [TRUCK.W + 8, 64, TRUCK.D + TRUCK.blade], slots: [...TRUCK_SLOTS, ['Песок', '#b9a27a', 'sand'], ['Маячки', '#ffb000', 'glow'], ['Отвал', '#e2842a', 'metal']] }, M => {
  truckDraw(shift(M, 4, 0, 0), {});
  const z0 = TRUCK.D, W = TRUCK.W + 8;
  M.box(18, 10, z0 - 2, 28, 6, 8, 7, 2);   // the push frame on the front of the chassis
  M.part({ t: 'open', k: 'tu', axis: 'x', p: [W / 2, 13, z0 + 4], ang: -.3 }, () => {
    rod(M, 20, 12, z0 + 4, 24, 10, z0 + 14, 7, 3, 3); rod(M, 41, 12, z0 + 4, 37, 10, z0 + 18, 7, 3, 3);
    for (let x = 0; x < W; x++) {
      const zb = z0 + 10 + Math.round(x * 12 / (W - 1));   // the blade from its right end (low x, back) to its left end (high x, ahead)
      for (let y = 0; y < 24; y++) { const lean = Math.round(Math.pow(y / 23, 2) * 4); M.box(x, y, zb + lean, 1, 1, 2, 11, y > 20 ? 5 : y < 3 ? 2 : 4); }
      M.box(x, 0, zb + 2, 1, 2, 1, 7, 5);   // the steel cutting edge
    }
    for (const x of [0, W - 1]) M.box(x, 24, z0 + 10 + (x ? 12 : 0), 1, 10, 1, 7, 5);   // the marker rods at its ends, so the driver sees them
  });
});
