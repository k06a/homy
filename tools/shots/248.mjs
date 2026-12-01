// legends: twenty rare creatures of folk tales (src/game/72_legend.js). Each picture goes to the nearest haunt of the species the
// generator gave this world (or calls one here when the world has none in reach) and stops the clock of the rounds there.
import { game } from './lib.mjs';
const Q = (wx = 1) => `(()=>{ G.Quality.lock = 6; G.Fp.on = false; G.Wx.setMode(${wx}); return 1 })()`;   // wx: 1 a clear sky, 4 a thunderstorm
// the hour of the day (7…21 day, the rest night), as the readme recipes do it
const hour = h => `W.dayT=${h >= 7 && h < 21 ? (h - 7) / 14 * 1080 : 1080 + ((h - 21 + 24) % 24) / 10 * 360}; W._night=W.dayT>1080;`;
// go to the haunt of `id` (o.calm = 0: the legend minds the player), run the world a few seconds and stop the rounds
const find = (id, h, o = {}) => `(()=>{ const W=G.Walk,p=W.p,L=G.Legend; clearInterval(G._cam); L.hold=null; L.all=1; L.calm=${o.calm === 0 ? 0 : 1}; ${hour(h)} p.fly=true;
  let b=null,bd=1e9; const S=640,R=${o.R || 5200}; for(let gz=Math.floor((p.z-R)/S); gz<=(p.z+R)/S; gz++) for(let gx=Math.floor((p.x-R)/S); gx<=(p.x+R)/S; gx++){ const g=L.cell(gx,gz); if(g && g.it.id==='${id}'){ const d=Math.hypot(g.cx-p.x,g.cz-p.z); if(d<bd){bd=d;b=g;} } }
  let how='haunt '+(bd|0)+' away'; if(!b){ b=L.call('${id}', p.x+${o.cx || 120}, p.z+${o.cz || 120}); how='called'; } if(!b) return 'no ${id}';
  const put=()=>{ p.x=b.cx; p.z=b.cz; p.y=Math.max(W.w.T.at(b.cx,b.cz),W.w.T.wl)+40; p.vy=0; }; put();
  if(!L.live.has(b.id)) L.wake(b); for(const g of [...L.live.values()]) if(g!==b) L.sleep(g);
  for(let n=0;n<60*${o.secs || 6};n++){ put(); W.update(1/60); } for(let n=0;n<60*150&&b.mem[0]&&(b.mem[0].in||(b.mem[0].sub||0)>.02);n++){ put(); W.update(1/60); }
  L.hold=L.clock(); G._g=b; const c=b.mem[0]; return '${id} '+how+', '+b.n+' of them, '+(c.in?'hidden':'out')+' at '+(c.x|0)+','+(c.z|0) })()`.replace(/\n\s*/g, ' ');
// the camera beside member k: dist cells away at the angle side from its heading, up cells above its middle; then the world is built in view
const cam = (dist, up, side = 2.2, k = 0) => [`(()=>{ const W=G.Walk,p=W.p,c=G._g&&(G._g.mem[${k}]||G._g.mem[0]); if(!c) return 'nobody'; let a=c.yaw+${side === 'w' ? 0 : side}, y=c.y+c.ht/2; if(${side === 'w' ? 1 : 0}){ let bd=-1e9; for(let i=0;i<16;i++){ const q=i/16*6.2832, o=G.Legend.probe(c.x-Math.sin(q)*${dist}, c.z-Math.cos(q)*${dist}, {}); if(o.d>bd){ bd=o.d; a=q; } } } const go=()=>{ p.fly=true; p.x=c.x-Math.sin(a)*${dist}; p.z=c.z-Math.cos(a)*${dist}; p.y=y+${up}-8; p.vy=0; p.yaw=a; p.pitch=-Math.atan2(${up},${dist}); }; go(); G._cam=setInterval(go,16); return c.it.id+(c.in?' hidden':'') })()`, 'wait:35000'];
const shot = (name, title, id, h, d, up, o = {}) => ({ name, title, steps: [find(id, h, o), ...cam(d, up, o.side, o.k)] });
// the legend starts to mind the player (who is where the camera is) and the world runs secs of game time
const react = secs => [`(()=>{ const W=G.Walk,L=G.Legend; L.calm=0; for(let i=0;i<60*${secs};i++) W.update(1/60); const c=G._g.mem[0]; return c.it.id+' al '+c.al+' look '+c.lk.toFixed(1)+(c.in?' hidden':'') })()`, 'wait:15000'];
// a legend walks into the home street: the neighbours see it. The lots move in at once (headless frames are too slow for that), half a minute of life brings the neighbours out
const street = (id, h) => `(()=>{ const W=G.Walk,p=W.p,L=G.Legend,T=G.Town; L.all=1; L.calm=1; clearInterval(G._cam); ${hour(h)} for(let k=0;k<3000;k++) W.w.populate(); for(let i=0;i<60*30;i++) W.update(1/60); const q=T.ppl.find(c=>c.fam&&!c.hide&&c.inst)||{x:-60,z:30}; const b=L.call('${id}', q.x+10, q.z+6); if(!b) return 'no ${id}'; G._g=b; for(let i=0;i<60*4;i++) W.update(1/60); L.hold=L.clock(); const c=b.mem[0]; return '${id} by '+(q.name||'nobody')+' at '+(c.x|0)+','+(c.z|0)+' events '+G.Evt.list.map(e=>e.k).join(',') })()`;
export default {
  scenes: [
    { id: 'snow', start: [...game({ biome: 'snow' }, 7), Q(), 'wait:6000'], shots: [
      shot('yeti', 'A yeti walks through a snowy forest. It lives in snowy and mountain woods and is out in the morning and the evening', 'yeti', 16, 34, 6),
      { name: 'yeti-looks', title: 'Met close by, a yeti stops and looks at you for a moment before it runs off into the wood', steps: [find('yeti', 16), ...cam(40, 4, 3.1), ...react(1)] },
      shot('frost-stag', 'A frost stag with antlers of glowing ice crosses the snow at night', 'frost_stag', 22.5, 22, 5),
      shot('stone-troll', 'A stone troll walks the mountains at night; by day he stands as a boulder', 'stone_troll', 23, 30, 6),
    ] },
    { id: 'forest', start: [...game({ biome: 'meadow' }, 7), Q(), 'wait:6000'], shots: [
      shot('bigfoot', 'Bigfoot in an ordinary forest at dusk', 'bigfoot', 19.5, 28, 7, { side: 'w' }),
      shot('forest-spirit', 'The forest spirit: bark, moss and branches for antlers. It moves only while nobody looks at it', 'forest_spirit', 17, 26, 6),
      shot('spirit-fox', 'A spirit fox with five glowing tails follows the traveller at a distance', 'spirit_fox', 20, 14, 12, { side: 'w' }),
      shot('mushroom-folk', 'The mushroom folk walk in families at night; looked at, they pretend to be mushrooms', 'mushroom_folk', 23.5, 12, 5, { side: 'w' }),
      shot('wisps', 'Will-o\'-the-wisps hang over the forest edge at night and drift away from whoever follows them', 'wisp', 0, 16, 4),
      shot('wizard', 'A wandering wizard on his way; he waves to whoever he meets', 'wizard', 11, 16, 3, { side: 2.8 }),
      shot('tortoise-sage', 'The tortoise sage, three hundred years old, with a little tree growing on its shell', 'tortoise_sage', 12, 24, 8, { side: 'w' }),
      shot('horned-hare', 'A horned hare in the meadow at sunset', 'jackalope', 19, 9, 9, { side: 'w' }),
      shot('ghost', 'A ghost floats after midnight and vanishes in a puff when you come close', 'ghost', 0.5, 11, 2, { side: 'w' }),
      shot('witch', 'A witch on her broom flies over the land at dusk', 'witch', 20.6, 18, -5, { side: 1.6 }),
    ] },
    { id: 'street', start: [...game({ type: 'cottage', floors: 2, site: ['town'], biome: 'meadow', town: 2 }, 20261129, true), Q(), 'wait:6000'], shots: [
      { name: 'bigfoot-in-the-street', title: 'Bigfoot walks into the street: the neighbours run home and one of them phones the police', steps: [street('bigfoot', 12), ...cam(30, 14, 2.4), `(()=>{ G.Legend.hold=null; for(let i=0;i<60*5;i++) G.Walk.update(1/60); G.Legend.hold=G.Legend.clock(); return G.Evt.list.map(e=>e.k+(e.called?' called':'')).join(',') })()`, 'wait:15000'] },
      { name: 'wizard-in-the-street', title: 'A wandering wizard in the street: the neighbours stop to watch the wonder', steps: [street('wizard', 12), ...cam(22, 8, 2.4), `(()=>{ for(let i=0;i<60*4;i++) G.Walk.update(1/60); return G.Evt.list.map(e=>e.k).join(',') })()`, 'wait:15000'] },
    ] },
    { id: 'desert', start: [...game({ biome: 'desert' }, 7), Q(), 'wait:6000'], shots: [
      shot('djinn', 'A djinn floats over the sand: he waves, and vanishes if you come too close', 'djinn', 14, 18, 4, { side: 2.8 }),
      shot('firebird', 'A firebird with a flaming tail flies over the desert and the mountains', 'firebird', 12, 26, 6),
    ] },
    { id: 'mount', start: [...game({ biome: 'snow' }, 11), Q(4), 'wait:6000'], shots: [
      shot('thunderbird', 'A thunderbird circles high over the mountains; it is out only under a thundercloud', 'thunderbird', 13, 36, 6),
    ] },
    { id: 'lake', start: [...game({ site: ['lake'], biome: 'meadow' }, 42), Q(), 'wait:6000'], shots: [
      shot('lake-monster', 'The lake monster raises its long neck over deep fresh water in the morning and evening, and dives when somebody comes', 'lake_monster', 8, 30, 8, { side: 'w' }),
      shot('mermaid-lake', 'A mermaid swims at dawn and dusk', 'mermaid', 18.5, 12, 4, { side: 'w' }),
    ] },
    { id: 'sea', start: [...game({ site: ['sea'], biome: 'meadow' }, 42), Q(), 'wait:6000'], shots: [
      shot('sea-serpent', 'The humps of a sea serpent rise from the waves one after another', 'sea_serpent', 13, 40, 18, { side: 2.4 }),
      shot('kraken', 'The tentacles of a kraken writhe up out of the open sea', 'kraken', 13, 44, 26, { side: 'w' }),
    ] },
  ],
};
