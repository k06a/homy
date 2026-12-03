// build 517: where no road goes, a car's way leaves the roads for as little as the land allows (src/game/73_navi.js Navi.gap, Navi.off).
// World 20261140 (a house by a river). Two points in the open country, each farther from any road than from the other: the way of a car
// between them was one straight line, through water, up cliffs and through trees. Now it is found over the land with the limits of the
// car's class: round the water it cannot ford and the slopes it cannot climb. The big map shows the way of the navigator at the wheel,
// the same search the taxi, the police, the fire engine and the works truck ask (Navi.way).
import { game } from './lib.mjs';
const HOME = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: 'river', biome: 'meadow', town: 2, pets: 1 };
// FIND: of the pairs of dry points on rings around the home, far from the roads and 300 to 700 cells apart, the first whose way is found
// and is at least a quarter longer than the straight line, with cells on that line a car cannot take (shut: water, trees, rocks, a slope over its limit); kept in window._m. The world of the game is
// searched, not assumed: the land changes with every generator version.
const FIND = `(()=>{ const { Navi, Walk, Roads } = G, w = Walk.w, T = w.T, p = Walk.p; Navi.car = () => true; const Q = []; let n = 0;
  const dry = (x, z) => G.Taxi.dry(T, x, z);
  for (let r = 700; r <= 2600; r += 380) for (let k = 0; k < 20; k++) { const x = Math.round(p.x + Math.cos(k * .314 + r) * r), z = Math.round(p.z + Math.sin(k * .314 + r) * r); if (!dry(x, z)) continue; const s = Roads.snap(T, x, z, 900, false); if (s && s.d < 350) continue; Q.push([x, z]); }
  for (let i = 0; i < Q.length && !window._m; i++) for (let j = 0; j < Q.length && !window._m; j++) { const a = Q[i], b = Q[j], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (i === j || d < 300 || d > 700 || n > 40) continue; n++;
    const J = Navi.start(w, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, true); let c = 0; while (!Navi.step(w, J, 50) && c++ < 1e5);
    if (!(J.out.gaps === 1 && !J.out.miss && J.out.len > d * 1.25)) continue;
    const S = Navi.offStart(w, a, b, false, null, G.Vcls.lim('sedan')); let shut = 0; if (!S) continue;
    for (let t = 0; t <= d; t += S.G) { const k = Math.round((a[1] + (b[1] - a[1]) * t / d - S.z0) / S.G) * S.nx + Math.round((a[0] + (b[0] - a[0]) * t / d - S.x0) / S.G); if (!Navi.offOpen(S, k) || Navi.offTilt(S, k) > S.lim.g) shut++; }
    if (shut) window._m = { a, b, d: Math.round(d), len: Math.round(J.out.len), shut }; }
  return JSON.stringify(window._m || 'none of ' + n + ' pairs, ' + Q.length + ' points') })()`.replace(/\n/g, ' ');
// the player at the first point, the mark at the second, the big map over the two
const WAY = `(()=>{ const { Navi, BigMap: B, Walk } = G, w = Walk.w, p = Walk.p, M = window._m; if (!M) return 0; p.x = M.a[0]; p.z = M.a[1]; p.y = w.T.at(p.x, p.z) + 3; p.vy = 0; if (!B.on) B.open(); Navi.add(w, M.b[0], M.b[1]); return 1 })()`;
const FOUND = `until:(()=>{ const { Navi, Walk } = G; Navi.tick(Walk.w, Walk.p); return !!Navi.rt && Navi.rt.pts.length > 2 && !Navi.job })()`;
const MAP = k => `(()=>{ const B = G.BigMap, M = window._m, R = G.Navi.rt; B.follow = false; B.cx = (M.a[0] + M.b[0]) / 2; B.cz = (M.a[1] + M.b[1]) / 2; const z = M.d * ${k} * B.k / Math.max(1, B.vw); B.zt = z; B.setZ(z); B.moved = true;
  return 'straight ' + M.d + ', the way ' + Math.round(R.len) + ' cells, ' + (R.gaps || 0) + ' stretches off the roads, ' + (R.miss || 0) + ' not reached, z ' + z.toFixed(2) })()`.replace(/\n/g, ' ');
export default {
  start: [...game(HOME, 20261140), '(()=>{ G.Walk.night = false; G.Walk.dayT = 400; return 1 })()', 'wait:3000'],
  shots: [
    { name: 'way-over-land', note: 1, title: 'The way of a car between two points in the open country, far from any road: round the steep ground and the stream, along the streets it meets, where before it was one straight line', steps: [FIND, WAY, 'wait:4000', FOUND, MAP(2.2), 'wait:25000'] },
    { name: 'way-over-land-wide', note: 1, title: 'The same way from farther up, with the land around it', steps: [MAP(4.5), 'wait:25000'] },
  ],
};
