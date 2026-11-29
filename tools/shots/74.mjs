// v74: residents with lives of their own: the card, the follow camera, bags, dogs, bicycles, zebra crossings
import { game, TOWN } from './lib.mjs';
// fly into the town next to the home street and let it fill with people
const town = [`(()=>{const w=G.Walk.w,p=G.Walk.p,s=G.Settle.cell(w.T,-2,1).s; G.Walk.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; for(let i=0;i<9&&((G.Folk.dayN()%7)+7)%7!==1;i++) G.Life.T+=14; return s.name})()`, 'wait:16000'];   // a Tuesday
// the first resident and the hour for which pick(v, k, V, ag, day) gives a time: set the clock, open the card, follow, look from the side
const who = (pick, d = 13, yaw = 2.5) => [
  `(()=>{const F=G.Folk,P=F.P,D=F.dayN(); for(const ag of P.folk){const day=F.day(P,ag,D),V=day.V; for(let k=0;k<V.length;k++){const t=(${pick})(V[k],k,V,ag,day); if(t!=null){G.Life.T+=t-G.Life.h; G.Life.h=t; G.Who.open(P,ag); G.Who.on=false; G.Who.follow(true); G.Who.d=${d}; G.__a=ag; return ag.full}}} return 'nobody'})()`,
  'wait:9000', `(()=>{const c=G.Folk.act.get(G.__a.i); if(c){G.Walk.p.yaw=c.yaw+${yaw}; G.Walk.p.pitch=-.25} return !!c})()`, 'wait:2500'];
export default {
  start: [...game(TOWN, 20261129), ...town],
  shots: [
    { name: 'card-bag', title: 'A resident carries the shopping home: the card with the family, the job and the plan of the day', steps: who('(v,k,V)=>v.c&&v.s-v.dep>.15?(v.dep+v.s)/2:null') },
    { name: 'dog-walk', title: 'Walking the dog on a leash', steps: who('v=>v.w&&v.w.dog?v.s+.1:null') },
    { name: 'friends', title: 'Two friends meet on a bench', steps: who('v=>v.si!=null&&!v.p.home&&!v.p.sh?v.s+.2:null', 11) },
    { name: 'cyclist', title: 'Cycling to work', steps: who('(v,k,V,ag,day)=>day.bk&&v.job&&v.s-v.dep>.2?(v.dep+v.s)/2:null') },
    { name: 'at-work', title: 'Shop staff in uniform during the shift', steps: who('(v,k,V,ag)=>v.job&&ag.job.k==="staff"&&ag.job.sh.kind==="market"?v.s+.6:null', 9) },
    { name: 'school', title: 'Pupils at their desks', steps: who('(v,k,V,ag)=>v.job&&ag.job.k==="pupil"?v.s+1:null', 9) },
    { name: 'zebra', title: 'Zebra crossings and people on the sidewalks', steps: [`(()=>{const P=G.Folk.P,z=P.zeb[P.zeb.length>>1],p=G.Walk.p; G.Who.close(); G.Life.T+=12.5-G.Life.h; G.Life.h=12.5; p.fly=true; p.x=z[0]+22; p.z=z[1]+22; p.y=P.y+62; p.yaw=Math.atan2(-22,-22); p.pitch=-1.1; return 1})()`, 'wait:14000'] },
  ],
};
