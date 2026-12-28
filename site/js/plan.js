import {ITEMS as ALLE,PHASES,EXTRA,PH,SNIPE} from './data.js';
const ITEMS=Object.fromEntries(Object.entries(ALLE).filter(([,d])=>!d.opt&&!d.dup));
const $=s=>document.querySelector(s),eur=v=>(Math.round(v)<0?'−':'')+Math.abs(Math.round(v)).toLocaleString('de-DE')+' €',num=(v,d=1)=>v.toLocaleString('de-DE',{maximumFractionDigits:d});
const KEY='werk3-plan';
// Produkte: Verkaufspreis, variable Kosten je Stueck (Material, Gebuehren, Versand), Minuten, Stueck im Zielmonat
const PR=[
{id:'halter',n:'Werkstatt-Halter im Set',p:19,c:7.5,m:10,q:40,k:'Etsy, eBay',t:'Halter für Akkuschrauber, Sägen und Akkus. Text „passend für“, nie fremde Logos.'},
{id:'clips',n:'Oldtimer-Clips und Blenden',p:24,c:6,m:15,q:20,k:'Foren, Kleinanzeigen',t:'Seltene Kleinteile nachbauen. Keine sicherheitsrelevanten Teile, Schutzrechte prüfen.'},
{id:'lampe3d',n:'3D-Druck-Lampen und Vasen',p:59,c:20,m:45,q:5,k:'Etsy, Märkte',t:'Eigenes Design trägt höhere Preise. Geprüfte Fassungssets verwenden.'},
{id:'kit',n:'Bausätze',p:39,c:15,m:30,q:8,k:'Etsy, TikTok',t:'Lampe, Regal oder Halter zum Selberbauen. Einmal entwerfen, immer wieder packen.'},
{id:'verein',n:'Vereins- und Abschluss-Shirts',p:17,c:8.5,m:6,q:40,k:'Direkt',t:'Sammelbestellung mit Vorkasse. Ein Auftrag bringt oft mehr als ein eigener Drop.'},
{id:'drop',n:'Eigene Shirt-Drops',p:28,c:11,m:12,q:10,k:'Freunde, TikTok',t:'Nur auf Vorbestellung. Baut die Marke auf, trägt aber nicht die Miete.'},
{id:'firma',n:'Firmen-Kleinserien',p:320,c:110,m:240,q:1,k:'Direkt',t:'Displays, Halterungen, Werbeteile. Beste Chance auf Nachbestellungen.'},
{id:'tool',n:'Werkzeug aufwerten',p:75,c:35,m:75,q:3,k:'Kleinanzeigen',t:'Defekt kaufen, reinigen, reparieren. Netzgeräte vor Verkauf prüfen lassen.'},
{id:'upc',n:'Upcycling-Einzelstücke',p:55,c:14,m:120,q:0,k:'Vinted, Märkte',t:'Schön für Content, aber viel Zeit pro Stück.'},
{id:'indl',n:'Industrie-Lampen',p:129,c:45,m:150,q:0,k:'Etsy, Märkte',t:'Wer Lampen baut, haftet als Hersteller. Elektrik und CE vorher klären.'},
{id:'felge',n:'Felgensätze aufbereiten',p:260,c:165,m:240,q:0,k:'Kleinanzeigen',t:'Bindet Kapital und Platz. Erst reinigen und polieren, Lackieren später.'},
{id:'autom',n:'Autoteile-Möbel',p:290,c:95,m:480,q:0,k:'Kleinanzeigen, TikTok',t:'Felgentisch und Motorblock-Deko. Meisterpflicht mit der Handwerkskammer klären.'},
{id:'detail',n:'Auto-Detailing',p:149,c:22,m:270,q:0,k:'Direkt',t:'Innenraum und Politur. Nassreinigung nur mit Ölabscheider oder im Waschpark.'}];
const DEF={qm:240,miete:4.5,neben:415,start:9000,zu:0,ramp:9,anf:30,kaeufer:18,std:30,q:Object.fromEntries(PR.map(p=>[p.id,p.q])),got:Object.keys(ITEMS).filter(i=>ITEMS[i].have),pr:{}};
let s=structuredClone(DEF);const h=window.claude?.hot;
try{Object.assign(s,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{}
if(h?.data?.plan)Object.assign(s,h.data.plan);h?.snapshot?.(()=>({plan:s}));
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(s))}catch{}};
const cost=ph=>Object.entries(ITEMS).filter(([i])=>PH[i]===ph&&!s.got.includes(i)).reduce((a,[i,d])=>a+(s.pr[i]??d.p),0)+(ph===1?EXTRA.reduce((a,e)=>a+e[1],0):0);
function sim(){const rent=s.qm*s.miete,fix=rent+s.neben,db=PR.reduce((a,p)=>a+(p.p-p.c)*(s.q[p.id]||0),0),hrs=PR.reduce((a,p)=>a+p.m*(s.q[p.id]||0)/60,0),dep=rent*3,cap=cost(1);
 let c=s.start-dep-cap;const cash=[s.start,c];let be=0;for(let m=1;m<=18;m++){const f=Math.min(1,s.anf/100+(1-s.anf/100)*(m-1)/Math.max(1,s.ramp-1)),g=db*f+s.zu-fix;if(!be&&db*f>=fix)be=m;c+=g;cash.push(c)}return{rent,fix,db,hrs,dep,cap,cash,be,min:Math.min(...cash.slice(1))}}
function calc(){const r=sim(),f=id=>$('#o-'+id);f('fix').textContent=eur(r.fix);f('db').textContent=eur(r.db);f('rest').textContent=(r.db-r.fix>=0?'+':'')+eur(r.db-r.fix);f('rest').className=r.db>=r.fix?'ok':'bad';
 const wk=r.hrs/4.33;f('hrs').textContent=num(wk*1.6)+' h';f('need').textContent=eur(r.dep+r.cap);f('dep').textContent=eur(r.dep);f('cap').textContent=eur(r.cap);
 $('#verdict').textContent=r.min<0?`So geht es nicht auf: Im schlechtesten Monat fehlen ${eur(-r.min)}. Zieh später ein, starte mit mehr Umsatz oder kauf weniger zum Einzug.`:r.min<r.fix*2?`Knapp: Der Tiefpunkt liegt bei ${eur(r.min)}. Das ist weniger als zwei Monate Fixkosten als Puffer.`:`Tragfähig: Der Tiefpunkt liegt bei ${eur(r.min)}, also mehr als zwei Monate Fixkosten.`;$('#verdict').className=r.min<0?'bad':r.min<r.fix*2?'warn':'ok';
 $('#be').textContent=r.be?`Ab Monat ${r.be} decken die Verkäufe alle Fixkosten.`:'Mit diesen Mengen werden die Fixkosten in 18 Monaten nicht gedeckt.';
 // Startregel: kleinster Anfangsumsatz mit Tiefpunkt >= 0
 let lo=null;const a0=s.anf;for(let a=0;a<=100;a+=5){s.anf=a;{const x=sim();if(x.min>=x.fix){lo=a;break}}}s.anf=a0;$('#rule').textContent=lo===null?`Mit ${eur(s.start)} Startkapital reicht selbst voller Umsatz ab dem ersten Monat nicht für einen Monat Puffer. Kauf weniger zum Einzug oder such eine günstigere Halle.`:lo===0?'Rechnerisch reicht dein Geld auch ohne Umsatz beim Einzug. Das gilt nur, wenn du danach dein Verkaufsziel erreichst.':`Unterschreib den Mietvertrag erst, wenn du drei Monate in Folge mindestens ${eur(r.db*lo/100)} Überschuss vor Miete schaffst. Dann bleibt immer ein Monat Fixkosten als Puffer. Das geht schon von zu Hause: mit Drucker, Presse und Vorkasse.`;
 chart(r);const n=s.kaeufer*17,pz=s.pr.presse??ITEMS.presse.p;$('#o-vor').textContent=eur(n);$('#vorbar').style.width=Math.min(100,n/pz*100)+'%';$('#vortxt').textContent=n>=pz?`Genug für die Presse (${eur(pz)}). Der Rest geht in Rohlinge.`:`Das deckt ${Math.round(n/pz*100)} % der Presse (${eur(pz)}). Es fehlen ${Math.ceil((pz-n)/17)} Käufer, oder ein Vereinsauftrag.`;store()}
function chart(r){const el=$('#cash'),W=el.clientWidth||600,Hh=260,L=64,B=28,T=16,mx=Math.max(...r.cash,1000),mn=Math.min(...r.cash,0),X=i=>L+(W-L-12)*i/(r.cash.length-1),Y=v=>T+(Hh-T-B)*(mx-v)/(mx-mn||1),st=[500,1000,2000,5000,10000,20000,50000].find(k=>(mx-mn)/k<=5)||100000;let g='';for(let v=Math.ceil(mn/st)*st;v<=mx;v+=st)g+=`<line x1="${L}" x2="${W-12}" y1="${Y(v)}" y2="${Y(v)}" class="${v===0?'zero':'gl'}"/><text x="${L-8}" y="${Y(v)+4}" text-anchor="end">${v.toLocaleString('de-DE')}</text>`;
 const pts=r.cash.map((v,i)=>[X(i),Y(v)]),mi=r.cash.indexOf(r.min);el.setAttribute('viewBox',`0 0 ${W} ${Hh}`);el.setAttribute('height',Hh);
 el.innerHTML=`<title>Kontostand in Euro über 18 Monate</title>${g}<path class="area" d="M${pts.map(p=>p.join()).join('L')}L${X(r.cash.length-1)},${Y(0)}L${X(0)},${Y(0)}Z"/><path class="ln" d="M${pts.map(p=>p.join()).join('L')}"/><circle cx="${X(mi)}" cy="${Y(r.min)}" r="5" class="dot"/><text class="lab" x="${Math.min(W-14,Math.max(L+4,X(mi)))}" y="${Y(r.min)+(r.min<mx*.25&&Y(r.min)>Hh-60?-12:20)}" text-anchor="${mi>r.cash.length*.7?'end':'middle'}">Tiefpunkt ${eur(r.min)}</text>${[0,4,7,10,13,16,19].map(i=>`<text x="${X(i)}" y="${Hh-6}" text-anchor="${i===19?'end':'middle'}">${i===0?'heute':i===1?'':'M'+(i-1)}</text>`).join('')}`}
const ro=new ResizeObserver(()=>calc());ro.observe($('#cash'));
// Regler
for(const e of document.querySelectorAll('[data-s]')){const k=e.dataset.s,o=$(`[data-o="${k}"]`),u=e.dataset.u||'',sh=()=>o.textContent=(u==='€'?eur(s[k]):num(s[k])+' '+u);e.value=s[k];sh();e.addEventListener('input',()=>{s[k]=+e.value;sh();calc()})}
// Produkte
$('#prod').innerHTML=[...PR].map(p=>`<article><div><h3>${p.n}</h3><p>${p.t}</p><small>${p.k}</small></div><dl><div><dt>Preis</dt><dd>${eur(p.p)}</dd></div><div><dt>bleibt übrig</dt><dd>${(p.p-p.c).toLocaleString('de-DE',{minimumFractionDigits:2})} €</dd></div><div><dt>je Arbeitsstunde</dt><dd>${eur((p.p-p.c)/(p.m/60))}</dd></div></dl><div class="step"><button type="button" data-q="${p.id}" data-d="-1" aria-label="${p.n} weniger">−</button><label><input id="q-${p.id}" type="number" inputmode="numeric" min="0" max="999" value="${s.q[p.id]||0}"><span>im Monat</span></label><button type="button" data-q="${p.id}" data-d="1" aria-label="${p.n} mehr">+</button></div></article>`).join('');
$('#prod').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(!b)return;const i=$('#q-'+b.dataset.q),st=+i.value>=20?5:1;i.value=Math.max(0,+i.value+b.dataset.d*st);s.q[b.dataset.q]=+i.value;calc()});
$('#prod').addEventListener('input',e=>{const i=e.target.id?.slice(2);if(i in s.q){s.q[i]=Math.max(0,Math.min(999,+e.target.value||0));calc()}});
$('#reset').onclick=()=>{const g=s.got,p=s.pr;s=structuredClone(DEF);s.got=g;s.pr=p;store();for(const e of document.querySelectorAll('[data-s]')){e.value=s[e.dataset.s];e.dispatchEvent(new Event('input'))}for(const p of PR)$('#q-'+p.id).value=s.q[p.id];calc()};
// Einkaufsliste
let tab=1;function shop(){$('#shoptabs').innerHTML=[1,2,3].map(p=>`<button type="button" aria-pressed="${p===tab}" data-t="${p}">${PHASES[p]}<b>${eur(cost(p))}</b></button>`).join('');
 const L=Object.entries(ITEMS).filter(([i])=>PH[i]===tab).sort((a,b)=>b[1].p-a[1].p);
 $('#shop').innerHTML=L.map(([i,d])=>`<li class="${s.got.includes(i)?'got':''}"><label><input type="checkbox" id="g-${i}" data-g="${i}" ${s.got.includes(i)?'checked':''}><span>${d.n}<small>${d.z}, ${d.s}</small></span></label><span class="pr"><input id="p-${i}" data-p="${i}" type="number" min="0" step="10" value="${s.pr[i]??d.p}" aria-label="Preis ${d.n}"> €</span>${d.q?`<a href="https://www.kleinanzeigen.de/s-${encodeURIComponent(d.q)}/k0" target="_blank" rel="noopener">Suchen</a>`:'<span></span>'}</li>`).join('')+(tab===1?EXTRA.map(e=>`<li><span class="ex">${e[0]}</span><span class="pr">${eur(e[1])}</span><span></span></li>`).join(''):'')}
$('#shoptabs').onclick=e=>{const b=e.target.closest('[data-t]');if(b){tab=+b.dataset.t;shop()}};
$('#shop').addEventListener('change',e=>{const g=e.target.dataset.g,p=e.target.dataset.p;if(g)s.got=e.target.checked?[...s.got,g]:s.got.filter(x=>x!==g);else if(p)s.pr[p]=Math.max(0,+e.target.value||0);const id=e.target.id;shop();$('#'+id)?.focus();calc()});
// Hallenvergleich
const HL=[['Bedburg-Hau, 260 m²',990,260],['Kleve, 500 m²',2400,500],['Heerlen, 200 m²',1083,200],['Viersen, 400 m² mit alter Hebebühne',2400,400],['Enschede, 200 m²',1250,200],['Venlo, 723 m²',5121,723],['Venlo, 175 m²',1650,175]];
$('#hallen').innerHTML=HL.map(([n,m,q])=>`<div class="row"><span>${n}</span><i style="width:${m/q/9.5*100}%"></i><b>${(m/q).toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})} €/m²</b><em>${eur(m)} im Monat</em></div>`).join('');
// Galerie
const B=[['totale','Blick vom Eingang'],['auto','Der Supra auf seinem Stellplatz'],['hof','Hof mit Palettencouch, Grill und Klimmzugstation'],['uhr','Die Klappzahlenuhr am Geländer'],['gym','Auto weg: der Stellplatz wird zum Gym'],['whiteboard','Whiteboard an der langen Wand'],['werkstatt','Holz rechts, mit festen Absaugrohren'],['versand','Versand am Fenster, offen und hell'],['setups','Zwei Setups und 3D-Druck unter der Ebene'],['textil','Zuschnitt und Textil'],['lounge','Lounge oben'],['schlaf','Bett, Kleiderwand, Schreibtisch'],['film','Weiße Fotowand mit Stuhl'],['abend','Abend in der Halle'],['regen','Regennacht vor dem Tor']];
$('#gal').innerHTML=B.map(([f,t])=>`<figure id="b-${f}"><img src="img/${f}.webp" alt="${t}, berechnetes Bild" loading="lazy" width="1600" height="900"><figcaption>${t}</figcaption></figure>`).join('');
const go=d=>{const g=$('#gal');g.scrollBy({left:d*g.clientWidth*.8,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};$('#gp').onclick=()=>go(-1);$('#gn').onclick=()=>go(1);$('#gal').onkeydown=e=>{if(e.key==='ArrowLeft'){go(-1);e.preventDefault()}if(e.key==='ArrowRight'){go(1);e.preventDefault()}};
$('#gal').onclick=e=>{const i=e.target.closest('img');if(i){$('#lbi').src=i.src;$('#lbi').alt=i.alt;$('#lb').showModal()}};$('#lb').onclick=()=>$('#lb').close();
shop();calc();

// ---------- Sniping-Liste ----------
let sn={};try{sn=JSON.parse(localStorage.getItem('werk3-snipe')||'{}')||{}}catch{}
const snurl=(q,m)=>`https://www.kleinanzeigen.de/s-preis::${m}/${encodeURIComponent(q)}/k0`;
$('#snipe').innerHTML=SNIPE.map(([q,n,m,g,a])=>`<li><div><h3>${n}</h3><p><strong>Guter Fund:</strong> ${g}</p><p>${a}</p></div><label>Höchstpreis<span><input type="number" inputmode="numeric" min="1" data-sn="${q}" value="${+sn[q]||m}"> €</span></label><a class="wahl" data-sl="${q}" target="_blank" rel="noopener" href="${snurl(q,+sn[q]||m)}">Jetzt suchen</a></li>`).join('');
$('#snipe').addEventListener('input',e=>{const q=e.target.dataset.sn,v=Math.round(+e.target.value);if(!q||!(v>0))return;sn[q]=v;$(`[data-sl="${q}"]`).href=snurl(q,v);try{localStorage.setItem('werk3-snipe',JSON.stringify(sn))}catch{}});
