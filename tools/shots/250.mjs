// v250: a saved game opens with the ☰ menu closed, even if it was open when the player left
import { game } from './lib.mjs';
const MENU = `(()=>{ document.querySelector('#hud [data-act=menu]').click(); return 1 })()`;
const EXIT = `(()=>{ document.querySelector('#menu [data-act=m-exit]').click(); return 1 })()`;
const RESUME = `(()=>{ G.Save.resume(G.Save.list()[0].id); return 1 })()`;
export default {
  start: [...game({}, 20261201)],
  shots: [
    { name: 'menu-before-exit', title: 'The ☰ menu is open and the player taps Exit', steps: [MENU, 'wait:3000'] },
    { name: 'resume-menu-closed', title: 'Back into the same saved world: the game starts with the menu closed', steps: [EXIT, 'wait:6000', RESUME, 'until:!!G.Walk.w', 'wait:15000', 'until:document.querySelector("#menu").classList.contains("hidden")'] },
  ],
};
