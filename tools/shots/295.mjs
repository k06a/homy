// v295: the way round picks the fastest path (src/game/81_net.js, rlProbe / rlRank / rlMs). One page cannot show two devices: the owner's
// menu of a player whose link goes round is filled by hand; two browsers that measure a fast and a slow broker are tools/net.test.mjs
import { game, TOWN } from './lib.mjs';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), 'wait:4000'],
  shots: [
    { name: 'relay-paths', title: 'Round through the invitation service: the ping is that of the fastest path, the menu shows every path', steps: ['G.Net.open(); 1', 'until:G.Net.role === "host"', 'G.Net.close(); 1',
      `(()=>{ const N=G.Net; N.addPlayer({id:1,u:'U1',n:'Mila',z:'🐼',me:{h:1}}); const a=new Float32Array(9); const p=G.Walk.p; a[1]=p.x+4; a[2]=p.y; a[3]=p.z+3; N.players.get(1).to=a;
        N.peers.set('g1',{k:'g1',pid:1,uid:'U1',ready:true,open:true,bo:412000,bi:96000,q:[],out:[],ms:310,pc:{close(){}},link:{dead:true,qs:[{ok:1},{ok:1},{ok:1},{ok:0}],rt:[142,96,263],rh:[1e15,1e15,1e15],best:[1,0,2,3]}});
        N.ui(); N.sel = N.people().find(q => q.pl && q.pl.id === 1).k; N.ui(); N.statUi(); return N.sel })()`, 'wait:2500'] },
  ],
};
