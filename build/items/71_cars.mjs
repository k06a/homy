import { item } from '../dsl.mjs';

// ---------- cars put together from parts ----------
// A car is a few small numbers (CAR.make): a body type of its class with its proportions, then the styles of the head lights, the tail
// lights, the grille, the rims, the bumpers, the paint scheme and what rides on the roof. Every one of them gets a full interior:
// seats with head restraints, a dashboard with dials, a console with a gear lever and a steering wheel that turns with the steering.
// The street takes its traffic from here (Cars in src/game/74_town.js: a look follows from a number, the model is drawn when the
// vehicle is first met), and the cars of the catalog are fixed looks of the same generator (CAR.cat).
// Conventions: the front looks at +z, the body is 2 voxels away from both sides of the box (the tyres and the mirrors stand out),
// the driver sits on the high-x side. Slots: 0 body, 1 glass, 2 tyres, 3 rims, 4 head lights, 5 tail lights, 6 seats, 7 bumpers and trim,
// 8 the second colour (roof, stripes; the bed of a pickup), 9 dashboard and plastic, 10 chrome.
const carGet = (m, x, y, z) => { const g = m.parts[0].g; return !g || x < 0 || y < 0 || z < 0 || x >= m.W || y >= m.H || z >= m.D ? 0 : g[(y * m.D + z) * m.W + x]; };
// the outermost voxel of the body gets another slot, so lights, plates and handles follow whatever shape the body has
const carFace = (m, x, y, front, slot, shade) => { for (let i = 0; i < 9; i++) { const z = front ? m.D - 1 - i : i; if (carGet(m, x, y, z)) { m.set(x, y, z, slot, shade); return; } } };
const carSide = (m, z, y, slot, shade) => { for (const s of [0, 1]) for (let i = 2; i < 5; i++) { const x = s ? m.W - 1 - i : i, v = carGet(m, x, y, z); if (v) { if ((v - 1) >> 3 === 0) m.set(x, y, z, slot, shade); break; } } };
const carTop = (m, x, z, slot, shade) => { for (let y = m.H - 1; y >= 0; y--) { const v = carGet(m, x, y, z); if (v) { const s = (v - 1) >> 3; if (s === 0 || s === 8) m.set(x, y, z, slot, shade); return; } } };
// a pair of wheels on one axle: rolls with the distance driven. Rim styles: 0 a disc, 1 spokes, 2 a steel wheel with a cap, 3 a deep dish.
// The front pair (front) steers: each wheel is a part of its own that turns about its own upright (t: 'wheel', src/game/62_items.js) by
// the angle of the front wheels (inst.wa, src/game/73_kin.js) and rolls about its axle
const carWheels = (m, S, z, st, front) => {
  const cy = S.wr, r = S.wr - .1, rr = Math.max(2.4, r * .62);
  const one = s => {
    const xo = s ? m.W - 2 : 1;
    m.cyl(cy, s ? m.W - 5 : 1, z, r, 4, 2, 4, 'x'); m.cyl(cy, xo, z, rr, 1, st === 2 ? 7 : 3, st === 3 ? 6 : 4, 'x');
    const P = (dy, dz, slot, shade) => m.set(xo, Math.floor(cy + dy), Math.floor(z + dz), slot, shade);
    if (st === 1) { for (const [a, b] of [[1, 1], [1, -2], [-2, 1], [-2, -2]]) P(a, b, 2, 2); P(0, 0, 3, 6); P(-1, -1, 3, 6); P(0, -1, 3, 6); P(-1, 0, 3, 6); }
    else if (st === 2) { m.cyl(cy, xo, z, 1.5, 1, 10, 5, 'x'); P(rr - 1, 0, 10, 3); }
    else if (st === 3) { m.cyl(cy, xo, z, rr - 1.2, 1, 2, 3, 'x'); m.cyl(cy, xo, z, 1.1, 1, 3, 6, 'x'); P(rr - 1, 0, 2, 2); P(-rr, -1, 2, 2); }
    else { m.cyl(cy, xo, z, 1, 1, 3, 2, 'x'); P(rr - 1, 0, 3, 1); P(-rr, -1, 3, 1); }
  };
  if (front) for (const s of [0, 1]) m.part({ t: 'wheel', p: [s ? m.W - 3 : 3, cy, z], walk: 1 }, () => one(s));
  else m.part({ t: 'spin', axis: 'x', p: [0, cy, z], walk: 1 }, () => { one(0); one(1); });
};
// a steering wheel as a part of its own, facing the driver: it turns with the steering (inst.steer)
export const steerWheel = (m, wx, wy, wz, slot, hub) => m.part({ t: 'spin', axis: 'z', p: [wx, wy, wz + .5], steer: 1.6 }, () => {
  for (let a = -4; a < 4; a++) for (let b = -4; b < 4; b++) { const d = Math.hypot(a + .5, b + .5); if (d >= 2.4 && d < 3.6) m.set(wx + a, wy + b, wz, slot, 2); }
  m.box(wx - 2, wy - 1, wz, 4, 1, 1, slot, 3); m.box(wx - 1, wy - 3, wz, 1, 2, 1, slot, 3); m.box(wx - 1, wy - 1, wz, 2, 2, 1, hub, 4);
});
const carDraw = (m, S) => {
  const { W, L, H0, belt, top, hip, zr, zf, sr, sf } = S, cx = W / 2, rc = S.p === 2 ? 7 : S.p === 1 ? 4 : 2;
  // the plan of the body: a box with rounded corners (ins: shrunk sideways, zin: along)
  const inside = (x, z, ins, zin) => {
    const hx = S.bw / 2 - ins, hz = L / 2 - zin, dx = Math.abs(x + .5 - cx), dz = Math.abs(z + .5 - L / 2); if (dx >= hx || dz >= hz) return false;
    const ax = dx - (hx - rc), az = dz - (hz - rc); return ax <= 0 || az <= 0 || ax * ax + az * az < rc * rc;
  };
  const zfy = y => Math.round(zf - (y - belt) * sf), zry = y => Math.round(zr + (y - belt) * sr);
  // the deck over the engine and the boot; between them the cabin goes up to the belt line
  const nose = belt - S.hb, deck = z => z > zf ? Math.round(belt - S.hb * Math.min(1, (z - zf) / Math.max(1, L - 4 - zf))) : z < zr ? belt - S.ht : belt;
  const bump = S.k === 1 ? [0, 3] : S.k === 2 ? [10, 4] : [7, 4];
  for (let z = 0; z < L; z++) for (let x = 0; x < W; x++) for (let y = H0, t = deck(z); y < t; y++) {
    const low = y < H0 + 4; if (!inside(x, z, 0, low ? 0 : 1)) continue;
    if (low && (z < 3 || z >= L - 3)) m.set(x, y, z, bump[0], bump[1]); else m.set(x, y, z, S.sill && y < H0 + 2 ? 7 : 0, y < H0 + 2 ? 3 : y === t - 1 ? 5 : 4);
  }
  const c0 = Math.max(3, zr + (S.bed ? 2 : 1)), c1 = zf - 1;
  for (let z = c0; z <= c1; z++) for (let x = 0; x < W; x++) if (inside(x, z, 2, 2)) m.del(x, H0 + 1, z, 1, belt - H0 - 1, 1);
  // the open bed of a pickup: a dark floor, walls with a rail on top, housings over the wheels
  if (S.bed) {
    const [b0, b1] = S.bed;
    for (let z = b0; z <= b1; z++) for (let x = 4; x < W - 4; x++) { m.del(x, S.bedY, z, 1, belt - S.bedY, 1); m.set(x, S.bedY - 1, z, 8, 4); }
    m.box(6, belt - 4, 1, W - 12, 1, 1, 0, 3);
  }
  // the glasshouse: sloped screens, side windows between the pillars, the roof
  const gx0 = 2 + S.tum, gx1 = W - 3 - S.tum, rs = S.split || S.s === 1 ? 8 : 0, ps = S.split ? 8 : 0;
  if (!S.open) {
    for (let y = belt; y <= top - 2; y++) {
      const a = zry(y), b = zfy(y), a1 = zry(y + 1), b1 = zfy(y + 1);
      for (let z = a; z <= b; z++) for (let x = gx0; x <= gx1; x++) {
        const side = x === gx0 || x === gx1, front = z >= b1, rear = z <= a1; if (!side && !front && !rear) continue;
        const post = side ? front || rear || z <= a1 + S.cw || S.pil.some(q => z === q || z === q + 1) || S.blind && z < S.blind : x <= gx0 + 1 || x >= gx1 - 1 || rear && S.blind && (y < belt + 3 || y > top - 4 || Math.abs(x + .5 - cx) < 1);
        if (post) m.set(x, y, z, ps, y === belt && S.split ? 3 : 4); else m.set(x, y, z, 1);
      }
    }
    for (const [y, i] of [[top - 1, 0], [top, 1]]) { const a = zry(top - 1) + i, b = zfy(top - 1) - i; for (let z = a; z <= b; z++) for (let x = gx0 + i; x <= gx1 - i; x++) m.set(x, y, z, rs, 5); }
  } else {
    // open top: the windscreen in its frame, the folded roof on the deck behind the seats
    for (let y = belt; y <= belt + 9; y++) { const b = zfy(y), b1 = zfy(y + 1); for (let z = b1; z <= b; z++) for (let x = gx0; x <= gx1; x++) m.set(x, y, z, x <= gx0 + 1 || x >= gx1 - 1 || y === belt + 9 ? 0 : 1, 3); }
    m.box(gx0 + 2, belt, zr - 7, gx1 - gx0 - 3, 2, 7, 8, 3); m.box(gx0 + 3, belt + 2, zr - 6, gx1 - gx0 - 5, 1, 5, 8, 4);
  }
  // wheel housings inside, the arches cut out of the sides
  const cy = S.wr, ar = S.wr + 1.3;
  for (const z of [S.za, S.zb]) for (const s of [0, 1]) {
    const X = i => s ? W - 1 - i : i, y1 = Math.min(belt - 1, Math.ceil(cy + ar)), z0 = Math.max(0, Math.floor(z - ar) - 1), z1 = Math.min(L - 1, Math.ceil(z + ar));
    for (let zz = z0; zz <= z1; zz++) for (let y = H0; y <= y1; y++) {
      const d = Math.hypot(y + .5 - cy, zz + .5 - z), inA = y < cy ? Math.abs(zz + .5 - z) < ar : d < ar;
      for (let i = 4; i < 8; i++) if (y > H0 && y < deck(zz) - 1 && (y < cy ? Math.abs(zz + .5 - z) < ar + 1 : d < ar + 1) && inside(X(i), zz, 2, 2)) m.set(X(i), y, zz, 9, 3);
      if (inA) for (let i = 0; i < 6; i++) m.del(X(i), y, zz, 1, 1, 1);
      else if (S.sill && d < ar + 1.2 && carGet(m, X(2), y, zz)) m.set(X(2), y, zz, 7, 4);
    }
  }
  // ---- the interior ----
  const sx = S.sx, zd = S.rows[0] + 10;
  const seat = (x0, w, sz) => {
    if (hip - 2 > H0 + 1) m.box(x0 + 1, H0 + 1, sz - 4, w - 2, hip - H0 - 3, 8, 9, 3);
    m.box(x0, hip - 2, sz - 4, w, 2, 9, 6); m.box(x0, hip - 2, sz - 7, w, 12, 2, 6, 5); m.box(x0, hip, sz - 5, 1, 4, 1, 6, 3); m.box(x0 + w - 1, hip, sz - 5, 1, 4, 1, 6, 3);
  };
  const rest = (x, sz) => { m.box(x - 3, hip + 11, sz - 7, 6, 4, 2, 6, 3); m.box(x - 1, hip + 10, sz - 7, 2, 1, 1, 10, 3); };
  S.rows.forEach((sz, r) => {
    if (r === 0 || S.buckets) { for (const s of [1, -1]) seat(cx + s * sx - 5, 10, sz); }
    else seat(6, W - 12, sz);
    for (const s of [1, -1]) rest(cx + s * sx, sz);
  });
  // dashboard: a dark shelf under the windscreen, two dials in front of the driver, a screen in the middle, the glove box
  m.box(4, H0 + 1, zd, W - 8, belt - H0 - 1, zf - zd, 9, 4); m.box(4, belt - 1, zd, W - 8, 1, zf - zd, 9, 5);
  m.box(cx + sx - 4, belt - 3, zd, 3, 2, 1, 4, 3); m.box(cx + sx + 1, belt - 3, zd, 3, 2, 1, 4, 3); m.box(cx + sx - 5, belt, zd, 10, 1, 2, 9, 3);
  m.box(cx - 3, belt - 4, zd, 6, 3, 1, 1, 6); m.box(cx - sx - 4, belt - 4, zd, 8, 1, 1, 9, 2); m.box(cx - 3, belt - 6, zd, 6, 1, 1, 10, 3);
  if (sx > 6) { m.box(cx - 2, H0 + 1, S.rows[0] - 6, 4, Math.max(2, hip - H0 - 1), zd - S.rows[0] + 6, 9, 3); m.box(cx - 1, hip, S.rows[0] + 4, 1, 3, 1, 10, 3); m.set(cx - 1, hip + 3, S.rows[0] + 4, 9, 2); m.box(cx, hip, S.rows[0] - 2, 1, 2, 3, 10, 3); }
  else { m.box(cx - 1, H0 + 1, S.rows[0] + 4, 2, hip - H0 + 2, 1, 10, 3); m.box(cx - 1, hip + 3, S.rows[0] + 4, 2, 1, 1, 9, 2); }
  for (const s of [1, -1]) m.box(cx + s * sx - 2, H0 + 1, zd - 2, 4, 1, 2, 10, 3);   // pedals and a foot rest
  if (!S.open) m.box(cx - 2, top - 5, zfy(top - 4) - 2, 4, 2, 1, 9, 2);              // the rear-view mirror
  m.box(cx + sx - 1, hip + 7, zd - 2, 2, 2, 2, 9, 3);                                  // the steering column
  // ---- the outside ----
  // the lamps of the right side (low x: the driver sits on the left, high x) are slots of their own, so a turn signal blinks the lamps of one
  // side (src/game/79_lamps.js); they come after the beacons: right head lights, right tail lights, reversing lamps, a lamp on the roof (carLamps)
  const LS = carLamps(S), RS = { 4: LS, 5: LS + 1 };
  const yl = Math.max(H0 + 5, nose - 6), fill = (x0, x1, y0, y1, front, slot, shade) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (const xx of x * 2 + 1 === W ? [x] : [x, W - 1 - x]) carFace(m, xx, y, front, xx * 2 + 1 < W && RS[slot] != null ? RS[slot] : slot, shade); };
  const dot = (x, y, front, slot, shade) => { fill(x - 1, x + 1, y - 1, y + 1, front, slot, shade); fill(x - 2, x - 2, y, y, front, slot, shade); fill(x + 2, x + 2, y, y, front, slot, shade); fill(x, x, y - 2, y - 2, front, slot, shade); fill(x, x, y + 2, y + 2, front, slot, shade); };
  // the grille first (the lights sit on top of its ends): 0 a dark mouth with a chrome bar, 1 two nostrils, 2 a clean nose with a chrome line, 3 a tall chrome grid
  if (S.g === 0) { fill(cx - 8, cx - 1, yl, yl + 2, 1, 7, 3); fill(cx - 8, cx - 1, yl + 1, yl + 1, 1, 10, 4); }
  else if (S.g === 1) { fill(cx - 6, cx - 2, yl, yl + 2, 1, 7, 2); fill(cx - 7, cx - 7, yl, yl + 2, 1, 10, 4); }
  else if (S.g === 2) fill(cx - 9, cx - 1, yl + 3, yl + 3, 1, 10, 4);
  else { for (let x = cx - 6; x < cx; x++) for (let y = yl - 1; y <= yl + 3; y++) fill(x, x, y, y, 1, (x + y) & 1 ? 10 : 7, (x + y) & 1 ? 5 : 2); }
  fill(cx - 1, cx - 1, yl + 4, yl + 4, 1, 10, 6);                                      // the badge
  // head lights: 0 rectangles, 1 round, 2 thin strips, 3 twin round, 4 tall blocks
  if (S.f === 0) fill(4, 10, yl, yl + 2, 1, 4, 4);
  else if (S.f === 1) dot(7, yl + 1, 1, 4, 4);
  else if (S.f === 2) { fill(4, 12, yl + 2, yl + 2, 1, 4, 5); fill(4, 6, yl + 1, yl + 1, 1, 4, 3); }
  else if (S.f === 3) { fill(4, 6, yl, yl + 2, 1, 4, 4); fill(8, 10, yl, yl + 2, 1, 4, 3); }
  else fill(4, 7, yl - 1, yl + 3, 1, 4, 4);
  fill(5, 6, H0 + 1, H0 + 2, 1, 4, 2);                                                 // fog lamps in the bumper
  fill(cx - 4, cx - 1, H0 + 1, H0 + 2, 1, 10, 7); fill(cx - 4, cx - 1, H0 + 4, H0 + 5, 0, 10, 7);   // number plates
  // tail lights: 0 rectangles, 1 tall, 2 a bar right across, 3 twin round
  const yt = Math.max(H0 + 6, (zr > 8 ? belt - S.ht : belt) - 6);
  if (S.bed) fill(3, 4, yt - 1, yt + 4, 0, 5, 4);
  else if (S.t === 0) fill(4, 9, yt, yt + 2, 0, 5, 4);
  else if (S.t === 1) fill(3, 5, yt - 1, yt + 4, 0, 5, 4);
  else if (S.t === 2) { fill(4, cx - 1, yt + 2, yt + 3, 0, 5, 4); fill(4, 7, yt, yt + 1, 0, 5, 3); }
  else { fill(4, 6, yt, yt + 2, 0, 5, 4); fill(8, 10, yt, yt + 2, 0, 5, 2); }
  fill(11, 12, yt, yt, 0, LS + 2, 6);                                                  // reversing lamps
  m.box(cx - 11, H0 - 2, 1, 2, 2, 2, 10, 3); if (S.twin) m.box(cx + 9, H0 - 2, 1, 2, 2, 2, 10, 3);   // the exhaust
  // sides: a stripe, door handles, the fuel cap, wipers on the windscreen
  if (S.s === 3) for (let z = 2; z < L - 2; z++) { carSide(m, z, H0 + 6, 8, 4); carSide(m, z, H0 + 7, 8, 5); }
  if (S.s === 4) for (let z = 3; z < L - 3; z++) for (const r of [0, 1]) if (((z >> 1) + r) % 2) carSide(m, z, belt - 7 + r, 8, 3);   // a checkered band (the taxi)
  if (S.s === 2) for (let z = 0; z < L; z++) for (const x of [cx - 5, cx - 4, cx - 3, cx + 2, cx + 3, cx + 4]) carTop(m, x, z, 8, 5);
  for (const d of S.doors) for (const z of [d[0] + 1, d[0] + 2]) carSide(m, z, belt - 3, 10, 5);
  carSide(m, Math.max(4, S.za - Math.round(S.wr) - 4), belt - 4, 0, 2);
  if (!S.open) for (const x0 of [cx - 9, cx + 1]) m.box(x0, belt, zf, 7, 1, 1, 7, 2);
  if (S.spare) { m.cyl(cx, 0, belt - 5, 5.2, 2, 2, 4, 'z'); m.cyl(cx, 0, belt - 5, 2.6, 1, 3, 4, 'z'); m.cyl(cx, 0, belt - 5, 1, 1, 10, 6, 'z'); }
  // door mirrors
  for (const s of [0, 1]) { const x = s ? W - 2 : 0; m.box(x, belt, zf - 3, 2, 3, 2, 0, 3); m.box(x, belt, zf - 3, 2, 3, 1, 10, 6); }
  // ---- on the roof ----
  const r0 = zry(top) + 2, r1 = zfy(top) - 2, bars = () => { for (const z of [r0 + 3, r1 - 4]) { m.box(gx0 + 1, top + 1, z, gx1 - gx0 - 1, 1, 1, 7, 3); } };
  switch (S.open ? 0 : S.x) {
    case 1: for (const x of [gx0 + 2, gx1 - 2]) { m.box(x, top + 1, r0, 1, 1, r1 - r0 + 1, 10, 3); } break;                                   // rails
    case 2: bars(); m.box(cx - 7, top + 2, r0 + 1, 14, 3, Math.min(26, r1 - r0 - 2), 7, 3); m.box(cx - 6, top + 5, r0 + 2, 12, 1, Math.min(26, r1 - r0 - 2) - 3, 7, 4); m.box(cx - 2, top + 3, r0 + 1, 4, 1, 1, 10, 4); break;   // a roof box
    case 3: m.box(cx - 6, top - 1, Math.max(r0, S.rows[0] - 4), 12, 2, Math.max(2, Math.min(r1, S.rows[0] + 5) - Math.max(r0, S.rows[0] - 4) + 1), 1, 3); break;   // a glass sunroof
    case 4: bars(); m.box(cx - 8, top + 2, r0 + 2, 9, 4, 12, 8, 3); m.box(cx - 8, top + 4, r0 + 2, 9, 1, 12, 10, 3); m.box(cx + 2, top + 2, r0 + 3, 7, 3, 9, 6, 4); if (r1 - r0 > 26) m.box(cx - 5, top + 2, r0 + 16, 11, 3, 7, 9, 5); break;   // luggage on a rack
    case 5: m.box(cx - 5, top + 1, S.rows[0] - 2, 10, 1, 4, 7, 2); m.box(cx - 4, top + 2, S.rows[0] - 1, 8, 3, 2, LS + 3, 5); m.box(cx - 1, top + 3, S.rows[0] - 1, 2, 1, 2, 7, 2); break;   // a taxi lamp
    case 6: { bars(); const a = Math.max(1, r0 - 6), b = Math.min(L - 2, r1 + 8); for (let z = a; z <= b; z++) { const e = Math.min(z - a, b - z), w = e < 1 ? 2 : e < 3 ? 4 : 6; m.box(cx + 2 - w / 2, top + 2, z, w, 1, 1, 8, Math.abs(z - (a + b) / 2) < 2 ? 2 : 5); } m.box(cx + 1, top + 3, a + 4, 1, 2, 3, 8, 3); break; }   // a surfboard
    case 7: if (zr > 8) { for (const x of [5, W - 7]) m.box(x, belt - S.ht, 2, 2, 3, 2, 0, 3); m.box(3, belt - S.ht + 3, 1, W - 6, 1, 5, 7, 3); } else m.box(gx0 + 1, top + 1, zry(top) - 1, gx1 - gx0 - 1, 1, 3, 7, 3); break;   // a wing
    case 9: for (const x of [5, W - 7]) m.box(x, belt, zr - 5, 2, 9, 2, 10, 4); m.box(5, belt + 9, zr - 5, W - 10, 2, 2, 10, 4); for (const x of [8, cx - 2, W - 12]) m.box(x, belt + 11, zr - 5, 4, 3, 2, LS + 3, 4); break;   // a roll bar with lamps over the bed
    case 11: { const z0 = S.rows[0] - 4; m.box(cx - 10, top + 1, z0, 20, 1, 5, 7, 3); m.box(cx - 9, top + 2, z0, 9, 3, 5, 11, 4); m.box(cx, top + 2, z0, 9, 3, 5, 12, 4); m.box(cx - 1, top + 2, z0 + 1, 2, 3, 3, 10, 4); break; }   // a police light bar: blue and red (slots 11 and 12)
    case 10: m.box(cx - 9, top + 1, r1 - 2, 18, 3, 2, 7, 3); for (const x of [cx - 8, cx - 3, cx + 1, cx + 5]) m.box(x, top + 1, r1, 3, 2, 1, LS + 3, 5); break;   // a row of lamps
  }
  carWheels(m, S, S.za, S.r); carWheels(m, S, S.zb, S.r, 1);
  // the doors: cut out of the finished body with their glass and mirrors, hinged at the front edge
  S.doors.forEach((d, row) => { for (const s of [0, 1]) m.cut({ t: 'open', axis: 'y', p: [s ? 2 : W - 2, 0, d[1] + 1], ang: s ? 1.15 : -1.15, d: s + row * 2 }, s ? 0 : W - 4, s ? 3 : W - 1, H0 + 1, S.open ? belt + 2 : top - 2, d[0], d[1],
    (x, y, z) => y < belt || x < 2 || x > W - 3 || (row ? z > zry(y + 1) + S.cw : z < zfy(y + 1))); });
  // the steering wheel: a part of its own, turned by the driver (inst.steer)
  steerWheel(m, cx + sx, hip + 8, zd - 3, 9, 10);
};
const CAR_SLOTS = [['Кузов', '#d8443c', 'metal'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'],
  ['Сиденья', '#34343c', 'fabric'], ['Бампер', '#2a2a30', 'plain'], ['Верх', '#f6f3ec', 'metal'], ['Панель', '#22242a', 'plain'], ['Детали', '#e9ecef', 'metal']];
// the lamps that are not painted in the editor (0: hidden): the right head lights and tail lights (the left ones are slots 4 and 5), the
// reversing lamps (plain and pale until a gear is put in reverse, src/game/79_lamps.js) and a lamp on the roof (a taxi sign, a roll bar)
const CAR_LAMPS = [['Фары', '#fff2c0', 'glow', 0], ['Стоп-сигналы', '#ff3a2a', 'glow', 0], ['Фары', '#dfe3e8', 'plain', 0], ['Фары', '#fff2c0', 'glow', 0]];
const carLamps = S => S.x === 11 ? 13 : 11;   // the first of them: after the slots of the body and the beacons of a police light bar
export const CAR = {
  slots: CAR_SLOTS,
  // body types by class. L length, bw width of the body, H0 clearance, hip — where the hips of those inside are (the belt line is 10 above, so heads show
  // in the windows), rh roof above the hips, zr / zf where the rear and the front screens stand on the belt line, sr / sf how much they lean,
  // ht / hb how far the boot and the nose drop below the belt line, wr wheel radius, za / zb the axles, rows of seats, dr doors,
  // p how round the plan is, cw the width of the rear pillar, x what may ride on the roof (see carDraw)
  body: {
    car: [
      { L: 80, bw: 34, hip: 7, zr: 18, zf: 58, sr: .5, sf: .7, ht: 1, hb: 3, za: 16, zb: 63, rows: 2, dr: 4, p: 1, cw: 2, x: [0, 0, 0, 3, 5, 2, 6] },           // 0 saloon
      { L: 70, bw: 34, hip: 7, zr: 5, sr: .45, zf: 50, sf: .7, hb: 3, za: 14, zb: 55, rows: 2, dr: 4, p: 1, cw: 2, x: [0, 0, 3, 7, 2, 6] },                     // 1 hatchback
      { L: 84, bw: 34, hip: 7, zr: 3, sr: .15, zf: 60, sf: .7, hb: 3, za: 16, zb: 67, rows: 2, dr: 4, p: 1, cw: 1, x: [1, 1, 2, 4, 6] },                        // 2 estate
      { L: 78, bw: 34, hip: 6, rh: 22, zr: 8, sr: 1.25, zf: 54, sf: .7, ht: 1, hb: 3, za: 15, zb: 61, rows: 2, dr: 2, p: 1, cw: 3, x: [0, 0, 3, 7] },           // 3 coupe
      { L: 78, bw: 34, hip: 6, open: 1, zr: 16, zf: 54, sr: 0, sf: .7, ht: 0, hb: 3, za: 15, zb: 61, rows: 2, dr: 2, p: 1, cw: 1, x: [0], buckets: 1 },         // 4 convertible
      { L: 80, bw: 36, H0: 3, hip: 6, rh: 21, zr: 12, sr: 1.4, zf: 52, sf: .9, ht: 0, hb: 4, wr: 6.5, za: 15, zb: 64, rows: 1, dr: 2, p: 2, cw: 3, x: [7, 7, 0], twin: 1 },   // 5 sports car
      { L: 80, bw: 36, H0: 6, hip: 10, zr: 3, sr: .12, zf: 58, sf: .45, hb: 2, wr: 7.5, za: 16, zb: 63, rows: 2, dr: 4, p: 0, cw: 2, x: [1, 1, 2, 4, 6, 10], sill: 1, spare: 1 },   // 6 off-roader
    ],
    car_mini: [
      { L: 60, bw: 30, hip: 7, zr: 3, sr: .3, zf: 44, sf: .6, hb: 3, wr: 5.5, za: 11, zb: 48, rows: 2, dr: 2, p: 2, cw: 2, x: [0, 0, 3, 6] },                    // 0 city car
      { L: 58, bw: 30, hip: 8, rh: 25, zr: 2, sr: .08, zf: 48, sf: .25, hb: 2, wr: 5.5, za: 11, zb: 47, rows: 2, dr: 4, p: 0, cw: 1, x: [0, 1, 4] },             // 1 a tall box
      { L: 46, bw: 30, hip: 7, zr: 3, sr: .35, zf: 34, sf: .65, hb: 2, wr: 5.5, za: 9, zb: 37, rows: 1, dr: 2, p: 1, cw: 2, x: [0, 3] },                         // 2 two-seater
    ],
    car_van: [
      { L: 80, bw: 36, hip: 12, zr: 2, sr: .08, zf: 66, sf: .55, hb: 3, wr: 7, za: 14, zb: 64, rows: 3, dr: 4, p: 1, cw: 1, x: [0, 1, 2, 4, 6] },                // 0 minivan
      { L: 80, bw: 36, hip: 12, zr: 2, sr: .04, zf: 66, sf: .55, hb: 3, wr: 7, za: 14, zb: 64, rows: 1, dr: 2, p: 0, cw: 1, x: [0, 0, 4], blind: 1 },            // 1 panel van
      { L: 76, bw: 36, hip: 12, zr: 2, sr: .1, zf: 71, sf: .22, hb: 0, wr: 6.5, za: 14, zb: 60, rows: 3, dr: 4, p: 2, cw: 1, x: [0, 4, 6, 6], split: 1 },        // 2 microbus
    ],
    car_pickup: [
      { L: 88, bw: 34, hip: 7, zr: 46, sr: .05, zf: 72, sf: .45, ht: 0, hb: 2, za: 16, zb: 71, rows: 1, dr: 2, p: 0, cw: 1, x: [0, 0, 9, 10], bed: 42, bedY: 11 },   // 0 single cab
      { L: 92, bw: 34, hip: 7, zr: 36, sr: .05, zf: 76, sf: .45, ht: 0, hb: 2, za: 16, zb: 75, rows: 2, dr: 4, p: 0, cw: 1, x: [0, 0, 10], bed: 32, bedY: 11 },      // 1 double cab
      { L: 88, bw: 36, H0: 6, hip: 9, zr: 46, sr: .05, zf: 72, sf: .4, ht: 0, hb: 2, wr: 7.5, za: 16, zb: 71, rows: 1, dr: 2, p: 0, cw: 1, x: [9, 9, 10], bed: 42, bedY: 13, sill: 1 },   // 2 a tall one on big wheels
    ],
  },
  // the cars of the catalog: fixed looks. [class, body, front, tail, grille, rims, roof, bumpers, paint]
  cat: { car: ['car', 0, 0, 0, 0, 1, 0, 0, 0], car_estate: ['car', 2, 2, 1, 2, 0, 1, 1, 0], car_cabrio: ['car', 4, 1, 3, 1, 3, 0, 2, 0], car_sport: ['car', 5, 2, 2, 2, 1, 7, 1, 2], car_suv: ['car', 6, 4, 1, 3, 2, 1, 0, 0],
    car_police: ['car', 0, 2, 1, 2, 2, 11, 0, 3], car_mini: ['car_mini', 0, 1, 3, 2, 0, 0, 2, 1], car_van: ['car_van', 0, 0, 1, 0, 0, 0, 0, 1], car_pickup: ['car_pickup', 0, 3, 0, 3, 2, 0, 2, 0],
    car_works: ['car_pickup', 1, 3, 0, 3, 2, 11, 2, 0],   // the builders' truck (src/game/79_fix.js): a double cab, amber lamps on the roof
    car_taxi: ['car', 0, 1, 0, 1, 2, 5, 0, 4],
    car_icecream: ['car_van', 1, 0, 1, 0, 1, 0, 1, 0] },   // the ice-cream van of src/game/79_icevan.js: a panel van with a cone on the roof   // the taxi of src/game/79_taxi.js: a saloon with a lamp on the roof   // the builders' truck (src/game/79_fix.js): a double cab, amber lamps on the roof
  // the look number n of a class: every number is a car of its own
  look(c, n) {
    let h = (n * 2654435761 + c.length * 40503 + 977) >>> 0; const r = k => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; return (h >>> 8) % k; };
    const B = this.body[c], b = n % B.length, x = B[b].x;
    return [c, b, r(5), r(4), r(4), r(4), x[r(x.length)], r(3), B[b].bed || B[b].split ? r(2) * 3 : r(7) < 4 ? 0 : 1 + r(3), r(3)];
  },
  // the model of a look: its box, the seats (see TOWN_VEH in src/game/74_town.js) and the drawing
  // the cars grew in build 298 (Anton: "сделай попросторней на 20-30%"): every body is RX voxels wider (a saloon 34 → 42, 2.1 m: people
  // are 12 voxels = 0.6 m wide, so a car is about 3.5 people across as in life) and RL longer, the height stays (a seated person did not grow)
  RX: 8, RL: 1.1,
  // vans and pickups are longer still: real ones are 5.0 and 5.3-5.9 m, a saloon 4.7 m (RC: the length of a class against RL)
  RC: { car_van: 1.14, car_pickup: 1.08 },
  grown(B0, c) {
    const k = this.RL * (this.RC[c] || 1), z = v => v == null ? v : Math.round(v * k);
    return Object.assign({}, B0, { L: z(B0.L), bw: B0.bw + this.RX, zr: z(B0.zr), zf: z(B0.zf), za: z(B0.za), zb: z(B0.zb), bed: z(B0.bed) });
  },
  make(q) {
    const B = this.grown(this.body[q[0]][q[1]] || this.body.car[0], this.body[q[0]] ? q[0] : 'car'), d = q[9] || 0, S = Object.assign({ H0: 4, wr: 6, tum: 1, ht: 1, rh: 24 }, B);
    S.L = B.L + d * 2; S.zb = B.zb + d; S.W = B.bw + 4; S.belt = S.hip + 10; S.top = S.hip + S.rh; S.sx = Math.max(6, B.bw / 2 - 10);   // a person is 12 wide: two sit side by side, see tools/seats.test.mjs
    S.f = q[2]; S.t = q[3]; S.g = q[4]; S.r = q[5]; S.x = q[6]; S.k = q[7]; S.s = q[8];
    S.rows = []; for (let i = 0; i < B.rows; i++) S.rows.push(B.zf - 15 - i * 15);   // a little more room for the knees too
    S.pil = S.rows.slice(0, B.dr > 2 || B.rows > 1 ? 9 : 0).map(z => z - 8); S.blind = B.blind ? S.pil[0] || S.rows[0] - 8 : 0; if (B.blind) S.pil = [S.rows[0] - 8];
    // doors: [z from, z to] of the front and the back one
    const zB = S.rows[0] - 8; S.doors = [[zB + 2, B.zf]]; if (B.dr > 2) S.doors.push([Math.max(B.zr + 4, S.rows[1] - 9), zB - 1]);
    if (B.bed) S.bed = [4, B.bed];
    const seats = []; for (const z of S.rows) seats.push([S.sx, z], [-S.sx, z]);
    const xh = S.open ? 0 : [0, 1, 6, 0, 6, 5, 5, 1, 0, 0, 4, 5][S.x] || 0, H = (S.open ? S.belt + 10 : S.x === 9 ? Math.max(S.top + 1, S.belt + 14) : S.top + 1) + xh;
    const veh = { wr: S.wr, hip: S.hip, seats }; if (B.bed) { veh.bed = S.bedY; veh.bz = (4 + B.bed) / 2 + 4; }
    const lamps = CAR_LAMPS.slice(0, S.open || ![5, 9, 10].includes(S.x) ? 3 : 4);
    if (S.x === 11) return { size: [S.W, H, S.L], veh, slots: CAR_SLOTS.concat([['Синий маячок', '#2f6bff', 'glow'], ['Красный маячок', '#ff2a2a', 'glow']], lamps), draw: m => carDraw(m, S), S };
    return { size: [S.W, H, S.L], veh, slots: (B.bed ? CAR_SLOTS.map((s, i) => i === 8 ? ['Настил', '#4a4e58', 'metal'] : s) : CAR_SLOTS).concat(lamps), draw: m => carDraw(m, S), S };
  },
};
const carItem = (id, name, emoji, col, more) => {
  const mk = CAR.make(CAR.cat[id]), slots = mk.slots.map((s, i) => i === 0 ? [s[0], col, s[2]] : more && more[i] ? [s[0], more[i], s[2]] : s);
  item(id, { name, cat: 'cars', emoji, size: mk.size, slots }, mk.draw);
};
carItem('car', 'Автомобиль', '🚗', '#d8443c');
carItem('car_estate', 'Универсал', '🚗', '#3e6f8f', { 6: '#c9a273' });
carItem('car_cabrio', 'Кабриолет', '🏎️', '#f4f1ea', { 6: '#8a2a2a', 8: '#2a2a30' });
carItem('car_sport', 'Спорткар', '🏎️', '#feae34', { 8: '#1b1b1f', 3: '#2a2a30' });
carItem('car_suv', 'Внедорожник', '🚙', '#4a6a4a', { 6: '#c9a273' });
carItem('car_police', 'Полицейская машина', '🚓', '#f4f6f8', { 8: '#1f3a8a', 3: '#c9ccd2' });
carItem('car_works', 'Машина стройбригады', '🚧', '#f2b21b', { 8: '#4a4e58', 3: '#2a2a30', 11: '#ffb000', 12: '#ff8a00' });
carItem('car_taxi', 'Такси', '🚕', '#f2c230', { 8: '#1b1b1f', 3: '#c9ccd2', 6: '#2a2a30' });
// the ice-cream van (src/game/79_icevan.js): a pastel panel van with candy stripes along the blind sides, a serving hatch with an awning
// on the kerb side (−x: traffic keeps to the right) and a giant cone on the roof (two slots after the car's own: the waffle and the
// pink scoop; the cream scoop shares slot 8, the cream band of the body, so the van keeps to 16 slots with its lamps)
{
  const mk = CAR.make(CAR.cat.car_icecream), S = mk.S, [W, H, L] = mk.size, WF = mk.slots.length, SC = WF + 1, cx = W / 2, z0 = Math.round(L * .12), z1 = S.blind - 2, top = S.top;
  item('car_icecream', { name: 'Фургон с мороженым', en: 'Ice-cream van', cat: 'cars', emoji: '🍦', size: [W, H + 26, L],
    slots: mk.slots.map((q, i) => i === 0 ? [q[0], '#f7c6d9', q[2]] : i === 8 ? [q[0], '#fff6e8', q[2]] : q).concat([['Рожок', '#d9a35b', 'plain'], ['Мороженое', '#f7a8c8', 'plain']]) }, m => {
    mk.draw(m);
    // the candy stripes and a band of cream along both blind sides
    for (const x of [0, W - 1]) for (let z = z0; z < z1; z++) { m.box(x, S.belt - 6, z, 1, 3, 1, ((z >> 2) & 1) ? SC : 8, 4); m.box(x, S.belt + 6, z, 1, 2, 1, 8, 5); }
    // the hatch: an opening with a counter and an awning over it on the kerb side
    const ha = z0 + 6, hb = Math.min(z1 - 4, ha + 30); m.del(0, S.belt - 2, ha, 2, 12, hb - ha); m.box(0, S.belt - 3, ha - 1, 4, 1, hb - ha + 2, 10, 5);
    for (let z = ha - 2; z < hb + 2; z++) m.fn(0, S.belt + 11, z, 1, 1, 1, () => [((z >> 2) & 1) ? SC : 8, 4]);
    m.box(1, S.belt + 10, ha - 2, 1, 1, hb - ha + 4, 10, 4);
    // the giant cone on the roof: the waffle point down, two scoops and a cherry on top
    const cz = Math.round(L * .4), y0 = top + 1;
    for (let j = 0; j < 12; j++) { const r = 1.2 + j * .42; for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++) if (Math.hypot(a, b) <= r) m.set(Math.round(cx) + a, y0 + j, cz + b, WF, (a + b + j) & 1 ? 3 : 4); }
    for (const [yc, r, sl] of [[y0 + 15, 5.6, SC], [y0 + 21, 4.6, 8]]) for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) for (let c = -6; c <= 6; c++) if (a * a + b * b + c * c <= r * r) m.set(Math.round(cx) + a, yc + b, cz + c, sl, 3 + ((a + c) & 1));
    m.box(Math.round(cx), y0 + 25, cz, 1, 1, 1, 5, 4);
  });
}
// the police helicopter (src/game/79_law.js: it comes after ten patrol cars and lets a SWAT team down on ropes). 1 voxel = 5 cm: a light
// twin-engine machine, a cabin pod with a glass nose, a tail boom with a fin and a tail rotor, skids; the rotors are parts that spin
item('heli_police', { name: 'Полицейский вертолёт', cat: 'cars', emoji: '🚁', size: [152, 56, 180], slots: [['Корпус', '#f4f6f8', 'metal'], ['Стекло', '#9ec9e8', 'glass'], ['Полоса', '#1f3a8a', 'metal'], ['Лопасти', '#2a2c30', 'metal'], ['Полозья', '#8a8f96', 'metal'], ['Синий маячок', '#2f6bff', 'glow'], ['Красный маячок', '#ff2a2a', 'glow'], ['Прожектор', '#fff6d0', 'glow'], ['Салон', '#2a2c30', 'fabric']] }, m => {
  const cx = 75.5, cy = 27, cz = 116, rx = 16, ry = 15, rz = 38, inE = (dx, dy, dz, k) => (dx / (rx - k)) ** 2 + (dy / (ry - k)) ** 2 + (dz / (rz - k)) ** 2 <= 1;
  // the pod: a shell two voxels thick with a flat belly; the nose and the side windows are glass, a blue band runs round it
  m.fn(58, 12, 77, 36, 31, 78, (i, j, k) => {
    const dx = 58 + i + .5 - cx, dy = 12 + j + .5 - cy, dz = 77 + k + .5 - cz; if (!inE(dx, dy, dz, 0) || inE(dx, dy, dz, 2) && dy > -12) return null;
    if (dz > 16 && dy > -4 || Math.abs(dx) > 9 && dy > 0 && dy < 10 && dz > -12 && dz < 14) return [1, 4];
    return dy > -7 && dy < -2 ? [2, 4] : [0, dy < -9 ? 3 : 4];
  });
  m.box(64, 15, 96, 24, 1, 44, 8, 3); for (const x of [65, 79]) { m.box(x, 16, 126, 8, 4, 7, 8); m.box(x, 20, 124, 8, 9, 2, 8); m.box(x, 16, 104, 8, 4, 7, 8); m.box(x, 20, 102, 8, 9, 2, 8); }   // the floor, two rows of seats
  m.box(66, 16, 141, 20, 4, 3, 8, 2);   // the instrument panel
  m.ell(cx, 41, 104, 10, 6, 20, 0, 3); m.box(66, 38, 86, 20, 4, 6, 3, 2);   // the engine cowling with its exhaust
  // the tail boom: thinner and higher towards the fin
  for (let z = 14; z < 84; z++) { const t = (z - 14) / 70; m.cyl(cx, z, 35 - 7 * t, 3 + 4 * t, 1, 0, 4, 'z'); }
  m.box(74, 30, 6, 4, 22, 14, 2); m.box(74, 46, 2, 4, 9, 8, 2); m.box(60, 33, 34, 32, 2, 7, 0, 3); m.box(60, 33, 34, 2, 6, 7, 2); m.box(90, 33, 34, 2, 6, 7, 2);
  m.part({ t: 'spin', axis: 'x', p: [72, 41, 14], speed: 40 }, () => { m.box(71, 33, 13, 1, 16, 2, 3); m.box(71, 40, 6, 1, 2, 16, 3); m.box(71, 40, 13, 1, 2, 2, 4); });
  // skids on struts
  for (const x of [57, 93]) { m.box(x, 1, 74, 2, 2, 68, 4); m.box(x, 2, 142, 2, 2, 3, 4); m.box(x, 3, 145, 2, 2, 2, 4); for (const z of [86, 128]) m.box(x, 3, z, 2, 9, 2, 4); }
  for (const z of [86, 128]) m.box(57, 11, z, 38, 2, 2, 4);
  // the beacons on the cowling and under the belly, the searchlight under the nose
  m.box(71, 46, 92, 3, 2, 3, 5); m.box(78, 46, 92, 3, 2, 3, 6); m.box(74, 11, 100, 3, 1, 3, 6);
  m.box(77, 10, 136, 5, 3, 5, 4, 2); m.box(78, 9, 137, 3, 1, 3, 7);
  // the mast and the main rotor: four blades round the hub
  m.cyl(cx, 46, 108, 2, 6, 3);
  m.part({ t: 'spin', axis: 'y', p: [76, 53, 108], speed: 22 }, () => { m.box(73, 51, 105, 6, 2, 6, 3, 3); m.box(79, 52, 106, 68, 1, 4, 3); m.box(5, 52, 106, 68, 1, 4, 3); m.box(74, 52, 111, 4, 1, 68, 3); m.box(74, 52, 37, 4, 1, 68, 3); });
});
// the police boat (src/game/79_law.js: it comes over the water after a player who swims or rows away). 1 voxel = 5 cm: a 5.6 m patrol
// launch, a V hull with a pointed bow (+z), a console with a windscreen and a beacon arch in the middle, two seats at the console for the
// officers and a bench at the stern for whoever they pick up, an outboard motor whose propeller spins
item('boat_police', { name: 'Полицейский катер', cat: 'cars', emoji: '🚤', size: [40, 40, 112], slots: [['Корпус', '#f4f6f8', 'metal'], ['Полоса', '#1f3a8a', 'metal'], ['Стекло', '#9ec9e8', 'glass'], ['Сиденья', '#2a2c30', 'fabric'], ['Мотор', '#2a2c30', 'metal'], ['Синий маячок', '#2f6bff', 'glow'], ['Красный маячок', '#ff2a2a', 'glow'], ['Палуба', '#8a8f96', 'plain']] }, m => {
  const hw = k => k < 72 ? 19.5 : Math.max(1, 19.5 - (k - 72) * 18.5 / 39), cx = 20;
  // the hull: a V bottom, sides two voxels thick, a deck at 3, a closed foredeck; the blue band along the top of the sides
  m.fn(0, 0, 6, 40, 13, 106, (i, j, k0) => {
    const k = k0 + 6, a = Math.abs(i + .5 - cx), h = hw(k) * Math.min(1, (j + 5) / 10); if (a > h) return null;
    if (j < 3) return [j === 2 ? 7 : 0, j ? 4 : 3];
    if (a > h - 2 || k < 8 || k > 92 && j === 12) return [j >= 9 && j <= 10 ? 1 : 0, j > 10 ? 5 : 4];
    return null;
  });
  // the console with its windscreen, the two seats behind it, the stern bench
  m.box(12, 3, 60, 16, 12, 8, 0); m.box(12, 15, 66, 16, 9, 1, 2); m.box(11, 15, 60, 1, 9, 7, 2); m.box(28, 15, 60, 1, 9, 7, 2); m.box(14, 14, 61, 12, 1, 4, 4, 2);
  for (const x of [8, 24]) { m.box(x, 3, 44, 8, 7, 8, 3); m.box(x, 10, 42, 8, 8, 2, 3); }
  m.box(4, 3, 12, 32, 6, 8, 3); m.box(4, 9, 10, 32, 6, 2, 3);
  // the beacon arch over the seats: a blue and a red light on top
  for (const x of [4, 34]) m.box(x, 3, 40, 2, 31, 2, 0); m.box(4, 34, 40, 32, 2, 2, 0); m.box(12, 36, 40, 5, 2, 2, 5); m.box(23, 36, 40, 5, 2, 2, 6);
  // the outboard motor on the transom, its propeller under the water line
  m.box(15, 4, 0, 10, 14, 7, 4); m.box(18, 0, 2, 4, 4, 3, 4, 3);
  m.part({ t: 'spin', axis: 'z', p: [20, 1, 1], speed: 30 }, () => { m.box(19, 0, 0, 2, 3, 1, 4, 2); m.box(18, 1, 0, 4, 1, 1, 4, 2); });
});
carItem('car_mini', 'Малолитражка', '🚙', '#7bc4c4', { 6: '#f4efe2', 8: '#f4f1ea' });
carItem('car_van', 'Минивэн', '🚐', '#f2c14e', { 8: '#f6f3ec' });
carItem('car_pickup', 'Пикап', '🛻', '#3a5fa8');

// ---------- small vehicles ----------
// Two wheels, three and four: all of them are ridden by the player and by the neighbours (TOWN_VEH in src/game/74_town.js keeps the seats).
// The handlebars are a part of their own that turns with the steering (inst.steer), like the steering wheel of a car.
const rodYZ = (m, x, w, y0, z0, y1, z1, slot, shade) => { const n = Math.max(Math.abs(y1 - y0), Math.abs(z1 - z0)); for (let i = 0; i <= n; i++) m.box(x, Math.round(y0 + (y1 - y0) * i / n), Math.round(z0 + (z1 - z0) * i / n), w, 1, 1, slot, shade); };
// one wheel in the middle of a two-wheeler: x0, w — where the tyre is; marks on the rim show the rolling
const oneWheel = (m, z, cy, r, x0, w, tyre, rim, front) => m.part(front ? { t: 'wheel', p: [x0 + w / 2, cy, z], walk: 1 } : { t: 'spin', axis: 'x', p: [0, cy, z], walk: 1 }, () => {
  m.cyl(cy, x0, z, r, w, tyre, 4, 'x'); if (r > 2.6) { m.cyl(cy, x0, z, r * .58, w, rim, 4, 'x'); m.cyl(cy, x0, z, 1, w, rim, 2, 'x'); for (let l = 0; l < w; l++) { m.set(x0 + l, Math.floor(cy + r * .58 - 1), Math.floor(z), rim, 1); m.set(x0 + l, Math.floor(cy - r * .58), Math.floor(z) - 1, rim, 1); } } else m.set(x0, Math.floor(cy), Math.floor(z), rim, 5);
});
item('motorcycle', { name: 'Мотоцикл', cat: 'cars', emoji: '🏍️', size: [13, 27, 44], slots: [['Кузов', '#b8443c', 'metal'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Седло', '#2a2a30', 'leather'], ['Детали', '#d9dde2', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Рама', '#2a2a30', 'metal']] }, m => {
  // the frame, the engine with its fins, the exhaust along the right side
  m.box(5, 7, 6, 1, 1, 10, 7); m.box(7, 7, 6, 1, 1, 10, 7); rodYZ(m, 5, 3, 8, 15, 15, 24, 7, 4); rodYZ(m, 5, 3, 13, 8, 9, 15, 7, 4);
  m.box(4, 5, 15, 5, 8, 9, 4, 3); for (const y of [7, 9, 11]) m.box(3, y, 17, 7, 1, 6, 4, 5); m.box(4, 13, 16, 5, 1, 7, 7, 3);
  m.box(9, 5, 2, 2, 2, 17, 4, 5); m.box(9, 5, 0, 2, 2, 2, 4, 2); m.box(2, 5, 18, 9, 1, 2, 7, 2);
  // the tank, the saddle for two, the mudguards
  m.box(4, 14, 19, 5, 4, 10, 0); m.box(5, 18, 20, 3, 1, 8, 0, 5); m.box(4, 15, 23, 5, 1, 2, 4, 5);
  m.box(4, 14, 9, 5, 2, 10, 3); m.box(4, 15, 3, 5, 2, 7, 3, 3); m.box(5, 13, 1, 3, 2, 8, 0, 3);
  m.box(5, 12, 0, 3, 2, 1, 6); m.box(5, 10, 0, 3, 2, 1, 4, 7);
  m.box(5, 13, 31, 3, 1, 9, 0, 3);
  for (const x of [4, 8]) rodYZ(m, x, 1, 6, 36, 19, 30, 4, 5);
  oneWheel(m, 7, 6.5, 6.4, 5, 3, 1, 2); oneWheel(m, 36, 6.5, 6.4, 5, 3, 1, 2, 1);
  // the handlebars with the lamp, the dials and two mirrors
  m.part({ t: 'spin', axis: 'y', p: [6.5, 0, 30.5], wa: 1 }, () => {
    m.box(5, 19, 30, 3, 2, 2, 7); m.box(1, 21, 29, 11, 1, 1, 4, 3); m.box(0, 21, 28, 2, 1, 2, 3); m.box(11, 21, 28, 2, 1, 2, 3);
    m.box(5, 17, 32, 3, 3, 2, 4, 3); m.box(5, 17, 34, 3, 3, 1, 5); m.box(5, 21, 31, 3, 1, 1, 5, 2);
    for (const x of [1, 11]) { m.box(x, 22, 29, 1, 2, 1, 4, 3); m.box(x - (x < 6 ? 1 : 0), 24, 29, 2, 2, 1, 4, 6); }
  });
});
item('quad', { name: 'Квадроцикл', cat: 'cars', emoji: '🛞', size: [28, 25, 46], slots: [['Кузов', '#e8604c', 'plain'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#c9ccd2', 'metal'], ['Седло', '#2a2a30', 'leather'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Рама', '#2a2a30', 'metal']] }, m => {
  m.box(8, 5, 4, 12, 5, 38, 6, 3); m.box(6, 4, 8, 16, 2, 30, 6, 2);                         // the frame and the belly plate
  for (const s of [0, 1]) { const x = s ? 19 : 1; m.box(x, 12, 29, 8, 1, 13, 0); m.box(x + (s ? 0 : 1), 13, 30, 7, 1, 11, 0, 5); m.box(x, 12, 2, 8, 1, 13, 0); m.box(x + (s ? 0 : 1), 13, 3, 7, 1, 11, 0, 5); }   // the mudguards
  m.box(8, 10, 28, 12, 5, 15, 0); m.box(9, 15, 28, 10, 2, 10, 0, 5); m.box(8, 10, 2, 12, 3, 8, 0, 3);   // the nose and the tail
  m.box(9, 12, 9, 10, 4, 19, 3); m.box(10, 16, 10, 8, 1, 17, 3, 5); m.box(9, 14, 26, 10, 3, 3, 0, 3);    // the saddle
  m.box(6, 17, 35, 16, 1, 8, 6); for (const z of [36, 39, 42]) m.box(6, 18, z, 16, 1, 1, 6, 5); m.box(6, 15, 1, 16, 1, 8, 6); for (const z of [2, 5, 8]) m.box(6, 16, z, 16, 1, 1, 6, 5);   // racks
  m.box(7, 5, 43, 14, 1, 2, 6, 5); m.box(7, 5, 44, 1, 7, 1, 6, 5); m.box(20, 5, 44, 1, 7, 1, 6, 5); m.box(7, 11, 44, 14, 1, 1, 6, 5);   // the front guard
  m.box(9, 11, 43, 3, 3, 1, 4); m.box(16, 11, 43, 3, 3, 1, 4); m.box(8, 11, 1, 3, 2, 1, 5); m.box(17, 11, 1, 3, 2, 1, 5);
  m.box(4, 6, 16, 20, 1, 5, 6, 2);                                                          // foot boards
  const qw = (z, x) => { m.cyl(5.5, x, z, 5.4, 6, 1, 4, 'x'); for (let l = 0; l < 6; l += 2) { m.cyl(5.5, x + l, z, 5.4, 1, 1, 2, 'x'); } const xo = x ? 27 : 0; m.cyl(5.5, xo, z, 2.8, 1, 2, 4, 'x'); m.cyl(5.5, xo, z, 1, 1, 2, 2, 'x'); m.set(xo, 7, z, 2, 1); m.set(xo, 3, z - 1, 2, 1); };
  m.part({ t: 'spin', axis: 'x', p: [0, 5.5, 9], walk: 1 }, () => { qw(9, 0); qw(9, 22); });
  for (const x of [0, 22]) m.part({ t: 'wheel', p: [x + 3, 5.5, 36], walk: 1 }, () => qw(36, x));   // the front pair steers
  m.part({ t: 'spin', axis: 'y', p: [14, 0, 27.5], wa: 1 }, () => {
    m.box(13, 17, 27, 2, 5, 2, 6); m.box(5, 21, 27, 18, 1, 1, 6, 5); m.box(4, 21, 26, 3, 1, 2, 3); m.box(21, 21, 26, 3, 1, 2, 3); m.box(12, 22, 27, 4, 2, 2, 6, 2); m.box(13, 23, 27, 2, 1, 1, 4, 3);
  });
});
item('golf_cart', { name: 'Гольф-кар', cat: 'cars', emoji: '⛳', size: [30, 46, 58], slots: [['Кузов', '#f4f1ea', 'plain'], ['Стёкла', '#9fc7dc', 'glass'], ['Колёса', '#1c1c20', 'plain'], ['Диски', '#e9ecef', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Рама', '#2a2a30', 'metal'], ['Сиденья', '#c9a273', 'leather'], ['Крыша', '#3e8948', 'fabric'], ['Сумка', '#3a5fa8', 'fabric'], ['Детали', '#d9dde2', 'metal']] }, m => {
  m.box(3, 4, 5, 24, 2, 48, 6, 3);                                                          // the floor
  m.box(3, 6, 42, 24, 8, 13, 0); m.box(4, 6, 55, 22, 6, 2, 0, 3); m.del(3, 12, 53, 24, 2, 2); m.box(3, 12, 52, 24, 1, 2, 0, 5);   // the nose
  m.box(3, 6, 4, 24, 7, 22, 0); m.box(3, 13, 4, 24, 1, 14, 0, 5);                           // the body under the seat and the bag deck
  m.box(4, 13, 20, 22, 2, 10, 7); m.box(4, 15, 18, 22, 9, 2, 7, 5); m.box(4, 15, 20, 1, 4, 8, 6); m.box(25, 15, 20, 1, 4, 8, 6);   // a bench for two with arm rests
  m.box(4, 12, 39, 22, 3, 3, 6); m.box(6, 13, 38, 5, 1, 1, 4, 3); m.box(17, 10, 39, 3, 1, 1, 10, 3);   // the dashboard with cup holders
  for (const s of [0, 1]) { const x = s ? 26 : 3; rodYZ(m, x, 1, 14, 46, 42, 41, 6, 4); m.box(x, 14, 6, 1, 29, 1, 6); m.box(x, 14, 16, 1, 29, 1, 6); }   // the roof posts
  m.box(4, 16, 46, 22, 1, 1, 6); for (let y = 17; y < 41; y++) m.box(4, y, Math.round(46 - (y - 14) * 5 / 28), 22, 1, 1, 1);   // the windscreen
  m.box(1, 43, 3, 28, 1, 42, 8, 3); m.box(2, 44, 4, 26, 1, 40, 8, 5); m.box(3, 42, 5, 24, 1, 38, 6, 3);
  // two golf bags on the back deck, strapped to a rail
  for (const [x, sl] of [[9, 9], [20, 7]]) { m.cyl(x, 14, 9, 3.2, 14, sl, 4); m.cyl(x, 26, 9, 3.2, 2, sl, 2); m.box(x - 1, 28, 8, 1, 5, 1, 10); m.box(x + 1, 28, 10, 1, 4, 1, 10, 3); m.box(x, 28, 9, 1, 6, 1, 10, 5); m.box(x - 2, 32, 8, 2, 2, 2, 10, 6); m.box(x - 1, 34, 9, 2, 1, 2, 6, 2); }
  m.box(4, 24, 13, 22, 1, 1, 6, 5); m.box(4, 14, 13, 1, 10, 1, 6); m.box(25, 14, 13, 1, 10, 1, 6);
  m.box(5, 9, 56, 4, 3, 1, 4); m.box(21, 9, 56, 4, 3, 1, 4); m.box(3, 4, 56, 24, 2, 2, 6); m.box(3, 4, 3, 24, 2, 2, 6); m.box(4, 9, 4, 3, 2, 1, 5); m.box(23, 9, 4, 3, 2, 1, 5);
  const gw = (z, x) => { m.cyl(4.5, x, z, 4.4, 3, 2, 4, 'x'); const xo = x > 9 ? 27 : 2; m.cyl(4.5, xo, z, 2.6, 1, 3, 4, 'x'); m.set(xo, 6, z, 3, 1); m.set(xo, 2, z - 1, 3, 1); };
  for (const z of [11, 47]) { for (const x of [3, 24]) m.del(x, 4, z - 6, 3, 8, 12); if (z < 30) m.part({ t: 'spin', axis: 'x', p: [0, 4.5, z], walk: 1 }, () => { gw(z, 2); gw(z, 25); }); else for (const x of [2, 25]) m.part({ t: 'wheel', p: [x + 1.5, 4.5, z], walk: 1 }, () => gw(z, x)); }
  m.box(20, 20, 37, 2, 2, 2, 6);
  steerWheel(m, 21, 21, 36, 6, 10);
});
// a kick scooter and an electric one: the rider stands on the deck
item('kick_scooter', { name: 'Самокат', en: 'Kick scooter', cat: 'carts', emoji: '🛴', size: [9, 25, 24], slots: [['Настил', '#3a5fa8', 'metal'], ['Колёса', '#e8604c', 'plain'], ['Рама', '#c9ccd2', 'metal'], ['Ручки', '#2a2a30', 'plain']] }, m => {
  m.box(3, 2, 5, 3, 1, 13, 0); m.box(3, 3, 6, 3, 1, 9, 3, 2); m.box(4, 2, 17, 1, 2, 3, 2); m.box(4, 4, 1, 1, 1, 5, 2, 3); m.box(3, 2, 1, 1, 3, 1, 2); m.box(5, 2, 1, 1, 3, 1, 2);
  oneWheel(m, 3, 2.5, 2.4, 4, 1, 1, 2); oneWheel(m, 20, 2.5, 2.4, 4, 1, 1, 2, 1);
  m.part({ t: 'spin', axis: 'y', p: [4.5, 0, 19.5], wa: 1 }, () => { for (const x of [3, 5]) m.box(x, 2, 19, 1, 4, 2, 2, 3); m.box(4, 5, 19, 1, 18, 1, 2); m.box(1, 22, 19, 7, 1, 1, 2, 5); m.box(0, 22, 19, 2, 1, 1, 3); m.box(7, 22, 19, 2, 1, 1, 3); });
});
item('escooter', { name: 'Электросамокат', cat: 'carts', emoji: '🛴', size: [10, 28, 29], slots: [['Кузов', '#63c74d', 'metal'], ['Колёса', '#1c1c20', 'plain'], ['Рама', '#2a2a30', 'metal'], ['Ручки', '#2a2a30', 'plain'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow'], ['Экран', '#7fe0ff', 'glow']] }, m => {
  m.box(3, 2, 6, 4, 2, 15, 2); m.box(3, 4, 7, 4, 1, 12, 2, 2); m.box(3, 2, 6, 1, 2, 15, 0); m.box(6, 2, 6, 1, 2, 15, 0);
  m.box(4, 6, 0, 2, 1, 6, 2, 3); m.box(4, 5, 0, 2, 1, 1, 5); for (const x of [3, 6]) m.box(x, 2, 1, 1, 4, 2, 2, 3);
  oneWheel(m, 3, 3, 2.9, 4, 2, 1, 2); oneWheel(m, 25, 3, 2.9, 4, 2, 1, 2, 1);
  m.part({ t: 'spin', axis: 'y', p: [5, 0, 24.5], wa: 1 }, () => {
    for (const x of [3, 6]) m.box(x, 2, 24, 1, 5, 2, 2, 3); m.box(4, 6, 23, 2, 1, 4, 2, 3); m.box(4, 7, 24, 2, 17, 2, 0); m.box(4, 12, 24, 2, 1, 2, 2, 3);
    m.box(1, 24, 24, 8, 1, 1, 2, 5); m.box(0, 24, 24, 2, 1, 1, 3); m.box(8, 24, 24, 2, 1, 1, 3); m.box(4, 24, 25, 2, 1, 1, 6); m.box(4, 19, 26, 2, 2, 1, 4);
  });
});
// a moped with a leg shield and a long saddle for two
item('scooter', { name: 'Мотороллер', en: 'Scooter', cat: 'carts', emoji: '🛵', cul: 'it', size: [11, 26, 37], slots: [['Кузов', '#8fd3e8', 'metal'], ['Колёса', '#1b1b1f', 'plain'], ['Седло', '#4a3324', 'leather'], ['Детали', '#c9c9cf', 'metal'], ['Фары', '#fff2c0', 'glow'], ['Стоп-сигналы', '#ff3a2a', 'glow']] }, m => {
  m.box(3, 4, 10, 5, 2, 14, 0, 3); m.box(4, 6, 12, 3, 1, 10, 3, 2);                                     // the foot board
  m.box(3, 5, 1, 5, 9, 12, 0); m.box(2, 7, 2, 7, 5, 9, 0, 5); m.box(3, 5, 0, 5, 3, 1, 0, 3); m.del(3, 5, 3, 5, 3, 6); m.box(4, 5, 3, 3, 3, 6, 3, 2);   // the tail over the engine and the rear wheel
  m.box(3, 14, 2, 5, 2, 13, 2); m.box(3, 16, 2, 5, 1, 4, 2, 3); m.box(4, 11, 0, 3, 2, 1, 5); m.box(2, 4, 4, 1, 2, 9, 3, 5);
  m.box(2, 6, 23, 7, 11, 1, 0); m.box(3, 5, 24, 5, 12, 2, 0, 5); m.box(4, 9, 26, 3, 2, 7, 0, 3); m.box(4, 12, 26, 3, 1, 1, 3, 5);   // the leg shield and the front mudguard
  oneWheel(m, 5, 3.7, 3.6, 4, 3, 1, 3); oneWheel(m, 31, 3.7, 3.6, 4, 3, 1, 3, 1);
  m.part({ t: 'spin', axis: 'y', p: [5.5, 0, 25], wa: 1 }, () => {
    m.box(5, 17, 24, 1, 3, 2, 3); m.box(1, 20, 24, 9, 1, 1, 3, 5); m.box(0, 20, 24, 2, 1, 1, 2); m.box(9, 20, 24, 2, 1, 1, 2); m.box(4, 18, 26, 3, 3, 2, 0); m.box(4, 18, 28, 3, 3, 1, 4);
    for (const x of [1, 9]) { m.box(x, 21, 24, 1, 2, 1, 3, 3); m.box(x, 23, 24, 1, 2, 1, 3, 6); }
  });
});
