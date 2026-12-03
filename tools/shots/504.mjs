// v500: the underground (gw 83, src/game/31_terrkarst.js): a deep cave system inside the mountain behind the home (seed 4, the "caves"
// relief option lets a system come within sight of the house: T.karst(0, 1)), a skylight in a lava tube of the home volcano.
// The camera is put from the system itself (its pit, chambers, stairs, stream and mouth), so the pictures follow the generator.
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['mount', 'town'], biome: 'meadow', town: 1, relief: ['cave', 'volcano'] };
// fn(T, c) → [x, y, z, tx, ty, tz]: the camera and what it looks at; c — the system
const CAM = (fn, day = true) => `(()=>{ const W=G.Walk,p=W.p,T=W.w.T,c=T.karst(0,1); W.night=${!day}; if(W.tp) W.act('tp'); if(!p.fly) W.act('fly'); const a=(${fn})(T,c); Object.assign(p,{x:a[0],y:a[1],z:a[2],vy:0,yaw:Math.atan2(a[3]-a[0],a[5]-a[2]),pitch:Math.atan2(a[4]-a[1],Math.hypot(a[3]-a[0],a[5]-a[2]))}); return 1 })()`;
const SETTLE = [LOAD, 'wait:20000', LOAD, 'wait:8000'];
const shot = (name, title, fn, note) => ({ name, title, note, steps: [CAM(fn), ...SETTLE] });
export default {
  scenes: [
    { id: 'karst', start: [...game(P, 4), 'G.Quality.lock = 5; 1'], shots: [
      shot('pit', 'The pit of a cave system: a shaft open to the sky on the high ground of the mountain', '(T, c) => [c.pit.x + 26, c.pit.top + 30, c.pit.z + 22, c.pit.x, c.pit.top - 6, c.pit.z]', 1),
      shot('lake', 'A chamber with an underground lake', '(T, c) => { const h = c.halls.filter(h => h.lake).sort((a, b) => b.r - a.r)[0]; return [h.x + h.r * .62, h.y + 7, h.z + h.r * .35, h.x - h.r * .3, h.y + 1, h.z - h.r * .2]; }', 1),
      shot('stairs', 'A stair of rock between two horizons of the system', '(T, c) => { const r = c.ramps[0], up = r[1] > r[4], lx = up ? r[3] : r[0], ly = Math.min(r[1], r[4]), lz = up ? r[5] : r[2], hx = up ? r[0] : r[3], hz = up ? r[2] : r[5]; return [lx + (lx - hx) * .12, ly + 3, lz + (lz - hz) * .12, hx, Math.max(r[1], r[4]), hz]; }', 1),
      shot('stream', 'The stream in the lowest gallery', '(T, c) => { let i = c.b.indexOf(.34); i += 3; const n = c.n, j = i + 7; return [n[i * 4], n[i * 4 + 1] + 1, n[i * 4 + 2], n[j * 4], n[j * 4 + 1] - 4, n[j * 4 + 2]]; }', 1),
      shot('pit-inside', 'At the foot of the pit: daylight comes down the shaft', '(T, c) => [c.pit.x + 1.5, c.pit.y + 4, c.pit.z + 1, c.pit.x - .5, c.pit.top, c.pit.z - .3]', 1),
    ] },
    { id: 'out', start: [...game(P, 4), 'G.Quality.lock = 5; 1'], shots: [
      shot('mouth', 'The way out: the lowest gallery opens on the hillside where its water once came out as a spring', '(T, c) => { const n = c.n, e = n.length - 4, b = e - 4 * 5, dx = n[e] - n[b], dz = n[e + 2] - n[b + 2], d = Math.hypot(dx, dz) || 1; return [n[e] + dx / d * 20 - dz / d * 9, c.ey + 24, n[e + 2] + dz / d * 20 + dx / d * 9, n[e] - dx / d * 6, c.ey, n[e + 2] - dz / d * 6]; }', 1),
      shot('skylight', 'A skylight in the roof of a lava tube: daylight falls into the tunnel', '(T, c) => { const k = T.caves(-1500, -1500, 1500, 1500, []).filter(k => k.sky).sort((a, b) => Math.hypot(a.sky[0], a.sky[1]) - Math.hypot(b.sky[0], b.sky[1]))[0], n = k.n; let i = 0; while (Math.hypot(n[i] - k.sky[0], n[i + 2] - k.sky[1]) > 1) i += 4; return [n[i] + 1.5, n[i + 1] - n[i + 3] * .55 + 4, n[i + 2] + 1, n[i], T.at(n[i], n[i + 2]), n[i + 2] - .4]; }', 2),
      shot('skylight-above', 'The same skylight from outside: a hole in the flank of the volcano', '(T, c) => { const k = T.caves(-1500, -1500, 1500, 1500, []).filter(k => k.sky).sort((a, b) => Math.hypot(a.sky[0], a.sky[1]) - Math.hypot(b.sky[0], b.sky[1]))[0], x = k.sky[0], z = k.sky[1], h = T.at(x, z); return [x - 40, h + 30, z - 46, x + 8, h + 12, z + 6]; }', 2),
    ] },
  ],
};
