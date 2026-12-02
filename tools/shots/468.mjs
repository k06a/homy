// Build 468: a crater by a wide shallow river fills all the way to the river's level (77_flood.js: a dug edge of the loaded land is a
// wall, only wide water is a runoff and only above its surface, water of the same blast is passable, sunk lake beds are checked again
// once every pour has settled). The world of the report (its world code), the river behind the garden; the biggest charge (power 14)
// on its bank: before, the blast, the water settled.
// And water never hangs in the air (77_flood.js, 5. drops): a block of water 3 × 3 × 3 built in the air falls cell by cell and lies as a
// puddle of the same 27 cells on the ground.
import { READY, game } from './lib.mjs';
const CODE = '01b20348926400411c3c00909b804b0002080000000000000000000012640f01', B = [445, 60, -68, 1, 0];
// run(s): s game seconds; eye(h): the camera above the bank, looking over the crater towards the river
const LIB = `window.B = ${JSON.stringify(B)}; window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.eye = h => { const W = G.Walk, p = W.p, [x, y, z, dx, dz] = B, R = G.BOOM.R(14); G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');
  Object.assign(p, { x: x - dx * R * .5, y: y + R * h, z: z - dz * R * .5, vy: 0, yaw: Math.atan2(dx, dz), pitch: -1.25 }); G.Walk.dayT = 300; return 1; };
window.blast = () => { const W = G.Walk, w = W.w, [x, y, z] = B; W.setMode('boom'); G.Boom.setPow(14); G.Boom.last = 0; G.Build.tap({ x, y, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y, z) }); W.setMode('look'); return 1; }; 1`.replace(/\n/g, ' ');
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
const MEADOW = { type: 'cottage', floors: 1, beds: 2, baths: 1, size: 1, garage: 0, garden: 1, pool: 0, trees: 0, flowers: 0, terrace: 0, fence: 0, furnish: 0, roof: 'any', style: 'any', site: 'any', biome: 'meadow', town: 0, pets: 0 };
// flat(): a flat 9 × 9 patch of open ground near the player; block(): 27 cells of water 10 cells (2 m) over it, as the player builds them;
// hold(on): the drops wait (for a picture of them in the air); look(): the camera beside the patch, a little above it
const DROPS = `window.flat = () => { const W = G.Walk, w = W.w, p = W.p, top = (x, z) => { for (let y = 200; y > 0; y--) if (w.get(x, y, z)) return y; return 0; };
  for (let r = 8; r < 80; r += 2) for (let a = 0; a < 16; a++) { const x = Math.floor(p.x + Math.cos(a / 16 * 6.283) * r), z = Math.floor(p.z + Math.sin(a / 16 * 6.283) * r), t = top(x, z); let ok = w.pm[w.get(x, t, z)] !== G.MAT.water;
    for (let k = -4; k <= 4 && ok; k++) for (let i = -4; i <= 4 && ok; i++) { if (top(x + i, z + k) !== t) ok = false; for (let h = 1; h < 12 && ok; h++) if (w.occAt(x + i, t + h, z + k)) ok = false; }
    if (ok) return window.S = [x, t, z]; } return null; };
window.block = () => { const W = G.Walk, w = W.w, B = G.Build, [x, t, z] = S, id = w.bid(G.MAT.water, '#3f9fc0'), c = []; for (let j = 0; j < 3; j++) for (let k = -1; k <= 1; k++) for (let i = -1; i <= 1; i++) c.push([x + i, t + 10 + j, z + k, id]); W.setMode('add'); B.setBlocks(c); W.setMode('look'); return c.length; };
window.hold = on => { const F = G.Flood; if (on) { F._dr = F._dr || F.drips; F.drips = () => {}; } else if (F._dr) F.drips = F._dr; return 1; };
window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.look = () => { const W = G.Walk, p = W.p, [x, t, z] = S; G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); G.Wx.setMode(1); Object.assign(p, { x: x + 13.5, y: t + 10, z: z + 9.5, vy: 0 }); p.yaw = Math.atan2(x + .5 - p.x, z + .5 - p.z); p.pitch = -Math.atan2(p.y - t - 4, Math.hypot(x - p.x, z - p.z)); G.Walk.dayT = 300; return 1; }; 1`.replace(/\n/g, ' ');
export default {
  scenes: [
    { id: 'drops', start: [...game(MEADOW, 11), DROPS, '(()=>String(flat()))()', 'look()', 'wait:15000'],
      shots: [
        { name: 'water-block-air', note: 2, title: '🧊 A block of water 3 × 3 × 3 built 2 m up in the air (held for this picture)', steps: ['hold(1)', 'block()', 'look()', 'wait:20000'] },
        { name: 'water-block-falling', note: 2, title: 'A moment later: it falls cell by cell, the lowest first', steps: ['hold(0)', 'run(.45)', 'hold(1)', 'wait:20000'] },
        { name: 'water-block-puddle', note: 2, title: 'On the ground: a puddle of the same 27 cells, nothing left in the air', steps: ['hold(0)', 'run(6)', 'wait:20000'] },
      ] },
    { id: 'river', start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed('${CODE}'); 1`, 'wait:3000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE, LIB, 'eye(2.4)', 'wait:20000'],
      shots: [
        { name: 'river-bank', note: 1, title: '💧 The wide shallow river behind the garden: the bank where the biggest charge (power 14) goes', steps: ['wait:1000'] },
        { name: 'river-crater-full', note: 1, title: 'After the blast and the rubble: the crater is full to the level of the river, no dry layers and no walls of water', steps: ['blast()', 'run(10.4)', 'until:(run(.5), !G.Crash.jobs.size && !G.Crash.bat)', 'run(2)', 'until:(run(1), !G.Flood.n)', 'eye(2.4)', 'wait:25000'] },
      ] },
  ],
};
