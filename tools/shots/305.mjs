// v305: the big map in two modes: 🎮 play (the joystick ring, the actions, an arrow to the destination) and 🗺 the map (+ − 🎯 🔍, 🎮 Play, the list of places)
import { game } from './lib.mjs';
const P = { type: 'cottage', floors: 2, beds: 3, baths: 2, size: 1, garage: 1, garden: 2, pool: 0, trees: 2, flowers: 1, terrace: 1, fence: 1, furnish: 1, roof: 'any', style: 'any', site: ['town'], biome: 'meadow', town: 2, pets: 1 };
const PLAY = `(()=>{ const B = G.BigMap; if (!B.on) G.Walk.act('bmplay'); else if (!B.play) B.setPlay(true); return 1 })()`;
// a destination far to the east, the way to it on
const DEST = `(()=>{ const W = G.Walk, p = W.p, i = G.Navi.add(W.w, p.x + 4000, p.z + 600); G.Navi.pick(W.w, i); G.BigMap.lsig = ''; return 1 })()`;
// a finger drags the map up and to the left from the top right: the map (🗺) takes over
const DRAG = `(()=>{ const box = document.querySelector('#bmap .bmc'), pe = (t, x, y) => box.dispatchEvent(new PointerEvent(t, { pointerId: 9, clientX: x, clientY: y, pointerType: 'touch', bubbles: true })); pe('pointerdown', 700, 160); for (let i = 1; i <= 10; i++) pe('pointermove', 700 - i * 25, 160 + i * 8); pe('pointerup', 450, 240); G.BigMap.vx = G.BigMap.vz = 0; G.BigMap.zoom(G.BigMap.zt * 4); return 1 })()`;
const FIND = `(()=>{ const B = G.BigMap; B.find(true); for (let i = 0; i < 400 && B.fi < B.fc.length; i++) B.findTick(); return B.fl.length })()`;
export default {
  scenes: [
    { id: 'modes', w: 900, h: 600, start: [...game(P, 20261129, true), PLAY, DEST, 'wait:30000'], shots: [
      { name: 'map-play', title: '🎮 Play: where am I top left, 🗺️ and ✕ top right, the ring of the joystick under the thumb, the actions on the right, the arrow to the destination on the edge', steps: ['wait:1000'] },
      { name: 'map-browse', title: '🗺 The map after a finger dragged it: + − 🎯 🔍 on the right, the big 🎮 Play under the left thumb', steps: [DRAG, 'wait:12000'] },
      { name: 'map-find', title: '🔍 The places around: home, the destination, the villages and towns, nearest first; a tap flies the map there', steps: [FIND, 'wait:1500'] },
    ] },
    { id: 'phone', w: 390, h: 760, start: [...game(P, 20261129, true), PLAY, 'wait:30000'], shots: [
      { name: 'map-play-phone', title: '🎮 Play on a phone held upright', steps: ['wait:1000'] },
      { name: 'map-browse-phone', title: '🗺 The map on a phone after a drag', steps: [`(()=>{ G.BigMap.setPlay(false, true); G.BigMap.zoom(G.BigMap.zt * 3); return 1 })()`, 'wait:10000'] },
    ] },
  ],
};
