<<<<<<< HEAD
// v239: the start screen fits narrow phones, nothing scrolls sideways
const EN = ['wait:7000', "localStorage.setItem('hsh.lang', JSON.stringify('en')); location.reload(); 1", 'wait:9000'];
// open a tab of the options and scroll the list so the given option row is at the top
const at = (t, k) => `(() => { document.querySelectorAll('#start .otabs button')[${t}].click(); const l = document.querySelector('#start .list'), o = document.querySelector('#start [data-k="${k}"], #start [data-rk="${k}"]').closest('.opt'); l.scrollTop += o.getBoundingClientRect().top - l.getBoundingClientRect().top - 6; return 1 })()`;
const wide = "(() => { const l = document.querySelector('#start .list'); l.scrollLeft = 999; return l.scrollWidth <= l.clientWidth })()";
export default {
  scenes: [
    { id: 'narrow', start: ['size:320,568', ...EN], shots: [
      { name: 'start-320-lot', title: 'iPhone SE (320 px): the lot size scale under its name, nothing past the right edge', steps: [at(1, 'lot'), wide, 'wait:1500'] },
      { name: 'start-320-house', title: '320 px: house options wrap instead of sliding sideways', steps: [at(0, 'floors'), wide, 'wait:1500'] },
      { name: 'start-375-area', title: '375 px: floor area', steps: ['size:375,667', 'wait:800', at(0, 'area'), wide, 'wait:1500'] },
      { name: 'start-430-world', title: '430 px: world options', steps: ['size:430,932', 'wait:800', at(2, 'site'), wide, 'wait:1500'] },
      { name: 'start-landscape', title: 'A small phone on its side (568 × 320): the places nearby wrap to a second line', steps: ['size:568,320', 'wait:800', at(2, 'site'), wide, 'wait:1500'] },
    ] },
  ],
=======
// Villas come up often when the seed picks the house type (GENV.gh 3, 40_house.js pickType). The start screen with the 🎲 type, one seed after another
const base = { type: 'any', floors: 2, beds: 3, baths: 2, area: 4, lot: 5, water: ['pool'], yard: ['terrace', 'flowers'], outs: [], trees: 1, fence: 2, site: ['forest'], biome: 'any', town: 0, roof: 'any', style: 'any', extras: ['furnish'], life: [] };
const seed = (s, P = {}) => [`(()=>{ Object.assign(G.P, ${JSON.stringify(P)}); G.UIStart.setSeed(${s}); G.UIStart.render(); return 1 })()`, 'wait:35000'];
const shot = (s, title, P) => ({ name: 'villa-seed-' + s, title, steps: seed(s, P) });
export default {
  scenes: [{
    id: 'start',
    start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(base)}); G.UIStart.render(); 1`, 'wait:20000'],
    shots: [
      shot(160, 'The start screen, house type 🎲: seed 160 made a villa with a double-height room, a frame, fins, a roof deck and a sunken court'),
      shot(100, 'Seed 100: a box turned across the house flies over the pool'),
      shot(141, 'Seed 141: a crossing box with a frame and a sunken court'),
      shot(122, 'Seed 122 in the snow: a double-height living room, a framed top box'),
      shot(112, 'Seed 112: an L around the pool, a frame, fins and a roof deck'),
      shot(109, 'Seed 109: a patio villa around a court'),
      shot(134, 'Seed 134: a tropical villa under steep thatched roofs'),
    ],
  }],
>>>>>>> origin/main
};
