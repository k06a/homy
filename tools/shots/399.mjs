// v399: holiday trailers on the ball hitch (build/items/71_camp.mjs, src/game/79_camp.js, src/game/78_hitch.js): the caravan and the
// teardrop camper, hitched to the player's car and towed; a car of the street with a caravan; camp by a lake (the awning set, the fire
// pit, the door and the step), at sunset and at night, the player in a camping chair by the fire.
import { game, TOWN, LOAD } from './lib.mjs';
const SETH = `window.setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// pull(): on the home street the player's car heading +x with a caravan standing behind it as furniture; hook(): the 🪝 button;
// go(n, thr, st): n frames with the joystick held; cam(yaw, pitch): the third person view; street(): a townsfolk car with a caravan;
// look(x, y, z, yaw, pitch): a flying camera; sheet(): models side by side.
const COMMON = `${SETH}
{ const st = document.createElement('style'); st.textContent = '#tools{display:none!important}'; document.head.appendChild(st); }
window.hook = () => { const H = G.Hitch; H.ofT = 0; H.ui(1); const o = H.offer(); H.act(); return o ? o.k : 'no offer'; };
window.go = (n, thr, st) => { const W = G.Walk; W.joy = [st || 0, thr || 0]; for (let i = 0; i < n; i++) W.update(1 / 60); W.joy = [0, 0]; return W.ride ? W.ride.car.units.length + ' units, v ' + W.ride.car.v.toFixed(1) : 'on foot'; };
window.cam = (yaw, pitch) => { const W = G.Walk, p = W.p; if (!W.tp) W.act('tp'); p.yaw = yaw; p.pitch = pitch; return 1; };
window.look = (x, y, z, yaw, pitch) => { const W = G.Walk, p = W.p; if (W.tp) W.act('tp'); if (!p.fly) W.act('fly'); Object.assign(p, { x, y, z, vy: 0, yaw, pitch }); return 1; };
window.clr = () => { const W = G.Walk, w = W.w, T = G.Town, D = G.Drive; if (G.Sit.on) G.Sit.end(); if (W.ride) { D.exit(true); D.end(); } for (const i of w.insts.slice()) if (i && /^(caravan|camper|camp_set|fire_pit)$/.test(i.id)) w.removeInst(i); G.Hitch.reset(); T.carT = 1e9; T.routeT = 1e9; W.night = false; if (W.p.fly) W.act('fly'); return 1; };
window.sheet = (L, px) => { const old = document.getElementById('sheet'); if (old) old.remove(); if (!L) return 0; const d = document.createElement('div'); d.id = 'sheet';
  d.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#8fb8d8;display:flex;flex-wrap:wrap;align-content:center;justify-content:center';
  for (const [it, sl] of L) { const i = new Image(); i.src = G.Thumb.render(it, sl, px); i.style.cssText = 'width:' + px + 'px;height:' + px + 'px'; d.appendChild(i); } document.body.appendChild(d); return L.length; }; 1`.replace(/\n/g, ' ');
const TOWNLIB = `window.pull = () => { const T = G.Town, W = G.Walk, w = W.w, D = G.Drive, R = G.dbg.ROAD, p = W.p, z = R.ln[1], x0 = w.T.lx / 2 + 40, Y = w.meta.spawn.y + 2; clr(); T.cars.length = 0;
  const g = G.Ground.at(x0, z, Y), a = D.own('car', null, x0, g, z, Math.PI / 2, 0); a.y = g; T.place(a, 0); Object.assign(p, { x: x0, y: g, z: z + 5, vy: 0, yaw: Math.PI / 2, pitch: -.1 }); D.enter({ u: a, n: 0, now: 1 }); D.end();
  const it = G.Lib.byId.caravan, L = it.model.size[2] / 4, cx = x0 - a.len / 2 - .7 - (L / 2 - .4), q0 = G.dbg.makeInst(it, 0, g, 0, 3, null, 0, 0), d = q0.d;
  const i = G.dbg.makeInst(it, Math.round(cx - d[0] / 2), g, Math.round(z - d[2] / 2), 3, null, 0, 0); w.addInst(i); window.HC = a; for (let k = 0; k < 30; k++) W.update(1 / 60); return [Math.round(a.x), i.x, i.z]; };
window.street = () => { const T = G.Town, W = G.Walk, R = G.dbg.ROAD, z = R.ln[1] - 3, x = W.w.T.lx / 2 - 30; clr(); T.cars.length = 0;
  for (let s = 1; s < 2000; s++) { const c = T.build('car_xl', x, z, -Math.PI / 2, { seed: s * 7919 }); if (!c.units.some(u => u.id === 'caravan')) continue; T.cars.push(c); c.mode = 'park'; c.v = 0; T.place(c, 0);
    look(x - 6, c.y + 14, z - 26, Math.atan2(14, 26), -.42); window.SC = c; return s; } return 'none'; }; 1`.replace(/\n/g, ' ');
// shore(id, k): the k-th dry, level spot by the lake with water 16-30 cells off; the trailer stands there with its door side to the water
// and makes camp (the first spot where it fits); returns where the camp is and the way to look at it
const LAKELIB = `window.shore = (id, k) => { const W = G.Walk, w = W.w, s = w.meta.spawn, C = G.Camp, it = G.Lib.byId[id]; clr(); let seen = 0;
  const top = (x, z) => { let y = Math.floor(s.y) + 40; for (; y > 1 && !w.get(x, y, z); y--); return y; }, wet = (x, z) => { const y = top(x, z), id = w.get(x, y, z); return id && w.transp[id] === 2 && w.T.at(x, z) < w.T.wl; };   /* the lake, not a pool */
  for (let r = 10; r < 400; r += 5) for (let a = 0; a < 40; a++) { const X = Math.round(s.x + Math.cos(a / 40 * 6.283) * r), Z = Math.round(s.z + Math.sin(a / 40 * 6.283) * r);
    if (wet(X, Z)) continue; const gy = top(X, Z); let dir = null;
    for (let b = 0; b < 16 && !dir; b++) { const ux = Math.cos(b / 16 * 6.283), uz = Math.sin(b / 16 * 6.283); let d = 0; for (let t = 2; t <= 30; t++) { const px = Math.round(X + ux * t), pz = Math.round(Z + uz * t); if (wet(px, pz)) { d = t; break; } if (Math.abs(top(px, pz) - gy) > 1) { d = -1; break; } } if (d >= 16) dir = [ux, uz]; }
    if (!dir) continue; let n = 0, bd = -9; for (let m = 0; m < 8; m++) { const y = -m * Math.PI / 4, dd = -Math.cos(y) * dir[0] + Math.sin(y) * dir[1]; if (dd > bd) { bd = dd; n = m; } }
    const r0 = n >> 1, h = n & 1, q0 = G.dbg.makeInst(it, 0, gy + 1, 0, r0, null, 0, h), d = q0.d, i = G.dbg.makeInst(it, Math.round(X - d[0] / 2), gy + 1, Math.round(Z - d[2] / 2), r0, null, 0, h);
    if (!w.canPlace(it, i.x, i.y, i.z, r0, 0, h)) continue; w.addInst(i); if (!C.pitch(i)) { w.removeInst(i); continue; } if (seen++ < (k || 0)) { C.pack(i); w.removeInst(i); continue; }
    for (let f = 0; f < 120; f++) W.update(1 / 60); const S = C.found(i).find(q => q.id === 'camp_set'), cx = S.x + S.d[0] / 2, cz = S.z + S.d[2] / 2, y = C.yaw(i), pz = [Math.sin(y), Math.cos(y)];
    window.TI = i; window.CS = S; window.CV = [cx, gy, cz, pz, dir]; return [X, Z, n, C.wet(i)]; } return 'none'; };
window.over = (side, back, up, pitch) => { const [cx, gy, cz, pz, dir] = CV, x = cx + pz[0] * side - dir[0] * back, z = cz + pz[1] * side - dir[1] * back; look(x, gy + up, z, Math.atan2(cx - x + dir[0] * 4, cz - z + dir[1] * 4), pitch); return 1; };
window.chair = () => { const W = G.Walk, p = W.p, S = CS; if (p.fly) W.act('fly'); Object.assign(p, { x: S.x + S.d[0] / 2, y: S.y, z: S.z + S.d[2] / 2, vy: 0 }); const v = G.Sit.find(p); if (v) G.Sit.sit(v); for (let f = 0; f < 90; f++) W.update(1 / 60); return !!G.Sit.on; }; 1`.replace(/\n/g, ' ');
const Q = `(()=>{ G.Quality.lock = 7; G.Wx.mode = 1; G.Wx.dirty = true; return 1 })()`;   // fair weather
const MODELS = `(()=>{ const L = G.Lib.byId; return sheet([[L.caravan, null], [L.camper, null], [L.camp_set, null]], 420); })()`;
export default { scenes: [{ id: 'town',
  start: [...game({ ...TOWN, site: ['town'] }, 20261140), COMMON, TOWNLIB, Q, 'wait:8000'],
  shots: [
    { name: 'trailer-models', note: 1, title: 'The caravan (a door, windows, a step, one axle and a drawbar), the teardrop camper with its galley hatch, and the camp set that goes up by the door', steps: [MODELS, 'wait:4000'] },
    { name: 'trailer-hitch', note: 2, title: 'Backed up to a caravan standing in the street: 🪝 puts it on the ball hitch of the car', steps: ['sheet()', 'pull()', 'hook()', 'go(20)', 'G.Walk.tpZ = 1.5; 1', 'cam(HC.yaw - Math.PI / 2 - .5, -.32)', 'wait:12000'] },
    { name: 'trailer-tow', note: 2, title: 'Off down the street with the caravan behind, its mass slowing the car; in a bend it swings inside', steps: ['go(150, -1)', 'go(40, -.6, .45)', 'cam(HC.yaw - Math.PI / 2 - .6, -.3)', 'wait:12000'] },
    { name: 'trailer-street', note: 1, title: 'Now and then a car of the townsfolk goes by with a caravan or a camper on its hitch', steps: ['street()', 'go(2)', 'wait:12000'] },
  ],
}, { id: 'lake',
  start: [...game({ ...TOWN, site: ['lake'], town: 0 }, 20261141, true), COMMON, LAKELIB, Q, 'wait:8000'],
  shots: [
    { name: 'camp-chair', note: 3, title: 'A tap on the caravan made camp by the lake: the door is open, the step out, the striped awning over a rug with a table, a lantern and two chairs, the fire pit further out. A camping chair takes you', steps: ['shore("caravan")', 'setH(18.6)', 'go(60)', 'chair()', 'cam(Math.atan2(CV[4][0], CV[4][1]) + 2.6, -.25)', 'go(2)', LOAD, 'wait:15000'] },
    { name: 'camp-night', note: 3, title: 'The same camp at night: the fire and the lantern', steps: ['setH(22.2)', 'go(60)', 'wait:15000'] },
    { name: 'camp-camper', note: 3, title: 'The teardrop camper makes camp too: its galley hatch opens at the back', steps: ['shore("camper", 2)', 'setH(10.5)', 'go(60)', 'over(-12, -10, 12, -.5)', LOAD, 'wait:15000'] },
  ],
}] };
