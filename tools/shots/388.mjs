// v388: the tow truck (TOW in build/items/71_cars.mjs) and the hitch (src/game/78_hitch.js): the cable goes on a car behind, the winch
// pulls it to the wheel-lift, the lift raises it and the truck tows it in the one shared physics; out of a flooded pit along the bottom.
import { game, TOWN } from './lib.mjs';
// tow(back, pit): on the home street, the tow truck at the wheel heading +x and a car `back` cells behind it, in a flooded pit if pit;
// hook(): the 🪝 button; go(n, thr, st): n frames with the joystick held; cam(yaw, pitch): the third person view; sheet(): models side by side.
const LIB = `window.tow = (back, pit) => { const T = G.Town, W = G.Walk, w = W.w, D = G.Drive, H = G.Hitch, R = G.dbg.ROAD, p = W.p, z = R.ln[1], x0 = w.T.lx / 2 + 30, Y = w.meta.spawn.y + 2;
  if (W.ride) { D.exit(true); D.end(); } for (const i of w.insts.slice()) if (i && i.id === 'car_tow') w.removeInst(i); H.reset(); T.cars.length = 0; T.carT = 1e9; T.routeT = 1e9; W.night = false; if (p.fly) W.act('fly');
  const g = G.Ground.at(x0, z, Y), bx = x0 - back; window.GY = g;
  if (pit) { const water = w.bid(G.MAT.water, '#3a7ab8'); for (let x = bx - 16; x <= bx + 16; x++) for (let q = z - 7; q <= z + 7; q++) { const d = Math.min(3, Math.floor(Math.min(x - bx + 16, bx + 16 - x) / 2) + 1); for (let y = g - d; y < g; y++) w.set(x, y, q, y < g - 1 ? water : 0); } }
  const b = T.build('car', bx, z, Math.PI / 2, { solo: 1, seed: 4242 }); T.cars.push(b); b.y = pit ? g - 3 : g; b.mode = 'park'; b.v = 0; b.empty = true; T.place(b, 0);
  const a = D.own('car_tow', null, x0, g, z, Math.PI / 2, 0); a.y = g; T.place(a, 0); Object.assign(p, { x: x0, y: g, z: z + 5, vy: 0, yaw: Math.PI / 2, pitch: -.1 }); D.enter({ u: a, n: 0, now: 1 }); D.end();
  window.HC = a; window.TB = b; for (let i = 0; i < 30; i++) W.update(1 / 60); return [Math.round(a.x), Math.round(b.x), b.y - g]; };
{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }   /* the build tools are not part of the story */
window.hook = () => { const H = G.Hitch; H.ofT = 0; H.ui(1); const o = H.offer(); H.act(); return o ? o.k : 'no offer'; };
window.go = (n, thr, st, f) => { const W = G.Walk; W.joy = [st || 0, thr || 0]; for (let i = 0; i < n; i++) { W.update(1 / 60); if (f && f()) break; } W.joy = [0, 0]; return HC.units.length + ' units, v ' + HC.v.toFixed(1); };
window.up = () => HC.units.some(u => u.hk);
window.cam = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; return 1; };
window.sheet = (L, px) => { const old = document.getElementById('sheet'); if (old) old.remove(); if (!L) return 0; const d = document.createElement('div'); d.id = 'sheet';
  d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#8fb8d8;display:flex;flex-wrap:wrap;align-content:center;justify-content:center';
  for (const [it, sl] of L) { const i = new Image(); i.src = G.Thumb.render(it, sl, px); i.style.cssText = 'width:' + px + 'px;height:' + px + 'px'; d.appendChild(i); } document.body.appendChild(d); return L.length; }; 1`.replace(/\n/g, ' ');
const MODEL = `(()=>{ const it = G.Lib.byId.car_tow; return sheet([[it, null]], 640); })()`;
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261139), LIB, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'],
  shots: [
    { name: 'tow-model', note: 1, title: 'The tow truck: a pickup of the car generator with a long chassis, tool boxes, an amber beacon bar, the winch, the boom with its pulley and the wheel-lift under the tail', steps: [MODEL, 'wait:4000'] },
    { name: 'tow-winch', note: 1, title: 'The cable on a car behind: the winch pulls it up to the wheel-lift', steps: ['sheet()', 'tow(36)', 'hook()', 'go(50)', 'cam(Math.PI * .1, -.4)', 'wait:12000'] },
    { name: 'tow-lifted', note: 1, title: 'Up on the lift, nose up, and off it goes behind the truck', steps: ['go(400, 0, 0, up)', 'go(200, -1)', 'cam(Math.PI * .25, -.3)', 'wait:12000'] },
    { name: 'tow-bend', note: 2, title: 'In a bend the car on the lift swings inside, its mass slowing the truck, then straightens out', steps: ['go(60, -1, .8)', 'cam(Math.PI * .1, -.45)', 'wait:12000'] },
    { name: 'tow-pit', note: 3, title: 'A car on the bottom of a flooded pit: the winch drags it along the bottom and up the slope towards the truck', steps: ['tow(40, 1)', 'hook()', 'go(50)', 'cam(Math.PI * .1, -.45)', 'wait:12000'] },
    { name: 'tow-pit-out', note: 3, title: 'Out on the level, up on the lift and away, still dripping', steps: ['go(1500, 0, 0, up)', 'go(1500, -.45, 0, up)', 'go(120, -.6)', 'cam(Math.PI * .25, -.35)', 'wait:12000'] },
  ],
};
