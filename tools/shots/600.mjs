// build 600: whatever does not fit scrolls (scrollsAt, src/game/00_util.js; the touch guard of the page, src/game/99_main.js): the book
// of finds under a finger, on a phone held upright and on its side. Every picture is taken after a real drag of a finger.
import { game, TOWN } from './lib.mjs';
const OPEN = `(()=>{ const F = G.Finds; G.Walk.menu(0); document.querySelector('#menu').classList.add('hidden'); F.open(); return 1 })()`;
const SEC = `(()=>{ const F = G.Finds; F.act('fd-sec', { dataset: { k: 'animal' } }); return 1 })()`;
export default {
  scenes: [
    { id: 'phone', w: 430, h: 860, start: game(TOWN, 20261129), shots: [
      { name: 'finds-sections-top', title: 'The book of finds on a phone: the sections do not all fit the panel', note: 1, steps: ['wait:4000', OPEN, 'wait:3000'] },
      { name: 'finds-sections-scrolled', title: 'A finger moved up over the sections: the panel scrolls to the last of them (it stood still before)', note: 1, steps: ['drag:215,560,215,200,400', 'wait:3000'] },
      { name: 'finds-shelves-scrolled', title: 'The shelves of a section scroll the same way', note: 1, steps: [SEC, 'wait:2000', 'drag:215,600,215,200,400', 'wait:4000'] },
    ] },
    { id: 'side', w: 860, h: 430, start: game(TOWN, 20261129), shots: [
      { name: 'finds-side-scrolled', title: 'A phone on its side shows a few rows of the sections at a time; a finger reaches the rest', note: 1, steps: ['wait:4000', OPEN, 'wait:2000', 'drag:430,330,430,120,400', 'wait:3000'] },
    ] },
  ],
};
