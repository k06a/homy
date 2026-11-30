// v169: landforms (src/game/31_terrforms.js, 79_volc.js): a volcano with lava flows and an eruption, a table land with a canyon,
// a rift, a sinkhole, caves; the "Relief" row of the world creation screen. Every landform is asked for by the option, so it stands
// by the house; the camera finds them through the generator (T.hfm: 0 volcano, 1 sinkhole, 2 rift; T.hp the table land).
import { game, view, LOAD } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, area: 3, lot: 4, site: ['town'], biome: 'meadow', town: 1, relief: ['canyon', 'cave', 'volcano', 'rift', 'sink'] };
// look from [x, z, y] at [tx, tz, ty]: fn(T, V, S, F, C) returns the six numbers
const look = (fn, secs = 0, settle = 30000) => view(`G => { const T = G.Walk.w.T, H = T.hfm, a = (${fn})(T, H.find(f => f.t === 0), H.find(f => f.t === 1), H.find(f => f.t === 2), T.hp); return [a[0], a[1], a[2], Math.atan2(a[3] - a[0], a[4] - a[1]), Math.atan2(a[5] - a[2], Math.hypot(a[3] - a[0], a[4] - a[1]))]; }`, secs, settle, true);
const QUIET = 'G.Volc.shift = 0; G.Life.T = Math.floor(G.Life.T / 24) * 24 + ((G.Walk.w.T.hfm[0].h0 + 12) % 24); 1';   // the volcano rests: half a day from its eruption
export default {
  scenes: [
    { id: 'start', start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(4242); G.UIStart.render(); 1`, 'wait:25000', 'until:!G.UIStart.tq.length && !G.UIStart.tj'],
      shots: [{ name: 'relief-option', title: 'World creation: the new Relief row. What is ticked stands in sight of the house, and the choice is a part of the seed', steps: [`(()=>{ const e=[...document.querySelectorAll('.opts *')].find(e=>/Relief/.test(e.textContent)&&e.children.length<3); if(e) e.scrollIntoView({block:'center'}); return 1 })()`, 'wait:8000'] }] },
    { id: 'world', start: [...game(P, 4242), 'G.Quality.lock = 5; 1', QUIET],
      shots: [
        { name: 'volcano', title: 'A volcano behind the garden: a cone of basalt and ash, lava flows in their beds, smoke over the crater', steps: look('(T, V) => [V.x + (T.lx / 2 - V.x) * .45, V.z + (T.lz / 2 - V.z) * .45, 250, V.x, V.z, V.lv - 75]') },
        { name: 'crater', title: 'The crater: a lake of lava under the rim, the main flow leaves through the notch', steps: look('(T, V) => [V.x + Math.cos(V.a0 + 2.4) * 95, V.z + Math.sin(V.a0 + 2.4) * 95, V.lv + 70, V.x, V.z, V.lv]') },
        { name: 'eruption', title: 'Once a game day the volcano erupts: a fountain of lava, a column of ash, bombs, and the lava runs farther down', steps: ['G.Volc.go(.9); 1', ...look('(T, V) => [V.x + (T.lx / 2 - V.x) * .42, V.z + (T.lz / 2 - V.z) * .42, 250, V.x, V.z, V.lv + 5]', 6, 20000)] },
        { name: 'eruption-night', title: 'The same eruption at night: lava glows by itself', steps: ['G.Volc.go(1.1); 1', ...look('(T, V) => [V.x + (T.lx / 2 - V.x) * .36, V.z + (T.lz / 2 - V.z) * .36, 250, V.x, V.z, V.lv]', 6, 4000), 'G.Walk.night = true; G.Walk.dayT = 1260; 1', 'wait:25000'] },
        { name: 'canyon', title: 'A table land of red layered rock, cut by a canyon with a river at the bottom', steps: [QUIET, 'G.Walk.night = false; G.Walk.dayT = 400; 1', ...look('(T, V, S, F, C) => [C.x + 230, C.z + 330, 210, C.x, C.z, 70]')] },
        { name: 'canyon-floor', title: 'On the floor of the canyon: the river, a bank, the walls in two steps with a bench between them', steps: look('(T, V, S, F, C) => [C.x + 6, C.z + 4, 66, C.x - 60, C.z - 40, 80]') },
        { name: 'rift', title: 'A rift: one side of the land has risen, and a deep dry crack gapes along the fault', steps: look('(T, V, S, F) => [F.x + F.ax * (F.L * .5 + 40), F.z + F.az * (F.L * .5 + 40), 120, F.x, F.z, 50]') },
        { name: 'sinkhole', title: 'A sinkhole: sheer walls of rock and water at the bottom', steps: look('(T, V, S) => [S.x - 75, S.z + 75, 150, S.x, S.z, 62]') },
        { name: 'cave', title: 'A cave: a passage tall enough to walk, with stalagmites, glowing mushrooms and crystals', steps: look('T => { const c = T.caves(-1500, -1500, 1500, 1500, []).filter(c => !c.wet && c.n.length > 60).sort((a, b) => b.n.length - a.n.length)[0], n = c.n, i = 12; return [n[i], n[i + 2], n[i + 1], n[i + 16], n[i + 18], n[i + 17]]; }') },
        { name: 'cave-mouth', title: 'The mouth of a cave in a slope', steps: look('T => { for (const c of T.caves(-1500, -1500, 1500, 1500, []).filter(c => !c.wet && c.n.length > 40).sort((a, b) => b.n.length - a.n.length)) { const n = c.n, dx = n[0] - n[4], dz = n[2] - n[6], d = Math.hypot(dx, dz) || 1, x = n[0] + dx / d * 20, z = n[2] + dz / d * 20, y = n[1] + 5; if (T.at(x, z) < y - 4 && T.at(n[0] + dx / d * 14, n[2] + dz / d * 14) < y - 4) return [x, z, y, n[4], n[6], n[5]]; } }') },
      ] },
  ],
};
