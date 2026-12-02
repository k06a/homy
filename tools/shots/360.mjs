// v360: chibi voices (src/game/17_babble.js): every line over a head is heard as a cartoon babble in the sound of the interface language.
// Pictures: the 🗣️ switch in ☰ → Screen and sound, residents talking in the street. Sounds: one line in all 27 languages, the ages,
// the moods, and a street scene placed around the head (headphones).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { game, TOWN } from './lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const pack = l => JSON.parse(fs.readFileSync(path.join(ROOT, 'i18n', l + '.json'), 'utf8'));
const EN = 'Hi! How are you today? Glad you’re here.', RU = 'Привет! Как ты сегодня? Хорошо, что ты здесь.';
const LANGS = ['en', 'zh', 'hi', 'es', 'ar', 'fr', 'bn', 'pt', 'ru', 'uk', 'be', 'id', 'ur', 'de', 'ja', 'mr', 'te', 'tr', 'ta', 'vi', 'ko', 'fa', 'it', 'sw', 'pa', 'th', 'fil'];
const PEOPLE = [{ sex: 'f', age: 30 }, { sex: 'm', age: 38 }, { sex: 'f', age: 8, role: 'k' }, { sex: 'm', age: 72, role: 'o' }, { sex: 'm', age: 10, role: 'k' }, { sex: 'f', age: 75, role: 'o' }];
const ALL = LANGS.map((l, i) => [l, (l === 'en' ? EN : l === 'ru' ? RU : pack(l)[EN]).replace(/\{g:([^|}]*)[^}]*\}/g, '$1'), { k: 100 + i, mood: 'h', ...PEOPLE[i % PEOPLE.length] }]);
// a list of [lang, text, voice] one after another, flat, with a pause between
const SEQ = (list, gap = .8) => `(()=>{const B=G.Babble,S=G.Sfx,L=${JSON.stringify(list)}.map(([l,t,o])=>B.line(t,l,o,t)); let sec=.4; for(const b of L) sec+=b.a.length/b.sr+${gap};` +
  `return S.render(sec,at=>{let t=.3; for(const b of L){S.t0=t; S.from(null,15,()=>S.buf(b.a,b.sr,.55),1); t+=b.a.length/b.sr+${gap};}})})()`;
const LINE = 'What a lovely day! I want to hug everybody.';
const MOODS = ['c', 'h', 'r', 't', 'a', 'f'].map((mood, i) => ['en', LINE, { k: 31, sex: 'f', age: 28, mood }]);
const AGES = [{ sex: 'm', age: 5, role: 'k' }, { sex: 'f', age: 11, role: 'k' }, { sex: 'f', age: 26 }, { sex: 'm', age: 40 }, { sex: 'f', age: 79, role: 'o' }, { sex: 'm', age: 84, role: 'o' }]
  .map((o, i) => ['ru', RU, { k: 50 + i, mood: 'c', ...o }]);
// three neighbours chat around the head in the open air: on the right, behind on the left, in front; then one of them from inside a stone shed
const STREET = "(()=>{const W=G.Walk,w=W.w,p=W.p,S=G.Sfx,B=G.Babble; const E=[Math.floor(p.x)+400.5,300.5,Math.floor(p.z)+.5]; const id=w.bid(5,'#888888');" +
  "const box=(x0,y0,z0,x1,y1,z1,v)=>{for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++) w.set(Math.floor(E[0])+x,Math.floor(E[1])+y,Math.floor(E[2])+z,v)}; box(-60,-30,-60,60,30,60,0);" +
  "const P=[[-25,0,4],[18,0,-22],[3,0,30],[-25,0,4]], T=[G.MIND_SAY.hi.w[0],G.MIND_SAY.hi.i[1],G.MIND_SAY.rest.w[2],G.MIND_SAY.hi.k[0]], O=[{k:1,sex:'f',age:30,mood:'h'},{k:2,sex:'m',age:45,mood:'c'},{k:3,sex:'f',age:70,role:'o',mood:'r'},{k:1,sex:'f',age:30,mood:'h'}];" +
  "return S.render(12.5,at=>{let t=.3; P.forEach((q,i)=>{ if(i===3){box(-34,-6,-6,-16,8,14,id); box(-32,-4,-4,-18,6,12,0);} at(t,[...E,0,0,1]); B.live.length=0; const e=B.say({x:E[0]+q[0],y:E[1]-4+q[1],z:E[2]+q[2]},T[i],O[i],T[i]); t+=(e?e.end-S.ctx.currentTime-t:3)+.6; }); box(-60,-30,-60,60,30,60,0); })})()";
// residents in the nearest town at midday: the three nearest say something, the camera stands back from them
const SETH = `window.setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
const TOWNGO = `(()=>{ ${SETH} const W=G.Walk,w=W.w,p=W.p; let s=null; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1&&(!s||Math.hypot(q.x,q.z)<Math.hypot(s.x,s.z))) s=q;}
 W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; setH(13); G.Wx.setMode(1); if(G.Fp) G.Fp.on=false; G.Law.harm=()=>false; window.STEP=n=>{for(let i=0;i<n;i++) W.update(1/30)}; return s.name })()`.replace(/\n/g, ' ');
// outdoors only (open sky over the head), framed from the side with the fewest voxels in the way
const TALK = "(()=>{const W=G.Walk,w=W.w,p=W.p; STEP(60); const sky=c=>{for(let y=Math.floor(c.y)+12;y<c.y+90;y++) if(w.get(Math.floor(c.x),y,Math.floor(c.z))) return false; return true};" +
  "const L=G.Mind.bodies().filter(c=>c.inst&&c.inst.hip&&sky(c)).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)); if(!L.length) return 'nobody';" +
  "const c=L[0], N=L.filter(o=>Math.hypot(o.x-c.x,o.z-c.z)<30).slice(0,3), blk=(x,y,z)=>{let k=0; for(let i=1;i<40;i++){const f=i/40; if(w.get(Math.floor(x+(c.x-x)*f),Math.floor(y+(c.y+6-y)*f),Math.floor(z+(c.z-z)*f))) k++;} return k};" +
  "let best=1e9,A=0; for(let j=0;j<16;j++){const a=j/16*Math.PI*2, k=blk(c.x+Math.sin(a)*30,c.y+16,c.z+Math.cos(a)*30); if(k<best){best=k;A=a;}}" +
  "p.x=c.x+Math.sin(A)*30; p.z=c.z+Math.cos(A)*30; p.y=c.y+16; p.vy=0; p.yaw=Math.atan2(c.x-p.x,c.z-p.z); p.pitch=-.32; G.Mind.bubs.length=0; ['hi','rest','hi'].forEach((k,i)=>N[i]&&G.Mind.say(N[i],k,40+i,true)); STEP(4); return N.length+' blocked '+best})()";
export default {
  start: [...game(TOWN, 20261129), 'G.Sfx.init(); 1'],
  shots: [
    { name: 'voices-switch', title: '🗣️ Voices of the residents: a switch of its own next to 🎵 music and 🔊 sounds in ☰ → Screen and sound', steps: ["(()=>{const W=G.Walk; W.mtab='d'; W.helpOn=false; W.menu(1); return 1})()", 'wait:4000'] },
    { name: 'voices-street', title: 'Residents talking in the street: every bubble is heard from its speaker, the three nearest at once', steps: ['G.Walk.menu(); 1', TOWNGO, 'wait:15000', TALK, 'wait:4000'] },
    { name: 'languages', file: 'voices-languages.mp3', title: '"Hi! How are you today? Glad you’re here." in all 27 languages, in this order: ' + LANGS.join(' ') + ' (different speakers)', steps: ['audio:{file}=' + SEQ(ALL, .9)] },
    { name: 'ages', file: 'voices-ages.mp3', title: 'One Russian line said by a boy of 5, a girl of 11, a woman, a man, a grandmother, a grandfather', steps: ['audio:{file}=' + SEQ(AGES)] },
    { name: 'moods', file: 'voices-moods.mp3', title: '"What a lovely day! I want to hug everybody." by one woman: calm, cheerful, resting, tired, angry, scared', steps: ['audio:{file}=' + SEQ(MOODS)] },
    { name: 'street', file: 'voices-street.mp3', title: 'Three neighbours around the head: on the right, behind on the left, in front; then the first one again from inside a stone shed (headphones)', steps: ['audio:{file}=' + STREET] },
  ],
};
