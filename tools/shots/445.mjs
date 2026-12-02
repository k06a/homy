// v445: sports (79_sport.js on 78_ball.js): 50 things the townsfolk play on new grounds (the yard of a block with its football box,
// hopscotch, ping-pong, bars and playground; beach volleyball; the stadium with its running track; meadows mown for games), every game a
// real simulation with a real ball; the ball is playable (run into it, jump to kick) and the player can join a game.
import { game, TOWN, LOAD } from './lib.mjs';
const SETH = `window.setH=t=>{const W=G.Walk,L=G.Life,h0=L.hourOf(W.dayT||0);let d=0;while(L.hourOf(d+1)<t&&d<1e5)d++;W.dayT=d;L.T+=t-h0;L.h=t;};`;
// the towns: the twelve nearest, the snowy ones last (a game under snow hides its lines); each shot goes to the nearest one that has the ground of its game; helpers: step the game, find a game, frame a point
const PREP = `(()=>{ ${SETH} const W=G.Walk,w=W.w,p=W.p; const T=[]; for(let gz=-6;gz<=6;gz++)for(let gx=-6;gx<=6;gx++){const q=G.Settle.cell(w.T,gx,gz).s; if(q&&q.kind>=1) T.push(q);}
 const cold=q=>{ try { return w.T.biome(q.x,q.z)===1 ? 1e6 : 0 } catch(e){ return 0 } }; T.sort((a,b)=>cold(a)+Math.hypot(a.x,a.z)-cold(b)-Math.hypot(b.x,b.z)); window.TT=T.slice(0,12); let s=TT[0];
 window.S0=s; W.night=false; p.fly=true; p.x=s.x+20; p.z=s.z+20; p.y=s.y+30; setH(15); G.Wx.setMode(1); G.Quality.lock=3; const E=G.Evt,e0=E.emit; E.emit=function(o){return o&&o.k==='erupt'?null:e0.call(this,o)}; for(const e of E.list) if(e.k==='erupt') E.end(e); if(G.Fp) G.Fp.on=false; G.Law.harm=()=>false;
 window.STEP=(n,f)=>{for(let i=0;i<n;i++){W.update(1/30); f&&f();}};
 window.PL=()=>G.Settle.plan(w,s);
 window.TOWN=q=>{ s=q; window.S0=q; G.Walk.p.x=q.x+20; G.Walk.p.z=q.z+20; G.Walk.p.y=q.y+30; };
 window.DAY=k=>{G.Life.T+=24*k;};
 window.CLR=(x,y,z,d,h,a0)=>{const ac=(X,Y,Z)=>{const b=w.get(Math.floor(X),Math.floor(Y),Math.floor(Z)); return b&&!(w.plant&&w.plant[b]);}; const TR=PL().trees.filter(r=>Math.hypot(r.x-x,r.z-z)<d*1.5+30); let B=[a0,d,h],bc=1e9; for(const [dk,hk,pen] of [[1,1,0],[.75,1.3,1],[1.2,1.5,2],[.6,1.8,3],[.4,2.4,4],[.3,3,5]]) for(let i=0;i<24;i++){const a=a0+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12, D=d*dk, H=h*hk, cx=x+Math.sin(a)*D, cz=z+Math.cos(a)*D, cy=y+H; let c=pen+i*.05; for(let k=0;k<58;k++){const t=k/60,X=cx+(x-cx)*t,Y=cy+(y+3-cy)*t,Z=cz+(z-cz)*t; if(ac(X,Y,Z)) c+=k<4?20:1; for(const r of TR) if(Y>r.y+r.H*.3&&Y<r.y+r.H+2&&Math.hypot(X-r.x,Z-r.z)<r.H*.4+2) c++;} if(c<bc){bc=c;B=[a,D,H];}} window.BC=bc; return B;};
 window.LOOK=(x,y,z,d,h,a)=>{p.fly=true; p.x=x+Math.sin(a)*d; p.z=z+Math.cos(a)*d; p.y=y+h; p.vy=0; p.yaw=Math.atan2(x-p.x,z-p.z); p.pitch=Math.atan2(y+3-G.Walk.eyeY,Math.hypot(x-p.x,z-p.z));};
 window.GAME=ids=>{ const L=ids.split(','), T0=G.Life.T; for(const id0 of L){ const [id,gq]=id0.split('@'), gk=gq?[gq]:G.SPORT[id].g; for(const q of TT){ const P=G.Settle.plan(w,q); P.s=P.s||q; if(!G.Sport.grounds(P).some(g=>gk.includes(g.k))) continue; TOWN(q); G.Life.T=T0; for(let k=0;k<21;k++){ const D=G.Folk.dayN(); G.Sport.inv(P,D); const se=G.Sport.day(P,D).filter(e=>e.sp.id===id&&gk.includes(e.G.k)&&e.who&&e.who.length>=e.sp.N[0]).sort((a,b)=>b.who.length-a.who.length)[0]; if(se){ setH(se.s+se.d*.35); window.GG=se; return q.name+': '+se.sp.id+' '+se.G.k+' D'+D+' '+se.who.length+' players'; } DAY(1);} } } G.Life.T=T0; return 'none'; };
 window.FRAME=(d,h,da)=>{ const g=GG.G, a=Math.atan2(g.uz,-g.ux)+(da||0); const A=CLR(g.x,g.y,g.z,d,h,a); STEP(150,()=>LOOK(g.x,g.y,g.z,A[1],A[2],A[0])); return GG.sp.id+' '+G.Sport.units.length+' things, '+G.Sport.ppl.length+' playing'; };
 window.GROUND=k=>{ const g=G.Sport.grounds(PL()).find(q=>q.k===k); if(!g) return 'no '+k; window.GG={G:g,sp:{id:k}}; return k+' '+g.hl+'x'+g.hw; };
 setH(15); return TT.map(q=>q.name).join(', ') })()`.replace(/\n/g, ' ');
const close = '(()=>{ G.Who.close(); G.Mind.bubs.length=0; return 1 })()';
const shot = (name, title, ids, d, h, da, note) => ({ name, title, note, steps: [close, `GAME('${ids}')`, LOAD, 'wait:3000', `FRAME(${d},${h},${da || 0})`, LOAD, 'wait:4000'] });
export default {
  start: [...game(TOWN, 20261129, true), PREP, 'wait:12000'],
  shots: [
    shot('yard-football', 'Football in the boarded box of a yard: kids and grown-ups chase the ball, the keepers stay in the small goals', 'foot_yard,hockey,handball,dodgeball', 34, 26, 0, 1),
    shot('meadow-badminton', 'Badminton in the meadow: a real shuttlecock flies between the rackets', 'badm_field@field,badm_field,badm_yard,frisbee,volley_lawn', 26, 14, .6, 1),
    shot('pitch-football', 'Football on the pitch: two teams in their places, passes forward and shots at the goal', 'foot_pitch,foot_match,penalty,keeper,slalom,relay', 60, 70, 0, 2),
    shot('beach-volley', 'Beach volleyball: a rally over the net on the sand', 'volley_beach@sand,foot_tennis@sand,petanque@sand,volley_beach', 26, 16, .5, 2),
    shot('playground', 'The playground of a yard: swings, the slide and the seesaw', 'swings,slide,seesaw', 22, 16, .8, 5),
    shot('pingpong', 'Ping-pong on the table of the yard, hopscotch and pull-ups beside it', 'pingpong,hopscotch,pullups,workout,long_rope', 22, 16, .4, 5),
    shot('track', 'The stadium has a running track round the pitch: sprints and jogging', 'sprint,track_jog,relay', 80, 50, 0, 5),
    shot('meadow-games', 'Games on a mown meadow of the town: football with goals of backpacks, frisbee, tug of war, sack races', 'foot_field,ultimate,rugby,tug,sack_race,baseball,cricket,lapta,gorodki,croquet,cornhole', 40, 28, .3, 1),
    { name: 'kick', title: 'The ball is playable: run into it and it rolls ahead, press jump next to it to kick it', note: 3, steps: [close,
      `(()=>{ const W=G.Walk,p=W.p,P=PL(),gs=G.Sport.grounds(P),g=gs.find(q=>q.k==='box')||gs.find(q=>q.k==='lawn'||q.k==='pitch'); if(!g) return 'no ground'; setH(9.5); if(p.fly) W.act('fly'); const w0=G.Sport.w(g,-g.hl*.2,0); p.x=w0[0]; p.z=w0[1]; p.y=g.y+1; p.vy=0; p.yaw=Math.atan2(g.ux,g.uz); STEP(30); window.BB=G.Ball.make('foot',p.x+Math.sin(p.yaw)*1.4,g.y+.6,p.z+Math.cos(p.yaw)*1.4); if(!W.tp) W.act('tp'); p.pitch=.35; STEP(3); return g.k+' '+g.hl })()`, LOAD, 'wait:3000',
      // the kick: the jump button next to the ball; the ball is then held in the air for the picture (its tick is put back for the next shot)
      `(()=>{ const W=G.Walk,p=W.p,b=BB; W.jumpQ=true; STEP(4); window.BT=G.Ball.tick; G.Ball.tick=()=>{}; p.pitch=.05; return 'ball '+Math.hypot(b.x-p.x,b.z-p.z).toFixed(1)+' ahead, '+(b.y-p.y).toFixed(1)+' up, v '+Math.hypot(b.vx,b.vz).toFixed(1) })()`, 'wait:1500'] },
    { name: 'join', title: 'Join a game: come to its ball and the game goes on live with you', note: 4, steps: [close, '(()=>{ if(window.BT) G.Ball.tick=BT; return 1 })()',
      `GAME('foot_yard,foot_field,foot_pitch,foot_match')`, 'wait:3000',
      `(()=>{ const W=G.Walk,p=W.p,g=GG.G; if(p.fly) W.act('fly'); p.x=g.x; p.z=g.z; p.y=g.y+1; p.vy=0; STEP(60); let k=0; for(;k<300&&!GG.live;k++){ const u=GG.U&&GG.U[0]; if(u){ p.x=u.x-1.5; p.z=u.z; p.yaw=Math.PI/2; } STEP(1); } if(!W.tp) W.act('tp'); STEP(90); p.pitch=-.25; return GG.live?'live with '+GG.live.S.P.length+' players':'not live' })()`, LOAD, 'wait:3000'] },
  ],
};
