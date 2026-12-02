// v339: drivable bridges and interchanges (35_span.js): every interchange kind from above, and from the lower road the way a driver sees it
// The same places in the same worlds, so the pictures of the build before (DRY=1 BUILD=339 from a checkout of build 338) compare one to one.
import { game, TOWN, LOAD } from './lib.mjs';
// jat(x, z): the camera above the junction nearest to (x, z), looking down along the bisector of the two roads
// under(x, z): the camera at a driver's eyes on the lower road of that junction, 5 points before the crossing, looking along the road under the deck
const CAM = `window.camAt = (x, z, y, tx, tz, ty) => { const W = G.Walk, p = W.p; W.night = false; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0;
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz) || 1; p.yaw = Math.atan2(dx, dz); p.pitch = Math.atan2(ty - y, d); for (let i = 0; i < 30; i++) { W.update(1 / 60); p.x = x; p.z = z; p.y = y - 8; p.vy = 0; } return 1; };
window.jnear = (x, z) => { const T = G.Walk.w.T, L = G.Xing.find(T, x, z, 500).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); return L[0] || null; };
window.jat = (x, z) => { const T = G.Walk.w.T, o = jnear(x, z); if (!o) return 'no junction'; const j = o.j, E = { crossroads: 160, roundabout: 190, flyover: 300, underpass: 300, diamond: 460, dumbbell: 460, 'partial cloverleaf': 520, trumpet: 520, cloverleaf: 600, stack: 640 }[o.name] || 360;
  const rg = j.A.ring || j.B.ring; let bx = rg ? rg.x - o.x : j.ta[0] + j.tb[0], bz = rg ? rg.z - o.z : j.ta[1] + j.tb[1], bl = Math.hypot(bx, bz); if (bl < .2) { bx = -j.ta[1]; bz = j.ta[0]; bl = 1; } bx /= bl; bz /= bl;
  const cx = o.x - bx * E * .55, cz = o.z - bz * E * .55, cy = Math.max(o.y, T.at(cx, cz)) + E * .95; camAt(cx, cz, cy, o.x + bx * E * .12, o.z + bz * E * .12, o.y); return o.name + ' at ' + [o.x, o.z, o.y].map(Math.round); };
window.under = (x, z) => { const o = jnear(x, z); if (!o) return 'no junction'; const j = o.j; if (j.up < 0) return o.name + ': no lower road';
  const R = j.up ? j.A : j.B, c = j.up ? j.iA : j.iB, X = G.Xing, f = c - 5 < 0 ? c + 5 : c - 5, [px, pz] = X.pt(R, f), [tx, tz] = X.pt(R, c + (f < c ? 2 : -2));
  camAt(px, pz, X.hy(R, f) + 9, tx, tz, X.hy(R, c) + 9); return o.name + ': the lower road under the deck at ' + [o.x, o.z].map(Math.round); }; 1`.replace(/\n/g, ' ');
const START = (P, seed) => [...game(P, seed), CAM, 'G.Walk.night=false; G.Wx.hold=0; G.Wx.setMode&&G.Wx.setMode(1); G.Fp&&(G.Fp.on=false); G.Quality.err=()=>2.2; G.Walk.w.lodC=260; 1', LOAD, 'wait:6000'];
const go = js => [js, LOAD, 'wait:20000', LOAD, 'wait:6000'];
const J = (name, x, z, title) => ({ name: 'junction-' + name, title, steps: go(`jat(${x}, ${z})`) });
const U = (name, x, z, title) => ({ name: 'under-' + name, title, steps: go(`under(${x}, ${z})`) });
export default {
  scenes: [
    { id: 'junctions', start: START(TOWN, 99), shots: [
      J('diamond', -546, -4757, 'A diamond: the ramps run beside their roads, the asphalts touch and never lie one over the other'),
      U('diamond', -546, -4757, 'Under the diamond: the deck spans the whole lower road and its shoulders, no pier or lamp in a lane'),
      J('flyover', -250, -3715, 'A flyover: the deck covers the lower road wherever it passes under, even at a slant'),
      U('flyover', -250, -3715, 'Driving under the flyover: full width and a bus-high clearance'),
      J('dumbbell', -1130, 1293, 'A dumbbell: two roundabouts at the ends of the ramps'),
      J('roundabout', -537, 1553, 'A roundabout: no deck or rail across its island'),
    ] },
    { id: 'more', start: START(TOWN, 123456), shots: [
      J('parclo', -4585, -346, 'A partial cloverleaf on straight roads only: on a bend its loops would cut across the road'),
      U('parclo', -4585, -346, 'The lower road of the partial cloverleaf, driven under the deck'),
      J('underpass', -4231, -3086, 'An underpass: the lower road dives under in a cutting of its full width'),
    ] },
  ],
};
