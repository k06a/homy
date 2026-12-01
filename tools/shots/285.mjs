// flamethrower and water cannon: the jet of about two heights of a person, the light of the flame at night, a forest tree set on fire and put out
import { game, TOWN, LOAD } from './lib.mjs';
// run(s, k): s seconds of game time with the tool k held (none: nothing held). stand(x, z, yaw, pitch): the player on the ground there.
// freeze(): the jet stops where it is (for the picture). side(a): the third person camera swings by a around the standing body.
// tree(): the nearest forest tree with open ground on one side; the player stands 13 cells from it, facing it.
const LIB = `window.run = (s, k) => { const W = G.Walk; G.Jet.hold = 0; G.Crash.hold = 0; for (let i = 0; i < s * 60; i++) { if (k) G.Jet.press(k); W.update(1 / 60); } return G.Jet.list.length; };
window.tool = k => { G.Walk.setMode(k); return 1; };
window.freeze = () => { G.Jet.hold = 1; G.Crash.hold = 1; return G.Jet.list.length; };
window.stand = (x, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (p.fly) W.act('fly'); Object.assign(p, { x, z, y: Math.floor(W.w.T.at(x, z)), vy: 0, yaw, pitch }); run(.5); return p.y; };
window.tp = v => { const W = G.Walk; if (!!W.tp !== v) W.act('tp'); return 1; };
window.side = (a, pitch) => { const p = G.Walk.p; p.yaw += a; p.pitch = pitch; return 1; };
window.noon = () => { const W = G.Walk; W.setNight(false); W.dayT = 1080 * .45; return 1; }; window.night = v => { G.Walk.setNight(!!v); if (v) G.Walk.dayT += 150; return 1; };
window.tree = () => { const W = G.Walk, w = W.w, p = W.p, T = w.T; const gy = (x, z) => { let y = Math.floor(T.at(x, z)) + 8; while (y > 0 && !w.get(x, y - 1, z)) y--; return y; };
  const ts = T.smalls(p.x - 500, p.z - 500, p.x + 500, p.z + 500, []).filter(t => t.H > 12 && t.H < 30).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  for (const t of ts) for (let a = 0; a < 8; a++) { const dx = Math.round(Math.cos(a * .785) * 10) / 10, dz = Math.round(Math.sin(a * .785) * 10) / 10, X = Math.round(t.x + dx * 13), Z = Math.round(t.z + dz * 13), y0 = gy(X, Z); let ok = T.at(X, Z) > T.wl + 1;
    for (let i = 0; ok && i < 9; i++) { const x = Math.round(X - dx * i), z = Math.round(Z - dz * i), y = gy(x, z); if (Math.abs(y - y0) > 1) ok = false; for (let h = 0; ok && h < 9; h++) if (w.get(x, y + h, z)) ok = false; }
    if (ok) { window.TT = t; window.TP = [X + .5, Z + .5, Math.atan2(t.x - X, t.z - Z)]; return [t.x, t.z, X, Z]; } }
  return 'none'; };`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; return 1 })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, Q, 'wait:8000'],
  shots: [
    { name: 'flame-jet', title: 'The flamethrower: a white-hot rod at the nozzle swells into rolling tongues of fire about two heights of a person long, with smoke rising above', steps: ['stand(8.5, 22, Math.PI, -.06)', 'tool("flame")', 'wait:3000', 'run(1.4, "flame")', 'freeze()', 'wait:9000'] },
    { name: 'flame-night', title: 'At night the flame lights the fence, the lawn and the trees around it', steps: ['night(1)', 'run(1.4, "flame")', 'freeze()', 'wait:9000'] },
    { name: 'flame-side', title: 'From the side: the jet is about two heights of the player long', steps: ['tp(true)', 'wait:3000', 'run(1.6, "flame")', 'freeze()', 'side(1.25, -.2)', 'wait:12000'] },
    { name: 'water-side', title: 'The water cannon: a solid stream that breaks into drops, arcs down and splashes back off the ground', steps: ['noon()', 'side(-1.25, .03)', 'tool("water")', 'run(1.5)', 'wait:3000', 'run(1.6, "water")', 'freeze()', 'side(.7, -.3)', 'wait:12000'] },
    { name: 'water-jet', title: 'The water cannon in the hands, first person', steps: ['side(-.7, .03)', 'tp(false)', 'wait:8000', 'run(1.6, "water")', 'freeze()', 'wait:9000'] },
    { name: 'flame-tree', title: 'A forest tree the jet reaches catches fire', steps: ['run(1.5)', 'tree()', 'stand(TP[0], TP[1], TP[2], .06)', 'wait:15000', LOAD, 'stand(TP[0], TP[1], TP[2], .06)', '[G.Walk.p.x, G.Walk.p.y, G.Walk.p.z, Math.hypot(G.Walk.p.x - TT.x, G.Walk.p.z - TT.z)].map(Math.round)', 'tool("flame")', 'wait:3000', 'run(2.5, "flame")', 'run(3)', 'wait:3000', 'run(.4, "flame")', 'freeze()', 'wait:12000'] },
    { name: 'water-tree', title: 'The water cannon puts the burning tree out', steps: ['tool("water")', 'wait:2000', 'run(2, "water")', 'freeze()', 'wait:12000'] },
  ],
};
