// A train fits everywhere its track leads: node tools/railfit.test.mjs            (no build, no browser: the game in a Node vm)
// @parts FITW=0,1,2
// The rule of worlds since RL_FIT_GW (src/game/35_track.js). The coaches of the game grew to their true size, the room over the tracks did
// not: a roof passes 22.5 cells over the bed, a tunnel was bored 21 high and a bridge hung 19 to 24 over the rails, so a train ran through
// the crown of every tunnel and through the slabs of most bridges, and on a curve, where a long rigid coach cuts the corner, through the
// walls, the trusses and the platforms. No test saw it: each asked the numbers of the ways, none asked the train. This one drives it.
//   1. the numbers: the clear height over the bed holds the tallest vehicle of build/items/96_train.mjs with what its middle rises over a dip;
//   2. the made land: the silhouette of the vehicles (their real voxels, seen from the front) is swept as rigid chords over every track of a
//      world and every way through its yards; from 3 cells over the rails up not one block may stand in it (a cover of snow may: the
//      plough moves it). Tunnels, bridges over and under the track, curves and platforms must all have been met, or nothing was tried;
//   3. the same for the passengers: the edge of a platform is never inside the swing of a coach, and never takes the whole platform.
// Knobs: WORLDS='4242:river,mount;99:river' other worlds, GW=<n> another world version (before RL_FIT_GW it is red by the ten thousand),
// STEP=<cells> between two places of a vehicle (3).
import { game } from './gen/load.mjs';
import { world, forget } from './critics/lib.mjs';
import { itemDef, Model } from '../build/dsl.mjs';
await import('../build/items/96_train.mjs');
const E = process.env, W = await game(), { Rail, RL_U, RL_BG, RL_CLR, RL_W, RL_PW, RD_STEP: S, RD_CLS } = W, STEP = +(E.STEP || 3), R = 5000;
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); };

// the silhouette from the front: per column of voxels across, the lowest and the highest of any vehicle, in cells over the rails
const SIL = []; let H = 0;
for (const id of ['train_car', 'train_loco']) { const d = itemDef(id), m = new Model(id, d.meta); d.fn(m); const [w, h, D] = m.S; H = Math.max(H, h);
  for (const p of m.parts) if (p.g) for (let y = 0; y < h; y++) for (let z = 0; z < D; z++) for (let x = 0; x < w; x++) if (p.g[(y * D + z) * w + x]) { const q = SIL[x] || (SIL[x] = [1e9, 0, w]); q[0] = Math.min(q[0], y); q[1] = Math.max(q[1], y + 1); } }
const PROF = []; SIL.forEach((q, x) => PROF.push([(x + .5 - q[2] / 2) / 4, Math.max(3, q[0] / 4), q[1] / 4]));

// 1. (a dip of the line is no sharper than from the grade down to the grade up: the middle of the coach rises over it by half the wheelbase of the bogies times the grade)
{ const roof = 1 + Math.max(...PROF.map(p => p[2])), rise = RL_U * RL_BG * RD_CLS[7].sl; if (roof + rise > RL_CLR) fail(`a roof ${roof} cells over the bed, ${rise.toFixed(1)} more over a dip: more than the ${RL_CLR} clear cells of a track`); else console.log(`  the roof passes ${roof} cells over the bed, ${rise.toFixed(1)} more over a dip, of ${RL_CLR} clear`); }

// 2.
const pt = (r, t, l) => { const L = (r.n - 1) * S; t = r.ln ? Math.max(0, Math.min(L - .001, t)) : (t % L + L) % L; const i = Math.min(r.n - 2, Math.floor(t / S)), k = t / S - i, dx = r.px[i + 1] - r.px[i], dz = r.pz[i + 1] - r.pz[i], n = Math.hypot(dx, dz) || 1; return [r.px[i] + dx * k - dz / n * l, r.pz[i] + dz * k + dx / n * l, r.hy[i] + (r.hy[i + 1] - r.hy[i]) * k]; };
const ALL = ['4242:river,mount', '20261129:town,mount', '99:river'], list = E.WORLDS ? E.WORLDS.split(';') : E.FITW ? [ALL[+E.FITW]] : ALL;
for (const w of list) {
  const [sd, si] = w.split(':'), K = world(W, +sd, { spec: Object.assign({ site: si.split(',') }, E.GW ? { gw: +E.GW } : {}) }), { T, L } = K; T.q = 0; T.at(0, 0);
  const tr = Rail.list(T, -R, -R, R, R, 1), met = { tunnel: 0, deck: 0, under: 0, curve: 0, platform: 0 }, by = new Map(); let cols = 0, hits = 0;
  for (const r of tr) { const Lr = (r.n - 1) * S, C = new Map(), end = RL_U / 2 + 14;   // (a line ends at its buffers: no train comes nearer to them)
    for (let i = 0; i < r.n - 1; i++) { if (r.rtun[i]) met.tunnel++; if (r.br[i]) met.deck++; if (r.sx && r.sx[i] > 4) met.curve++; if (Rail.station(r, i * S)) { met.platform++;
      const e = Rail.edge(r, i * S); if (r.sx && e < Math.min(RL_PW[1] - 4, RL_W + r.sx[i]) - .01) fail(`${w}: the platform of ${r.key} at point ${i} begins ${e.toFixed(1)} cells off its track, inside the swing of a coach (${(RL_W + r.sx[i]).toFixed(1)})`); } }
    const ways = r.ln ? (r.tk === 2 ? ['P', 'Q', 'X'] : ['P', 'Q']).flatMap(y => [{ d: 1, y: [y, y] }, { d: -1, y: [y, y] }]) : [null];
    for (const q of ways) for (let sc = r.ln ? end : 0; sc < (r.ln ? Lr - end : Lr); sc += STEP) {
      const s0 = sc - RL_U * RL_BG, s1 = sc + RL_U * RL_BG, a = pt(r, s0, q ? Rail.lane(r, q, s0) : 0), b = pt(r, s1, q ? Rail.lane(r, q, s1) : 0), dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz) || 1, sl = (b[2] - a[2]) / d, ux = dx / d, uz = dz / d, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, my = (a[2] + b[2]) / 2 + 1 - .5 * Math.min(1, Math.abs(sl) * 20);   // (the bed of a slope lies half a cell lower: it is rounded down)
      for (const o of [-RL_U / 2 + .5, -RL_U / 4, 0, RL_U / 4, RL_U / 2 - .5]) for (const [l, lo, hi] of PROF) { const x = Math.floor(mx + ux * o - uz * l), z = Math.floor(mz + uz * o + ux * l), y = my + sl * o, k = x * 262144 + z, c = C.get(k); if (!c) C.set(k, [x, z, y + lo, y + hi, sc]); else { if (y + lo < c[2]) c[2] = y + lo; if (y + hi > c[3]) c[3] = y + hi; } } }
    cols += C.size; let n = 0;
    for (const [x, z, lo, hi, sc] of C.values()) { if ((++n & 16383) === 0) forget(K); if ((n & 255) === 0) { T.q = 0; T.at(x, z); if (T.dk && T.dk.some(e => e.r !== r && e.y > hi)) met.under++; }
      for (let y = Math.floor(lo + .5); y < hi - .02; y++) { const b = L.get(x, y, z); if (!b || L.pal[b][1].startsWith('#f2f5f9')) continue; hits++;
        const i = Math.floor(sc / S), k = `${r.rtun[i] ? 'tunnel' : r.br[i] ? 'bridge' : 'open'}, ${L.pal[b][1]}`, e = by.get(k); if (e) e[0]++; else by.set(k, [1, `${x},${y},${z} of ${r.key}, ${(y - pt(r, sc, 0)[2]).toFixed(0)} over the bed`]); } } }
  if (hits) fail(`${w}: ${hits} blocks stand in the way of the trains: ` + [...by].sort((a, b) => b[1][0] - a[1][0]).slice(0, 6).map(([k, v]) => `${v[0]} (${k}: ${v[1]})`).join('; '));
  else console.log(`  ${w}: ${tr.length} tracks, ${cols} columns swept, clear; points in tunnels ${met.tunnel}, on bridges ${met.deck}, on tight curves ${met.curve}, at platforms ${met.platform}, columns under other bridges ${met.under} of every 256th`);
  for (const k of ['tunnel', 'deck', 'curve', 'platform']) if (!met[k] && !E.GW && !E.WORLDS) fail(`${w}: no ${k} was met: the rule is not tried`);
  forget(K);
}
console.log(bad ? `\n${bad} FAILED` : '\n✓ railfit'); process.exit(bad ? 1 : 0);
