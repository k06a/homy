// Build 467: a crater by a wide shallow river fills all the way to the river's level (77_flood.js: a dug edge of the loaded land is a
// wall, only wide water is a runoff and only above its surface, water of the same blast is passable, sunk lake beds are checked again
// once every pour has settled). The world of the report (its world code), the river behind the garden; the biggest charge (power 14)
// on its bank: before, the blast, the water settled.
import { READY } from './lib.mjs';
const CODE = '01b20348926400411c3c00909b804b0002080000000000000000000012640f01', B = [445, 60, -68, 1, 0];
// run(s): s game seconds; eye(h): the camera above the bank, looking over the crater towards the river
const LIB = `window.B = ${JSON.stringify(B)}; window.run = s => { const W = G.Walk; for (let i = 0; i < s * 60; i++) W.update(1 / 60); return 1; };
window.eye = h => { const W = G.Walk, p = W.p, [x, y, z, dx, dz] = B, R = G.BOOM.R(14); G.Fp.on = false; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly');
  Object.assign(p, { x: x - dx * R * .5, y: y + R * h, z: z - dz * R * .5, vy: 0, yaw: Math.atan2(dx, dz), pitch: -1.25 }); G.Walk.dayT = 300; return 1; };
window.blast = () => { const W = G.Walk, w = W.w, [x, y, z] = B; W.setMode('boom'); G.Boom.setPow(14); G.Boom.last = 0; G.Build.tap({ x, y, z, nx: 0, ny: 1, nz: 0, id: w.get(x, y, z) }); W.setMode('look'); return 1; }; 1`.replace(/\n/g, ' ');
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
export default {
  scenes: [
    { id: 'river', start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); G.UIStart.typed('${CODE}'); 1`, 'wait:3000', READY, 'G.Game.play(); 1', 'until:!!G.Walk.w', 'wait:12000', HIDE, LIB, 'eye(2.4)', 'wait:20000'],
      shots: [
        { name: 'river-bank', note: 1, title: '💧 The wide shallow river behind the garden: the bank where the biggest charge (power 14) goes', steps: ['wait:1000'] },
        { name: 'river-crater-full', note: 1, title: 'After the blast and the rubble: the crater is full to the level of the river, no dry layers and no walls of water', steps: ['blast()', 'run(10.4)', 'until:(run(.5), !G.Crash.jobs.size && !G.Crash.bat)', 'run(2)', 'until:(run(1), !G.Flood.n)', 'eye(2.4)', 'wait:25000'] },
      ] },
  ],
};
