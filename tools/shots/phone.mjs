// The memory budget of a phone, both ends of its ladder (Mem, src/game/00_util.js). The pictures are a phone (an iPhone's user agent, no
// navigator.deviceMemory) whose store says what its last visits left:
//   bottom: six deaths of the page. The budget stops at 165 MB (it used to go on to 90 MB: quality 0, a picture of 189×342, no land worker);
//   back-up: the same phone after ten minutes of play without a death: it starts a level higher, at 169 MB.
// The line at the top is written by the picture's own steps from the game's numbers at that moment (Mem, Quality, LodPool, the canvas).
// The build number in the store is the one of the page that is shot (version.json beside index.html): a store written by another build is
// given a level back at once. The first pictures took the number from this file's name and were retaken on a later main: the release
// of build 528 shows the rung above the bottom under the title of the bottom (and no worker: tools/members.test.mjs tells why).
// The lists of the builds that show these pictures call phone(note) with the number of the note the pictures stand under (528.mjs, 539.mjs).
import fs from 'node:fs';
import { game, TOWN, LOAD } from './lib.mjs';
const N = JSON.parse(fs.readFileSync(new URL('../../version.json', import.meta.url), 'utf8')).n;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const pre = mem => `Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => undefined }); try { localStorage.setItem('hsh.mem', ${JSON.stringify(JSON.stringify(mem))}); } catch (e) {}`;
// the quality is held at 4 against the frame rate of a software renderer (which would take it to 0), and follows the budget as on a real
// phone (Quality.memTest); fair weather, noon, a look over the street from 12 cells up
const Q = `(()=>{ const W = G.Walk, p = W.p; G.Quality.lock = 4; G.Quality.memTest = true; G.Wx.mode = 1; G.Wx.dirty = true; W.night = false; if (!p.fly) W.act('fly'); p.y += 12; p.vy = 0; p.yaw += 2.4; p.pitch = -.3; return 1 })()`;
const LABEL = `(()=>{ const M = G.Mem, rt = G.Render && G.Render.rt, c = rt && rt.w ? { width: rt.w, height: rt.h } : document.getElementById('c'); let e = document.getElementById('memlab'); if (!e) { e = document.createElement('div'); e.id = 'memlab'; e.style.cssText = 'position:fixed;left:8px;right:8px;top:236px;z-index:99;background:rgba(0,0,0,.72);color:#fff;font:600 13px/1.35 system-ui,sans-serif;padding:8px 10px;border-radius:10px;text-align:center'; document.body.appendChild(e); }
  e.textContent = 'budget ' + Math.round(M.budget) + ' MB (level ' + M.lvl + ' of ' + M.top + ') · game ' + Math.round(M.mb()) + ' MB · quality ' + G.Quality.cur().toFixed(1) + ' · picture ' + c.width + '×' + c.height + ' · land workers ' + (G.LodPool.ws ? G.LodPool.ws.length : 0); return 1 })()`.replace(/\n/g, ' ');
const scene = (note, id, mem, name, title) => ({ id, w: 393, h: 852, dpr: 2, ua: UA, pre: pre(mem), start: [...game(TOWN, 20261129), Q], shots: [
  { name, note, title, steps: ['wait:20000', LOAD, 'wait:40000', LOAD, 'wait:15000', LABEL, 'wait:500'] },
] });
export const phone = note => ({ scenes: [
  scene(note, 'bottom', { lvl: 6, n: N }, 'phone-bottom', 'A phone whose page died six times: the budget stops at 165 MB, the picture keeps its detail and the land worker stays (it used to end at 90 MB with a picture of 189×342)'),
  scene(note, 'back-up', { lvl: 2, n: N, t: 600 }, 'phone-back-up', 'The same phone after ten minutes of play without a death: it starts a level higher'),
] });
