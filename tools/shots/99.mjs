// 27 languages: the language is switched in the running game, nothing reloads and the world stays the same
import { TOWN } from './lib.mjs';
const HIDE = `(()=>{const s=document.createElement('style'); s.textContent='#toast,#ver,#upd,#news{display:none!important}'; document.head.appendChild(s); return 1})()`;
// a town at noon and the card of a resident who is at work
const card = `(()=>{const W=G.Walk,w=W.w,p=W.p,s=G.Settle.cell(w.T,-2,1).s; W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; G.Life.T+=12-G.Life.h; G.Life.h=12; return s.name})()`;
// a grown-up woman who is out in the street right now (so the camera that follows her is outdoors)
const open = `(()=>{const F=G.Folk,P=F.P,D=F.dayN(),cs=[...F.act.values()]; const out=c=>{const d=F.day(P,c.ag,D),v=d.V.find(v=>v.s<=G.Life.h&&G.Life.h<v.e); return !v||!v.sh}; const c=cs.find(c=>c.ag.sex==='f'&&c.ag.age>20&&out(c))||cs.find(c=>c.ag.age>20)||cs[0]; if(!c) return 0; G.Who.open(P,c.ag); G.Who.follow(true); G.Who.d=14; return G.loc(c.ag.full)})()`;
export default {
  start: ['wait:6000', `localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, ${JSON.stringify(TOWN)}); G.UIStart.setSeed(20261129); 1`, 'wait:25000'],
  shots: [
    { name: 'start-arabic', title: 'The house creation screen in Arabic: the panel reads right to left, the language list is in its corner', steps: ['lang:ar', 'wait:1500'] },
    { name: 'card-hindi', title: 'A resident’s card in Hindi: name, job, what she is doing now and her plan for the day, with feminine verb forms', steps: ['lang:en', 'G.Game.play(); 1', 'wait:12000', HIDE, card, 'wait:16000', open, 'G.Life.T+=.75; 1', 'wait:9000', 'lang:hi', 'wait:1500'] },
    { name: 'card-japanese', title: 'The same moment a second later, switched to Japanese: no reload, the same person, the same world', steps: ['lang:ja', 'wait:1500'] },
    { name: 'card-arabic', title: 'And in Arabic: the card and the hint line read right to left', steps: ['lang:ar', 'wait:1500'] },
    { name: 'menu-spanish', title: 'The ☰ menu in Spanish with the one “Language” list that switches at any moment', steps: ['G.Who.close(); 1', 'lang:es', `G.Walk.menu(); 1`, 'wait:1500'] },
  ],
};
