// A lane goes round the island of a roundabout, never over it (Town.rdPath by Navi.isle), without a browser:
//   node tools/islandlane.test.mjs
// @parts SEEDS=4242,777,20261139
//   (env SEEDS, R: cells round the home, WHY=1 every lane)
// The points of a lane inside the ring used to be pushed out to it one by one. The two next to the middle landed on its far sides, and the
// chord between them ran over the island: 212 of 226 lanes of one world (seed 4242), up to 58 cells deep. Where the ring road is a bridge the
// island hid pits of three cells, a van put a wheel into one and held a whole street (the ten minute ride of the taxi, tools/taxi.ride.mjs).
//  1. drawn roads through one island, every class, straight, bent and off its middle, and through two that run into each other, both ways,
//     every lane;
//  2. the roads of whole worlds.
// Of each: the middle of the lane is never nearer to the middle of the island than half a car (ri + 6), it stays on asphalt (its road
// or the ring), it passes the island on the right-hand side, and it has no corner a car cannot follow.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './roads.mjs';
import { GW } from './genv.mjs';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game'), read = f => fs.readFileSync(path.join(dir, f), 'utf8');
const X = load('var Walk = { w: null }, Town = { loaded: () => false }, Vcls = { lim: {} };\n' + read('74_town_spawn.js') + '\n;globalThis.XT = { Town, Navi, Xing, RD_CLS };');
const { Town, Navi, Xing, RD_CLS } = X.XT, TAU = 2 * Math.PI, WHY = process.env.WHY, RAD = +(process.env.R || 5000);
let n = 0, bad = 0, near = 1e9, tight = 1e9; const say = s => { if (bad++ < 25) console.log('FAIL ' + s); };
const RING = 8 + 12;   // from the island to the outer edge of the ring (Xing: rr = ri + 8, a ramp's half width)
function look(name, r, I) {
  const C = RD_CLS[r.cls];
  for (const d of [0, 1]) for (let l = 0; l < Math.max(1, C.ln); l++) {
    const P = Town.rdPath(r, d, l);
    for (const s of I) {
      let m = 1e9, at = -1, off = 0, k = 1e9, side = 0;
      for (let i = 0; i < P.n; i++) {
        const q = Math.hypot(P.x[i] - s.x, P.z[i] - s.z); if (q < m) { m = q; at = i; } if (q > s.ri + 160 || i < 12 || i > P.n - 13) continue;
        if (q > s.ri + RING + 1 && !I.some(o => Math.hypot(P.x[i] - o.x, P.z[i] - o.z) < o.ri + RING + 1)) { let e = 1e9; for (let j = 0; j + 1 < r.n; j++) { const ax = r.px[j], az = r.pz[j], dx = r.px[j + 1] - ax, dz = r.pz[j + 1] - az, t = Math.max(0, Math.min(1, ((P.x[i] - ax) * dx + (P.z[i] - az) * dz) / (dx * dx + dz * dz || 1))); e = Math.min(e, Math.hypot(ax + dx * t - P.x[i], az + dz * t - P.z[i])); } off = Math.max(off, e - C.w); }
        if (i < 80 || i > P.n - 81) continue;   // (a road that ends at the ring has no room for a bend there)
        const a = Math.atan2(P.z[i] - P.z[i - 10], P.x[i] - P.x[i - 10]), b = Math.atan2(P.z[i + 10] - P.z[i], P.x[i + 10] - P.x[i]); let t = Math.abs(b - a); if (t > Math.PI) t = 2 * Math.PI - t; k = Math.min(k, 10 / Math.max(t, 1e-3));
      }
      if (m > s.ri + 60 || at < 12 || at > P.n - 13) continue; n++;   // (the road ends at the island: the way on is another path)
      side = (P.x[at + 5] - P.x[at - 5]) * (s.z - P.z[at]) - (P.z[at + 5] - P.z[at - 5]) * (s.x - P.x[at]); near = Math.min(near, m - s.ri); tight = Math.min(tight, k);
      const w = `${name} ${r.key} class ${r.cls} way ${d} lane ${l} at ${Math.round(s.x)},${Math.round(s.z)}: ${(m - s.ri).toFixed(1)} from the island, ${off.toFixed(1)} off the asphalt, radius ${k.toFixed(0)}`;
      if (WHY) console.log('  ' + w);
      if (m < s.ri + 6) say(w + ' (over the island)'); if (m < s.ri + 16 && side > 0) say(w + ' (on the left of it)'); if (off > 3) say(w + ' (off the road)'); if (k < 20) say(w + ' (a corner)');
    }
  }
}
// ---- 1 ----
{ const isls = Xing.isls; Xing.isls = (T, N, r) => r.I;
  for (const cls of [1, 2, 3, 4]) for (const by of [0, 7, -15]) for (const bent of [0, 1]) for (const turn of [0, .7, 2.4, 4]) {
    const ri = RD_CLS[cls].w + 10, px = [], pz = []; for (let i = -40; i <= 40; i++) { const u = i * 16 + 5, v = by + (bent ? u * u / 2600 : 0); px.push(900 + u * Math.cos(turn) - v * Math.sin(turn)); pz.push(-400 + u * Math.sin(turn) + v * Math.cos(turn)); }
    const I = [{ x: 900, z: -400, ri: Math.max(34, ri), rr: Math.max(34, ri) + 8 }]; Town.w = { T: { _rn: {} } }; look(`drawn by ${by} bent ${bent} turn ${turn}`, { key: 'd', cls, w: RD_CLS[cls].w, px, pz, n: px.length, I }, I);
  }
  // two islands that run into each other are one: round the outside of both, never back over the first (seed 20261140 at 619,-1630)
  for (const cls of [2, 3]) for (const [ax, az] of [[22, 0], [0, 22], [16, -15], [60, 10]]) for (const flip of [0, 1]) {
    const px = [], pz = []; for (let i = -40; i <= 40; i++) { px.push(900 + ax / 2 + i * 16 + 5); pz.push(-400 + az / 2); }
    const I = [{ x: 900, z: -400, ri: 78, rr: 86 }, { x: 900 + ax, z: -400 + az, ri: 78, rr: 86 }]; if (flip) I.reverse(); I.push({ ...I[0] }); Town.w = { T: { _rn: {} } }; look(`two islands ${ax},${az} apart`, { key: 'd', cls, w: RD_CLS[cls].w, px, pz, n: px.length, I }, I);
  }
  // and a way of the navigator (its points carry the lane), with the islands as the roads of the way name them, one of them twice
  for (const ln of [0, 5]) for (const [ax, az] of [[-3, 22], [22, 0], [60, 10]]) for (let k = 0; k < 36; k++) for (const I of [[0, 1], [1, 0], [0, 1, 0], [1, 0, 1]]) {
    const D = [{ x: 0, z: 0, ri: 78, rr: 86 }, { x: ax, z: az, ri: 78, rr: 86 }], u = Math.cos(k * TAU / 36), v = Math.sin(k * TAU / 36), seg = []; for (let i = -40; i <= 40; i++) seg.push([ax / 2 + u * i * 8, az / 2 + v * i * 8, ln]);
    const W = Navi.isle(I.map(i => D[i]), seg); let m = 1e9, back = 0; n++;
    W.forEach((p, i) => { for (const d of D) m = Math.min(m, Math.hypot(p[0] - d.x, p[1] - d.z) - d.ri); if (i) { const q = W[i - 1], cr = (q[0] - ax / 2) * (p[1] - az / 2) - (q[1] - az / 2) * (p[0] - ax / 2); if (cr > 1) back++; } });
    if (m < 6) say(`a way at ${k * 10} degrees, islands ${I} ${ax},${az} apart: ${m.toFixed(1)} from an island`); if (back) say(`a way at ${k * 10} degrees, islands ${I} ${ax},${az} apart: goes back in ${back} places`);
  }
  Xing.isls = isls; }
console.log(`drawn: ${n} lanes past an island, nearest ${near.toFixed(1)}, tightest bend ${tight.toFixed(0)}`); if (!n) say('no drawn lane was looked at');
// ---- 2 ----
for (const seed of (process.env.SEEDS || '4242,777,20261139').split(',').map(Number)) {
  const T = new X.Terr(seed, 120, 124, { site: ['town'], gw: GW }), n0 = n; Town.w = { T }; near = tight = 1e9;
  for (const r of X.Roads.list(T, -RAD, -RAD, RAD, RAD, 1)) { const I = r.cls && r.cls < 5 ? Xing.isls(T, T._rn || X.Roads.init(T), r) : []; if (I.length) look('seed ' + seed, r, I); }
  console.log(`seed ${seed}: ${n - n0} lanes past an island, nearest ${near.toFixed(1)}, tightest bend ${tight.toFixed(0)}`);
}
console.log(bad ? `FAIL ${bad}` : `ok   ${n} lanes go round their islands`); process.exit(bad ? 1 : 0);
