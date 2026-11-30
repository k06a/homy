// v153: real food in the shops (Stock) and the Food section of the catalog
import { game, TOWN } from './lib.mjs';
// stand inside the n-th shop of a kind: f(a, b, mid, e) = [u, w, du, dw, pitch] in the shop's own frame
// (u along the front from the left, w from the front wall inwards; a, b: first and last free cell along the front, e: last one in depth)
const HELP = `window.inshop = (kind, f, n) => { const W=G.Walk,p=W.p,P=G.Settle.plan(W.w, W.w.T.link.s),sh=P.shops.filter(h=>h.kind===kind)[n||0]; if(!sh) return 'none';
  const v=sh.v,d=sh.dir,hz=!(d&1),len=hz?v.x1-v.x0+1:v.z1-v.z0+1,dep=hz?v.z1-v.z0+1:v.x1-v.x0+1;
  const pt=(u,w)=>d===0?[v.x0+u,v.z0+w]:d===1?[v.x1-w,v.z0+u]:d===2?[v.x0+u,v.z1-w]:[v.x0+w,v.z0+u];
  const [u,w,du,dw,pitch]=f(1,len-2,len>>1,dep-2), q=pt(u,w), o=pt(0,0), t=pt(du,dw);
  W.night=false; if(W.tp) W.act('tp'); p.fly=true; p.x=q[0]+.5; p.z=q[1]+.5; p.y=P.y+.3; p.vy=0; p.yaw=Math.atan2(t[0]-o[0],t[1]-o[1]); p.pitch=pitch; window.keep=[p.x,p.y,p.z]; window.shopNow=sh; return 1 }; 1`.replace(/\n\s*/g, ' ');
const KEEP = '(()=>{const p=G.Walk.p; [p.x,p.y,p.z]=keep; p.vy=0; return 1})()';
const at = (name, title, kind, f) => ({ name, title, steps: [`inshop('${kind}', ${f})`, 'wait:22000', KEEP, 'until:(G.Stock.m.get(shopNow)||{}).st === 2', 'wait:4000', KEEP, 'wait:2000'] });
const cat = (id, w, h, sub, title) => ({ id, w, h, dpr: 2, start: [...game({ type: 'cottage', floors: 1, beds: 2, baths: 1, biome: 'meadow', town: 1, roof: 'any', style: 'any', site: [] }, 7), 'G.Quality.lock = 3; 1'],
  shots: [{ name: id + '-food', title, steps: [`(()=>{ G.Catalog.open(); G.Catalog.go('c:food', '${sub}'); return 1 })()`, 'wait:40000'] }] });
export default { scenes: [
  { id: 'shops', start: [...game(TOWN, 20261129), HELP], shots: [
    at('market', 'Supermarket: fruit and vegetables in heaps, shelves of groceries behind them', 'market', '(a,b,mid,e)=>[49,1,0,1,-.45]'),
    at('butcher', 'Butcher: meat on every shelf', 'butcher', '(a,b,mid,e)=>[mid,4,0,1,-.2]'),
    at('fish', 'Fishmonger: fish, shrimp and caviar', 'fish', '(a,b,mid,e)=>[mid,4,0,1,-.2]'),
    at('bakery', 'Bakery: bread and pastry', 'bakery', '(a,b,mid,e)=>[mid,3,0,1,-.2]'),
    at('grocery', 'Grocery: cans, grains, snacks and sweets', 'grocery', '(a,b,mid,e)=>[mid,3,0,1,-.2]'),
    at('greengrocer', 'Greengrocer: crates of vegetables and fruit', 'green', '(a,b,mid,e)=>[mid,2,.3,1,-.3]'),
  ] },
  { id: 'street', start: game({ ...TOWN, site: [], town: 1 }, 7), shots: [{ name: 'home-grocery', title: 'The grocery on the home street: store shelves from the catalog with food on them',
    steps: [`(()=>{const W=G.Walk,p=W.p,w=W.w,s=w.slot(2); W.night=false; p.fly=true; p.x=s.x0+60.5; p.z=37; p.y=w.ly+10; p.vy=0; p.yaw=0; p.pitch=-.15; window.keep=[p.x,p.y,p.z]; return 1})()`, 'wait:25000', KEEP, 'wait:4000'] }] },
  cat('phone', 393, 852, 'ffruit', 'Phone: the new Food section of the catalog'),
  cat('tablet', 1024, 768, 'fdrink', 'Tablet: the Drinks shelf of the Food section'),
] };
