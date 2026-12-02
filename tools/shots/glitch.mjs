import G from './grass.mjs';
const DENSE = `(()=>{ const s=G.Walk.w.meta.spawn; let b=null,bn=-1; for(let gz=-150;gz<=150;gz+=5) for(let gx=-150;gx<=150;gx+=5){ const x=Math.floor(s.x+gx), z=Math.floor(s.z+gz); let n=0; for(let a=-4;a<=4;a+=2) for(let c=-2;c<=14;c+=2) { const q=plants(x+a,z+c); if(q<0){n-=50} else n+=Math.min(3,q);} if(n>bn){bn=n;b=[x,z];} } window.D=b; return JSON.stringify(b.concat(bn)); })()`;
const STEP = n => `(()=>{const W=G.Walk; W.joy=[0,-1]; for(let i=0;i<${n};i++) W.update(1/60); W.joy=[0,0]; return G.Walk.p.z.toFixed(2)})()`;
const shots = [{ name: 'g0', title: 'start', steps: ['walk(D[0] + .5, D[1], 8)', 'wait:15000'] }];
for (let i = 1; i < 7; i++) shots.push({ name: 'g' + i, title: 'step ' + i, steps: [STEP(3), 'wait:12000'] });
export default { scenes: [{ id: 'phone', w: 400, h: 760, dpr: 1, start: [...G.start, DENSE], shots }] };
