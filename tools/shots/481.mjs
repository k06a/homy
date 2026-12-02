// Estates (worlds since GENV.gw EST_GW, src/game/37_estate.js): villages that are one estate (a dacha partnership, a cottage suburb,
// townhouses, allotments, a kampong) and small estates inside towns. ES(key, whole): the nearest estate of that kind (whole: a village
// that is one estate; 0: one inside a town or a village), else the nearest estate of any kind; SKY(d, h, a) looks at its middle from d
// cells away in the direction a, h cells up
import { game, TOWN, LOAD } from './lib.mjs';
const LIB = `window.ES = (key, whole) => { const W = G.Walk, w = W.w; let best = null, bd = 1e18, any = null, ad = 1e18;
  for (let gz = -6; gz <= 6; gz++) for (let gx = -6; gx <= 6; gx++) { const s = G.Settle.cell(w.T, gx, gz).s; if (!s) continue; const V = s.kind > 0 ? G.Weave.make(w.T, s) : G.Vill.make(w.T, s);
    for (const e of V.est || []) { const x = (e.x0 + e.x1) / 2, z = (e.z0 + e.z1) / 2, d = Math.hypot(x - W.p.x, z - W.p.z); if (d < ad) { ad = d; any = { e, s }; } if (e.key === key && !!e.whole === !!whole && d < bd) { bd = d; best = { e, s }; } } }
  G.__E = best || any; return G.__E ? G.__E.e.key + (G.__E.e.whole ? '*' : '') + ' ' + G.__E.s.cu + ' ' + Math.round(Math.min(bd, ad)) : 'none'; };
window.RUNW = n => { const W = G.Walk, p = W.p, [x, y, z] = G.__cam; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
window.SKY = (d, h, a) => { const p = G.Walk.p, E = G.__E, e = E.e, cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2; p.fly = true; p.x = cx + Math.sin(a) * d; p.z = cz - Math.cos(a) * d; p.y = E.s.y + h; p.yaw = Math.atan2(cx - p.x, cz - p.z); p.pitch = -Math.atan2(h, d); G.__cam = [p.x, p.y, p.z]; return RUNW(30); };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = (key, whole) => `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); SETH(11); return ES(${JSON.stringify(key)}, ${whole ? 1 : 0}) })()`;
const sky = (name, title, note, d, h, a) => ({ name, title, note, steps: [`SKY(${d}, ${h}, ${a})`, LOAD, 'wait:20000'] });
const scene = (id, seed, key, whole, shots) => ({ id, start: [...game({ ...TOWN, site: ['town'] }, seed), LIB, day(key, whole), 'wait:3000'], shots });
export default { scenes: [
  scene('snt', 777777, 'snt', 1, [sky('estate-snt', 'A dacha partnership (СНТ): plots behind mesh fences on gravel passages, beds, greenhouses, sheds; the guard hut, the board, the water tower and the fire pond at the gate', 2, 190, 170, .7),
    sky('estate-snt-low', 'Up close: a small house 5 m back from the passage, the greenhouse and the beds behind it, the privy at the back of the plot', 2, 110, 95, 2.9)]),
  scene('tf', 20261129, 'tf', 1, [sky('estate-townhouses', 'Townhouses with a covered parking pad at the door and a garden behind, a guarded gate, a clubhouse, a pool and a playground', 1, 200, 170, .9)]),
  scene('sd', 777777, 'sd', 1, [sky('estate-suburb', 'A suburb of detached houses: drives and garages, open lawns in front, privacy fences round the back yards, a pool here and there', 1, 210, 180, 2)]),
  scene('al', 20261129, 'al', 1, [sky('estate-allotments', 'Allotments (Kleingarten): arbours nobody lives in, beds and fruit trees behind hedges and picket fences, the club house at the entrance', 3, 190, 170, 1.4)]),
  scene('kg', 20261129, 'kg', 1, [sky('estate-kampong', 'A kampong: houses on stilts in their yards along narrow lanes, fruit trees, a prayer hall and a warung', 3, 190, 170, 3.6)]),
  scene('town', 777777, 'snt', 0, [sky('estate-in-town', 'An estate inside a town: it stands beside a street, and the side lanes that crossed its land now end at its fence', 5, 230, 210, 1)]),
] };
