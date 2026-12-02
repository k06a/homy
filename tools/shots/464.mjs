// v464: the boat on its trailer (build/items/71_boat.mjs, src/game/79_slip.js) and the slipway of a rental (src/game/35_rent.js, gw 68):
// the models; the player's big car backs the trailer down the concrete ramp beside the kayak jetty, the boat floats off, the player
// takes its wheel and runs out onto the lake.
import { game, TOWN } from './lib.mjs';
const SETH = `window.setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// hook(): the 🔗 button; go(n, thr, st): n frames with pedals and a wheel (Drive.tank); cam(yaw, pitch): the third person view;
// ramp(): to the slipway of the rental nearest the house; place(back): the car and the trailer up the ramp facing inland, hitched;
// near(): the land round the slipway is loaded (a whole-view LOAD after the jump freezes a headless run); down(): backs on down until 🚤 is offered; launch(): 🚤; board(): at the wheel of the boat, out onto the water; sheet(): models.
const COMMON = `${SETH}
{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
G.Drive.tank = 1;
window.hook = () => { const H = G.Hitch; H.ofT = 0; H.ui(1); const o = H.offer(); H.act(); return o ? o.k : 'no offer'; };
window.go = (n, thr, st) => { const W = G.Walk; W.joy = [st || 0, thr || 0]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return W.ride ? W.ride.car.units.length + ' units, v ' + W.ride.car.v.toFixed(1) : 'on foot'; };
window.cam = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; return 1; };
window.slipOffer = () => { const S = G.Slip; S.ofT = 0; S.tick(0, G.Walk.p); const o = S.offer(); return o ? o.k : null; };
window.ramp = () => { const W = G.Walk, w = W.w, s = w.meta.spawn; G.Town.carT = 1e9; G.Town.routeT = 1e9; W.night = false;
  const r = w.T.rents(s.x - 4000, s.z - 4000, s.x + 4000, s.z + 4000, []).filter(r => r.sl).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]; if (!r) return 'none';
  window.RB = [r.x - r.dz * r.sl, r.z + r.dx * r.sl, r.dx, r.dz]; if (!W.p.fly) W.act('fly'); Object.assign(W.p, { x: RB[0] - r.dx * 30 + .5, z: RB[1] - r.dz * 30 + .5, y: w.T.at(RB[0] - r.dx * 30, RB[1] - r.dz * 30) + 20, vy: 0 }); return [r.x, r.z, r.sl]; };
window.place = back => { const W = G.Walk, w = W.w, T = G.Town, D = G.Drive, [x0, z0, dx, dz] = RB, yaw = Math.atan2(-dx, -dz), p = W.p; if (p.fly) W.act('fly');
  const top = (x, z) => { let y = Math.ceil(w.T.at(x, z)) + 30; for (; y > 1 && !w.get(x, y, z); y--); return y; };
  const at = k => { const x = x0 - dx * k + .5, z = z0 - dz * k + .5; return [x, G.Ground.at(x, z, top(Math.floor(x), Math.floor(z)) + 3), z]; };
  const ti = G.Lib.byId.trailer_boat, TL = ti.model.size[2] / 4, cl = G.Lib.byId.car_xl.model.size[2] / 4, C = at(back + TL + 1 + cl / 2);
  const a = D.own('car_xl', null, C[0], C[1], C[2], yaw, 0); a.y = C[1]; T.place(a, 0); Object.assign(p, { x: C[0] + 4, y: C[1], z: C[2], vy: 0, yaw, pitch: -.1 }); D.enter({ u: a, n: 0, now: 1 }); D.end();
  const n = ((Math.round(-yaw / (Math.PI / 4)) % 8) + 8) % 8, r = n >> 1, h = n & 1, Q = at(back + TL / 2 + .3), d = G.dbg.makeInst(ti, 0, 0, 0, r, null, 0, h).d;
  w.addInst(G.dbg.makeInst(ti, Math.round(Q[0] - d[0] / 2), Math.round(at(back + TL - 1)[1]), Math.round(Q[2] - d[2] / 2), r, null, 0, h)); window.HC = a; go(5); return hook(); };
window.near = () => { const W = G.Walk, w = W.w, p = W.p, t = performance.now(); for (; performance.now() - t < 3000;) w.update(p.x, p.y, p.z, 200, w.fx, w.fz); for (let a = -48; a <= 48; a += 16) for (let b = -48; b <= 48; b += 16) if (!G.Fauna.loaded(RB[0] + a, RB[1] + b)) return false; return true; };
window.down = () => { let o = null; for (let k = 0; k < 600 && o !== 'launch'; k += 10) { go(10, .4); o = slipOffer(); } go(60); return slipOffer(); };
window.launch = () => { if (slipOffer() !== 'launch') return 'no launch'; G.Slip.act(); go(90); window.BT = G.Town.cars.find(c => c.slip); return !!BT; };
window.board = () => { const D = G.Drive, W = G.Walk; D.exit(true); D.end(); D.enter({ u: BT, n: 0, now: 1 }); D.end(); go(170, 1); go(160, 1, .55); return W.ride && W.ride.car === BT; };
window.sheet = (L, px) => { const old = document.getElementById('sheet'); if (old) old.remove(); if (!L) return 0; const d = document.createElement('div'); d.id = 'sheet';
  d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#8fb8d8;display:flex;flex-wrap:wrap;align-content:center;justify-content:center';
  for (const [it, sl] of L) { const i = new Image(); i.src = G.Thumb.render(it, sl, px); i.style.cssText = 'width:' + px + 'px;height:' + px + 'px'; d.appendChild(i); } document.body.appendChild(d); return L.length; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Wx.mode = 1; G.Wx.dirty = true; return 1 })()`;   // fair weather
const MODELS = `(()=>{ const L = G.Lib.byId; return sheet([[L.trailer_boat, null], [L.motorboat, null]], 520); })()`;
export default { scenes: [{ id: 'lake',
  start: [...game({ ...TOWN, site: ['lake'], town: 0, pets: 0 }, 20261141), COMMON, Q, 'wait:8000'],
  shots: [
    { name: 'boat-models', note: 1, title: 'The boat trailer with its motorboat (bunks, a winch post, a light bar) and the motorboat itself: a V hull, a windscreen, a console with a wheel, seats and an outboard motor', steps: [MODELS, 'wait:4000'] },
    { name: 'slip-ramp', note: 2, title: 'The slipway beside a kayak rental: a smooth concrete ramp into the lake. The car backs the trailer down it', steps: ['sheet()', 'ramp()', 'until:near()', 'wait:5000', 'until:near()', 'place(10)', 'down()', 'setH(11)', 'go(60)', 'G.Walk.tpZ = 2.2; 1', 'cam(HC.yaw + 2.3, -.34)', 'go(2)', 'wait:25000'] },
    { name: 'slip-launch', note: 1, title: 'At the water 🚤 launches the boat: it slides off astern and floats, the trailer stays empty', steps: ['launch()', 'cam(HC.yaw + Math.PI + .55, -.3)', 'go(2)', 'wait:12000'] },
    { name: 'slip-boat', note: 1, title: 'At the wheel of the boat, out on the lake under the outboard motor; brought bow first back to the trailer, ⚓ winches it up again', steps: ['board()', 'G.Walk.tpZ = 1.6; 1', 'cam(BT.yaw + Math.PI - .7, -.25)', 'go(2)', 'wait:20000'] },
  ],
}] };
