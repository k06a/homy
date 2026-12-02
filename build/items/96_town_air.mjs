import { item } from '../dsl.mjs';

// ---------- the other aircraft of the air routes (src/game/77_plane.js, 38_air.js) ----------
// One generator draws every one of them from a description (AIRC): the fuselage is a rounded box section (a superellipse, like the
// airliner's in 96_town.mjs) that closes in a nose and rises into a tail cone; a high wing sits on top of it, the engines hang under the
// wing with their propellers in front, the tail is a T or a low one, the plane stands on wheels or on floats. The cabin is the airliner's:
// rows of seats with a window by every row, bins, a strip of light, the cockpit with two pilots and their yokes, a front door on the
// model's −x side (the right, starboard side in the world) with its sill `floor` voxels over the ground (the stairs of a stand fit it).
// The slots are the airliner's, in the same order (77_plane.js paints the airline's colours into 2, 3 and 6), plus the propellers.
// The places are listed in TOWN_VEH (77_plane.js) and checked by tools/seats.test.mjs; the sizes by tools/scale.test.mjs.
const AIR_SLOTS = [['Корпус', '#f4f1ea', 'metal'], ['Стёкла', '#2f4f6a', 'glass'], ['Хвост', '#3a5fa8', 'metal'], ['Полоса', '#d8443c', 'metal'], ['Двигатели', '#c9ccd2', 'metal'], ['Шасси', '#2a2a30', 'plain'], ['Кресла', '#3a5fa8', 'fabric'], ['Пол', '#6e7480', 'fabric'], ['Красный огонь', '#ff3a2a', 'glow'], ['Зелёный огонь', '#3cff6a', 'glow'], ['Белый огонь', '#fff2c0', 'glow'], ['Приборы', '#22242a', 'plain'], ['Салон', '#e9ecef', 'plain'], ['Винты', '#2a2c30', 'plain']];
// A description: W × H × D the model; a, b — half the width and the height of the section, c — its middle over the ground; z0..z1 — where
// the section is whole (the tail cone below z0, the nose above z1); lift — how far the belly rises to the end of the tail, narrow — how
// much the cone narrows; floor, hip — the cabin floor and the seats; rows (z) × cols (x from the middle); pilots (z), cock — the cockpit
// wall, door — the front door; wing: root leading edge (zle), root and tip chord, sweep of the leading edge at the tip, half span, the
// thickness at the root and the tip, rise at the tip; eng: nacelles [x from the middle, their axis over the ground, z0, length, radius]
// with propellers of radius pr and nb blades; fin: [y0, y1, root chord, tip chord, sweep]; stab: [y, half span, root chord, tip chord, z
// of its leading edge]; gear: main wheels [x, z, radius] and the nose wheel z, or floats [x, half width, height, z0, z1].
// lt: where the lights are, for the game (Plane.lights): wing tips [x, y, z], the tail light [y, z], beacons [[y, z], …], the landing
// lights [x, y, z] in the wings, the taxi light [y, z] on the nose gear, strobes at the tips and on the tail [y, z].
export const AIRC = {
  // a regional turboprop (ATR 42, Dash 8): 25 m long, 27 m of wing on top of the fuselage, two engines with six-bladed propellers of
  // 3.9 m, a T-tail 8.5 m high; the main wheels in sponsons on the belly. 13 rows of 2 + 2 seats.
  prop: {
    W: 540, H: 172, D: 500, a: 36, b: 34, c: 60, z0: 150, z1: 390, lift: 44, narrow: 26, floor: 40, hip: 50,
    rows: Array.from({ length: 13 }, (_, k) => 182 + 16 * k), cols: [-24, -12, 12, 24], pilots: 448, cock: 426, door: [400, 420],
    wing: { zle: 336, ch: 92, ct: 56, sweep: 10, half: 268, th: 9, tt: 4, rise: 6 }, eng: { x: [-96, 96], y: 84, z0: 236, len: 150, r: 15, pr: 38, nb: 6 },
    fin: [94, 160, 96, 44, 54], stab: { y: 160, half: 92, ch: 44, ct: 28, z: 10 }, gear: { main: [[-38, 296, 10], [38, 296, 10]], nose: 466 },
    lt: { tip: [268, 104, 300], tail: [100, 4], bcn: [[95, 250], [24.5, 300]], land: [62, 100, 337], taxi: [20, 466], strobe: [[166, 40]] },
  },
  // a seaplane (Twin Otter on floats): 17 m long, 21 m of wing on top, two engines with three-bladed propellers of 2.6 m, a tall fin with a
  // low stabiliser, two floats of 12.5 m on struts with a ladder up to the door. 7 rows of 1 + 1 seats. It flies between the seaplane docks
  // of the islands and the shore towns (38_air.js: Air.docks) and moors at the side of a pier the way a plane stands at a stand.
  sea: {
    W: 432, H: 184, D: 340, a: 28, b: 30, c: 84, z0: 110, z1: 280, lift: 26, narrow: 16, floor: 62, hip: 72,
    rows: Array.from({ length: 7 }, (_, k) => 112 + 16 * k), cols: [-10, 10], pilots: 270, cock: 250, door: [222, 240],
    wing: { zle: 236, ch: 48, ct: 48, sweep: 0, half: 212, th: 7, tt: 5, rise: 4 }, eng: { x: [-66, 66], y: 104, z0: 196, len: 78, r: 11, pr: 26, nb: 3 },
    fin: [108, 176, 64, 40, 22], stab: { y: 98, half: 80, ch: 38, ct: 30, z: 8 }, gear: { floats: [64, 11, 26, 50, 300], struts: [150, 236], ladder: [40, 226] },
    lt: { tip: [212, 118, 216], tail: [110, 4], bcn: [[122.5, 180], [53, 170]], land: [80, 112, 237], taxi: [60, 334], strobe: [[177, 34]] },
  },
};
// the outline of a superellipse section: the half width at height dy from its middle (−1 above or below it)
const PW = 2.4, ext = (a, b, dy) => { const q = 1 - Math.abs(dy / b) ** PW; return q > 0 ? a * q ** (1 / PW) : -1; };
export const airliner = (m, P) => {
  const cx = P.W / 2, F = P.floor, nl = P.D - P.z1;
  // the section at z: a — half width, b — half height, c — the middle over the ground
  const sec = z => {
    if (z >= P.z1) { const t = Math.min(.999, (z - P.z1) / nl), top = P.c + P.b - (P.b + 6) * (1 - Math.sqrt(1 - t ** 2.2)), lo = P.c - P.b + (P.b - 6) * (1 - Math.sqrt(1 - t ** 1.6)); return { a: P.a * Math.sqrt(1 - t * t), b: (top - lo) / 2, c: (top + lo) / 2 }; }
    if (z >= P.z0) return { a: P.a, b: P.b, c: P.c };
    const t = (P.z0 - z) / (P.z0 - 4), lo = P.c - P.b + P.lift * t, top = P.c + P.b; return { a: P.a - P.narrow * t, b: (top - lo) / 2, c: (top + lo) / 2 };
  };
  for (let z = 4; z < P.D; z++) {
    const s = sec(z), y0 = Math.floor(s.c - s.b), y1 = Math.ceil(s.c + s.b);
    for (let y = Math.max(0, y0); y <= y1 && y < P.H; y++) {
      const dy = y + .5 - s.c, xo = ext(s.a, s.b, dy); if (xo < 0) continue;
      const xi = z > 6 && z < P.D - 3 ? ext(s.a - 2, s.b - 2, dy) : -1, o = Math.round(xo), i = xi < 0 ? -1 : Math.round(xi);
      const sh = y < s.c - s.b * .55 ? 3 : 4;   // the belly a shade darker
      if (i < 0) m.box(cx - o, y, z, 2 * o, 1, 1, 0, sh);
      else if (o > i) { m.box(cx - o, y, z, o - i, 1, 1, 0, sh); m.box(cx + i, y, z, o - i, 1, 1, 0, sh); }
    }
  }
  const side = (z, y) => { const s = sec(z); return Math.round(ext(s.a, s.b, y + .5 - s.c)); };
  const top = (z, e) => { const s = sec(z); if (e >= s.a) return s.c; return s.c + s.b * (1 - (e / s.a) ** PW) ** (1 / PW); };   // the height of the roof e voxels from the middle
  // the livery: the cheat line under the windows
  for (let z = 60; z < P.D - 60; z++) { const xo = side(z, F + 16); if (xo > 2) for (const x of [cx - xo, cx + xo - 1]) m.box(x, F + 16, z, 1, 3, 1, 3); }
  // the cabin: the floor, the seats with a window by every row, the bins over the seats, a strip of light along the ceiling
  const r0 = P.rows[0], rl = P.rows[P.rows.length - 1];
  const ia = P.a - 8; m.box(cx - ia, F - 2, r0 - 32, 2 * ia, 2, P.cock - r0 + 32, 7);   // ia: the inside half width at the floor
  for (const zr of P.rows) {
    for (let y = F + 22; y < F + 29; y++) { const xo = side(zr + 5, y); m.box(cx - xo, y, zr + 5, 3, 1, 6, 1); m.box(cx + xo - 3, y, zr + 5, 3, 1, 6, 1); }
    for (const sx of P.cols) { const x = cx + sx - 6; m.box(x, F, zr + 2, 12, 9, 7, 6); m.box(x, F + 9, zr, 12, 12, 2, 6, 3); m.box(x, F + 9, zr + 2, 1, 3, 6, 6, 2); m.box(x + 11, F + 9, zr + 2, 1, 3, 6, 6, 2); }
  }
  for (const sg of [-1, 1]) m.box(sg < 0 ? cx - ia + 2 : cx + ia - 12, F + 39, r0 - 2, 10, 6, rl - r0 + 14, 12, 5);
  m.box(cx - 2, P.c + P.b - 3, r0 - 32, 4, 1, P.cock - r0 + 32, 10);
  m.box(cx - ia + 4, F, r0 - 42, 2 * ia - 8, 20, 10, 12, 5);   // the galley at the back
  m.box(cx - ia, F, P.cock, 2 * ia, 44, 2, 12, 4); m.del(cx - 5, F, P.cock, 10, 38, 2);   // the cockpit wall with its door
  // the front door: outlined on the model's −x side
  { const [z0, z1] = P.door; for (let y = F; y < F + 41; y++) { m.set(cx - side(z0, y), y, z0, 0, 2); m.set(cx - side(z1, y), y, z1, 0, 2); } for (let z = z0; z <= z1; z++) { m.set(cx - side(z, F + 40), F + 40, z, 0, 2); m.set(cx - side(z, F - 1), F - 1, z, 0, 2); } }
  // the cockpit: two seats, the yokes on their columns within the pilots' reach (meta grip), the panel, the windows round the nose
  const pz = P.pilots;
  for (const sx of [-9, 9]) { const x = cx + sx - 6, z = pz - 6; m.box(x, F, z + 2, 12, 9, 7, 5, 5); m.box(x, F + 9, z, 12, 14, 2, 5, 5); m.box(cx + sx - 1, F + 8, pz + 9, 2, 10, 2, 5); m.box(cx + sx - 1, F + 15, pz + 11, 2, 2, 7, 5); m.box(cx + sx - 4, F + 17, pz + 8, 8, 2, 2, 5); }
  m.box(cx - ia + 6, F + 8, pz + 18, 2 * ia - 12, 12, 6, 11); m.box(cx - ia + 12, F + 20, pz + 20, 2 * ia - 24, 3, 3, 11, 6);
  for (let z = pz - 4; z < Math.min(P.D - 6, pz + 44); z++) {
    if (z === pz + 26) continue;   // the frame between the side windows and the windscreen
    const s = sec(z), y0 = Math.round(s.c + s.b * .1), y1 = Math.round(s.c + s.b * .75);
    for (let y = y0; y < y1; y++) {
      const dy = y + .5 - s.c, xo = ext(s.a, s.b, dy); if (xo < 0) continue; const o = Math.round(xo), i = Math.max(0, Math.round(ext(s.a - 2, s.b - 2, dy)));
      if (z < pz + 26) { if (o > i) { m.box(cx - o, y, z, o - i, 1, 1, 1); m.box(cx + i, y, z, o - i, 1, 1, 1); } }
      else if (o > 0) m.box(cx - o, y, z, 2 * o, 1, 1, 1);
    }
  }
  // the high wing: from the middle of the roof out to the tips, a fairing down to the roof beside the fuselage; the flaps and the
  // ailerons a lighter band at the trailing edge, navigation lights at the tips (the model's +x is the left, port side: red there)
  const W = P.wing, wy = e => Math.round(P.c + P.b - 1 + W.rise * Math.max(0, e - P.a) / (W.half - P.a));
  for (const sg of [-1, 1]) for (let e = 0; e <= W.half; e++) {
    const t = Math.max(0, (e - P.a) / (W.half - P.a)), zle = Math.round(W.zle - W.sweep * t), ch = Math.round(W.ch + (W.ct - W.ch) * t), th = Math.max(2, Math.round(W.th + (W.tt - W.th) * t)), x = sg < 0 ? cx - 1 - e : cx + e, yb = wy(e);
    m.box(x, yb, zle - ch, 1, th, ch, 0, 4); m.box(x, yb, zle - ch, 1, 1, ch, 0, 3);
    if (e < P.a + 6) for (let z = zle - ch; z < zle; z++) { const r = Math.floor(top(z, e)); if (r < yb) m.box(x, r, z, 1, yb - r, 1, 0, 4); }
    if (e > W.half * .42 && e < W.half - 8 && (e & 31) < 30) m.box(x, yb + th - 1, zle - ch, 1, 1, 10, 4, 3);
    if (e === W.half) m.box(x, yb + 1, zle - 4 - Math.round(ch / 3), 1, 3, 3, sg > 0 ? 8 : 9);
  }
  // the engines under the wing: a nacelle from the leading edge back, the spinner and the propeller in front (it spins while the
  // engine runs: 77_plane.js turns roll), the exhaust; the nacelle reaches up into the wing
  const E = P.eng, ze = E.z0 + E.len;
  for (const ex of E.x) {
    const x = cx + ex;
    m.cyl(x, E.z0, E.y, E.r, E.len, 4, 4, 'z'); m.cyl(x, E.z0 - 18, E.y - 2, E.r - 5, 18, 4, 3, 'z');
    m.box(x - E.r + 4, E.y, E.z0 + 20, 2 * E.r - 8, wy(Math.abs(ex)) - E.y + 1, E.len - 40, 4, 4);
    m.box(x - 3, E.y - E.r + 3, E.z0 + 30, 6, 3, 20, 5, 2);   // the exhaust
    m.cyl(x, ze, E.y, E.r - 3, 6, 4, 5, 'z'); m.cyl(x, ze + 6, E.y, 6, 4, 13, 4, 'z'); m.cyl(x, ze + 10, E.y, 3, 3, 13, 5, 'z');
    m.part({ t: 'spin', axis: 'z', p: [x, E.y, ze + 8], walk: 1 }, () => {
      for (let k = 0; k < E.nb; k++) { const a = TAU0 * k / E.nb; for (let r = 6; r <= E.pr; r++) { const w = r < E.pr * .7 ? 2 : 1; for (let q = -w; q < w; q++) { const px = Math.round(x + Math.cos(a) * r - Math.sin(a) * q * .5), py = Math.round(E.y + Math.sin(a) * r + Math.cos(a) * q * .5); m.set(px, py, ze + 8, 13, r > E.pr - 3 ? 6 : 3); } } }
    });
  }
  // the tail: the fin (the strobe on top) and the stabiliser, on top of the fin (a T-tail) or low on the tail cone
  const [fy0, fy1, fc0, fc1, fsw] = P.fin;
  for (let y = fy0; y < fy1; y++) { const t = (y - fy0) / (fy1 - fy0), zl = Math.round(12 + fc0 - fsw * t), zt = Math.max(2, zl - Math.round(fc0 + (fc1 - fc0) * t)); m.box(cx - 2, y, zt, 4, 1, zl - zt, 2); }   // swept back: both edges move aft going up
  const S = P.stab; for (const sg of [-1, 1]) for (let e = 0; e <= S.half; e++) { const t = e / S.half, zl = Math.round(S.z + S.ch - 8 * t), ch = Math.round(S.ch + (S.ct - S.ch) * t), x = sg < 0 ? cx - 1 - e : cx + e; m.box(x, S.y, zl - ch, 1, 3, ch, 2, 4); }
  m.box(cx - 1, P.lt.strobe[0][0], P.lt.strobe[0][1] - 3, 2, 2, 6, 10);
  m.box(cx - 1, P.lt.tail[0] - 1, 2, 2, 3, 2, 10);
  // the landing gear: the main wheels in sponsons on the belly, the nose wheel pair
  const G = P.gear;
  if (G.floats) {   // floats: two hulls with a bow that rises and a stern that tapers, a step under the middle, struts up to the belly
    const [fx, fw, fh, f0, f1] = G.floats, bl = z => { const s = sec(z); return Math.floor(s.c - s.b); }, fm = (f0 + f1) / 2;
    for (const sg of [-1, 1]) {
      const x0 = cx + sg * fx;
      for (let z = f0; z <= f1; z++) {
        const bow = Math.max(0, (z - (f1 - 56)) / 56), st = Math.max(0, (f0 + 80 - z) / 80), w = Math.max(2, Math.round(fw * (1 - .65 * bow * bow) * (1 - .5 * st)));
        const yb = Math.round(fh * (.8 * bow * bow + .5 * st) + (z < fm ? 2 : 0)), yt = fh - Math.round(4 * bow * bow); if (yt <= yb) continue;   // z < fm: behind the step
        m.box(x0 - w, yb, z, 2 * w, yt - yb, 1, 0, 4); m.box(x0 - w, yb, z, 2 * w, 2, 1, 5, 3);   // the hull, the keel dark
        if (z % 40 === 0) m.box(x0 - 2, yt, z, 4, 1, 3, 5, 2);   // cleats on the deck of the float
      }
      for (const zs of G.struts) { const b = bl(zs); for (let y = fh; y < b; y++) { const x = Math.round(x0 + (cx + sg * (P.a - 8) - x0) * (y - fh) / (b - fh)); m.box(x - 1, y, zs - 1, 3, 1, 3, 5, 3); } }
      m.box(x0 - 1, 0, f0 - 6, 2, fh - 6, 8, 5, 3);   // the water rudder
    }
    for (const zs of G.struts) m.box(cx - fx, fh + 4, zs - 1, 2 * fx, 2, 2, 5, 3);   // the spreader bars between the floats
    const [lx, lz] = G.ladder; for (let y = fh; y < F; y += 4) m.box(cx - lx, y, lz, 2, 1, 8, 5, 3);   // the ladder from the float up to the door
  }
  for (const [gx, gz, r] of G.main || []) {
    const x = cx + gx, sg = Math.sign(gx); m.box(sg > 0 ? x - 6 : x - 8, 2 * r - 2, gz - 34, 14, P.c - P.b - 2 * r + 12, 68, 0, 3);   // the sponson
    m.box(x - 1, r, gz - 1, 2, r + 4, 3, 5, 3); m.cyl(r, x - 6, gz - 7, r, 4, 5, 2, 'x'); m.cyl(r, x + 2, gz - 7, r, 4, 5, 2, 'x'); m.cyl(r, x - 6, gz + 7, r, 4, 5, 2, 'x'); m.cyl(r, x + 2, gz + 7, r, 4, 5, 2, 'x');
  }
  if (G.nose) { const z = G.nose; m.box(cx - 1, 10, z - 1, 2, P.c - P.b - 6, 3, 4, 3); m.cyl(7, cx - 6, z, 7, 4, 5, 2, 'x'); m.cyl(7, cx + 2, z, 7, 4, 5, 2, 'x'); }
  m.box(cx - 2, P.c + P.b + W.th + 1, P.lt.bcn[0][1] - 1, 4, 1, 3, 8);   // the red beacon on the back of the wing
};
const TAU0 = Math.PI * 2;
item('plane_prop', { name: 'Турбовинтовой самолёт', en: 'Turboprop', cat: 'town', emoji: '🛩️', size: [AIRC.prop.W, AIRC.prop.H, AIRC.prop.D], grip: [0, 1].map(n => { const P = AIRC.prop, x = P.W / 2 + (n ? -9 : 9); return { n, g: [[x - 3.5, P.floor + 18, P.pilots + 8.5], [x + 3.5, P.floor + 18, P.pilots + 8.5]] }; }), slots: AIR_SLOTS }, m => airliner(m, AIRC.prop));
item('plane_sea', { name: 'Гидросамолёт', en: 'Seaplane', cat: 'town', emoji: '🛩️', size: [AIRC.sea.W, AIRC.sea.H, AIRC.sea.D], grip: [0, 1].map(n => { const P = AIRC.sea, x = P.W / 2 + (n ? -9 : 9); return { n, g: [[x - 3.5, P.floor + 18, P.pilots + 8.5], [x + 3.5, P.floor + 18, P.pilots + 8.5]] }; }), slots: AIR_SLOTS }, m => airliner(m, AIRC.sea));
