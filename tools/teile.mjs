// Zerlegt die grossen Modelle in kleine JSON-Teile (Base64), die einzeln geladen und wiederholt werden koennen.
// node tools/teile.mjs   (nach jedem neuen Export von halle.glb oder items.glb)
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {createHash} from 'node:crypto';
const A=new URL('../site/assets/',import.meta.url).pathname,N=720*1024;mkdirSync(A+'teile',{recursive:true});const L={};
for(const n of['halle','items']){const b=readFileSync(A+n+'.glb'),h=createHash('sha256').update(b).digest('hex').slice(0,8),k=Math.ceil(b.length/N);
 for(let i=0;i<k;i++)writeFileSync(`${A}teile/${n}-${h}-${i}.json`,JSON.stringify({d:b.subarray(i*N,(i+1)*N).toString('base64')}));L[n]={h,k,b:b.length,n:N}}
writeFileSync(A+'teile/liste.json',JSON.stringify(L));console.log(L);
