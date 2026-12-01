// the update button: on the start screen (with the card of what is new) and in the game (on top of the HUD, nothing covers it)
import { game, TOWN } from './lib.mjs';
// game() hides #ver, #upd and #news for every other shot: show them again here
const found = n => `(()=>{ for (const s of document.head.querySelectorAll('style')) if (s.textContent.length < 200 && /#upd/.test(s.textContent)) s.remove(); G.News.found({ n: ${n}, notes: [[${n}, ['Проверка кнопки обновления'], ['The update button, checked end to end']]] }); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129)],
  shots: [
    { name: 'update-in-game', title: 'A newer build is on the device: the Update button sits on top of the HUD during the game', steps: [found(999), 'wait:1500'] },
    { name: 'update-card', title: 'Tapping it opens the card with what is new and the Update button, which works even with no network', steps: [`(()=>{ document.querySelector('#upd').click(); return 1 })()`, 'wait:1500'] },
  ],
};
