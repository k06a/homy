// build 462: ☰ menu with the ⚙️ System tab (version, what is new, crashes, error report, log, language, device), no 📷 photo tile
import { game, TOWN } from './lib.mjs';
const tab = t => `(()=>{const W=G.Walk; W.night=false; W.helpOn=false; W.mtab='${t}'; W.menu(1); return 1})()`;
export default {
  scenes: [
    { id: 'phone', w: 430, h: 860, start: game(TOWN, 20261139), shots: [
      { name: 'menu-system', title: 'The new ⚙️ System tab: version and updates, what is new, crashes and the log, language, the device', note: 1, steps: [tab('s'), 'wait:3000'] },
      { name: 'menu-screen', title: 'Screen and sound now holds only the picture and the sound; three tiles on top, no Photo', note: 2, steps: [tab('d'), 'wait:3000'] },
      { name: 'menu-world', title: 'The World tab, unchanged, next to the new tab strip', note: 2, steps: [tab('w'), 'wait:3000'] },
    ] },
    { id: 'small', w: 320, h: 568, start: game(TOWN, 20261139), shots: [
      { name: 'menu-system-320', title: 'The System tab on the smallest phone (320 px): five tabs fit', note: 1, steps: [tab('s'), 'wait:3000'] },
    ] },
  ],
};
