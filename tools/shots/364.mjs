// v364: the builders never mend trees. A tree that fell across the street is carted off whole; one that fell in the forest stays down and
// no truck comes for it (that one is checked by tools/fixtree.test.mjs: a picture of a tree lying in a wood shows little). The same scene as tools/fixtree.test.mjs: a house at the edge of the forest, seed 21.
import { game } from './lib.mjs';
// run(s): s seconds of the world. till(cond): run until cond (at most 300 s). look(x, y, z, yaw, pitch): the player flies there.
// fell(x, z, yaw): a car cuts the trunk at (x, z) over its foot and the tree lies down towards yaw. A0(): the crew's Lock agent state
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.till = (f, max) => { let i = 0; for (; i < (max || 300) * 10 && !f(); i++) run(.1); return i / 10; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.A0 = () => { const a = [...G.Lock.A.values()].find(a => a.k === 'fix' && !a.gone); return a && a.s; };
window.fell = (x, z, yaw, r) => { r = r || 3; const w = G.Walk.w, bark = id => id && w.nat[id] === 2 && w.pm[id] === 2; let y = Math.ceil(w.T.at(x, z)) - 2; while (!bark(w.get(x, y, z)) && y < 300) y++;
  const cells = []; for (let yy = y + 1; yy <= y + r; yy++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const id = w.get(x + dx, yy, z + dz); if (id && w.nat[id] === 2) cells.push(x + dx, yy, z + dz, id); }
  G.Crash.cur = null; G.Crash.smash({ shake: 0, units: [] }, cells, x + .5, z + .5, yaw, 1, 8, false, 40, false); for (let i = 0; i < 4; i++) G.Crash.settle(); return G.Fix.sites.length; };; 1`.replace(/\n/g, ' ');
const STREET = 'look(144, 84, -32, 0, -.5)';
// the columns near the camera meshed again right away (blocks that just landed are drawn in the picture)
const MESH = '(()=>{ const W = G.Walk, w = W.w; for (let i = 0; i < 60; i++) w.update(W.p.x, W.p.y, W.p.z, 200); return 1 })()';
export default {
  start: [...game({ type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garden: 1, trees: 2, site: ['forest'], biome: 'meadow', town: 1, roof: 'any', style: 'any' }, 21, true), LIB,
    '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; G.FIX.wait = 3; G.Walk.dayT = 420; G.Wx.setMode && G.Wx.setMode(1); G.Wx.hold = 0; return 1 })()'],
  shots: [
    { name: 'tree-street', title: 'A tree from a neighbour’s lot fell across the street: it touches the road and the lot, so the builders will come', steps: [
      STREET, 'wait:3000', 'fell(146, 6, Math.PI)', 'run(1)', STREET, MESH, 'wait:10000'] },
    { name: 'tree-crew', title: 'The crew carts the tree off whole, trunk, branches and leaves, with the chips of the cut', steps: [
      'till(() => A0() && A0().ph === 2 && A0().w > 150)', STREET, MESH, 'wait:6000'] },
    { name: 'tree-gone', title: 'Done: the street is clear, the stump stays, and the tree does not grow back', steps: [
      'till(() => !A0() || A0().ph >= 3)', 'run(1)', STREET, MESH, 'wait:6000'] },
  ],
};
