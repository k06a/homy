// v274: bridges of 12 kinds and interchanges of 10 kinds on the road network (35_span.js, worlds since GENV.gw 15)
import { game, TOWN, LOAD } from './lib.mjs';
// bridge(name, k): the camera beside the k-th nearest bridge of that kind (of the three nearest, the longest), looking at it across the gap
// exact voxels reach farther than usual (Quality.err 2.2 px): the whole of a long bridge is near
// junction(name): the camera above the nearest interchange of that kind, looking down at it along the bisector of the two roads
const CAM = `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0;
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; };
window.bridge = (name, k) => { const T = G.Walk.w.T, len = o => Math.hypot(o.r.px[o.sp.i1] - o.r.px[o.sp.i0], o.r.pz[o.sp.i1] - o.r.pz[o.sp.i0]);
  const L = G.Span.find(T, 0, 0, 6000).filter(o => o.name === name && len(o) >= (name === 'beam' || name === 'covered wooden' ? 24 : 40)).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  if (!L.length) return 'no ' + name; const dep = o => { let m = 1e9; for (let i = o.sp.i0; i <= o.sp.i1; i++) m = Math.min(m, Math.max(o.r.gn[i], o.r.wl[i] || 0)); return o.y - m; };
  const sc = o => len(o) + 3 * dep(o) - (G.Settle.at(T, o.x, o.z) ? 400 : 0), o = L.slice(k || 0, (k || 0) + 8).sort((a, b) => sc(b) - sc(a))[0], r = o.r, sp = o.sp, l = len(o) || 1; let g = o.y - dep(o);
  const tw = sp.a0 != null ? sp.a0 : sp.py ? sp.py[0] : null, fi = tw != null ? Math.min(sp.i1, Math.round(sp.i0 + tw / 16)) : -1;   /* a suspension or a cable-stayed bridge: look at the first tower */
  if (fi >= 0) { o.x = r.px[fi]; o.z = r.pz[fi]; g = (sp.yt + o.y) / 2; }
  const ux = (r.px[sp.i1] - r.px[sp.i0]) / l, uz = (r.pz[sp.i1] - r.pz[sp.i0]) / l, D = fi >= 0 ? 170 : Math.min(260, Math.max(60, l * .6 + 40));
  let best = null; for (const s of [1, -1]) for (const e of [-1, 1]) { const cx = o.x - uz * D * .6 * s + ux * D * e, cz = o.z + ux * D * .6 * s + uz * D * e, h = T.at(cx, cz); if (!best || h < best[2]) best = [cx, cz, h]; }
  const cy = Math.max(o.y + D * .28, best[2] + 40); camAt(best[0], best[1], cy, o.x, o.z, fi >= 0 ? g : (o.y * 2 + g) / 3); return name + ' at ' + [o.x, o.z, o.y].map(Math.round) + ', ' + Math.round(l) + ' cells long, ' + Math.round(dep(o)) + ' deep'; };
window.junction = name => { const T = G.Walk.w.T, L = G.Xing.find(T, 0, 0, 6000).filter(o => o.name === name).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  if (!L.length) return 'no ' + name; const o = L[0], j = o.j, E = { crossroads: 110, roundabout: 130, flyover: 220, underpass: 220, diamond: 380, dumbbell: 380, 'partial cloverleaf': 460, trumpet: 480, cloverleaf: 560, stack: 620 }[name] || 300;
  const rg = j.A.ring || j.B.ring; let bx = rg ? rg.x - o.x : j.ta[0] + j.tb[0], bz = rg ? rg.z - o.z : j.ta[1] + j.tb[1], bl = Math.hypot(bx, bz); if (bl < .2) { bx = -j.ta[1]; bz = j.ta[0]; bl = 1; } bx /= bl; bz /= bl;   /* at a ring road from outside, where the ramps are */
  const cx = o.x - bx * E * .55, cz = o.z - bz * E * .55, cy = Math.max(o.y, T.at(cx, cz)) + E * .95; camAt(cx, cz, cy, o.x + bx * E * .12, o.z + bz * E * .12, o.y); return name + ' at ' + [o.x, o.z, o.y].map(Math.round); }; 1`.replace(/\n/g, ' ');
const START = (P, seed) => [...game(P, seed), CAM, 'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); G.Quality.err=()=>2.2; G.Walk.w.lodC=260; 1', LOAD, 'wait:6000'];
const go = js => [js, LOAD, 'wait:20000', LOAD, 'wait:6000'];
const B = (name, title, k) => ({ name: 'bridge-' + name.replace(/ /g, '-'), title, steps: go(`bridge('${name}', ${k || 0})`) });
const J = (name, title) => ({ name: 'junction-' + name.replace(/ /g, '-'), title, steps: go(`junction('${name}')`) });
export default {
  scenes: [
    { id: 'bridges', start: START({ ...TOWN, town: 3 }, 20261129), shots: [
      B('steel truss', 'A steel truss over the river'),
      B('stone arch', 'A stone arch bridge in the style of the town nearby'),
      B('viaduct', 'A viaduct on tall piers across a dry gorge: the road spans it rim to rim instead of filling it'),
      B('deck arch', 'A deck arch: the arch under the road across a deep gorge'),
      B('tied arch', 'A tied arch: the arch over the deck, the deck hangs from it'),
      B('covered wooden', 'A covered wooden bridge on a country road'),
      B('bascule', 'A bascule bridge with its towers over navigable water'),
      B('pontoon', 'A pontoon bridge on floats over a lake'),
      B('beam', 'A plain beam bridge over a brook'),
      B('rope', 'A rope bridge on a footpath'),
      J('partial cloverleaf', 'A partial cloverleaf: two loops and two ramps on one side'),
    ] },
    { id: 'river', start: START({ ...TOWN, site: ['river', 'mount'], town: 3 }, 20261139), shots: [
      B('suspension', 'A suspension bridge: two towers, the main cables and the hangers over a wide gap'),
      B('cable-stayed', 'A cable-stayed bridge: fans of stays from the pylons'),
    ] },
    { id: 'junctions', start: START({ ...TOWN, site: ['mount', 'town'], town: 3 }, 99), shots: [
      J('cloverleaf', 'A full cloverleaf of two big roads'),
      J('stack', 'A stack: left turns fly over the middle on their own levels'),
      J('trumpet', 'A trumpet where a road ends at a ring road'),
      J('diamond', 'A diamond: four ramps, the ring road passes over'),
      J('dumbbell', 'A dumbbell: two roundabouts at the ends of the ramps'),
      J('roundabout', 'A roundabout with its island, the traffic goes round it'),
      J('flyover', 'A flyover: one road bridges over the other'),
      J('crossroads', 'A plain crossroads at grade'),
    ] },
  ],
};
