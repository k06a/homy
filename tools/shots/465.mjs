// v465: the generator version floor (75_seed.js GFLOOR): a world saved by a version below it asks once to rebuild its surroundings
// (75_save.js Save.ask, the #regen card); "Rebuild" keeps the house and the lot; an old seed typed on the start screen is lifted (a toast).
import { game, TOWN, LOAD } from './lib.mjs';
// the world of this shot, saved, then turned into a save of an old generator (its options and its seed say gw floor − 1)
const OLDEN = `(async () => { const id = G.Save.id; G.Save.now(); await new Promise(r => setTimeout(r, 800)); G.Walk.exit(); await new Promise(r => setTimeout(r, 1500));
  const d = await G.DB.get(id), old = G.GFLOOR.gw - 1; d.opt.gw = old; d.code = G.Seed.patch(d.code, { gw: old }); await G.DB.put(id, d); window.SID = id; return G.Save.stale(d) })()`.replace(/\n/g, ' ');
const ASK = `(()=>{ window._v = undefined; G.Save.resume(SID).then(v => window._v = v); return 1 })()`;
export default {
  start: [...game(TOWN, 20261129, true), LOAD, 'wait:3000', OLDEN, 'wait:1500'],
  shots: [
    { name: 'regen-card', title: 'A world saved by an old version asks once: rebuild the surroundings (the house and the lot stay) or not now', note: 2,
      steps: [ASK, 'until:!!document.querySelector("#regen")', 'wait:1200'] },
    { name: 'regen-card-ru', title: 'The same card in Russian', note: 2,
      steps: ['(()=>{ document.querySelector("#regen [data-act=no]").click(); return 1 })()', 'until:window._v === false', `(()=>{ G.I18N.set('ru'); return 1 })()`, 'wait:800', ASK, 'until:!!document.querySelector("#regen")', 'wait:1200'] },
    { name: 'regen-rebuilt', title: 'After "Rebuild the surroundings": the same house and lot, the land around made by the current rules', note: 2,
      steps: ['(()=>{ document.querySelector("#regen [data-act=yes]").click(); return 1 })()', 'until:window._v === true && G.Game.state === "walk" && G.Walk.w && G.Walk.w.inf', `(()=>{ G.I18N.set('en'); return 1 })()`,
        `(()=>{ const W=G.Walk,p=W.p; W.night=false; p.fly=true; p.y+=40; p.z+=70; p.x+=30; p.yaw=Math.atan2(-30,-70); p.pitch=-.45; return G.Walk.w.old ? 'rebuilt' : 'not rebuilt' })()`, LOAD, 'wait:5000'] },
    { name: 'seed-lifted', title: 'A seed of an old version typed on the start screen is lifted to the current rules, and a hint says so', note: 3,
      steps: [`(()=>{ G.Walk.exit(); return 1 })()`, 'until:G.Game.state !== "walk"', 'wait:2000',
        `(()=>{ const s = G.Seed.enc(Object.assign({}, G.P, { gw: 40, gh: 5, gl: 4 }), 4242); G.UIStart.typed(s); return [G.P.gw, G.P.gh, G.P.gl].join() })()`, 'wait:600'] },
  ],
};
