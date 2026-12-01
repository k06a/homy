// v304: villages that grew (worlds since GENV.gw 22, src/game/34_vill.js): street villages, clustered villages, green villages, river rows,
// grid hamlets of the plains; their streets follow the land, the houses thin out from the core, fields lie in strips behind the plots
import { game, TOWN, LOAD } from './lib.mjs';
// TW(): the nearest village, its plan in G.__P. SKY(d, h, a): the camera d cells from the middle of the village in the direction a (0 = from the
// south), h cells above it, looking at the middle. LANE(): the camera low over the longest winding lane. RUNW(n): n frames with the camera held.
const LIB = `window.TW = () => { const W = G.Walk, w = W.w; let s = null; for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (q && q.kind === 0 && (!s || Math.hypot(q.x, q.z) < Math.hypot(s.x, s.z))) s = q; } G.__s = s; G.__P = G.Settle.plan(w, s); return s.name + ' ' + (s.vg ? s.vg.ty : '?') + ' ' + s.cu + ' R ' + s.R; };
window.RUNW = n => { const W = G.Walk, p = W.p, [x, y, z] = G.__cam; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
window.SKY = (d, h, a) => { const p = G.Walk.p, s = G.__s, V = s.vg, cx = V ? V.cx : s.x, cz = V ? V.cz : s.z; p.fly = true; p.x = cx + Math.sin(a) * d; p.z = cz - Math.cos(a) * d; p.y = s.y + h; p.yaw = Math.atan2(cx - p.x, cz - p.z); p.pitch = -Math.atan2(h, d); G.__cam = [p.x, p.y, p.z]; return RUNW(30); };
window.LANE = () => { const s = G.__s, V = s.vg, p = G.Walk.p; let b = null, bl = 0; for (const q of V.st) { if (q.ave) continue; let l = 0; for (let i = 2; i < q.p.length; i += 2) l += Math.hypot(q.p[i] - q.p[i - 2], q.p[i + 1] - q.p[i - 1]); if (l > bl) { bl = l; b = q; } }
  const P = b.p, k = Math.min(P.length - 4, 6), x = P[k], z = P[k + 1], ux = P[k + 2] - x, uz = P[k + 3] - z, l = Math.hypot(ux, uz) || 1; p.fly = true; p.x = x - ux / l * 30; p.z = z - uz / l * 30; p.y = G.Walk.w.T.at(p.x, p.z) + 16; p.yaw = Math.atan2(ux, uz); p.pitch = -.22; G.__cam = [p.x, p.y, p.z]; return RUNW(30); };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); SETH(10.5); return TW() })()`;
const scene = (id, seed, shots) => ({ id, start: [...game({ ...TOWN, site: ['town'] }, seed), LIB, day, 'wait:3000'], shots });
const sky = (name, title, d, h, a) => ({ name, title, steps: [`SKY(${d}, ${h}, ${a})`, LOAD, 'wait:20000'] });
export default { scenes: [
  scene('strasse', 20261150, [sky('village-street', 'A street village: houses in a row on both sides of one long street, plots and strips of field behind them', 330, 260, .6)]),
  scene('anger', 20261160, [sky('village-green', 'A green village: the street splits round a long green with a pond, the houses face it', 320, 250, 2.2)]),
  scene('haufen', 20261158, [sky('village-cluster', 'A clustered village: crooked lanes that grew out of the core at uneven angles and branched again', 340, 270, 4),
    { name: 'village-lane', title: 'A lane of the clustered village winds with the land', steps: ['LANE()', LOAD, 'wait:20000'] }]),
  scene('river', 20261175, [sky('village-river', 'A river village: a row of houses along the bank, a second street behind it', 380, 280, 1.2)]),
  scene('grid', 20261153, [sky('village-grid', 'A plains hamlet: a grid of straight roads off the highway, farmsteads far apart', 380, 300, 5.2)]),
] };
