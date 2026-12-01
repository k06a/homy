// v197: the menu in tabs that fits any screen, the start screen in three parts, the smooth big map
import { game, TOWN } from './lib.mjs';
const EN = ['wait:7000', "localStorage.setItem('hsh.lang', JSON.stringify('en')); location.reload(); 1", 'wait:9000'];
const tab = i => `document.querySelectorAll('#start .otabs button')[${i}].click(); 1`;
const menu = t => `(() => { const W = G.Walk; W.mtab = '${t}'; W.helpOn = false; W.menu(1); })(); 1`;
export default {
  scenes: [
    { id: 'start', start: ['size:430,740', ...EN], shots: [
      { name: 'start-house', title: 'New world, part 1 of 3: the house', steps: [tab(0), 'wait:1500'] },
      { name: 'start-lot', title: 'Part 2: the lot', steps: [tab(1), 'wait:1500'] },
      { name: 'start-world', title: 'Part 3: the world', steps: [tab(2), 'wait:1500'] },
      { name: 'start-folded', title: 'A tap on the header folds the options', steps: ["document.querySelector('#start [data-act=new]').click(); 1", 'wait:1200'] },
    ] },
    { id: 'menu', start: ['size:430,740', ...game(TOWN, 20261129), 'wait:2000'], shots: [
      { name: 'menu-world', title: 'Menu on the largest iPhone inside the browser: World', steps: [menu('w'), 'wait:800'] },
      { name: 'menu-controls', title: 'Controls', steps: [menu('c'), 'wait:800'] },
      { name: 'menu-screen', title: 'Screen and sound', steps: [menu('d'), 'wait:800'] },
      { name: 'menu-landscape', title: 'The same phone on its side: two columns', steps: ['size:932,380', 'wait:1500', menu('d'), 'wait:800'] },
      { name: 'map', title: 'The big map between two levels of detail', steps: ['size:430,740', "G.Walk.menu(); G.Walk.act('mm'); 1", 'wait:6000', 'G.BigMap.zoom(11, 215, 370, true); 1', 'wait:4000'] },
    ] },
  ],
};
