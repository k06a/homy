// Build 681: a report of a visit says how the visit began (tools/log.test.mjs, 3b and 4). The phone of the reports: 440×796 points
// at three device pixels a point. The label is the head of this visit's report as the log gives it.
import { game, TOWN, LOAD } from './lib.mjs';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.3 Mobile/15E148 Safari/604.1';
const LABEL = `(()=>{ let e = document.getElementById('memlab'); if (!e) { e = document.createElement('div'); e.id = 'memlab'; e.style.cssText = 'position:fixed;left:8px;right:8px;top:236px;z-index:99;background:rgba(0,0,0,.78);color:#fff;font:12px/1.4 monospace;padding:8px;border-radius:8px;white-space:pre-wrap;word-break:break-all'; document.body.appendChild(e); } G.Log.ctx = G.Log.snap(); e.textContent = G.Log.text(G.Log.rec()).split('\\n').slice(0, 5).join('\\n'); return 1 })()`;
export default {
  scenes: [
    { id: 'phone', w: 440, h: 796, dpr: 3, ua: UA, start: [...game(TOWN, 20261129)], shots: [
      { name: 'report-start', note: 1, title: 'The head of the report of this visit as the log gives it: the line "start:" says how the visit began, which page of its tab it is and what came before it', steps: ['wait:8000', LOAD, LABEL, 'wait:500'] },
    ] },
  ],
};
