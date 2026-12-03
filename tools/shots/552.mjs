// build 552: the book of finds (src/game/79_finds.js): 📖 in ☰, found by sight, silhouettes for what is not found yet, the place on the big map
import { game, TOWN } from './lib.mjs';
// fd(n): n steps of the book's own clock (a software renderer draws a frame a second, the hold of a sight is half a second of the game)
const LIB = `window.fd = n => { const F = G.Finds; for (let i = 0; i < n; i++) F.tick(.05, G.Walk.p); return F.n + 1; }; 1`;
const OPEN = `(()=>{ const F = G.Finds; G.Walk.menu(0); document.querySelector('#menu').classList.add('hidden'); F.open(); return 1 })()`;
// the section with the most finds, the card of one of them open
const BEST = `(()=>{ const F = G.Finds, s = F.secs.filter(s => s.k !== 'place').sort((a, b) => b.got - a.got)[0]; F.act('fd-sec', { dataset: { k: s.k } }); const k = [...F.got.keys()].find(k => F.by.get(k).sh.sec === s); F.act('fd-k', { dataset: { k } }); return 1 })()`;
// out of the garden: along the street and to the neighbours, standing a moment in each place
const WALK = `(()=>{ const W = G.Walk, p = W.p, F = G.Finds, x0 = p.x, z0 = p.z; p.fly = true; for (const [dx, dz] of [[0, -30], [-60, -30], [-60, 10], [60, -30], [0, -120], [0, -260]]) { p.x = x0 + dx; p.z = z0 + dz; for (let i = 0; i < 60; i++) F.tick(.05, p); } p.x = x0; p.z = z0; p.fly = false; return 1 })()`;
export default {
  scenes: [
    { id: 'desk', start: [...game(TOWN, 20261129, true), LIB], shots: [
      { name: 'finds-said', title: 'What the player sees for the first time is a find: one line says the newest by name, how many more, and found against known', note: 1,
        steps: ['wait:4000', 'fd(1)', 'wait:3000', 'G.Finds.sayT = 0; fd(400)', `document.querySelector('#toast').classList.remove('hidden'); 1`, 'wait:1500'] },   // (the line is gone by the time a software renderer has drawn the frame: shown again)
      { name: 'finds-menu', title: 'The 📖 tile of the menu opens the book of finds', note: 2, steps: [`(()=>{const W=G.Walk; W.night=false; W.helpOn=false; W.menu(1); return 1})()`, 'wait:3000'] },
      { name: 'finds-book', title: 'The book: every section of the catalog and the places of the world, found against known', note: 2, steps: [WALK, OPEN, 'wait:3000'] },
      { name: 'finds-shelf', title: 'A section by shelves: a found kind with its picture, a black silhouette for what is not found yet; the card says when and where it was first seen', note: 3,
        steps: [BEST, 'wait:6000'] },
      { name: 'finds-places', title: 'Places are found by standing in them: the forms of the land, the biomes, the odd things of the wild, venues and settlements', note: 4,
        steps: [`(()=>{ const F = G.Finds; F.act('fd-up'); F.act('fd-sec', { dataset: { k: 'place' } }); const k = [...F.got.keys()].find(k => !F.by.get(k).it); if (k) F.act('fd-k', { dataset: { k } }); return 1 })()`, 'wait:4000'] },
      { name: 'finds-map', title: '🗺️ on the card opens the big map on the place of the find, with its sign standing there', note: 3,
        steps: [`(()=>{ G.Finds.act('fd-map'); return 1 })()`, 'wait:12000'] },
    ] },
    { id: 'phone', w: 430, h: 860, start: [...game(TOWN, 20261129), LIB], shots: [
      { name: 'finds-phone', title: 'The book on a phone', note: 2, steps: ['wait:4000', 'fd(400)', OPEN, 'wait:3000'] },
    ] },
  ],
};
