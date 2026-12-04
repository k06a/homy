// a thing is matter: the cubes of a door are taken by the pickaxe and replaced by the brush, and it is still the door; a blast takes the
// cubes in its ball; a door on a wall the foot of which is blown away comes down as cubes
import { game, TOWN } from './lib.mjs';
const PUMP = `(()=>{ const w = G.Walk.w, p = G.Walk.p, t = performance.now(); do w.update(p.x, p.y, p.z, 200, w.fx, w.fz); while (!w._idle && performance.now() - t < 2500); return 1 })()`;
const DRAW = [PUMP, 'wait:1200', PUMP, 'wait:1200', PUMP, 'wait:1200', PUMP];
const LIB = `window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (!p.fly) W.act('fly'); W.night = false; Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.gy = (x, z) => { const w = G.Walk.w; let y = Math.floor(w.T.at(x, z)) + 3; while (!w.get(x, y - 1, z)) y--; return y; };
window.pick = (cells, mode) => { const B = G.Build, m = B.mode; B.mode = mode; const n = B.setBlocks(cells); B.mode = m; return n; };
window.solid = (x, y, z) => { const w = G.Walk.w, id = w.get(x, y, z); return id && w.transp[id] !== 2; };
window.settle = () => { G.Crash.settle(); return 1; }; 1`.replace(/\n/g, ' ');
const steps = s => { const o = []; for (let i = 0; i < s; i++) o.push('run(1)', 'wait:250'); return o; };   // the gravity kernel answers between the steps
const QUIET = '(()=>{ G.Quality.lock = 7; G.Fp.on = false; G.Law.harm = () => false; G.Fix.on = 0; return 1 })()';
// a thing is matter: the front door of the home of world 20261129 (6 by 12 cubes at 68, 65, 37; the eye stands before it on the side the test
// of this law looks from, tools/thing.test.mjs). cube: the pickaxe or the brush on cubes of the door, [x, y] from its corner
const DX = 68, DY = 65, DZ = 37;
const THING = `window.door = () => G.Walk.w.insts.find(i => i && /^door/.test(i.it.id) && i.x === ${DX} && i.y === ${DY} && i.z === ${DZ});
window.cube = (mode, cells, blk) => { const B = G.Build, m = B.mode, b = B.blk, d = B.dig; B.mode = mode; B.dig = 1; B.fill = false; if (blk) B.blk = blk; for (const c of cells) B.tap({ x: ${DX} + c[0], y: ${DY} + c[1], z: ${DZ}, nx: 0, ny: 0, nz: -1, t: 1, id: 0, inst: 0, thing: door() }); B.mode = m; B.blk = b; B.dig = d; return G.Hist.at; };
window.calm = () => { for (let k = 0; k < 400 && (G.Boom.list.length || G.Boom.jobs.length); k++) run(.25); return 1; }; 1`.replace(/\n/g, ' ');
const FAR = `look(${DX} + 3, ${DY} - 1, ${DZ} - 12, 0, 0)`, NEAR = `look(${DX} + 3, ${DY} - 1, ${DZ} - 6.5, 0, 0)`;   // (the eye is some 8 cells over the feet: level with the middle of the door)   // (a door opens when somebody is within 9 cells of it)
const DUST = 'until:(run(.5), !G.Boom.list.length && !G.Boom.jobs.length && !G.Boom.aft.length && !G.Crash.jobs.size && !G.Crash.bat && !G.Crash.list.some(p => p.cmd) && !G.Crash.parts.length && !G.Crash.wait.size)';   // (the smoke of a far volcano is in that list too, with no command)
const HOLE = [[2, 7], [3, 7], [2, 8], [3, 8], [2, 9], [3, 9], [1, 3], [4, 3]], BAR = [[1, 5], [2, 5], [3, 5], [4, 5]];
// a door on a wall in the yard, and a charge at the foot of the wall (the last scene of the test)
const WZ = DZ - 14, WALL = `(()=>{ const w = G.Walk.w, C = [], id = w.bid(G.MAT.stone, '#8a8f98'); for (let x = ${DX}; x < ${DX} + 6; x++) { let g = ${DY} + 2; while (g > 1 && !w.get(x, g, ${WZ})) g--; for (let y = g + 1; y < ${DY} + 12; y++) if (!w.occAt(x, y, ${WZ})) C.push([x, y, ${WZ}, id]); } pick(C, 'add'); const D = door(); w.addInst(G.dbg.makeInst(D.it, ${DX}, ${DY} + 12, ${WZ}, 0, D.slots, 0, 0)); return C.length })()`;
const YARD = `look(${DX} + 20, ${DY} + 16, ${WZ} - 22, Math.atan2(-17, 22), -.3)`;
export default {
  scenes: [
    { id: 'door',
      start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, THING, QUIET, FAR, ...DRAW, ...DRAW, 'wait:4000'],
      shots: [
        { name: 'door-hole', note: 1, title: 'The pickaxe took eight cubes out of the front door, one at a time: it is the same door, with holes in it', steps: [`cube('del', ${JSON.stringify(HOLE)})`, 'run(1)', FAR, ...DRAW, 'wait:3000'] },
        { name: 'door-open', note: 1, title: 'Three steps nearer the door with the holes opens as it always did: its leaf is still a moving part', steps: [NEAR, ...steps(2), ...DRAW, 'wait:3000'] },
        { name: 'door-paint', note: 2, title: 'The brush made four cubes of the leaf of glowing yellow and two of glass: cubes of a thing are replaced like blocks of the world', steps: [FAR, `cube('paint', ${JSON.stringify(BAR)}, { m: G.MAT.glow, c: '#ffd23f' })`, `cube('paint', [[1, 8], [4, 8]], { m: G.MAT.glass, c: '#9fd8ff' })`, ...steps(2), ...DRAW, 'wait:3000'] },
        { name: 'door-blast', note: 3, title: 'A charge went off six cells to the left of the door: the ball took the cubes of the door inside it as it took the wall, and what is left is still the door', steps: [`(()=>{ G.Boom.add(${DX} - 6, ${DY}, ${DZ} - 1, 3, .25, true); run(1); return calm() })()`, ...steps(3), DUST, FAR, ...DRAW, 'wait:4000'] },
      ] },
    { id: 'doorfall',
      start: [...game({ ...TOWN, site: ['town'] }, 20261129), LIB, THING, QUIET, YARD, ...DRAW, WALL, 'run(1)', ...DRAW, 'wait:4000'],
      shots: [
        { name: 'doorfall-before', note: 3, title: 'A door on a wall twelve cells high in the yard', steps: [YARD, ...DRAW, 'wait:3000'] },
        { name: 'doorfall-after', note: 3, title: 'A charge at the foot of the wall: the wall came down and the door with it, as cubes that lie on the ground. It used to go down whole and stand on the rubble', steps: [`(()=>{ G.Boom.add(${DX} + 3, ${DY}, ${WZ} - 1, 3, .25, true); run(1); return calm() })()`, ...steps(3), DUST, YARD, ...DRAW, 'wait:4000'] },
      ] },
  ],
};
