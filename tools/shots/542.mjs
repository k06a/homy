// 1. The ride of an arrested player comes back on its road (Law.restore): the home of tools/pose.test.mjs; the piece of road is "not
//    there yet" for a second of the game by the question the game itself asks (Town.loaded), as when a worker's land comes a moment
//    after the land under the player. The car is kept where it came back (its way is taken away) and looked at from behind.
// 3. The phone at both ends of the budget ladder: tools/shots/phone.mjs.
import { phone } from './phone.mjs';
import { game, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const JAIL = `(()=>{ const W = G.Walk, L = G.Law, p = W.p, T = G.Town, B = G.Roads.snap(W.w.T, p.x, p.z, 60), was = T.loaded; G.Quality.lock = 6; G.Wx.mode = 1; G.Wx.dirty = true; W.night = false;
  T.loaded = function (x, z) { return B && Math.hypot(x - B.x, z - B.z) < 8 ? false : was.call(this, x, z); };
  if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } L.reset(W.w); G.Ent.kinds.law.load([{ s: 3 }], 1, W.w); for (let i = 0; i < 30; i++) W.update(1 / 30); window.waited = !!L.pend && !L.car; console.log('the ride waits for its road: ' + window.waited); T.loaded = was; return 1 })()`.replace(/\n/g, ' ');
const LOOK = `(()=>{ const W = G.Walk, c = G.Law.car; c.lg = null; c.v = 0; if (!W.tp) W.act('tp'); W.tpZ = 3; W.p.pitch = -.35; for (let i = 0; i < 20; i++) W.update(1 / 30); return 1 })()`;
export default { scenes: [
  { id: 'ride', start: game(P, 20261129), shots: [
    { name: 'ride-back-on-road', note: 1, title: 'A ride of the arrested player that came back before its piece of road was loaded: it waited for the road and stands on it (it used to be put inside the house, and was thrown onto the roof)', steps: [JAIL, 'until:!G.Law.pend && !!G.Law.car', LOOK, LOAD, 'wait:8000'] },
  ] },
  ...phone(3).scenes,
] };
