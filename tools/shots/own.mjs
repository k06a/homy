// One owner for every place (src/game/32_own.js): the state of loading in which a phone showed houses that flicker, staged.
// A house of a town seen from a phone (its far layer on). Round the player the 0.8 m tiles are back as they are kept on an
// approach, the 0.4 m tiles are held away as if they were still on their way, and every tile counts as "one column to go":
// the exact voxels of the houses are all drawn, and the coarse copy of the same houses has not left yet. Up to build 579 that
// copy was drawn over them (its cubes stand out in front of every wall set back); now it is cut out of every built column.
// The lists of the builds that show these pictures call own(note) (see 528.mjs for the pattern).
import { game, TOWN, LOAD } from './lib.mjs';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const PRE = `Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined });`;
export const SEED = 20261137;
// stand in the street, noon, fair weather; the quality held against the frame rate of a software renderer
export const LOOK = (dx, dz, up, yaw, pitch) => `(()=>{ const W = G.Walk, p = W.p; G.Quality.lock = 4; G.Wx.mode = 1; G.Wx.dirty = true; W.night = false; W.dayT = 400; if (!p.fly) W.act('fly'); window.OX = window.OX ?? p.x; window.OZ = window.OZ ?? p.z; window.OY = window.OY ?? p.y; p.x = OX + ${dx}; p.z = OZ + ${dz}; p.y = OY + ${up}; p.yaw = ${yaw}; p.pitch = ${pitch}; clearInterval(window.OH); window.OH = setInterval(() => { p.vy = 0; p.y = OY + ${up}; }, 30); return 1 })()`;
// the state: r tiles round the player
export const STAGE = (r = 2) => `(()=>{ const w = G.Walk.w, p = G.Walk.p, T = 64, tx = Math.floor(p.x / T), tz = Math.floor(p.z / T), key = (a, b) => (a + 32768) * 65536 + (b + 32768), held = new Set();
  for (let b = -${r}; b <= ${r}; b++) for (let a = -${r}; a <= ${r}; a++) held.add(key(tx + a, tz + b));
  const fr = w.fineReady.bind(w); w.fineReady = (a, b) => !held.has(key(a, b)) && fr(a, b);
  const lp = w.lodPlan.bind(w), drop = () => { for (const k of held) { const l = w.lods[0].get(k); if (l) { l.mesh.free(); w.lods[0].delete(k); } } };
  w.lodPlan = () => { lp(); const f = t => t[0] || !held.has(key(t[1], t[2])); w.ltodo = w.ltodo.filter(f); w.lloc = w.lloc.filter(f); }; w.lplan = null; drop(); setInterval(drop, 30);
  const one = new Set(); for (const k of held) { const a = (Math.floor(k / 65536) - 32768) >> 1, b = (k % 65536 - 32768) >> 1; one.add(key(a, b)); }
  for (const k of one) if (!w.lods[1].has(k)) w.lodOne([1, Math.floor(k / 65536) - 32768, k % 65536 - 32768]);
  if (G.FarLayer.factor(G.Walk.cam, w) < 2) G.FarLayer.factor = () => 3;
  return w.lods[1].size })()`.replace(/\n/g, ' ');
const scene = (note, id, name, title, look) => ({ id, w: 393, h: 852, dpr: 2, ua: UA, pre: PRE, start: [...game({ ...TOWN, biome: 'snow' }, SEED), LOOK(...look), 'wait:15000', LOAD, 'wait:20000', LOAD], shots: [
  { name, note, title, steps: [STAGE(), 'wait:25000'] },
] });
export const VIEW = [0, 0, 10, .6, -.15];
export const own = note => ({ scenes: [
  scene(note, 'own', 'own-loading', 'A house seen from a phone while the land round it is still loading: it is drawn once, by its exact voxels (the coarse copy of the same place, which used to show as stripes over the windows and the eaves, is cut out of every built column)', VIEW),
] });
