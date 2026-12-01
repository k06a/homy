// v265: sitting on any ledge by its voxel shape: roof edges with the legs hanging, stumps, logs, hummocks, kerbs, low walls
import { game, TOWN, LOAD } from './lib.mjs';
// seat(kinds, how, n, far): the n-th nearest real place of the world whose top is one of the materials in kinds, found by the same
// rules as tools/sit.test.mjs: 'edge' — stand on it and look out over a drop of 6 cells or more; 'beside' — a ledge 1 to 5 cells
// high, stand on the ground beside it and look at it. far: at least that many cells from the house. Then sit down on it.
// face(a, pitch): third person, the camera in front of the sitter turned by a; fp(pitch): first person.
const SEAT = `window.seat = (kinds, how, n, far, minH, iso, cam) => { const W = G.Walk, w = W.w, s = w.meta.spawn, S = G.Sit, out = [];
  const free = (X, Y, Z, k) => { for (let j = 0; j < k; j++) if (w.solid(X, Y + j, Z)) return false; return true; };
  const open = (X, Y, Z, ex, ez) => { for (let k = 1; k <= cam; k++) for (let l = -5; l <= 5; l++) if (!free(X + ex * k + ez * l, Y + 1, Z + ez * k - ex * l, 9)) return false; return true; };   /* room for the camera in front */
  for (let r = far || 0; r < (far || 0) + 140 && out.length <= n; r++) for (let dz = -r; dz <= r && out.length <= n; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const X = Math.floor(s.x) + dx, Z = Math.floor(s.z) + dz; if (!G.Town.loaded(X, Z)) continue;
    let Y = Math.floor(s.y) + 50, id = 0; for (; Y > 0; Y--) { id = w.get(X, Y, Z); if (id) break; } if (!id || w.transp[id] === 2 || !kinds.includes(w.pm[id]) || !free(X, Y + 1, Z, 5)) continue;
    if (iso) { let k = 0; for (const [ex, ez] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) if (!w.solid(X + ex, Y, Z + ez) && !w.solid(X + ex, Y - 1, Z + ez)) k++; if (k < iso) continue; }
    for (const [ex, ez] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      if (!free(X + ex, Y, Z + ez, 3) || !open(X, Y, Z, ex, ez)) continue; let d = 1; while (d < 12 && !w.solid(X + ex, Y - d, Z + ez)) d++;
      const yaw = Math.atan2(-ex, -ez);
      if (how === 'beside' && d <= 5 && d >= (minH || 1)) { const gy = Y - d + 1, x = X + .5 + ex * 1.6, z = Z + .5 + ez * 1.6; if (!W.hitTest(x, gy, z)) { out.push([x, gy, z, yaw, -Math.atan2(gy + 8 - Y - 1, 1.6), X, Y, Z]); break; } }
      if (how === 'edge' && d >= 6) { const x = X + .5 - ex * .9, z = Z + .5 - ez * .9; if (!W.hitTest(x, Y + 1, z)) { out.push([x, Y + 1, z, yaw + Math.PI, -.25, X, Y, Z]); break; } }
    }
  }
  if (!out.length && cam > 6) return seat(kinds, how, n, far, minH, iso, cam - 4);
  const p = W.p; let tries = 0;
  for (const q of out.slice(n || 0).concat(out.slice(0, n || 0))) {
    S.end(); if (W.tp) W.act('tp'); p.fly = false; [p.x, p.y, p.z, p.yaw, p.pitch] = q; p.vy = 0; W.eyeY = p.y + 8; tries++;
    const v = S.find(p); if (v && v.k === 'v' && Math.abs(v.X - q[5]) + Math.abs(v.Z - q[7]) <= 1) { S.sit(v); for (let i = 0; i < 30; i++) S.tick(.05, p); /* the half a second of sitting down, at once */ return 'ok ' + [v.X, v.Y, v.Z, v.drop, v.legs, w.pm[w.get(v.X, v.Y, v.Z)]] + ' after ' + tries + ', open ' + cam; }
  }
  return 'none of ' + out.length; };
window.face = (a, pt) => { const p = G.Walk.p, O = G.Sit.pose(G.Sit.on, {}); p.yaw = O.yaw + Math.PI + (a || 0); p.pitch = pt == null ? -.25 : pt; if (!G.Walk.tp) G.Walk.act('tp'); G.Walk.tpZ = .75; return 1; };
window.fp = pt => { const p = G.Walk.p, O = G.Sit.pose(G.Sit.on, {}); if (G.Walk.tp) G.Walk.act('tp'); p.yaw = O.yaw; p.pitch = pt; return 1; }; 1`.replace(/\n/g, ' ');
const M = 'G.MAT';
const START = (P, seed) => [...game(P, seed), SEAT, 'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); 1', LOAD, 'wait:8000'];
const sit = (kinds, how, n, far, minH, iso) => [`seat([${kinds.map(k => M + '.' + k).join(',')}], '${how}', ${n || 0}, ${far || 0}, ${minH || 1}, ${iso || 0}, 22)`, 'wait:4000', LOAD];
export default {
  scenes: [
    { id: 'town', start: START(TOWN, 20261129), shots: [
      { name: 'roof-edge', title: 'On the edge of a roof: walk up to it and sit down, the legs hang over the street', steps: [...sit(['roof'], 'edge'), `face(.5, -.15)`, 'wait:25000'] },
      { name: 'roof-edge-first-person', title: 'The same in first person: the own legs dangle over the drop', steps: [`fp(-.8)`, 'wait:25000'] },
      { name: 'kerb-or-wall', title: 'A wall top high over the street: any ledge is a seat by its shape alone, whatever it is made of', steps: [...sit(['concrete', 'brick', 'stone'], 'beside', 0, 10, 2), `face(.6, -.2)`, 'wait:25000'] },
    ] },
    { id: 'forest', start: START({ ...TOWN, site: ['forest'], biome: 'any', town: 0 }, 20261133), shots: [
      { name: 'stump-or-log', title: 'In the forest: a stump is a seat when you look at it', steps: [...sit(['wood'], 'beside', 0, 90, 2, 3), `face(.5, -.2)`, 'wait:25000'] },
      { name: 'hummock', title: 'A hummock: the legs hang from a step of the ground', steps: [...sit(['grass', 'dirt', 'sand'], 'beside', 0, 90, 2), `face(-.5, -.2)`, 'wait:25000'] },
    ] },
  ],
};
