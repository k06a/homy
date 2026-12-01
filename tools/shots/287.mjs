// the state of updates: the Version row of ☰ → Screen and sound, and the card it opens (also a tap on the version label).
// The worker does not run from file://, so the state of a device where v288 is out but not yet served is set by hand.
import { game, TOWN } from './lib.mjs';
const state = `(()=>{ const N=G.News, t=Date.now()-12000; N.st={ srv:288, at:t, err:'', sw:'on', last:{ t, why:'build', page:287, srv:286, had:287 } }; N.ready=287; N.check=async()=>N.diagUp(); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129), state],
  shots: [
    { name: 'version-row', title: '☰ → Screen and sound: the Version row says how updates are going (⏳: v288 is out but not yet served)', steps: [`(()=>{ G.Walk.mtab='d'; G.Walk.act('menu'); return 1 })()`, 'wait:1500'] },
    { name: 'update-state', title: 'A tap opens the card: what runs, what the server has, what is downloaded, the update worker and the reason there is no Update button yet', steps: [`(()=>{ for (const s of document.head.querySelectorAll('style')) if (s.textContent.length < 200 && /#news/.test(s.textContent)) s.remove(); document.querySelector('[data-act=m-ver]').click(); return 1 })()`, 'wait:1500'] },
  ],
};
