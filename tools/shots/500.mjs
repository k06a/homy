// v495: what Anton's reports of builds 484 and 485 showed. A vehicle with beacons wears its dents in both of its looks (the second look was
// drawn from a freed model: an error in the shadows and WebGL errors); a pose that is not a number stops at a gate that names who brought
// it (the ears of the sound threw in every frame); another police car takes the arrested player when theirs is destroyed; a crash that was
// copied or shared no longer heads every report
import { game, TOWN } from './lib.mjs';
import { DLIB } from '../dent.lib.mjs';
// the shot helpers hide #news (tools/shots/lib.mjs game()): that one short style goes, the cards of the log and of an error are the picture here
const SHOW = `(()=>{ for (const s of document.querySelectorAll('style')) if (s.textContent.includes('#ver,#upd,#news')) s.remove(); G.Guard.ui = true; return 1 })()`;
const LIB = `window.cop = () => { const T = G.Town, c = G.Law.make('car_police', .5, 30, Math.PI / 2); c.y = Y0; c.mode = 'park'; c.v = 0; T.place(c, 0); T.cars.push(c); window.K = c;
  G.Dent.blow(c, [c.x - 2, c.y + 2.6, c.z - 3], [0, 0, 1], 1.2e5, 4, 2, null); G.Dent.q.delete(c); G.Dent.bake(c, false); return 1; };
window.side = () => aim(K.x + 9, Y0 + 9, K.z - 11, K.x, Y0 + 2.5, K.z);
window.run = s => { const W = G.Walk; for (let i = 0; i < s * 30; i++) W.update(1 / 30); return 1; };
window.jail = () => { const W = G.Walk, L = G.Law, K = G.Ent.kinds.law; if (W.ride) { L.let = 1; G.Drive.exit(true); L.let = 0; } if (W.p.fly) W.act('fly'); L.reset(W.w); K.load([{ s: 3 }], 1, W.w); return 1; };
window.oldCrash = () => { const r = G.Log.rec(); G.Log.crash = { ...r, n: r.n - 5, t0: Date.now() - 18e5, at: Date.now() - 17e5, why: 'freeze', frz: { c: 'walk' }, lines: [[5400, 'err', '[Walk.update] ReferenceError: an error of an older build'], [38200, 'err', '[frame] ReferenceError: an error of an older build', 5]] }; G.Log.told = false; return 1; }; 1`.replace(/\n/g, ' ');
export default {
  scenes: [
    { id: 'main', start: [...game({ ...TOWN, site: ['town'] }, 20261129), DLIB, LIB, SHOW, '(()=>{ G.Quality.lock = 7; return 1 })()', 'wait:8000'], shots: [
      { name: 'dent-police-look-a', note: 1, title: 'A police car with a dent in its side, the first look of its beacons (blue and red lit)', steps: ['strip()', 'cop()', '(()=>{ K.inst = K.instA; return side() })()', 'wait:8000'] },
      { name: 'dent-police-look-b', note: 1, title: 'The same car in the second look of its beacons (red only): the same dent. This look used to keep the model from before, freed by then', steps: ['(()=>{ K.inst = K.instB; return side() })()', 'wait:8000'] },
      { name: 'log-old-crash', note: 4, title: 'The log with the crash of an older build that nobody took yet', steps: ['(()=>{ G.Town.cars.length = 0; oldCrash(); G.News.log(); return 1 })()', 'wait:3000'] },
      { name: 'log-after-copy', note: 4, title: 'After Copy the same log tells this visit only', steps: ['(()=>{ G.Log.sent(); G.News.log(); return 1 })()', 'wait:3000'] },
      { name: 'police-nan-report', note: 2, title: 'The height of the police car carrying the player was made not a number: the car is back at its last pose, the report names it, the game goes on', steps: ['(()=>{ G.News.close(); return jail() })()', 'until:!G.Law.pend', 'run(3)', '(()=>{ G.Guard.errs.clear(); G.Law.car.y = NaN; return run(1) })()', 'wait:4000', '(()=>{ G.News.err(); return 1 })()', 'wait:3000'] },
      { name: 'police-another-car', note: 3, title: 'The police car was destroyed on the way to the station: the arrested player rides on in another one', steps: ['(()=>{ G.News.close(); G.Guard.errs.clear(); const c = G.Law.car; window.C0 = c; G.Boom.hurt(c, 1, null, [], c.x + 4, c.z); return run(.5) })()', 'until:!G.Law.pend && !!G.Law.car && G.Law.car !== C0 && !!G.Walk.ride', 'run(2)', '(()=>{ const W = G.Walk; if (!W.tp) W.act("tp"); return run(1) })()', 'wait:9000'] },
    ] },
  ],
};
