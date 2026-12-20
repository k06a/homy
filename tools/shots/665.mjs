// Build 665: three times the flora (33_species.js, worlds since FLORA_GW): new species of trees, rosettes on a stem, bushes of new
// forms, climbers on trees. The places are found in the page: the nearest tree of the world that answers the question of the shot.
import { game, TOWN, LOAD } from './lib.mjs';
const P = b => ({ ...TOWN, site: ['forest'], biome: b, town: 0 });
// findT: the nearest tree further than 120 cells from the home that answers ok(t, climber) and stands in the open (no giant near, no tree as tall beside it); the eye stands k heights off it, looking at its middle
const HELP = `(()=>{ const W = G.Walk; window.eyeAt = (x, y, z, tx, ty, tz) => { const p = W.p; p.fly = true; p.x = x; p.z = z; p.y = y - 8; p.vy = 0; W.eyeY = y; p.yaw = Math.atan2(tx - x, tz - z); p.pitch = Math.atan2(ty - y, Math.hypot(tx - x, tz - z)); return 1; };
  window.hourAt = (D, h) => { const L = G.Life; L.T = D * 24 + h; L.h = h; W.dayT = h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360; G.Sky.t = null; return 1; };
  window.findT = (ok, k, up) => { const T = W.w.T; let best = null, bd = 1e9; for (const open of [1, 0]) if (!best) for (const t of T.smalls(-1500, -1500, 1500, 1500, [])) { if (!t.sp || !ok(t, G.Vine.of(T, t))) continue; const d = Math.hypot(t.x, t.z); if (d < 120 || d >= bd) continue; if (!open) { bd = d; best = t; continue; } if (T.giants(t.x - 90, t.z - 90, t.x + 90, t.z + 90, []).length) continue; if (T.smalls(t.x - 45, t.z - 45, t.x + 45, t.z + 45, []).some(o => o !== t && o.H > Math.max(24, t.H * .8) && Math.hypot(o.x - t.x, o.z - t.z) < 45)) continue; bd = d; best = t; }
    window.FT = best; if (!best) return 'none'; const t = best, a = (t.seed & 7) * .8; eyeAt(t.x + Math.cos(a) * (t.H * k + 8), t.y + t.H * up + 9, t.z + Math.sin(a) * (t.H * k + 8), t.x, t.y + t.H * .5, t.z);
    return JSON.stringify({ x: t.x, z: t.z, sp: t.sp, H: t.H, vn: G.Vine.of(T, t) }); };
  return 1; })()`.replace(/\n/g, ' ');
const at = (code, settle = 25000) => [code, 'wait:4000', LOAD, 'wait:' + settle];
const SM = ['rowan', 'hawthorn', 'cherry', 'pear', 'plum', 'yew', 'juniper', 'poplar'];
export default {
  scenes: [
    { id: 'meadow', w: 1180, h: 760, start: [...game(P('meadow'), 20261219), HELP, 'hourAt(40, 13)', ...at(`findT((t, v) => v && !t.st && t.H > 40 && G.SP[t.sp].f === 'b', .5, .3)`, 30000)], shots: [
      { name: 'climber-temperate', note: 4, title: 'A climber on a tree of the temperate land: it grows up the trunk of its host, cell by cell beside the wood', steps: [] },
      { name: 'small-trees', note: 1, title: 'One of the new small trees that mix into the woods and stand in open land', steps: at(`findT(t => ${JSON.stringify(SM)}.includes(t.sp) && t.H > 20, .9, .5)`) },
    ] },
    { id: 'tropic', w: 1180, h: 760, start: [...game(P('tropic'), 20261220), HELP, 'hourAt(40, 13)', ...at(`findT(t => t.sp === 'tfern' || t.sp === 'banana', .8, .8)`, 30000)], shots: [
      { name: 'rosette', note: 2, title: 'A rosette on a stem in the jungle: fronds leave the top of a bare trunk all round and bow down', steps: [] },
      { name: 'liana', note: 4, title: 'A twiner of the jungle winds round the trunk, its shoots hang from the crown', steps: at(`findT((t, v) => (v === 'liana' || v === 'bougain') && t.H > 40 && G.SP[t.sp].f === 'b' && !G.SP[t.sp].st, .6, .3)`) },
    ] },
    { id: 'sakura', w: 1180, h: 760, start: [...game(P('sakura'), 20261221), HELP, 'hourAt(40, 13)', ...at(`findT((t, v) => v === 'wisteria' && t.H > 30 && G.SP[t.sp].f === 'b', .5, .3)`, 30000)], shots: [
      { name: 'wisteria', note: 4, title: 'Wisteria on a tree of the sakura land: racemes of flowers hang from the boughs', steps: [] },
    ] },
    { id: 'autumn', w: 1180, h: 760, start: [...game(P('autumn'), 20261222), HELP, 'hourAt(40, 13)', ...at(`findT((t, v) => v === 'creeper' && t.H > 36 && !t.st, .5, .3)`, 30000)], shots: [
      { name: 'creeper-autumn', note: 4, title: 'A creeper turned red in the autumn land', steps: [] },
    ] },
  ],
};
