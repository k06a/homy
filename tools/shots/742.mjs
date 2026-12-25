// Build 742: a home entered at once is furnished (tools/homefurn.test.mjs). The house is made anew and "Create" is pressed before the start
// screen has furnished it; the eye stands in a corner of the largest room of the ground floor and looks across it.
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 1, beds: 2, baths: 1, area: 3, extras: ['furnish'], lot: 5, water: [], outs: [], yard: ['terrace'], trees: 1, fence: 1, roof: 'any', style: 'any', site: ['forest'], biome: 'meadow', town: 1, nb: 'none' };
const EARLY = `(()=>{ const d = G.UIStart.demo; d.lotSig = ''; G.UIStart.build(); G.Game.play(); return 1 })()`;
const ROOM = `G => { const w = G.Walk.w, r = w.meta.rooms.filter(r => r[0] === 0).sort((a, b) => (b[4] - b[2]) * (b[5] - b[3]) - (a[4] - a[2]) * (a[5] - a[3]))[0]; console.log('room', r.join()); return [w.meta.ox + r[2] + 4, w.meta.oz + r[3] + 4, w.meta.spawn.y + 1, Math.atan2(r[4] - r[2], r[5] - r[3]), -.2]; }`;
const start = game(P, 20261202);
export default {
  start: [...start.map(s => typeof s === 'string' && s.includes('G.Game.play()') ? s.replace('G.Game.play()', EARLY) : s), '(()=>{ G.Fp.on = false; return 1 })()', LOAD],
  shots: [{ name: 'home-furnished-at-once', note: 0, title: '🛋️ The home is furnished even when Create is pressed at once', steps: [...view(ROOM, 0, 20000)] }],
};
