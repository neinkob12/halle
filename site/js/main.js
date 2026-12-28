import {ITEMS,PHASES} from './data.js';import {MORE} from './more.js';import {PLANS} from './plans.js';import './plan.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],eur=v=>v.toLocaleString('de-DE')+' €';
// ---------- Grundrisse als Karten ----------
const ZN=[['auto','Auto'],['packen','Versand'],['drucker1','3D-Druck'],['presse','Textil'],['werkbank','Holz'],['desk1','Setups','desk4'],['couchtisch','Lounge'],['kueche','Küche'],['dusche','Bad'],['billard','Billard'],['gym','Gym'],['bett','Schlafen'],['fotoecke','Fotos'],['schweissen','Schweißen'],['laser','Laser'],['zuschnitt','Zuschnitt']];
$('#plaene').innerHTML=PLANS.map((p,i)=>{let n=0;const z=[[],[]],leg=[];for(const[id,t,b]of ZN){const v=p.L[id];if(!v)continue;const w=b?p.L[b]:v,x=(v[0]+w[0])/2,y=(v[1]+w[1])/2,e=v[3];n++;leg.push(`<b>${n}</b> ${t}`);const L=e?[(y-13.9)/6.2,(x+.3)/12.6]:[(y+.2)/20.4,(x+.3)/12.6];
  let[u,q]=L;const W=e?30:14,near=()=>z[e].find(k=>Math.abs(k[0]-u)*100<W&&Math.abs(k[1]-q)*100<8.5);for(let k=near(),c=0;k&&c<6;k=near(),c++)q=k[1]+(q>.6||q>k[1]===false&&q>.5?-.09:.09);z[e].push([u,q,`<span class="zn" style="left:${Math.min(e?77:95.5,Math.max(e?23:4.5,u*100)).toFixed(1)}%;top:${(q*100).toFixed(1)}%"><b>${n}</b><span>${t}</span></span>`])}
 const li=(a,c)=>a.map(t=>`<li class="${c}">${t}</li>`).join('');
 return`<article data-p="${p.id}"><div><h3>${i+1}. ${p.n}</h3><p>${p.k}</p></div><p>${p.t}</p><div class="gr0"><img src="img/plan/${p.id}-0.webp" width="1632" height="1008" loading="lazy" alt="Grundriss ${p.n}, Erdgeschoss von oben">${z[0].map(k=>k[2]).join('')}</div><p class="leg">${leg.join(', ')}</p><div class="unt"><div><div class="gr1"><img src="img/plan/${p.id}-1.webp" width="496" height="1008" loading="lazy" alt="Grundriss ${p.n}, Zwischenebene von oben">${z[1].map(k=>k[2]).join('')}</div><p class="cap2">Zwischenebene</p></div><div style="display:grid;gap:14px;align-content:start"><ul>${li(p.g,'pro')+li(p.s,'con')}</ul><button type="button" class="wahl" data-wahl="${p.id}">In 3D ansehen</button></div></div></article>`}).join('');
let W;try{W=await import('./scene.js')}catch(e){console.error(e);$('#load').classList.add('err');$$('.wahl').forEach(b=>b.hidden=true);$('#loadtxt').textContent='Die 3D-Ansicht konnte hier nicht starten. Bitte in Chrome, Edge oder Safari mit aktivem WebGL öffnen. Grundrisse, Bilder und Plan unten funktionieren trotzdem.'}
if(W){const {on,st}=W;
 const press=(sel,k,v)=>$$(sel).forEach(b=>b.setAttribute('aria-pressed',b.dataset[k]===String(v)));
 $('#plansel').innerHTML=PLANS.map((p,i)=>`<option value="${p.id}">${i+1}. ${p.n}</option>`).join('');
 const sprung=()=>$$('[data-view]').forEach(b=>b.hidden=!W.hat(b.dataset.view));
 on.mode=m=>{press('[data-mode]','mode',m);const g=m==='grund';$('#stage').classList.toggle('grund',g);$('#tip').hidden=true;$('#tourbar').hidden=m!=='tour';$('#hint').hidden=m==='tour';$('#planbar').hidden=m!=='plan';$('#grundbar').hidden=$('#edbar').hidden=!g;$('#joy').hidden=m!=='walk';sprung();
  $('#hint').textContent=g?'Ziehen verschiebt, der runde Griff dreht. Antippen erklärt das Teil. Leere Fläche ziehen bewegt den Plan.':m==='walk'?'Ziehen zum Umsehen, WASD oder Pfeile zum Laufen, Umschalt rennt. Antippen zeigt Infos.':'Ziehen dreht, Mausrad zoomt. Antippen zeigt Infos.'};
 on.caption=t=>$('#cap').textContent=t;on.tour=(t,p)=>{$('#tt').value=t*1000;$('#play').textContent=p?'Pause':'Abspielen'};
 on.mix=k=>{for(const g of['sky','work','warm','neon'])$('#l-'+g).value=Math.round(k[g]*100);press('[data-mood]','mood',st.mood);$('#gate').textContent=st.gateT??1?'Tor schließen':'Tor öffnen'};
 on.cost=(c,n)=>{$('#phc').textContent=st.phase?`${n} Gegenstände, etwa ${eur(c)}`:'Leere Halle bei Übergabe';press('[data-phase]','phase',st.phase)};
 on.layout=l=>{$('#plansel').value=l.plan;$('#un').disabled=!l.undo;$('#re').disabled=!l.redo;$('#rs').disabled=!l.n;const w=$('#weg');w.hidden=!l.weg.length;w.innerHTML=`<option value="">Weggelassen (${l.weg.length})</option>`+l.weg.map(([i,n])=>`<option value="${i}">${n} hinstellen</option>`).join('');$$('#plaene article').forEach(a=>{const c=a.dataset.p===l.plan;a.setAttribute('aria-current',c);a.querySelector('.wahl').textContent=c?'Gewählt, in 3D ansehen':'In 3D ansehen'});sprung()};
 on.ebene=e=>press('[data-ebene]','ebene',e);on.hover=(t,e)=>{const i=$('#tip');i.hidden=!t;if(!t)return;i.textContent=t;const r=$('#stage').getBoundingClientRect(),x=e.clientX-r.left;i.style.transform=`translate(${x+14}px,${e.clientY-r.top+16}px)${x>r.width*.75?' translateX(calc(-100% - 28px))':''}`};
 on.zieh=z=>$('#stage').classList.toggle('zieht',z);
 const rollTxt=()=>{const a=rw.roll1&&rw.roll2;$('#roll').textContent=a?'Hochrollen':'Runterlassen';$('#roll').setAttribute('aria-pressed',!!a);if(cur in rw)$('#c-r').textContent=rw[cur]?'Rollwand hochrollen':'Rollwand runterlassen'};let rw={roll1:0,roll2:0},cur=null;
 on.roll=r=>{rw=r;rollTxt()};
 // schwere oder fest angeschlossene Teile bleiben unten
 const FEST=/^(auto|buehne|laser|schweissen|dusche|kueche|saege|werkbank|lager\d|beet\d|grill|picknick|roll\d|projektor|holz|absaugung)$/;
 on.select=d=>{const c=$('#card');c.hidden=!d;if(!d){cur=null;return}const neu=cur!==d.id;cur=d.id;const g=st.mode==='grund',schmal=innerWidth<900&&g;$('#c-n').textContent=d.n;
  const m=MORE[d.id]||[d.t];$('#c-t').textContent=m[0];const dl=[['Preis',d.have?'schon da':(d.src?'ab ':'etwa ')+eur(d.p)],['Maß',d.s],['Platz',m[1]],['Strom und Anschluss',m[2]],['Darauf achten',m[3]],['Anschaffen in',PHASES[d.phase]]];$('#c-m').innerHTML=dl.filter(x=>x[1]).map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  c.classList.toggle('zu',schmal);if(neu){$('#c-d').open=!schmal;c.scrollTop=0}
  const k=$('#c-k');k.hidden=!d.kon.length;k.textContent=d.kon.length?'Überschneidet sich mit '+d.kon.join(', '):'';
  const a=$('#c-a');a.hidden=!d.q;if(d.q)a.href=`https://www.kleinanzeigen.de/s-${encodeURIComponent(d.q)}/k0`;$('#c-e').hidden=!g;$('#hm').hidden=!d.moved;$('#et').hidden=FEST.test(d.id);$('#et').textContent=d.oben?'Nach unten':'Nach oben';$('#c-r').hidden=!(d.id in rw);rollTxt()};
 $$('[data-mode]').forEach(b=>b.onclick=()=>{if(b.dataset.mode==='grund'&&st.phase<3)W.setPhase(3);W.setMode(b.dataset.mode)});$$('[data-mood]').forEach(b=>b.onclick=()=>W.setMood(b.dataset.mood));$$('[data-phase]').forEach(b=>b.onclick=()=>W.setPhase(+b.dataset.phase));
 $$('[data-view]').forEach(b=>b.onclick=()=>W.view(b.dataset.view));for(const g of['sky','work','warm','neon'])$('#l-'+g).oninput=e=>W.setLight(g,e.target.value/100);
 $('#play').onclick=()=>{$('#play').textContent=W.togglePlay()?'Pause':'Abspielen'};$('#tt').oninput=e=>{W.setTour(e.target.value/1000)};$('#gate').onclick=()=>{const o=!(st.gateT??1);W.setGate(o?1:0);$('#gate').textContent=o?'Tor schließen':'Tor öffnen'};
 $('#top').onclick=W.topView;$('#fl').onclick=e=>{st.floor=st.floor==='alle'?'unten':'alle';e.target.textContent=st.floor==='alle'?'Zwischenebene ausblenden':'Zwischenebene einblenden';W.setPhase(st.phase)};
 $$('[data-ebene]').forEach(b=>b.onclick=()=>W.setEbene(+b.dataset.ebene));$('#plansel').onchange=e=>W.setPlan(e.target.value);$('#zp').onclick=()=>W.zoom(.75);$('#zm').onclick=()=>W.zoom(1.33);$('#zf').onclick=()=>W.fit();
 $('#rl').onclick=()=>W.rotate(Math.PI/12);$('#rr').onclick=()=>W.rotate(Math.PI/2);$('#rm').onclick=W.remove;$('#hm').onclick=W.heim;$('#et').onclick=W.etage;$('#un').onclick=W.undoLast;$('#re').onclick=W.redoLast;$('#rs').onclick=W.resetLayout;$('#c-x').onclick=()=>W.select(null);
 $('#weg').onchange=e=>{if(e.target.value)W.restore(e.target.value)};$('#fertig').onclick=()=>W.setMode('walk');
 $('#roll').onclick=()=>{const z=!(rw.roll1&&rw.roll2);if(z&&st.phase<3)W.setPhase(3);W.setRoll(z?1:0)};$('#c-r').onclick=()=>W.setRoll(rw[cur]?0:1,cur);
 $$('[data-wahl]').forEach(b=>b.onclick=()=>{W.setPhase(3);W.setPlan(b.dataset.wahl);W.setEbene(0);W.setMode('plan');W.topView();$('#stage').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})});
 $('#full').onclick=()=>{const p=document.fullscreenElement?document.exitFullscreen():$('#stage').requestFullscreen?.();p?.catch?.(()=>{})};
 $('#panelbtn').onclick=()=>{const o=$('#panel').classList.toggle('open');$('#panelbtn').setAttribute('aria-expanded',o);W.offset()};
 if(innerWidth<900){$('#panel').classList.remove('open');$('#panelbtn').setAttribute('aria-expanded','false')}
 W.start();$('#load').remove();window.WERK=W;
}
