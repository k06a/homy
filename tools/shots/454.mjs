// Towns that grow (worlds since GENV.gw WEAVE_GW, src/game/34_weave.js): an old core in the planning tradition of the town's culture (a
// medieval burg round its market, a castrum, a medina, a planned grid, a star of avenues, a street town along a shore), the wall line as a
// ring boulevard, the extensions that grew round it; streets follow the land, the shore and the roads that come in, and the town is levelled
// only where it stands, never as a disc
import { game, TOWN, LOAD } from './lib.mjs';
// TW(core): the nearest town (or city) whose old core is of that tradition; its plan in G.__P. SKY(d, h, a): the camera d cells from the
// middle of the town in the direction a, h cells above it, looking at the middle. LANE(): low over the longest street of the town
const LIB = `window.TW = (core) => { const W = G.Walk, w = W.w; let s = null; for (let gz = -7; gz <= 7; gz++) for (let gx = -7; gx <= 7; gx++) { const q = G.Settle.cell(w.T, gx, gz).s; if (!q || q.kind < 1) continue; const V = G.Weave.make(w.T, q); if (core && V.tr.core !== core) continue; if (!s || Math.hypot(q.x, q.z) < Math.hypot(s.x, s.z)) s = q; } G.__s = s; if (!s) return 'none'; G.__P = G.Settle.plan(w, s); return s.name + ' ' + s.wv.tr.core + '+' + s.wv.tr.ext + ' ' + s.cu + ' R ' + s.R; };
window.RUNW = n => { const W = G.Walk, p = W.p, [x, y, z] = G.__cam; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
window.SKY = (d, h, a) => { const p = G.Walk.p, s = G.__s, V = s.wv, cx = V.cx, cz = V.cz; p.fly = true; p.x = cx + Math.sin(a) * d; p.z = cz - Math.cos(a) * d; p.y = s.y + h; p.yaw = Math.atan2(cx - p.x, cz - p.z); p.pitch = -Math.atan2(h, d); G.__cam = [p.x, p.y, p.z]; return RUNW(30); };
window.LANE = () => { const s = G.__s, V = s.wv, p = G.Walk.p; let b = null, bl = 0; for (const q of V.st) { if (q.art || q.ring) continue; let l = 0; for (let i = 2; i < q.p.length; i += 2) l += Math.hypot(q.p[i] - q.p[i - 2], q.p[i + 1] - q.p[i - 1]); if (l > bl) { bl = l; b = q; } }
  const P = b.p, k = Math.min(P.length - 4, 6), x = P[k], z = P[k + 1], ux = P[k + 2] - x, uz = P[k + 3] - z, l = Math.hypot(ux, uz) || 1; p.fly = true; p.x = x - ux / l * 30; p.z = z - uz / l * 30; p.y = G.Walk.w.T.at(p.x, p.z) + 16; p.yaw = Math.atan2(ux, uz); p.pitch = -.2; G.__cam = [p.x, p.y, p.z]; return RUNW(30); };
window.SETH = t => { const W = G.Walk, L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; }; 1`.replace(/\n/g, ' ');
const day = core => `(()=>{ G.Walk.night = false; G.Fp.on = false; G.Wx && G.Wx.setMode && G.Wx.setMode(1); SETH(10.5); return TW(${JSON.stringify(core)}) })()`;
const scene = (id, seed, core, shots) => ({ id, start: [...game({ ...TOWN, site: ['town'] }, seed), LIB, day(core), 'wait:3000'], shots });
const sky = (name, title, d, h, a) => ({ name, title, steps: [`SKY(${d}, ${h}, ${a})`, LOAD, 'wait:20000'] });
export default { scenes: [
  scene('burg', 20261201, 'burg', [sky('town-burg', 'A medieval town: crooked lanes round the market, the line of the old wall as a ring road, suburbs grown along the roads out', 260, 620, .6),
    { name: 'town-lane', title: 'A lane of the old town bends with the land', steps: ['LANE()', LOAD, 'wait:20000'] }]),
  scene('medina', 20261201, 'medina', [sky('town-medina', 'A medina: winding lanes that branch and end in courts, a few through streets to the gates', 260, 620, 2.2)]),
  scene('grid', 20261201, 'indies', [sky('town-grid', 'A planned town: a grid round the main square, curved suburbs with loops beyond it', 280, 700, 4)]),
  scene('strip', 20261139, 'strip', [sky('town-strip', 'A street town stretched along the shore: long streets with the water, short ones down to it', 280, 700, 1.2)]),
] };
