// everything of playing together on the 👥 tab of the ☰ menu: invitation, QR code, name and animal, voice, friends
import { game } from './lib.mjs';
const P = { site: 'town', town: 2 };
// a tap on a button of the open menu
const tap = a => `(()=>{const b=document.querySelector('#menu [data-act=${a}]'); if(b) b.click(); return !!b})()`;
const tab = `(()=>{const W=G.Walk; W.mtab='n'; W.helpOn=false; W.menu(1); return 1})()`;
export default {
  scenes: [
    { id: 'phone', w: 390, h: 844, dpr: 2, start: [...game(P, 20261129)], shots: [
      { name: 'together-tab', title: 'Phone: ☰ → 👥 Together before sharing: guests (invite), name and animal, friends', steps: [tab, 'wait:2500'] },
      { name: 'together-open', title: 'The world opened for guests: the code with 📋 link and 🔳 QR, voice switches, close for guests', steps: [tap('net-open'), 'wait:4000'] },
      { name: 'together-qr', title: '🔳 shows the QR code right on the tab', steps: [tap('net-qr'), 'wait:2500'] },
      { name: 'together-zoo', title: 'Tap the animal next to the name to pick another one', steps: [tap('net-qr'), tap('net-zp'), 'wait:2500'] },
    ] },
    { id: 'narrow', w: 320, h: 568, dpr: 2, start: [...game(P, 20261129)], shots: [
      { name: 'together-320', title: 'The smallest phone: four tabs, the whole 👥 tab fits without scrolling', steps: [tab, tap('net-open'), 'wait:4000'] },
    ] },
    { id: 'land', w: 844, h: 390, dpr: 2, start: [...game(P, 20261129)], shots: [
      { name: 'together-landscape', title: 'Phone on its side: the 👥 tab beside the tiles', steps: [tab, tap('net-open'), 'wait:4000'] },
    ] },
  ],
};
