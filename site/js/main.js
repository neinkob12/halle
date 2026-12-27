import {ITEMS,PHASES} from './data.js';import './plan.js';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],eur=v=>v.toLocaleString('de-DE')+' €';
let W;try{W=await import('./scene.js')}catch(e){console.error(e);$('#load').classList.add('err');$('#loadtxt').textContent='Die 3D-Ansicht konnte hier nicht starten. Bitte in Chrome, Edge oder Safari mit aktivem WebGL öffnen. Bilder und Plan unten funktionieren trotzdem.'}
if(W){const {on,st}=W;
 const press=(sel,k,v)=>$$(sel).forEach(b=>b.setAttribute('aria-pressed',b.dataset[k]===String(v)));
 on.mode=m=>{press('[data-mode]','mode',m);$('#tourbar').hidden=m!=='tour';$('#hint').hidden=m==='tour';$('#planbar').hidden=m!=='plan';$('#joy').hidden=m!=='walk';$('#hint').textContent=st.edit?'Gegenstand ziehen. R dreht, Strg+Z macht rückgängig.':m==='walk'?'Ziehen zum Umsehen, WASD oder Pfeile zum Laufen, Umschalt rennt. Antippen zeigt Infos.':'Ziehen dreht, Mausrad zoomt. Antippen zeigt Infos.'};
 on.caption=t=>$('#cap').textContent=t;on.tour=(t,p)=>{$('#tt').value=t*1000;$('#play').textContent=p?'Pause':'Abspielen'};
 on.mix=k=>{for(const g of['sky','work','warm','neon'])$('#l-'+g).value=Math.round(k[g]*100);press('[data-mood]','mood',st.mood);$('#gate').textContent=st.gateT??1?'Tor schließen':'Tor öffnen'};
 on.cost=(c,n)=>{$('#phc').textContent=st.phase?`${n} Gegenstände, etwa ${eur(c)}`:'Leere Halle bei Übergabe';press('[data-phase]','phase',st.phase)};
 on.select=d=>{const c=$('#card');c.hidden=!d;if(!d)return;$('#c-n').textContent=d.n;$('#c-t').textContent=d.t;$('#c-p').textContent=d.have?'schon da':(d.src?'ab ':'etwa ')+eur(d.p);$('#c-s').textContent=d.s;$('#c-f').textContent=PHASES[d.phase];const a=$('#c-a');a.hidden=!d.q;if(d.q)a.href=`https://www.kleinanzeigen.de/s-${encodeURIComponent(d.q)}/k0`;$('#c-e').hidden=!st.edit};
 $$('[data-mode]').forEach(b=>b.onclick=()=>W.setMode(b.dataset.mode));$$('[data-mood]').forEach(b=>b.onclick=()=>W.setMood(b.dataset.mood));$$('[data-phase]').forEach(b=>b.onclick=()=>W.setPhase(+b.dataset.phase));
 $$('[data-view]').forEach(b=>b.onclick=()=>W.view(b.dataset.view));for(const g of['sky','work','warm','neon'])$('#l-'+g).oninput=e=>W.setLight(g,e.target.value/100);
 $('#play').onclick=()=>{$('#play').textContent=W.togglePlay()?'Pause':'Abspielen'};$('#tt').oninput=e=>{W.setTour(e.target.value/1000)};$('#gate').onclick=()=>{const o=!(st.gateT??1);W.setGate(o?1:0);$('#gate').textContent=o?'Tor schließen':'Tor öffnen'};
 $('#top').onclick=W.topView;$('#fl').onclick=e=>{st.floor=st.floor==='alle'?'unten':'alle';e.target.textContent=st.floor==='alle'?'Zwischenebene ausblenden':'Zwischenebene einblenden';W.setPhase(st.phase)};
 $('#edit').onclick=()=>{st.edit=!st.edit;$('#edit').setAttribute('aria-pressed',st.edit);$('#edbar').hidden=!st.edit;if(st.edit&&st.mode==='tour')W.setMode('plan');on.mode(st.mode);W.select(null)};
 $('#rl').onclick=()=>W.rotate(Math.PI/12);$('#rr').onclick=()=>W.rotate(-Math.PI/12);$('#rm').onclick=W.remove;$('#un').onclick=W.undoLast;$('#rs').onclick=W.resetLayout;$('#c-x').onclick=()=>W.select(null);
 $('#full').onclick=()=>{const p=document.fullscreenElement?document.exitFullscreen():$('#stage').requestFullscreen?.();p?.catch?.(()=>{})};
 $('#panelbtn').onclick=()=>{const o=$('#panel').classList.toggle('open');$('#panelbtn').setAttribute('aria-expanded',o);W.offset()};
 if(innerWidth<900){$('#panel').classList.remove('open');$('#panelbtn').setAttribute('aria-expanded','false')}
 W.start();$('#load').remove();window.WERK=W;
}
