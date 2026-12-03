// a charge on a beach: the water goes out with the ground, flies as spray, the sea runs back into the crater;
// a crater seen from 400 cells away where the land is drawn as far tiles (a low quality, as on a phone): the far view shows the edit
import { game, TOWN } from './lib.mjs';
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
window.settle = () => { G.Crash.settle(); return 1; }; 1`.replace(/\n/g, ' ');
const steps = s => { const o = []; for (let i = 0; i < s; i++) o.push('run(1)', 'wait:250'); return o; };   // the gravity kernel answers between the steps
const SEA = { ...TOWN, site: ['sea'], town: 0, pets: 0, fence: 0 };
// a beach: ground at most two cells above the sea three cells away (as tools/boomwater.test.mjs finds it); water all the way out, so it
// is the sea and not the pool of the garden
const LIBW = `window.water = id => !!id && G.Walk.w.pm[id] === G.MAT.water;
window.ytop = (x, z) => { const w = G.Walk.w; for (let y = 300; y > 0; y--) { const id = w.get(x, y, z); if (id) return [y, id]; } return [0, 0]; };
window.beach = () => { const p = G.Walk.p, px = Math.floor(p.x), pz = Math.floor(p.z); for (let r = 4; r < 200; r += 2) for (let a = 0; a < 64; a++) { const x = px + Math.round(Math.cos(a / 64 * 6.283) * r), z = pz + Math.round(Math.sin(a / 64 * 6.283) * r), t = ytop(x, z); if (!t[1] || water(t[1])) continue; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = ytop(x + dx * 3, z + dz * 3); if (water(u[1]) && t[0] - u[0] >= 0 && t[0] - u[0] <= 2 && [8, 16, 30, 50, 70].every(d => water(ytop(x + dx * d, z + dz * d)[1]))) return [x, t[0], z, dx, dz]; } } return null; };
window.from = (side, back, up, pitch) => { const [x, y, z, dx, dz] = S, cx = x - dx * back + dz * side, cz = z - dz * back - dx * side; return look(cx, y + up, cz, Math.atan2(x + dx * 3 - cx, z + dz * 3 - cz), pitch); }; 1`.replace(/\n/g, ' ');
export default {
  scenes: [
    { id: 'sea',
      start: [...game(SEA, 3), LIB, LIBW, '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; window.S = beach(); return S })()', 'wait:6000'],
      shots: [
        { name: 'water-before', note: 0, title: 'A charge of power 8 on a beach, the sea three cells away', steps: ['(()=>{ G.Crash.hold = 1; G.Boom.add(S[0], S[1] + 1, S[2], 8, 1.2, true); return from(26, 14, 16, -.5) })()', 'wait:5000'] },
        { name: 'water-spray', note: 0, title: 'The blast throws the water like everything else: the water within its reach has gone out with the sand, spray flies with the rubble, the crater is dry for a moment', steps: ['(()=>{ G.Crash.hold = 0; for (let i = 0; i < 900 && !G.Crash.list.some(q => water(q.id)); i++) run(1 / 60); return run(.3) })()', 'wait:5000'] },
        { name: 'water-back', note: 0, title: 'The sea has run back into the crater and stands at its level; the spray that came down on the sand lies in puddles', steps: [...steps(10), 'settle()', ...steps(4), '(()=>{ for (let i = 0; i < 150 && G.Flood.busy(); i++) run(1); return G.Flood.busy() })()', '(()=>{ return from(22, 12, 20, -.62) })()', 'wait:6000'] },   // (the sea fills a crater of this size in about a minute)
      ] },
    { id: 'far',
      start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, '(()=>{ G.Quality.lock = 1; G.Fp.on = false; G.Law.harm = () => false; window.Y0 = gy(8, 8); return look(408, Y0 + 210, 8, -Math.PI / 2, -.48) })()', ...steps(6), 'wait:6000'],
      shots: [
        { name: 'far-before', note: 1, title: 'The home, its garden and trees from 400 cells away, where the land is drawn as far tiles', steps: ['(()=>{ return look(408, Y0 + 210, 8, -Math.PI / 2, -.48) })()', 'wait:6000'] },
        // (a software renderer draws a frame in a second or two, and a far tile over an edit is built one a frame: the frames of the far
        // view are given here as a phone draws them, 60 a second, as tools/faredit.test.mjs does)
        { name: 'far-after', note: 1, title: 'A power-12 blast there (reach 60 cells), seen from the same place seven seconds later: the far tiles show the crater and what is left of the house, not the old garden and its trees, while rubble is still coming to rest and the builders have not come yet', steps: ['(()=>{ G.Boom.add(8, Y0, 8, 12, .3, true); for (let i = 0; i < 6000 && (G.Boom.list.length || G.Boom.jobs.length); i++) run(1 / 60); return [G.Boom.list.length, G.Boom.jobs.length, G.Hist.list.length] })()', ...steps(3), 'wait:4500', '(()=>{ const w = G.Walk.w; let n = 0; for (let i = 0; i < 420; i++) if (w.modPump()) n++; return [n, w.modQ ? w.modQ.size : 0] })()', '(()=>{ return look(408, Y0 + 210, 8, -Math.PI / 2, -.48) })()', 'wait:8000'] },
      ] },
  ],
};
