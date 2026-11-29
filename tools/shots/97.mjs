// the corner buttons (jump, the tool action, Drive, fly up / down) keep clear of the bottom rows on phone screens
import { game, TOWN } from './lib.mjs';
// a tool in hand, flying, and a vehicle button as it shows next to a car: the fullest corner there is
const FULL = m => `(()=>{const W=G.Walk; G.Drive.btn=()=>'<button class="btn go" data-act="ride">🚗 Drive</button>'; W.night=false; W.setMode('look'); W.setMode('${m}'); W.p.fly=true; W.syncButtons(); W.refreshActs(); return 1})()`;
export default {
  w: 393, h: 852,
  start: game(TOWN, 20261129),
  shots: [
    { name: 'phone-portrait', title: 'iPhone, portrait: the bottom row wraps to two lines, and jump, the action button and Drive sit above it', steps: [FULL('add'), 'wait:3000'] },
    { name: 'phone-portrait-small', title: 'A small phone (375×667): the same corner, the fly buttons moved up to make room', steps: ['size:375,667', FULL('paint'), 'wait:3000'] },
    { name: 'phone-landscape', title: 'iPhone, landscape: the row is clear of the corner, so nothing is lifted', steps: ['size:852,393', FULL('del'), 'wait:3000'] },
  ],
};
