// the update card on a device whose antivirus puts a script into every page: the game code matched (hc), v299 is kept
import { game, TOWN } from './lib.mjs';
const state = `(()=>{ const N=G.News, t=Date.now()-8000; N.st={ srv:299, at:t, err:'', sw:'on', last:{ t, why:'core', srv:298, had:299, len:2609731, vlen:2609560, src:['https://gc.kis.v2.scr.example/main.js'] } }; N.ready=299; N.check=async()=>N.diagUp(); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129), state],
  shots: [
    { name: 'update-core', title: 'The page came with a script put in on the way (size and the script are shown); the game code in it is the published one, so v299 is ready to update', steps: [`(()=>{ for (const s of document.head.querySelectorAll('style')) if (s.textContent.length < 200 && /#news/.test(s.textContent)) s.remove(); G.News.open('diag', [], 0); return 1 })()`, 'wait:1500'] },
  ],
};
