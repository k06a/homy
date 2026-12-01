// the crash log: the card after a crash, 🧾 next to the version in ☰ → Screen and sound, the log card behind it
import { game, TOWN } from './lib.mjs';
// game() hides #ver, #upd and #news for every other shot: show them again here
const SHOW = `for (const s of document.head.querySelectorAll('style')) if (s.textContent.length < 200 && /#news/.test(s.textContent)) s.remove();`;
// a crash cannot happen on cue in a release run: the log of this very visit (with one real error thrown by a page script) is
// stored as the log of a visit that broke off, and the card opens as it does on the next start after a crash
const CRASH = `(()=>{ ${SHOW} const s = document.createElement('script'); s.textContent = "setTimeout(function openBigMap() { throw new TypeError('demo: cannot read properties of undefined (reading \\\\'tex\\\\')'); });"; document.body.appendChild(s); return 1 })()`;
const CARD = `(()=>{ const L = G.Log; L.add('ui', 'bigmap open · ' + L.snap()); L.ctx = L.snap(); L.crash = Object.assign(JSON.parse(JSON.stringify(L.rec())), { why: 'gone', at: Date.now() }); G.News.log(true); return 1 })()`;
const MENU = `(()=>{ G.News.close(); G.Walk.act('menu'); G.Walk.act('m-tab', { dataset: { t: 'd' } }); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129)],
  shots: [
    { name: 'crash-card', title: 'After a crash the next start opens the card with the log of the visit that broke off: Copy or Share it (a .txt file on iPhone)', steps: [CRASH, 'wait:800', CARD, 'wait:1500'] },
    { name: 'menu-log-button', title: '☰ → Screen and sound: 🧾 next to the version opens the log at any time', steps: [MENU, 'wait:1500'] },
    { name: 'log-card', title: 'The log card: the last crash and the current visit (errors with stacks, taps, state every 2 s: screen, memory, quality)', steps: [`(()=>{ G.Walk.act('m-log'); return 1 })()`, 'wait:1500'] },
  ],
};
