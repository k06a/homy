// the ☰ menu without the minimap and third person switches
import { game, TOWN } from './lib.mjs';
export default {
  start: game(TOWN, 20261129),
  shots: [
    { name: 'menu-shorter', title: 'The ☰ menu has no minimap and third person switches any more; the minimap is always in the corner', steps: [
      `G.Walk.act('menu'); 1`, 'wait:4000'] },
    { name: 'menu-third-person', title: 'Third person is switched by the 🎥 button; while it is on the menu offers 🎲 for another character', steps: [
      `G.Walk.act('tp'); 1`, 'wait:8000'] },
  ],
};
