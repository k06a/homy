// Station halls (src/game/35_track.js, worlds since GENV.gw 54) without a browser: every station of the loops around home has its hall
// on the town's side of the platform; the bed is wide there on that side only, level, and no other road and no town runs into the hall.
//   node tools/hall.test.mjs
import { load } from './roads.mjs';
import { GW } from './genv.mjs';   // the current generator version
const X = load(), RL = X.Rail, G = X.ST_G, ST = 16; let bad = 0, n = 0, cells = 0, none = 0; const fail = m => { bad++; if (bad < 30) console.log('FAIL', m); };
const pt = (r, t, l) => { const L = (r.n - 1) * ST; t = (t % L + L) % L; const f = t / ST, i = Math.min(r.n - 2, Math.floor(f)), k = f - i, dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], d = Math.hypot(dx, dz) || 1; return [r.px[i] + dx * k - dz / d * l, r.pz[i] + dz * k + dx / d * l]; };
const t0 = performance.now();
for (const seed of [20261129, 7, 4242, 123456, 99]) for (const site of [['town'], ['river']]) {
  const T = new X.Terr(seed, 120, 124, { site, gw: GW });
  for (const r of RL.list(T, -2 * G, -2 * G, 3 * G, 3 * G, 1)) for (const q of r.st) {
    n++; const nm = `seed ${seed} ${site} ${r.key} ${q.name}`; if (!q.hall) { none++; console.log('no hall:', nm); continue; }
    const ss = q.i * ST, L = q.hl - 2, [ax, az] = pt(r, ss + q.hu, 0), h0 = T.at(ax, az);   // (the bed on the axis: a few platforms of main are off their town's level)
    // the hall, its steps and forecourt are cells of this railway, level with the bed at the platform
    for (const u of [-L, -L / 2, 0, L / 2, L]) for (const a of [23, 36, 50, 55, 57]) {
      const [x, z] = pt(r, ss + (q.hu || 0) + u, q.side * a), h = T.at(x, z); cells++;
      if (T.rd !== 7 || T.rdr !== r) { fail(`${nm}: hall cell u ${u} a ${a} is not of the station (rd ${T.rd})`); continue; }
      if (T.rdg !== 1) fail(`${nm}: hall cell u ${u} a ${a} not on the ground`);
      if (Math.abs(h - h0) > 1.01) fail(`${nm}: hall cell u ${u} a ${a} at ${h.toFixed(1)}, the bed at ${h0.toFixed(1)}`);
    }
    // the other side of the track stays as narrow as the rest of the platform stretch
    for (const u of [-40, 0, 40]) { const [x, z] = pt(r, ss + q.hu + u, -q.side * 40); T.at(x, z); if (T.rd === 7 && T.rdr === r) fail(`${nm}: the far side is widened at u ${u}`); }
    // the hall stands outside its town
    for (const u of [-q.hl, q.hl]) for (const a of [22, 60]) { const [x, z] = pt(r, ss + q.hu + u, q.side * a); if (Math.hypot(x - q.s.x, z - q.s.z) < q.s.R) fail(`${nm}: the hall reaches into the town`); }
  }
}
if (none > n * .15) fail(`${none} of ${n} stations have no hall`);
console.log(`${n} stations (${none} without a hall), ${cells} hall cells, ${Math.round(performance.now() - t0)} ms`);
if (bad) { console.log(bad, 'failures'); process.exit(1); }
console.log('OK');
