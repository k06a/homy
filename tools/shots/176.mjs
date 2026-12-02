// v176: the animals are shared when playing together (src/game/81_net.js, faOut / faIn). One page cannot show two devices: the picture is
// shy animals running from another player; two browsers that compare their animals are tools/net.test.mjs
import { game, TOWN } from './lib.mjs';
export default {
  start: [...game({ ...TOWN, site: ['town'] }, 20261129, true), 'wait:4000'],
  shots: [
    { name: 'animals-run-from-a-player', title: 'Playing together: the animals are the same on every device, and the shy ones run from whichever player is the nearest', steps: ['G.Net.open(); 1', 'until:G.Net.role === "host"', 'G.Net.close(); 1',
      `(()=>{ const N=G.Net,W=G.Walk,p=W.p,F=G.Fauna, ok=(x,z)=>{ const y=F.loaded(x,z)?G.Ground.drop(x, z, Math.floor(F.w.T.at(x,z))+8, 14):null; return y!=null&&!F.water(x,y+1,z)&&!F.water(x,y,z)?y:null }; let M=null; for(let r=14;r<60&&!M;r+=4) for(let a=0;a<6.28&&!M;a+=.4){ const x=p.x+Math.cos(a)*r, z=p.z+Math.sin(a)*r; let n=0; for(let k=0;k<8;k++) if(ok(x+Math.cos(k*.8)*7,z+Math.sin(k*.8)*7)!=null) n++; if(n===8&&ok(x,z)!=null) M=[x,ok(x,z),z]; } if(!M) return 'no place'; window.MX=M; N.addPlayer({id:1,u:'U1',n:'Mila',z:'🐼',me:{h:1}}); const a=new Float32Array(9); a[1]=M[0]; a[2]=M[1]; a[3]=M[2]; N.players.get(1).to=a; N.ui(); p.fly=true; p.x=M[0]-13; p.z=M[2]+9; p.y=M[1]+7; p.yaw=Math.atan2(13,-9); p.pitch=-.35; return M.join() })()`, 'wait:6000',
      `(()=>{ const F=G.Fauna,L=G.Lib.byId, it=L.rabbit||L.deer||L.chicken, out=[]; for(let i=0;i<6;i++){ const an=i*1.05, x=MX[0]+Math.cos(an)*6, z=MX[2]+Math.sin(an)*6, y=G.Ground.drop(x, z, MX[1]+6, 14); if(y==null) continue; const c=F.make(it,x,y,z,an,null,false); c.wait=0; out.push(c.it.id); } return out.join() })()`, 'wait:2500'] },
  ],
};
