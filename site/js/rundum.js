// Rundgang ohne WebGL: sechs Bilder je Standort als CSS-Würfel. Läuft auch ohne Grafikkarte.
const $=s=>document.querySelector(s),RAD=Math.PI/180,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// id, Name, Auge [x,y,z] in Metern, Startblick
const ORTE=[['eingang','Eingang',[6.6,.5,1.75],[5.4,14,1.75]],['auto','Auto',[6.3,6.5,1.7],[2.8,2.9,.6]],['versand','Versand',[9.35,4.9,1.7],[10.4,.6,1]],['holz','Holz',[7,3.6,1.7],[11.6,8,1.2]],['gym','Gym',[5.6,3.4,1.65],[1,7,1]],['textil','Textil',[6.75,14.3,1.65],[11.4,16.2,.9]],['ebene','Setups',[4.7,14.6,1.6],[.9,16.9,.85]],['lounge','Lounge',[5,14.75,4.5],[2.3,19.6,3.75]],['film','Film',[10.2,14.75,4.6],[8,19,3.6]],['schlaf','Schlafen',[7.75,16.7,4.6],[11.4,17.1,3.4]],['hof','Hof',[5.4,-2.6,1.8],[10.3,-6.2,.6]]];
// Wohin man von hier aus gehen kann
const WEGE={eingang:['hof','auto','holz','versand'],auto:['eingang','versand','textil','ebene'],versand:['holz','auto','eingang'],holz:['versand','gym','textil'],gym:['auto','holz','eingang'],textil:['ebene','auto','lounge'],ebene:['textil','auto','lounge'],lounge:['film','schlaf','ebene'],film:['lounge','schlaf'],schlaf:['film','lounge','textil'],hof:['eingang']};
// Seite 0 vorn, dann im Uhrzeigersinn, 4 oben, 5 unten
const DREH=['rotateY(0deg)','rotateY(-90deg)','rotateY(-180deg)','rotateY(-270deg)','rotateX(90deg)','rotateX(-90deg)'];
let box,szene,wurf,ziele,ort,yaw=0,pit=0,fov=80,zeit='tag',an=false,ruhe=0,lauf=0;
const find=id=>ORTE.find(o=>o[0]===id);
function zeichne(){
 const w=box.clientWidth,h=box.clientHeight,f=h/2/Math.tan(fov*RAD/2);
 szene.style.perspective=f+'px';wurf.style.transform=`translate3d(${w/2}px,${h/2}px,${f}px) rotateX(${pit}deg) rotateY(${yaw}deg)`;
 // Wegweiser an ihre Bildschirmposition rechnen
 const sy=Math.sin(yaw*RAD),cy=Math.cos(yaw*RAD),sp=Math.sin(pit*RAD),cp=Math.cos(pit*RAD),L=[];
 for(const b of ziele.children){const[dx,dy,dz]=b.d,x=dx*cy-dy*sy,v=dx*sy+dy*cy,y=dz*cp-v*sp,t=dz*sp+v*cp;
  let X=w/2+x/t*f,Y=h/2-y/t*f;b.hidden=t<.1||X<40||X>w-40||Y<120||Y>h-130;if(b.hidden)continue;for(const q of L)if(Math.abs(q[0]-X)<110&&Math.abs(q[1]-Y)<50)Y=q[1]-52;L.push([X,Y]);b.style.transform=`translate(${X}px,${Y}px) translate(-50%,-50%)`}
}
async function geh(id,blick){
 const o=find(id);if(!o)return;const nr=++lauf;$('#r-info').textContent='Lädt …';
 const im=await Promise.all(DREH.map((_,i)=>new Promise(r=>{const m=new Image();m.onload=()=>r(m);m.onerror=()=>r(null);m.alt='';m.draggable=false;m.src=`img/rundum/${id}-${zeit}-${i}.webp`})));if(nr!==lauf)return;
 if(im.every(m=>!m)){$('#r-info').textContent='Die Bilder konnten nicht laden. Prüf die Internetverbindung und tipp den Ort nochmal an.';return}
 wurf.replaceChildren(...im.filter(Boolean).map(m=>{const i=im.indexOf(m);m.style.transform=`translate(-50%,-50%) ${DREH[i]} translateZ(-511.5px)`;return m}));
 if(blick!==false||!ort){const[a,b]=[o[2],o[3]],x=b[0]-a[0],y=b[1]-a[1];yaw=Math.atan2(x,y)/RAD;pit=Math.max(-22,Math.atan2(b[2]-a[2],Math.hypot(x,y))/RAD)}
 ort=id;box.dataset.ort=id;$('#r-info').textContent=`${o[1]}. Ziehen zum Umsehen, Schild antippen zum Weitergehen.`;
 ziele.replaceChildren(...WEGE[id].map(z=>{const q=find(z),b=document.createElement('button');b.type='button';b.textContent=q[1];b.d=[q[2][0]-o[2][0],q[2][1]-o[2][1],Math.max(-1.2,Math.min(1.6,q[2][2]-o[2][2]))-.35];b.onclick=()=>geh(z);return b}));
 $('#r-orte').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.o===id));zeichne()}
function dreh(t){if(!an)return;requestAnimationFrame(dreh);if(calm||t-ruhe<6000||document.hidden)return;yaw+=.045;zeichne()}
const wach=()=>ruhe=performance.now();
export function baue(){
 if(box)return;box=$('#rundum');
 box.innerHTML='<div id="r-szene" tabindex="0" role="img" aria-label="Rundum-Ansicht der Halle. Pfeiltasten drehen den Blick."><div id="r-wurf"></div></div><div id="r-ziele"></div><div class="tl"><h1>Werk 3</h1><div class="grp" id="r-orte"></div></div><div class="grp" id="r-zeit"><button type="button" data-z="tag" aria-pressed="true">Tag</button><button type="button" data-z="abend" aria-pressed="false">Abend</button></div><div class="bot"><div id="r-info" role="status"></div><button type="button" id="r-3d" hidden></button><details id="r-warum" hidden><summary>Warum sehe ich nur Rundum-Bilder?</summary><div></div></details></div>';
 szene=$('#r-szene');wurf=$('#r-wurf');ziele=$('#r-ziele');
 $('#r-orte').innerHTML=ORTE.map(o=>`<button type="button" data-o="${o[0]}">${o[1]}</button>`).join('');$('#r-orte').onclick=e=>{const o=e.target.dataset.o;if(o){wach();geh(o)}};
 $('#r-zeit').onclick=e=>{const z=e.target.dataset.z;if(!z)return;wach();zeit=z;$('#r-zeit').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.z===z));geh(ort,false)};
 const P=new Map();let d0=0;
 szene.onpointerdown=e=>{szene.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);d0=0;wach()};
 szene.onpointermove=e=>{const a=P.get(e.pointerId);if(!a)return;wach();if(P.size>1){P.set(e.pointerId,[e.clientX,e.clientY]);const[p,q]=[...P.values()],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d0)zoom(d0/d);d0=d;return}
  const k=fov/box.clientHeight;yaw-=(e.clientX-a[0])*k;pit=Math.max(-85,Math.min(85,pit+(e.clientY-a[1])*k));P.set(e.pointerId,[e.clientX,e.clientY]);zeichne()};
 szene.onpointerup=szene.onpointercancel=e=>{P.delete(e.pointerId);d0=0};
 const zoom=f=>{fov=Math.max(35,Math.min(95,fov*f));zeichne()};
 szene.addEventListener('wheel',e=>{if(!e.ctrlKey&&!document.fullscreenElement&&document.activeElement!==szene)return;e.preventDefault();wach();zoom(e.deltaY>0?1.07:.93)},{passive:false});
 szene.onkeydown=e=>{const k={ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,5],ArrowDown:[0,-5]}[e.key];if(e.key==='+')zoom(.9);else if(e.key==='-')zoom(1.1);else if(!k)return;e.preventDefault();wach();if(k){yaw+=k[0];pit=Math.max(-85,Math.min(85,pit+k[1]));zeichne()}};
 new ResizeObserver(()=>an&&ort&&zeichne()).observe(box)}
// warum: Text für die aufklappbare Erklärung, knopf: [Text, Funktion]
export function zeige({warum,knopf}={}){baue();box.hidden=false;document.querySelector('#stage').classList.add('rund');
 const w=$('#r-warum');w.hidden=!warum;if(warum)w.lastElementChild.innerHTML=warum;
 const k=$('#r-3d');k.hidden=!knopf;if(knopf){k.textContent=knopf[0];k.onclick=knopf[1];k.disabled=!knopf[1]}
 if(!an){an=true;wach();requestAnimationFrame(dreh)}if(!ort)geh('eingang')}
export function weg(){an=false;if(box)box.hidden=true;document.querySelector('#stage').classList.remove('rund')}
export const stand=()=>({ort,yaw,pit,fov,zeit,bilder:wurf?.children.length});
