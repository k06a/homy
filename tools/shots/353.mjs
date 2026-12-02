// v353: the road from the home street to town and the avenue it becomes have lanes of about 4 m (worlds since GENV.gw 33,
// 31_terrain.js LINK_GW, 34_settle.js P.ave): the link 8 m between its edge lines instead of 4.8 m, the town avenue 8 m plus parking strips
import { game, TOWN, view, LOAD } from './lib.mjs';
const LINK = `G => { const T=G.Walk.w.T, k=T.link, z=G.dbg.ROAD.side0-60; return [k.x, z, T.linkH(z)+28, Math.PI, -.62]; }`;
const AVE = `G => { const T=G.Walk.w.T, a=G.Settle.plan(G.Walk.w, T.link.s).ave; return [a.x, a.z1-6, T.link.s.y+30, Math.PI, -.62]; }`;
export default {
  start: [...game(TOWN, 5150), '(()=>{ G.Fp.on=false; G.Wx.hold=0; G.Wx.setMode(1); G.Walk.night=false; return 1 })()'],
  shots: [
    { name: 'link-road', title: 'The road from the home street to town: two lanes of about 4 m, a car fits its lane with room to spare', steps: [...view(LINK, 25, 30000), LOAD, 'wait:8000'] },
    { name: 'town-avenue', title: 'The town avenue: two lanes of about 4 m and a parking strip along each kerb', steps: [...view(AVE, 25, 30000), LOAD, 'wait:8000'] },
  ],
};
