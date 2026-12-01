// v258: squares and parks from independent parts, fountains with running water, pigeons on squares and in parks, townsfolk who feed them
import { game, TOWN, LOAD } from './lib.mjs';
// TW: towns round the home, nearest first. go(s, h): to town s at hour h (clear sky, no own hands). cam(x, z, y, tx, tz, ty): the flying camera
// at (x, y, z) looking at (tx, ty, tz), heights above the town's ground. tk(n): n steps of 1/30 s with the camera held still.
const LIB = `(()=>{ const W = G.Walk, w = W.w; G.Fp.on = false; G.Wx.hold = 0; G.Wx.bolts.length = 0; G.Wx.setMode(1);
  const T = []; for (let gz = -7; gz <= 7; gz++) for (let gx = -7; gx <= 7; gx++) { const s = G.Settle.cell(w.T, gx, gz).s; if (s && s.kind >= 1) T.push(s); }
  T.sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)); window.TW = T;
  window.PL = s => G.Settle.plan(w, s);
  window.setH = t => { const L = G.Life, h0 = L.hourOf(W.dayT || 0); let d = 0; while (L.hourOf(d + 1) < t && d < 1e5) d++; W.dayT = d; L.T += t - h0; L.h = t; return 1; };
  window.cam = (x, z, y, tx, tz, ty) => { const p = W.p, gy = window.S.y; W.night = false; p.fly = true; Object.assign(p, { x, z, y: gy + y, vy: 0 }); p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); return 1; };
  window.tk = n => { const p = W.p, x = p.x, y = p.y, z = p.z; for (let i = 0; i < n; i++) { W.update(1 / 30); p.x = x; p.y = y; p.z = z; p.vy = 0; } return 1; };
  window.go = (s, h) => { window.S = s; G.Fp.on = false; cam(s.x + 30, s.z + 30, 40, s.x, s.z, 0); setH(h); tk(30); return s.name + ' ' + s.style + ' ' + s.layout; };
  window.sqOf = s => PL(s).flocks.find(f => f.sq);
  return T.length + ' towns: ' + T.slice(0, 12).map(s => s.style + '/' + s.layout).join(' '); })()`.replace(/\n/g, ' ');
// the town to show: the nearest with a square (and jets when j), of a style not shown yet
const PICK = (j, styles) => `(()=>{ window.SEEN = window.SEEN || []; const ok = s => { const P = PL(s), f = sqOf(s); return f && f.r >= 14 && !SEEN.includes(s.style) && (!${j} || P.jets.some(q => Math.hypot(q.x - f.x, q.z - f.z) < 20)) && (${JSON.stringify(styles || null)} || [s.style]).includes(s.style); };
  const s = TW.find(ok) || TW.find(s => sqOf(s)); SEEN.push(s.style); return go(s, 11); })()`.replace(/\n/g, ' ');
// the square from above at the corner, and low by the centrepiece
const SQ_HIGH = `(()=>{ const f = sqOf(S), r = Math.max(30, f.r * 2.1); cam(f.x + r * .98, f.z + r * .36, r * .8, f.x, f.z, 0); tk(150); return 1; })()`;
const SQ_LOW = `(()=>{ const f = sqOf(S); cam(f.x + 15, f.z + 11, 5, f.x, f.z, 3); tk(150); return 1; })()`;
// a park of the first of the flavours fls found round the home, from above
const PARK = fls => `(()=>{ for (const fl of ${JSON.stringify(fls)}) for (const s of TW) { const k = PL(s).parks.find(k => k.fl === fl); if (k) { go(s, 11); const r = Math.max(k.w, k.d); cam(k.x + r * .45, k.z + r * .55, r * .6, k.x, k.z, 0); tk(150); return s.name + ' ' + k.fl; } } return 'no park'; })()`;
// somebody who sits on a bench of a square or a park and feeds the pigeons: the hour is set into the visit, the camera beside the bench
const FEED = `(()=>{ for (const s of TW.slice(0, 8)) { const P = PL(s), F = G.Folk.pop(P, s), D = G.Folk.dayN();
    for (const sq of [1, 0]) for (let dd = 0; dd < 3; dd++) for (const ag of F) { const V = G.Folk.day(P, ag, D + dd).V, v = V.find(v => v.id === 'birds' && v.t - v.s > .25 && (!sq || v.p.seat && v.p.seat.sq)); if (!v) continue;
      go(s, 11); G.Life.T += dd * 24; setH(v.s + .12); const q = v.p.seat || v.p, a = (q.yaw || 0); cam(q.x + Math.sin(a) * 8 + Math.cos(a) * 5, q.z + Math.cos(a) * 8 - Math.sin(a) * 5, 5, q.x + Math.sin(a) * 3, q.z + Math.cos(a) * 3, 0);
      tk(420); window.FD = q; return s.name + ' ' + ag.name + ' ' + G.Folk.hm(v.s); } } return 'nobody feeds'; })()`.replace(/\n/g, ' ');
// the player runs through a flock: the pigeons take off; the camera turns back to them
const SCATTER = `(()=>{ const f = sqOf(S), W = G.Walk, p = W.p; setH(10.5); cam(f.x - 20, f.z - 3, 1.6, f.x, f.z - 3, 1.6); tk(240);
  for (let i = 0; i < 40; i++) { p.x += .7; p.y = S.y + 1.6; W.update(1 / 30); } cam(f.x + 10, f.z - 11, 2.5, f.x, f.z, 4); tk(8); return 1; })()`.replace(/\n/g, ' ');
const ROUND = 'wait:22000';
export default {
  start: [...game(TOWN, 20261133), LIB, 'wait:3000'],
  shots: [
    { name: 'square-fountain', title: 'A town square at eleven in the morning: paving in a pattern, a fountain with running water in the middle, benches facing it, flower beds, lamps and a ring of trees; people stroll round it and pigeons peck', steps: [PICK(1), LOAD, SQ_HIGH, ROUND] },
    { name: 'fountain-water', title: 'Close by the fountain: water rises from the spout and falls from the rims of the bowls, people rest on the benches', steps: [SQ_LOW, ROUND] },
    { name: 'pigeons-scatter', title: 'Run through a flock and the pigeons fly up, circle and land again', steps: [SCATTER, 'wait:15000'] },
    { name: 'feeding-pigeons', title: 'A neighbour sits on a bench feeding the pigeons: crumbs fly from the hand and birds come in for the bread', steps: [FEED, LOAD, 'tk(60)', ROUND] },
    { name: 'square-2', title: 'Another style, another square: its own paving, centrepiece, colours and trees', steps: [PICK(0), LOAD, SQ_HIGH, ROUND] },
    { name: 'square-3', title: 'And another one', steps: [PICK(0), LOAD, SQ_HIGH, ROUND] },
    { name: 'park-formal', title: 'A formal park: parterres in clipped hedges, topiary, urns and a fountain on the cross of the paths', steps: [PARK(['formal']), LOAD, ROUND] },
    { name: 'park-english', title: 'An English park: a winding path, a pond with a bridge, a rotunda, rose arches, flower beds and groves', steps: [PARK(['english']), LOAD, ROUND] },
    { name: 'park-other', title: 'A park of another kind: Japanese with a rock garden and a tea house, an oasis with rills, tropical or woodland', steps: [PARK(['zen', 'oasis', 'tropic', 'wood']), LOAD, ROUND] },
  ],
};
