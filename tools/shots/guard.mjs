// The error card of Guard (src/game/01_guard.js): a fault injected into a live system, the game goes on, the card shows the report.
// (tools/shots/<build>.mjs re-exports this list)
import { game, TOWN, LOAD } from './lib.mjs';
// the shot helpers hide #news (tools/shots/lib.mjs game()): that one short style goes, the game's own styles stay
const SHOW = `(()=>{ for (const s of document.querySelectorAll('style')) if (s.textContent.includes('#ver,#upd,#news')) s.remove(); return 1 })()`;
const FAULT = `(()=>{ const L = G.Lamps, f = L.tick.guarded; G.Guard.ui = true; Object.assign(G.GUARD, { burst: 3, win: 20000 });
  L.tick = function () { if (window.__fault) throw new TypeError("null is not an object (evaluating 'e.vu[0]')"); return f.apply(this, arguments); };
  G.Guard.wrap(L, 'tick', 'Lamps.tick'); window.__fault = 1; return 1 })()`;
export default {
  scenes: [
    { id: 'guard', w: 900, h: 700, start: [...game(TOWN, 20261129), LOAD, 'wait:5000', SHOW], shots: [
      { name: 'error-card', note: 1, title: 'A system throws on every frame: the game goes on, the card shows what broke and the whole report', steps: [FAULT, `until:G.News.mode === 'err' && !document.querySelector('#news').classList.contains('hidden') && (G.Guard.sys.get('Lamps.tick') || {}).off > 0`, 'G.News.render(); 1', 'wait:1500'] },
      { name: 'error-button', note: 1, title: 'Closed, the ⚠️ button counts the errors of this visit and opens the card again', steps: ['window.__fault = 0; G.News.close(); 1', 'wait:3000'] },
    ] },
  ],
};
