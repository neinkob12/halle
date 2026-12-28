import * as THREE from '../lib/three.js';
import {MeshoptDecoder} from '../lib/meshopt_decoder.module.js';
import {EffectComposer} from '../lib/EffectComposer.js';
import {UnrealBloomPass} from '../lib/UnrealBloomPass.js';
import {OutputPass} from '../lib/OutputPass.js';
import {SMAAPass} from '../lib/SMAAPass.js';
import {RenderPass} from '../lib/RenderPass.js';
import {ShaderPass} from '../lib/ShaderPass.js';
import {OrbitControls} from '../lib/OrbitControls.js';
import {N8AOPass} from '../lib/n8ao.js';
import {ITEMS,PHASES} from './data.js';
import {PLANS} from './plans.js';
const GP='three@0.170.0/examples/jsm/loaders/GLTFLoader.js',{GLTFLoader}=await import('https://cdn.jsdelivr.net/npm/'+GP).catch(()=>import('https://unpkg.com/'+GP)); // zweiter Server als Reserve
const $=s=>document.querySelector(s),V=(x,y,z)=>new THREE.Vector3(x,z,-y); // Blender-Koordinaten rein, three raus
const stage=$('#stage'),cv=$('#gl'),MZ=2.9,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// Leichte Version fuer Handys und schwache Rechner: kleinere Texturen, weniger Effekte
export const LITE=window.WERK_LITE??(matchMedia('(pointer:coarse)').matches||(navigator.deviceMemory||8)<=4);
const neuR=o=>new THREE.WebGLRenderer({canvas:cv,antialias:false,stencil:false,...o});
let R;try{R=neuR({powerPreference:LITE?'default':'high-performance'})}catch{try{R=neuR({powerPreference:'low-power'})}catch(e){throw Object.assign(e,{webgl:1})}}
R.info.autoReset=false;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.toneMapping=THREE.AgXToneMapping;
const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,1.6,.08,220);cam.rotation.order='YXZ';
const GR=['sky','work','warm','neon'];
const MOOD={tag:{sky:1,sun:1,work:.25,warm:.35,neon:.5,ex:.95,gate:1},abend:{sky:.012,sun:0,work:0,warm:1,neon:.8,ex:1.75,gate:0},arbeit:{sky:.45,sun:0,work:1.5,warm:.3,neon:.3,ex:.35,gate:0},regen:{sky:.01,sun:0,work:.06,warm:.9,neon:1.1,ex:2,gate:1,rain:1}};
export const st={mood:'tag',k:{...MOOD.tag},phase:3,mode:'tour',edit:false,floor:'alle',plan:'final',ebene:0,auto:'da',green:true,roll:{roll1:0,roll2:0,dunkel:0,fotoecke:1},removed:new Set(),gate:1};
let mix={...st.k},dirty=true,envDirty=true;
// ---------- Laden mit Fortschritt ----------
const got={lm:0,halle:0,items:0},WER={lm:1.6,halle:9.1,items:16.5}; // Gewicht in MB
const prog=(k,v)=>{got[k]=v;let p=0,g=0;for(const n in WER){p+=got[n]*WER[n];g+=WER[n]}$('#bar i').style.width=(p/g*100).toFixed(0)+'%';$('#loadtxt').textContent=`Halle wird aufgebaut, ${(p/g*100).toFixed(0)} %`};
const warte=t=>new Promise(r=>setTimeout(r,t));
// Datei holen, bei Abbruch oder Haenger bis zu fuenfmal neu versuchen
async function hol(u){let f;for(let i=0;i<5;i++){if(i)await warte(500*2**i);const c=new AbortController(),t=setTimeout(()=>c.abort(),i<2?30000:75000);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw Error(r.status);return await r.json()}catch(e){f=e}finally{clearTimeout(t)}}throw Error(`Laden fehlgeschlagen: ${u} (${f?.name} ${f?.message})`)}
// Fertige Teile bleiben liegen, ein neuer Versuch macht dort weiter
const DA=window.WERK_TEILE??=new Map();
const b64=t=>{if(Uint8Array.fromBase64)return Uint8Array.fromBase64(t);const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};
const TL_=hol('assets/teile/liste.json');TL_.catch(()=>{});
async function buf(n){const{h,k,b,n:gr}=(await TL_)[n],aus=new Uint8Array(b);let i=0,ok=0;
 const arbeit=async()=>{while(i<k){const j=i++,u=`assets/teile/${n}-${h}-${j}.json`;if(!DA.has(u))DA.set(u,b64((await hol(u)).d));aus.set(DA.get(u),j*gr);prog(n,++ok/k)}};
 await Promise.all([arbeit(),arbeit(),arbeit()]);return aus.buffer}
const GL=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),TL=new THREE.TextureLoader();
// Texturen als <img> laden: fetch() auf blob:-Adressen ist in strengen Umgebungen gesperrt
GL.register(p=>{p.textureLoader=new THREE.TextureLoader();return{name:"img"}});
const bild=async u=>{for(let i=0;;i++)try{return await TL.loadAsync(u)}catch{if(i>3)throw Error('Laden fehlgeschlagen: '+u);await warte(500*2**i)}};
const lmTex=async(n,g)=>{const t=await bild(`assets/lm_${n}_${g}.webp`);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.channel=1;t.anisotropy=4;return t};
// ---------- Material mit vier Lichtkarten ----------
const U={kS:{value:1},kW:{value:0},kH:{value:0},kN:{value:0}},LMAT=[],EMIS={E_work:[],E_warm:[],E_neon:[]};
const lfb=THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_POINT_LIGHTS > 0 )','( 0 > 1 )');
const envc=THREE.ShaderChunk.envmap_physical_pars_fragment.replace('envMapRotation * reflectVec','envMapRotation * boxp( reflectVec )');
function lightmapped(m,name,T,meta){
 m=m.clone();m.lightMap=T.sky;m.lightMapIntensity=1;m.envMapIntensity=1;
 m.userData.box={value:[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()]};
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,U,{lW:{value:T.work},lH:{value:T.warm},lN:{value:T.neon},lS:{value:new THREE.Vector4(...GR.map(g=>meta[name+'_'+g]*Math.PI))},bMin:{value:m.userData.box.value[0]},bMax:{value:m.userData.box.value[1]},bPos:{value:m.userData.box.value[2]}});
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform sampler2D lW,lH,lN;uniform vec4 lS;uniform float kS,kW,kH,kN;uniform vec3 bMin,bMax,bPos;`)
  .replace('#include <envmap_physical_pars_fragment>',`vec3 boxp(vec3 r){vec3 wp=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;vec3 a=(bMax-wp)/r,b=(bMin-wp)/r,c=max(a,b);float d=min(min(c.x,c.y),c.z);return normalize(wp+r*max(d,.01)-bPos);}
`+envc).replace('#include <lights_fragment_begin>',lfb).replace('#include <lights_fragment_maps>',`
vec3 up=normalize((viewMatrix*vec4(.25,.86,.45,0.)).xyz);float rel=clamp(1.+.55*(dot(geometryNormal,up)-dot(nonPerturbedNormal,up)),.45,1.6);
vec3 LM=texture2D(lightMap,vLightMapUv).rgb*lS.x*kS+texture2D(lW,vLightMapUv).rgb*lS.y*kW+texture2D(lH,vLightMapUv).rgb*lS.z*kH+texture2D(lN,vLightMapUv).rgb*lS.w*kN;
irradiance+=LM*rel;
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
 radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness);
#endif`)};
 m.customProgramCacheKey=()=>'lm'+(m.normalMap?1:0);LMAT.push(m);return m}
// ---------- Licht fuer Moebel ----------
const sun=new THREE.DirectionalLight(0xffdbad,5);sun.position.copy(V(6,10,0)).add(V(-.62,-.48,.62).multiplyScalar(30));sun.target.position.copy(V(6,10,0));sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-15,right:15,top:13,bottom:-13,near:4,far:62});sun.shadow.mapSize.set(4096,4096);sun.shadow.bias=-.0006;sun.shadow.normalBias=.025;S.add(sun,sun.target);
const fill=new THREE.HemisphereLight(0xffffff,0xb09a86,.1);S.add(fill);
const PL=[];const pl=(g,x,y,z,i,c,d=9)=>{const l=new THREE.PointLight(c,i,d,1.6);l.position.copy(V(x,y,z));l.userData={g,i};S.add(l);PL.push(l)};
pl('work',3,5,4.1,34,0xfff2e0,11);pl('work',9.2,8,4.1,40,0xfff2e0,12);pl('warm',1.4,11.4,2.6,16,0xffa35c,6);pl('warm',10.5,11.2,2.6,16,0xffa35c,6);pl('warm',3,14.9,2.45,9,0xffa35c,6);pl('warm',9.3,15,2.45,8,0xffa35c,6);pl('warm',4,17,MZ+1.7,9,0xffa35c,7);
// ---------- Himmel ----------
const skyT=await bild('assets/sky.jpg');skyT.mapping=THREE.EquirectangularReflectionMapping;skyT.colorSpace=THREE.SRGBColorSpace;S.background=skyT;
const PM=new THREE.PMREMGenerator(R),skyEnv=PM.fromEquirectangular(skyT).texture;S.environment=skyEnv;
prog('lm',.1);
// ---------- Aufbau ----------
const meta=await hol('assets/lm.json');const LT={};let nl=0;
const [gh,gi]=await Promise.all([buf('halle').then(b=>GL.parseAsync(b,'')),buf('items').then(b=>GL.parseAsync(b,'')),
 ...['floor','shell','struct'].flatMap(n=>GR.map(async g=>{(LT[n]??={})[g]=await lmTex(n,g);prog('lm',.1+.9*(++nl)/12)}))]);
const H={},cut=[],glassM=[];let yardM;
for(const o of [...gh.scene.children]){H[o.name]=o;S.add(o);o.traverse(m=>{if(!m.isMesh)return;const n=m.material.name;m.receiveShadow=true;m.castShadow=!/glass|E_/.test(n);
 if(LT[o.name]){m.material=lightmapped(m.material,o.name,LT[o.name],meta);if(o.name==='shell'||o.name==='floor')m.material.side=THREE.FrontSide;m.material.shadowSide=THREE.DoubleSide;if(o.name!=='struct'&&m.material.map){m.material.map.anisotropy=8;m.material.normalMap&&(m.material.normalMap.anisotropy=4)}}
 if(n==='roof'||n==='glass')cut.push(m);if(n==='glass'){m.material.depthWrite=false;m.material.envMap=skyEnv;glassM.push(m.material)}
 if(n==='asphalt')yardM=m.material;
 if(o.name==='fix'&&n==='yellow_paint'){m.material=m.material.clone();m.material.color.set(0xd8d5cf)}
 for(const k in EMIS)if(n===k||(k==='E_neon'&&n==='E_neon2'))EMIS[k].push(m.material)})}
if(yardM){yardM.userData.r=yardM.roughnessMap}
const zoneOf=p=>p.z>0?-1:p.z<-14?(p.y>2.5?3:p.x<6.2?1:2):0;
const PROBE=[V(6,7.5,1.9),V(3,17,1.35),V(9.1,17,1.5),V(6,17,MZ+1.35)],BOX=[[V(0,20,0),V(12,0,5.6)],[V(0,20,0),V(6.4,14,2.7)],[V(6,20,0),V(12,14,2.7)],[V(0,20,MZ),V(12,0,5.8)]].map(b=>{const x=new THREE.Box3().setFromPoints(b);return[x.min,x.max]});
// Texturen vor dem Hochladen verkleinern
if(LITE){const T=new Set();for(const g of[gh,gi])g.scene.traverse(o=>{if(o.isMesh)for(const m of[o.material].flat())for(const k in m)if(m[k]?.isTexture)T.add(m[k])});const F=new Map();
 for(const t of T){const i=t.image;if(!i?.width||i.width<=256)continue;let c=F.get(i);if(!c){c=document.createElement('canvas');c.width=Math.max(1,i.width>>1);c.height=Math.max(1,i.height>>1);c.getContext('2d').drawImage(i,0,0,c.width,c.height);F.set(i,c)}t.image=c;t.needsUpdate=true}}
const cubeT=new THREE.WebGLCubeRenderTarget(LITE?128:256,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),cc=new THREE.CubeCamera(.1,80,cubeT);const ENV=[];
const items=[],byId={},root=new THREE.Group();S.add(root);const mats=new Map();
const zoneMat=(m,z)=>{const k=m.uuid+z;if(!mats.has(k)){const c=m.clone();c.name=m.name;c.userData.z=z;c.envMap=ENV[z]||skyEnv;mats.set(k,c)}return mats.get(k)};
for(const o of [...gi.scene.children]){const id=o.name.replace(/^I_/,''),d=ITEMS[id];if(!d){console.warn('ohne Daten',id);continue}
 root.add(o);o.rotation.reorder('YXZ');o.userData={...o.userData,id,d,phase:o.userData.phase||1,home:[o.position.clone(),o.rotation.y],orig:[o.position.clone(),o.rotation.y]};items.push(o);byId[id]=o;
 o.traverse(m=>{if(m.isMesh){m.userData.src=m.material;m.castShadow=!/glass|E_|backdropx/.test(m.material.name);m.receiveShadow=true;m.userData.item=o}})}
const hbox=new Map();for(const o of items){const r=o.rotation.y,p=o.position.clone();o.rotation.y=0;o.position.set(0,0,0);o.updateMatrixWorld(true);hbox.set(o,new THREE.Box3().setFromObject(o));o.rotation.y=r;o.position.copy(p)}
function rezone(o){const z=zoneOf(o.position);o.traverse(m=>{if(m.isMesh&&m.userData.src)m.material=z<0?m.userData.src:zoneMat(m.userData.src,z)})}
items.forEach(rezone);
// weiche Kontaktschatten: Silhouette von unten rendern, weichzeichnen
{const rt=new THREE.WebGLRenderTarget(64,64),oc=new THREE.OrthographicCamera(),sm=new THREE.ShaderMaterial({side:2,vertexShader:'varying float h;void main(){vec4 w=modelMatrix*vec4(position,1.);h=w.y;gl_Position=projectionMatrix*viewMatrix*w;}',fragmentShader:'varying float h;void main(){gl_FragColor=vec4(vec3(1.-smoothstep(.0,1.1,h)),1.);}'}),ts=new THREE.Scene(),px=new Uint8Array(64*64*4);ts.overrideMaterial=sm;
 R.toneMapping=THREE.NoToneMapping;const cl=new THREE.Color();R.getClearColor(cl);R.setClearColor(0,1);
 for(const o of items){if(/teppich/.test(o.userData.id))continue;const b=hbox.get(o),w=b.max.x-b.min.x+.7,d=b.max.z-b.min.z+.7,cx=(b.min.x+b.max.x)/2,cz=(b.min.z+b.max.z)/2,p=o.position.clone(),r=o.rotation.y;o.position.set(0,0,0);o.rotation.y=0;ts.add(o);o.updateMatrixWorld(true);
  Object.assign(oc,{left:-w/2,right:w/2,top:d/2,bottom:-d/2,near:.0,far:1.3});oc.position.set(cx,-.02,cz);oc.up.set(0,0,1);oc.lookAt(cx,1,cz);oc.updateProjectionMatrix();R.setRenderTarget(rt);R.clear();R.render(ts,oc);R.readRenderTargetPixels(rt,0,0,64,64,px);
  root.add(o);o.position.copy(p);o.rotation.y=r;const a=document.createElement('canvas');a.width=a.height=64;const c=a.getContext('2d'),im=c.createImageData(64,64);
  let A=Float32Array.from({length:4096},(_,i)=>px[i*4]/255);for(let k=0;k<3;k++){const B=new Float32Array(4096);for(let y=0;y<64;y++)for(let x=0;x<64;x++){let s=0;for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)s+=A[Math.max(0,Math.min(63,y+j))*64+Math.max(0,Math.min(63,x+i))];B[y*64+x]=s/25}A=B}
  for(let i=0;i<4096;i++)im.data[i*4+3]=A[i]*255;c.putImageData(im,0,0);const t=new THREE.CanvasTexture(a);t.flipY=false;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshBasicMaterial({map:t,color:0,transparent:true,opacity:.62,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));m.scale.x=-1;m.rotation.x=-Math.PI/2;m.rotation.z=0;m.material.side=2;m.position.set(cx,.016,cz);m.userData.shadow=1;m.renderOrder=1;o.add(m)}
 R.setRenderTarget(null);R.setClearColor(cl,1);R.toneMapping=THREE.AgXToneMapping}
// Regen
const rainN=2600,rg=new THREE.BufferGeometry(),rp=new Float32Array(rainN*6);for(let i=0;i<rainN;i++){const x=Math.random()*34-10,y=Math.random()*9,z=Math.random()*20+.4;rp.set([x,y,z,x+.03,y+.42,z],i*6)}rg.setAttribute('position',new THREE.BufferAttribute(rp,3));
const rain=new THREE.LineSegments(rg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{t:{value:0}},vertexShader:'uniform float t;varying float d;void main(){vec3 p=position;float id=float(gl_VertexID/2);p.y=mod(p.y-t*11.-fract(id*.618)*9.,9.);if(gl_VertexID%2==1)p.y+=0.;vec4 v=modelViewMatrix*vec4(p,1.);d=clamp(1.+v.z/26.,0.,1.);gl_Position=projectionMatrix*v;}',fragmentShader:'varying float d;void main(){gl_FragColor=vec4(.75,.82,.95,.16*d);}'}));rain.visible=false;rain.frustumCulled=false;S.add(rain);
// ---------- Nachbearbeitung ----------
const C=new EffectComposer(R,new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType}));
const ao=new N8AOPass(S,cam,4,4);Object.assign(ao.configuration,{aoRadius:.75,distanceFalloff:.5,intensity:2.6,gammaCorrection:false,halfRes:true,aoSamples:12,denoiseSamples:6,denoiseRadius:10});ao.configuration.color=new THREE.Color(0,0,0);if(LITE)C.insertPass(new RenderPass(S,cam),0);else C.addPass(ao);
const bloom=new UnrealBloomPass(new THREE.Vector2(4,4),.22,.65,1.4);C.addPass(bloom);C.addPass(new OutputPass());
const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},t:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D tDiffuse;uniform float t;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23))+t)*43758.5);}void main(){vec3 c=texture2D(tDiffuse,u).rgb;c=mix(c,c*c*(3.-2.*c),.42);float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.12);vec2 d=u-.5;c*=1.-dot(d,d)*.42;c+=(h(gl_FragCoord.xy)-.5)*.012;gl_FragColor=vec4(c,1.);}'});C.addPass(grade);const smaa=new SMAAPass(4,4);C.addPass(smaa);
let q=Math.min(devicePixelRatio||1,LITE?1.25:1.5),VW=0,VH=0;
export function offset(){const o=st.mode==='plan'&&VW>900&&$('#panel').classList.contains('open')?140:0;if(o)cam.setViewOffset(VW,VH,o,0,VW,VH);else cam.clearViewOffset();dirty=true}
function size(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;VW=w;VH=h;cam.aspect=w/h;if(st.mode==='grund')fit();else offset();cam.updateProjectionMatrix();R.setPixelRatio(q);R.setSize(w,h,false);C.setPixelRatio(q);C.setSize(w,h);dirty=true}
const rso=new ResizeObserver(size);rso.observe(stage);size();
// ---------- Licht anwenden ----------
const PLAN_MIX={sky:.8,sun:0,work:1.15,warm:.25,neon:.15,ex:.72};
function apply(){const k=st.mode==='grund'?PLAN_MIX:dk>.01?{...mix,sky:mix.sky*(1-dk),sun:mix.sun*(1-dk),ex:mix.ex*(1+dk*.35)}:mix;U.kS.value=k.sky;U.kW.value=k.work;U.kH.value=k.warm;U.kN.value=k.neon;sun.intensity=5*k.sun;sun.visible=k.sun>.02;
 fill.intensity=k.sky*.38+k.work*.16+k.warm*.055;fill.color.setRGB(1,.98-.12*(1-Math.min(1,k.sky+k.work)),.96-.3*(1-Math.min(1,k.sky+k.work)));
 for(const l of PL)l.intensity=l.userData.i*k[l.userData.g]*.9;S.backgroundIntensity=k.sky*1.25;S.environmentIntensity=k.sky*1.1+.004;
 const e={E_work:[k.work,5],E_warm:[k.warm,9],E_neon:[k.neon,6]};for(const n in e)for(const m of EMIS[n])m.emissiveIntensity=Math.max(.015,Math.min(1,e[n][0]))*e[n][1];
 for(const m of glassM){m.envMapIntensity=k.sky*.9+.02;m.color.setScalar(k.sky<.1?.02:.8);m.opacity=k.sky<.1?.35:.1}
 R.toneMappingExposure=2**k.ex;rain.visible=!!st.rain;
 if(yardM){const wet=!!st.rain;yardM.roughnessMap=wet?null:yardM.userData.r;yardM.roughness=wet?.13:1;yardM.envMapIntensity=1;yardM.needsUpdate=yardM.userData.w!==wet;yardM.userData.w=wet}
 const g=H.gate;if(g){const s=Math.max(.02,1-st.gate);g.scale.y=g.userData.s0?g.userData.s0*s:s;g.position.y=4*(1-s);g.visible=s>.03}dirty=true}
function probes(){const cp=R.clippingPlanes;R.clippingPlanes=[];const tm=R.toneMapping,vis=root.visible;R.toneMapping=THREE.NoToneMapping;root.visible=false;const au=S.environmentIntensity;R.shadowMap.needsUpdate=true;
 PROBE.forEach((p,i)=>{cc.position.copy(p);cc.update(R,S);const old=ENV[i];ENV[i]=PM.fromCubemap(cubeT.texture).texture;ENV[i].userData={};if(old)old.dispose?.()});
 root.visible=vis;R.toneMapping=tm;for(const m of mats.values()){m.envMap=ENV[m.userData.z];m.envMapIntensity=1.5}
 for(const m of LMAT){m.envMap=ENV[0];m.envMapIntensity=1;const b=m.userData.box.value;b[0].copy(BOX[0][0]);b[1].copy(BOX[0][1]);b[2].copy(PROBE[0])}
 R.clippingPlanes=cp;R.shadowMap.needsUpdate=true;envDirty=false;dirty=true}
for(const m of LMAT)m.envMap=skyEnv;for(const m of LMAT)m.envMapIntensity=0;
// ---------- Phasen, Ebenen ----------
const cutP=new THREE.Plane(new THREE.Vector3(0,-1,0),9),cutU=new THREE.Plane(new THREE.Vector3(0,1,0),-2.6),cutH=new THREE.Plane(new THREE.Vector3(0,0,-1),-13.6);
function clip(){const g=st.mode==='grund',pl=st.mode==='plan';cutP.constant=g&&!st.ebene||pl&&st.floor==='unten'?2.52:4.5;R.clippingPlanes=g&&st.ebene?[cutP,cutU,cutH]:g||pl?[cutP]:[]}
const weg=id=>id==='auto'?ad>=1:id==='buehne'?ah<=0&&st.auto!=='oben':id==='buehnewand'?ah>0||st.auto==='oben':id==='gymmatte'?ad<1:/^(hocker|greenlicht)$/.test(id)?!st.green:id==='hockerwand'&&st.green;
// Auto: ah = Hub in m, ad = 0 steht drin .. 1 draußen, av = gerade addierter Versatz
let ah=0,ad=0,av=0,tor=null;const soll=()=>[st.auto==='oben'?.5:0,st.auto==='weg'?1:0];
export function setAuto(a){st.auto=a;const s=sel?.userData.id;if(/^(auto|buehne|buehnewand|gymmatte)$/.test(s))select(null);if(calm){[ah,ad]=soll();hebe()}else if(soll()[1]!==ad&&(st.gateT??1)<1&&tor===null){tor=st.gateT;setGate(1)}showItems();store.a=a;save();on.auto?.(a)}
export function setGreen(v){st.green=!!v;if(/^hocker/.test(sel?.userData.id))select(null);setRoll(v?1:0,'fotoecke');showItems();store.g=st.green;save();on.green?.(st.green)}
function hebe(){const o=byId.auto;if(o){const n=ad>=1?0:14*ad*ad*(3-2*ad);o.position.z+=n-av;av=n;if(o.position.y<2)o.position.y=ah}if(byId.buehne)byId.buehne.scale.y=Math.max(.14,ah/.5);dirty=true;R.shadowMap.needsUpdate=true}
function fahr(dt){const[h,d]=soll();if(ah===h&&ad===d){if(tor!==null){setGate(tor);tor=null}return}const v=[...items].map(o=>weg(o.userData.id)).join();
 if(ah>h||ah<h&&ad===0)ah+=Math.sign(h-ah)*Math.min(Math.abs(h-ah),dt*.25);else if(ah===0&&ad!==d&&st.gate>.95)ad+=Math.sign(d-ad)*Math.min(Math.abs(d-ad),dt/3.4);
 hebe();if(v!==[...items].map(o=>weg(o.userData.id)).join())showItems();if(ah===h&&ad===d){hebe();save()}}
function showItems(){let c=0,n=0;for(const o of items){const u=o.userData,up=o.position.y>2.5;o.visible=u.phase<=st.phase&&!st.removed.has(u.id);if(o.visible){if(!u.d.dup)n++;if(!u.d.have)c+=u.d.p;if(weg(u.id))o.visible=false}if((st.mode==='plan'&&st.floor==='unten'||st.mode==='grund'&&!st.ebene)&&up)o.visible=false}
 H.struct.traverse(m=>{if(m.isMesh&&/deck/.test(m.material.name))m.visible=!(st.mode==='plan'&&st.floor==='unten'||st.mode==='grund'&&!st.ebene)});
 clip();
 R.shadowMap.needsUpdate=true;dirty=true;on.cost?.(c,n)}
export const on={};
export function setPhase(p){st.phase=p;showItems()}
export function setMood(m,quick){st.mood=m;const t=MOOD[m];st.rain=!!t.rain;st.k={...t};st.gateT=t.gate;fade={a:{...mix},b:{...t},g0:st.gate,g1:t.gate,t:quick||calm?1:0};on.mix?.(st.k)}
export function setLight(g,v){st.k[g]=v;mix[g]=v;apply();clearTimeout(envT);envT=setTimeout(()=>envDirty=true,160)}
export function setGate(v){fade={a:{...mix},b:{...st.k},g0:st.gate,g1:v,t:0};st.gateT=v}
let envT,fade=null;
// ---------- Kamera ----------
const TOUR=[// x,y,z  Ziel  Text
 [[1.4,-12,1.9],[5.6,-1,1.5],'Der Hof: Palettencouch, Grill und Klimmzugstation. Die Einfahrt bleibt frei.'],[[5.0,-1.0,1.7],[4.6,14,2],'Links parkt der Supra, rechts ist der Versand am Fenster.'],[[5.9,2.2,1.65],[1.4,6.6,1],'Direkt dahinter: das Wand-Gym. Ist das Auto weg, wächst es auf den Stellplatz.'],[[7.2,5.3,1.65],[10.2,2.0,1.1],'Der Versand: Packtisch am Fenster, Regal daneben.'],[[6.6,6.4,1.65],[11.4,7.4,1.3],'Holz auf der rechten Seite, mit festen Absaugrohren über Kopf.'],[[7.0,9.6,1.65],[9.6,11.9,.9],'Zwei rollbare Werktische zum Handwerken oder Arbeiten.'],[[7.0,13.3,1.62],[10.6,16.0,.9],'Unter der Ebene: Zuschnitt, Presse und Nähen.'],[[6.0,15.0,1.6],[7.0,19.4,1.0],'Küche in der Mitte, das Bad rechts daneben.'],[[4.8,14.6,1.6],[1.0,17.2,.9],'Links zwei Setups, dahinter die 3D-Drucker.'],[[4.9,11.2,1.7],[.2,11.5,1.9],'Das Whiteboard: Aufträge, Hallenplan, Hallenkasse. Davor bleibt alles frei.'],[[5.95,9.2,1.8],[5.95,14,3.1],'Hoch in die Wohnung.'],[[5.95,14.4,4.6],[2.6,19.2,3.7],'Oben: die Lounge mit Leinwand.'],[[5.3,15.6,4.55],[2.6,19.4,3.8],'Weit weg vom Lärm der Werkstatt.'],[[6.5,14.75,4.55],[11,17.5,3.4],'Rechts der Schlafraum, mit Rollwänden komplett zu.'],[[8.0,16.6,4.55],[11.4,17.2,3.6],'Links das Bett, dann die Kleiderwand, rechts der Schreibtisch.'],[[10.0,16.2,4.5],[8.2,19.6,3.9],'Gegenüber die weiße Fotowand mit Stuhl. Sie rollt auf Knopfdruck weg.'],[[6.2,14.6,4.7],[5.0,3,1.2],'Blick zurück über die ganze Halle.'],[[6.4,.8,1.75],[5.2,14,1.9],'Werk 3, die finale Version.']];
const P1=new THREE.CatmullRomCurve3(TOUR.map(t=>V(...t[0])),false,'centripetal'),P2=new THREE.CatmullRomCurve3(TOUR.map(t=>V(...t[1])),false,'centripetal');
function text(i){if(st.plan==='final'||i<1||i===TOUR.length-1)return TOUR[i][2];const p=V(...TOUR[i][1]);let b=null,m=9;for(const o of items){if(!o.visible||/teppich|pflanze/.test(o.userData.id)||Math.abs(o.position.y+1-p.y)>2)continue;const d=Math.hypot(o.position.x-p.x,o.position.z-p.z);if(d<m){m=d;b=o}}return b&&m<4?b.userData.d.n+'. '+b.userData.d.t:'Blick durch die Halle.'}
let tt=0,play=false,look=new THREE.Vector3(),yaw=0,pit=0,keys={},joy=[0,0],fly=null,level=0;
export const VIEWS={eingang:[[6.6,.5,1.75],[5.4,14,1.75],70],versand:[[7.6,5.6,1.6],[11.6,2,1],66],druck:[[7.6,6.4,1.6],[11.5,7.8,1.05],66],textil:[[7.4,8.9,1.6],[11.8,11.8,1.05],66],holz:[[3.9,9.15,1.6],[.55,12.1,1.1],70],auto:[[6.4,7.4,1.7],[2.4,2.6,.9],66],lounge:[[4.5,14.45,1.5],[2.2,19.2,.95],76],ebene:[[4.2,14.6,4.55],[9.9,19.6,3.75],72],schlaf:[[7.75,16.7,4.6],[11.4,17.1,3.4],84],hof:[[5.4,-2.6,1.8],[10.3,-6.2,.6],72]};
const oc=new OrbitControls(cam,cv);oc.enabled=false;oc.enableDamping=!calm;oc.maxPolarAngle=1.45;oc.minDistance=4;oc.maxDistance=48;oc.addEventListener('change',()=>dirty=true);
const yard=['hull','yard'];
export function setMode(m){const was=st.mode;st.mode=m;st.edit=m==='grund';const pl=m==='plan'||m==='grund';H.hull.visible=!pl;H.yard.traverse(x=>{if(x.isMesh&&!/asphalt/.test(x.material.name))x.visible=!pl});cut.forEach(x=>x.visible=!pl);oc.enabled=m==='plan';play=m==='tour'&&!calm;S.background=pl?new THREE.Color(0x24211f):skyT;S.fog=null;
 if(was==='grund'&&m!=='grund'){cam.up.set(0,1,0);cam.far=220;if(m!=='tour'){cam.position.copy(V(6.6,.7,1.7));look.copy(V(5.4,12,1.6));cam.lookAt(look)}select(null)}
 if(m==='grund'){fly=null;if(was!=='grund')select(null);fit()}
 else if(pl){flyTo(V(-7,-9,17),V(6.2,10.2,0),42);oc.target.copy(V(6.2,10.2,0))}else{cam.fov=66;cam.updateProjectionMatrix()}
 if(m==='walk'){if(cam.position.y>9||cam.position.distanceTo(V(6,8,1.7))>16){cam.position.copy(V(6.6,.7,1.7));look.copy(V(5.4,12,1.6))}syncYaw()}
 offset();if(m!=='grund')cam.near=pl?.5:.08;cam.updateProjectionMatrix();apply();showItems();on.mode?.(m)}
function syncYaw(){const d=look.clone().sub(cam.position);yaw=Math.atan2(-d.x,-d.z);pit=Math.atan2(d.y,Math.hypot(d.x,d.z));level=cam.position.y>3.6?1:0}
export function topView(){if(st.mode!=='plan')setMode('plan');flyTo(V(6,9.9,33),V(6,10,0),42);oc.target.copy(V(6,10,0))}
function flyTo(p,t,f){fly={p0:cam.position.clone(),l0:look.clone(),f0:cam.fov,p1:p,l1:t,f1:f,t:calm?1:0}}
const ZIEL={versand:'packen',druck:'drucker1',textil:'presse',holz:'werkbank',auto:'auto',lounge:'beamer',film:'film',gym:'gym',tisch:'multi1',ebene:'desk1',schlaf:'bett'};
export const hat=id=>{const o=byId[ZIEL[id]];return!ZIEL[id]||o.userData.phase<=st.phase&&!st.removed.has(o.userData.id)};
const FINAL={auto:[[6.3,6.5,1.7],[2.8,2.9,.6],64],lounge:[[5,14.75,4.5],[2.3,19.6,3.75],76],schlaf:[[7.75,16.7,4.6],[11.4,17.1,3.4],84],film:[[10.2,14.75,4.6],[8.0,19,3.6],76],tafel:[[5.0,10.6,1.7],[.2,11.5,1.9],66],versand:[[9.35,4.9,1.7],[10.4,.6,1],76],ebene:[[4.7,14.6,1.6],[.9,16.9,.85],76],holz:[[7,3.6,1.7],[11.6,8,1.2],72],gym:[[5.6,3.4,1.65],[1.0,7.0,1],72],textil:[[6.75,14.3,1.65],[11.4,16.2,.9],76]};
function blick(id){if(st.plan==='final'&&FINAL[id])return FINAL[id];const o=byId[ZIEL[id]];if(!o)return VIEWS[id];const up=o.position.y>2,fy=up?MZ:0,b=hbox.get(o),t=new THREE.Vector3((b.min.x+b.max.x)/2,Math.min(1.1,(b.max.y)*.6),(b.min.z+b.max.z)/2).applyAxisAngle(new THREE.Vector3(0,1,0),o.rotation.y).add(o.position),fr=new THREE.Vector3(0,0,1).applyAxisAngle(new THREE.Vector3(0,1,0),o.rotation.y);let best=null;
 for(const d of id==='lounge'?[5.2,4.7]:[4.2,3.5,2.8,2.2])for(let i=0;i<24;i++){const a=i*Math.PI/12,v=new THREE.Vector3(Math.sin(a),0,Math.cos(a)),x=t.x+v.x*d,z=t.z+v.z*d;if(x<.5||x>11.5||z>(up?-14.5:-.6)||z<-19.4||hit(x,z,fy))continue;const e=new THREE.Vector3(x,fy+1.62,z),dir=t.clone().sub(e),l=dir.length();ray.set(e,dir.normalize());const h=ray.intersectObjects([root,H.struct,H.shell],true).find(h=>!h.object.userData.shadow&&vis(h.object)&&h.object.userData.item!==o);let zu=0;for(const w of[-.45,-.2,.2,.45]){ray.set(e,ray.ray.direction.clone().copy(t).sub(e).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),w));const n=ray.intersectObject(root,true).find(h=>!h.object.userData.shadow&&vis(h.object));if(n&&n.distance<1.5&&n.object.userData.item!==o)zu++}const q=v.dot(fr)*1.6-zu*.9+(d/3)+(h&&h.distance<l-.4?-2.5:0)+Math.abs(Math.sin(a*2))*.35;if(!best||q>best[0])best=[q,e,t]}
 return best?[[best[1].x,-best[1].z,best[1].y],[t.x,-t.z,t.y],70]:VIEWS.eingang}
export function view(id){if(st.mode!=='walk')setMode('walk');const v=blick(id);if(cam.position.y>8)cam.position.copy(V(...v[0]));flyTo(V(...v[0]),V(...v[1]),v[2])}
export function setTour(v){tt=v;look.copy(P2.getPoint(v));cam.position.copy(P1.getPoint(v));cam.lookAt(look);dirty=true}
export const togglePlay=()=>{if(tt>=1)tt=0;play=!play;return play};
const HGT=(x,z)=>{const y=-z;if(x>5.4&&x<6.5&&y>10&&y<14.15)return level||y<11.6||cam.position.y>2.2?Math.min(MZ,Math.max(0,(y-10.1)/3.95*MZ)):0;return cam.position.y>3.4&&y>=13.95?MZ:0};
function hit(x,z,fy){if(x<.3||x>11.7||z<-19.7)return true;if(z>-.35){if(z>9||x<-3||x>15)return true;if(z<.35&&!((x>1.3&&x<4.7&&st.gate>.6)))return true}
 if(fy<.5&&x>5.35&&x<6.55&&z<-11.2&&z>-14)return true;
 if(fy>=MZ-.4&&z>-14.2&&!(x>5.5&&x<6.4))return true;
 for(const o of items){if(!o.visible||/teppich|gymmatte|buehnewand|rohre|dunkel|lift|projektor|bild|loescher|uhr|hockerwand|tafel/.test(o.userData.id)||o.userData.id in st.roll&&st.roll[o.userData.id]<.4||Math.abs(o.position.y-fy)>1)continue;const b=hbox.get(o),dx=x-o.position.x,dz=z-o.position.z,c=Math.cos(-o.rotation.y),s=Math.sin(-o.rotation.y),lx=dx*c+dz*s,lz=-dx*s+dz*c;const g=o.userData.id==='buehne'?-9:.16;if(o.userData.id==='beamer'&&lz<-.6)continue;if(lx>b.min.x-g&&lx<b.max.x+g&&lz>(o.userData.id==='beamer'?-.55:b.min.z-g)&&lz<b.max.z+g&&!(o.userData.id==='beamer'&&lz>.8))return true}return false}
function walk(dt){let f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy[1],s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy[0];if(f||s){fly=null;const v=(keys.ShiftLeft?4.4:2.3)*dt,l=Math.max(1,Math.hypot(f,s)),sx=Math.sin(yaw),cz=Math.cos(yaw),dx=(-sx*f+cz*s)/l*v,dz=(-cz*f-sx*s)/l*v,p=cam.position,fy=HGT(p.x,p.z),inside=hit(p.x,p.z,fy);if(inside||!hit(p.x+dx,p.z,fy))p.x+=dx;if(inside||!hit(p.x,p.z+dz,fy))p.z+=dz;dirty=true}
 if(!fly){const h=HGT(cam.position.x,cam.position.z)+1.68,d=h-cam.position.y;if(Math.abs(d)>.002){cam.position.y+=d*Math.min(1,dt*9);dirty=true}cam.rotation.set(pit,yaw,0);look.copy(cam.position).add(new THREE.Vector3(0,0,-3).applyEuler(cam.rotation))}}
// ---------- Eingabe ----------
const ray=new THREE.Raycaster(),mp=new THREE.Vector2();let down=null,sel=null,drag=null;
const boxH=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),new THREE.LineBasicMaterial({color:0xff8a66,toneMapped:false,depthTest:false,transparent:true}));boxH.visible=false;boxH.renderOrder=9;S.add(boxH);
const pick=e=>{const r=cv.getBoundingClientRect();mp.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);cam.updateMatrixWorld();ray.setFromCamera(mp,cam);const tg=[root,...['struct','shell'].map(k=>H[k])];const h=ray.intersectObjects(tg,true).find(h=>!h.object.userData.shadow&&vis(h.object)&&!(st.mode==='plan'&&(h.object.parent===H.shell||h.point.y>cutP.constant)));return h?.object.userData.item||null};
const vis=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
function mark(){boxH.visible=!!sel&&sel.visible&&st.mode!=='grund';if(sel){const b=hbox.get(sel);b.getSize(boxH.scale).addScalar(.06);b.getCenter(boxH.position).applyAxisAngle(new THREE.Vector3(0,1,0),sel.rotation.y).add(sel.position);boxH.rotation.y=sel.rotation.y}dirty=true}
export function select(o){sel=typeof o==='string'?byId[o]:o;mark();info()}
const info=()=>on.select?.(sel&&{id:sel.userData.id,...sel.userData.d,phase:sel.userData.phase,moved:moved(sel),oben:sel.position.y>2,kon:st.mode==='grund'?konflikt(sel):[],roll:st.roll[sel.userData.id]});
// ---------- Grundrisse und Speichern ----------
const RAD=Math.PI/180,aussen=o=>o.userData.d.z==='Hof',wrap=a=>{a%=Math.PI*2;return a>Math.PI?a-Math.PI*2:a<=-Math.PI?a+Math.PI*2:a};
const moved=o=>{if(av&&o.userData.id==='auto')return false;const h=o.userData.home;return o.position.distanceTo(h[0])>.01||Math.abs(wrap(o.rotation.y-h[1]))>.01};
const ser=()=>{const L={};for(const o of items)if(moved(o))L[o.userData.id]=[+o.position.x.toFixed(2),+(-o.position.z).toFixed(2),+(o.rotation.y/RAD).toFixed(1),o.position.y>2?1:0];return JSON.stringify({p:st.plan,L,x:[...st.removed]})};
let store={v:3,p:'final',a:'da',g:true,e:{}},undo=[],redo=[];
const save=()=>{const d=JSON.parse(ser());store.p=d.p;store.e[d.p]={L:d.L,x:d.x};try{localStorage.setItem('werk3-grundriss',JSON.stringify(store))}catch{}on.layout?.({plan:st.plan,n:Object.keys(d.L).length,weg:items.filter(o=>st.removed.has(o.userData.id)).map(o=>[o.userData.id,o.userData.d.n]),undo:undo.length,redo:redo.length})};
function base(id){const P=PLANS.find(p=>p.id===id)||PLANS[0];st.plan=P.id;for(const o of items){const v=P.L[o.userData.id],h=o.userData.home;if(v){h[0]=V(v[0],v[1],v[3]?MZ:0);h[1]=v[2]*RAD}else{h[0]=o.userData.orig[0].clone();h[1]=o.userData.orig[1]}o.position.copy(h[0]);o.rotation.y=h[1]}st.removed=new Set(P.x);av=0;hebe()}
function put(d){if(byId.auto){byId.auto.position.z-=av;av=0}if(d.L)for(const id in d.L){const o=byId[id],v=d.L[id];if(o&&Array.isArray(v)&&v.every(Number.isFinite)){o.position.copy(V(v[0],v[1],v[3]?MZ:0));o.rotation.y=v[2]*RAD}}if(Array.isArray(d.x))st.removed=new Set(d.x.filter(i=>byId[i]));hebe()}
const fresh=()=>{items.forEach(rezone);showItems();save();mark();info()};
const load=t=>{const d=JSON.parse(t);base(d.p);put(d);fresh()};
const push=()=>{undo.push(ser());if(undo.length>80)undo.shift();redo=[]};
const done=o=>{o.rotation.y=wrap(o.rotation.y);rezone(o);showItems();save();mark();info()};
export function undoLast(){const u=undo.pop();if(u){redo.push(ser());load(u)}}
export function redoLast(){const u=redo.pop();if(u){undo.push(ser());load(u)}}
export function setPlan(id,frisch){if(id===st.plan&&!frisch)return;push();select(null);base(id);if(!frisch)put(store.e[id]||{});fresh();if(st.mode==='tour'){lastTxt=-1}}
export function resetLayout(){setPlan(st.plan,true)}
export function rotate(a){if(!sel)return;push();sel.rotation.y+=a;done(sel)}
export function remove(){if(!sel)return;push();st.removed.add(sel.userData.id);const s=sel;select(null);done(s)}
export function restore(id){const o=byId[id];if(!o)return;push();st.removed.delete(id);if(!moved(o)&&!PLANS.find(p=>p.id===st.plan).L[id]&&!aussen(o))o.position.copy(V(6.2,8.2,0));if(o.userData.phase>st.phase)st.phase=o.userData.phase;if(!aussen(o)&&(o.position.y>2)!==!!st.ebene)setEbene(o.position.y>2?1:0);sel=o;done(o)}
export function heim(){if(!sel)return;push();const h=sel.userData.home;sel.position.copy(h[0]);sel.rotation.y=h[1];if(!aussen(sel)&&(h[0].y>2)!==!!st.ebene)setEbene(h[0].y>2?1:0);done(sel)}
export function etage(){if(!sel)return;push();const up=sel.position.y<2;sel.position.y=up?MZ:0;if(up&&sel.position.z>-14.6)sel.position.z=-17;setEbene(up?1:0);klemm(sel);done(sel)}
export function setEbene(e){st.ebene=e;if(sel&&(sel.position.y>2)!==!!e)select(null);if(st.mode==='grund')fit();showItems();on.ebene?.(e)}
// Umrisse in Hallenkoordinaten (x nach Osten, y nach hinten)
const ecken=o=>{const b=hbox.get(o),c=Math.cos(o.rotation.y),s=Math.sin(o.rotation.y),x=o.position.x,y=-o.position.z;return[[b.min.x,-b.max.z],[b.max.x,-b.max.z],[b.max.x,-b.min.z],[b.min.x,-b.min.z]].map(([a,d])=>[x+a*c-d*s,y+a*s+d*c])};
const aabb=o=>{const e=ecken(o),X=e.map(p=>p[0]),Y=e.map(p=>p[1]);return[Math.min(...X),Math.max(...X),Math.min(...Y),Math.max(...Y)]};
const tief=(A,B)=>{let m=9;for(const P of[A,B])for(let i=0;i<2;i++){const ex=P[i+1][0]-P[i][0],ey=P[i+1][1]-P[i][1],l=Math.hypot(ex,ey),nx=-ey/l,ny=ex/l,q=Q=>Q.map(p=>p[0]*nx+p[1]*ny),a=q(A),b=q(B);m=Math.min(m,Math.min(Math.max(...a),Math.max(...b))-Math.max(Math.min(...a),Math.min(...b)))}return m};
const re=(a,b,c,d)=>[[a,c],[b,c],[b,d],[a,d]],FEST=[[re(5.35,6.55,10,14.1),'der Treppe',0],[re(6.8,8,0,1.3),'der Eingangstür',0],[re(5.35,6.55,13.9,15),'dem Treppenausgang',1],...[.35,4.95,6.95,11.65].flatMap(x=>[14.06,17].map(y=>[re(x-.06,x+.06,y-.06,y+.06),'einer Stütze',0]))];
const FIX=/^(rohre|dunkel)$/,lose=/teppich|projektor|rohre|dunkel|gymmatte|bild|loescher|uhr|hockerwand|tafel/,paar=(a,b)=>/^(auto,buehne|multi1,multi2|roll1,roll2)$/.test([a,b].sort().join());
function konflikt(o){const id=o.userData.id,E=ecken(o),up=o.position.y>2,out=[];if(!o.visible||lose.test(id)||aussen(o))return out;for(const[R,n,e]of FEST)if(!!e===up&&!/^roll/.test(id)&&tief(E,R)>.03)out.push(n);
 for(const p of items){if(p===o||!p.visible||aussen(p)||(p.position.y>2)!==up||lose.test(p.userData.id)||paar(id,p.userData.id))continue;if(tief(E,ecken(p))>.03)out.push(p.userData.d.n)}
 const b=aabb(o);if(!up&&b[3]>14.2&&hbox.get(o).max.y>2.56)out.push('der Zwischenebene (zu hoch)');return[...new Set(out)]}
function klemm(o){const b=aabb(o),up=o.position.y>2,L=aussen(o)?[-1,13,-9,-.25]:[.12,11.88,up?14.1:.12,19.88],w=b[1]-b[0],h=b[3]-b[2];if(b[0]<L[0])o.position.x+=L[0]-b[0];else if(b[1]>L[1])o.position.x-=b[1]-L[1];if(b[2]<L[2])o.position.z-=L[2]-b[2];else if(b[3]>L[3])o.position.z+=b[3]-L[3]}
// Einrasten an Wänden und Nachbarkanten
function rast(o){const b=aabb(o),up=o.position.y>2,X=[.28,11.72],Y=up?[14.3,19.75]:[.3,19.75];for(const p of items){if(p===o||!p.visible||lose.test(p.userData.id)||(p.position.y>2)!==up)continue;const c=aabb(p);if(c[3]>b[2]-.6&&c[2]<b[3]+.6)X.push(c[0],c[1]);if(c[1]>b[0]-.6&&c[0]<b[1]+.6)Y.push(c[2],c[3])}
 const n=(lo,hi,K)=>{let m=.13,d=0;for(const k of K)for(const e of[lo,hi])if(Math.abs(k-e)<m){m=Math.abs(k-e);d=k-e}return d};const dx=n(b[0],b[1],X),dy=n(b[2],b[3],Y);o.position.x+=dx;o.position.z-=dy}
// ---------- Kamera im Grundriss: fast parallel von ganz oben ----------
const G={x:6,y:10,h:16,quer:true};const D=150;
export function fit(eng){const quer=VW>VH*.9;G.quer=quer;const b=st.ebene?[-.3,12.3,13.2,20.3]:[-.3,12.9,-1.3,20.4],w=quer?b[3]-b[2]:b[1]-b[0],h=quer?b[1]-b[0]:b[3]-b[2],o=eng?0:quer?118:170,u=eng?0:quer?84:124,re=eng||VW<900?0:330;G.h=Math.max(h*VH/(VH-o-u),w*VH/(VW-re-(eng?0:24)));const m=G.h/VH;let cx=(b[0]+b[1])/2,cy=(b[2]+b[3])/2;if(quer){cx-=(o-u)/2*m;cy+=re/2*m}else{cy=st.ebene?b[3]-G.h/2+o*m:cy+(o-u)/2*m;cx+=re/2*m}G.x=cx;G.y=cy;kam()}
function kam(){cam.clearViewOffset();cam.up.copy(G.quer?new THREE.Vector3(-1,0,0):new THREE.Vector3(0,0,-1));cam.position.copy(V(G.x,G.y,D));look.copy(V(G.x,G.y,0));cam.lookAt(look);cam.fov=2*Math.atan(G.h/2/D)/RAD;cam.near=D-8;cam.far=D+4;cam.updateProjectionMatrix();cam.updateMatrixWorld();dirty=true}
const boden=e=>{const r=cv.getBoundingClientRect(),u=((e.clientX-r.left)-VW/2)*G.h/VH,v=((e.clientY-r.top)-VH/2)*G.h/VH;return G.quer?[G.x+v,G.y+u]:[G.x+u,G.y-v]};
export function zoom(f,e){const a=e&&boden(e);G.h=Math.min(34,Math.max(3.5,G.h*f));if(a){const b=boden(e);G.x+=a[0]-b[0];G.y+=a[1]-b[1]}G.x=Math.min(13,Math.max(-1,G.x));G.y=Math.min(21,Math.max(-7,G.y));kam()}
function greif(e){const[x,y]=boden(e),t=G.h/VH*(e.pointerType==='touch'?12:4);let b=null,m=1e9;for(const o of items){if(!o.visible||FIX.test(o.userData.id)||!aussen(o)&&(o.position.y>2)!==!!st.ebene)continue;const B=hbox.get(o),c=Math.cos(o.rotation.y),s=Math.sin(o.rotation.y),dx=x-o.position.x,dy=y+o.position.z,lx=dx*c+dy*s,ly=-dx*s+dy*c;if(lx<B.min.x-t||lx>B.max.x+t||-ly<B.min.z-t||-ly>B.max.z+t)continue;let a=(B.max.x-B.min.x)*(B.max.z-B.min.z);if(/teppich/.test(o.userData.id))a+=50;if(o.userData.id==='projektor')a+=20;if(o===sel)a*=.5;if(a<m){m=a;b=o}}return b}
// Umriss, Drehgriff und Abstände als SVG
const ov=$('#ov');const P2S=([x,y])=>px(V(x,y,0));
function overlay(){ov.setAttribute('viewBox',`0 0 ${VW} ${VH}`);let h='';const ln=(c,...p)=>`<polyline class="${c}" points="${p.map(q=>P2S(q).map(v=>v.toFixed(1)).join()).join(' ')}"/>`;
 h+=st.ebene?ln('wd',[0,13.95],[0,20],[12,20],[12,13.95])+ln('gl2',[0,13.95],[5.4,13.95])+ln('gl2',[6.5,13.95],[12,13.95]):ln('wd',[4.7,0],[6.9,0])+ln('wd',[7.9,0],[12,0],[12,20],[0,20],[0,0],[1.3,0])+ln('gl2',[0,14],[5.4,14])+ln('gl2',[6.5,14],[12,14]);
 const poly=(o,c)=>`<polygon class="${c}" points="${ecken(o).map(p=>P2S(p).map(v=>v.toFixed(1)).join()).join(' ')}"/>`;
 if(hovO&&hovO!==sel&&hovO.visible)h+=poly(hovO,'hv');
 if(sel?.visible){const k=konflikt(sel);h+=poly(sel,k.length?'se no':'se');const b=aabb(sel),up=sel.position.y>2,mx=(b[0]+b[1])/2,my=(b[2]+b[3])/2;
  if(!aussen(sel)){const g=[.1,11.9,up?14.1:.1,19.9];for(const p of items){if(p===sel||!p.visible||aussen(p)||lose.test(p.userData.id)||(p.position.y>2)!==up)continue;const c=aabb(p);if(my>c[2]&&my<c[3]){if(c[1]<=b[0]+.03)g[0]=Math.max(g[0],c[1]);if(c[0]>=b[1]-.03)g[1]=Math.min(g[1],c[0])}if(mx>c[0]&&mx<c[1]){if(c[3]<=b[2]+.03)g[2]=Math.max(g[2],c[3]);if(c[2]>=b[3]-.03)g[3]=Math.min(g[3],c[2])}}
   for(const[a,c]of[[[g[0],my],[b[0],my]],[[b[1],my],[g[1],my]],[[mx,g[2]],[mx,b[2]]],[[mx,b[3]],[mx,g[3]]]]){const d=Math.hypot(a[0]-c[0],a[1]-c[1]);if(d<.12)continue;const p=P2S(a),q=P2S(c),l=Math.hypot(p[0]-q[0],p[1]-q[1]);h+=`<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`;if(l>30)h+=`<text x="${(p[0]+q[0])/2}" y="${(p[1]+q[1])/2+5}">${d.toFixed(2).replace('.',',')} m</text>`}}
  const B=hbox.get(sel),c=Math.cos(sel.rotation.y),s=Math.sin(sel.rotation.y),r=B.max.z+26*G.h/VH,kx=sel.position.x+r*s,ky=-sel.position.z-r*c,[ax,ay]=P2S([sel.position.x+B.max.z*s,-sel.position.z-B.max.z*c]),[gx,gy]=P2S([kx,ky]);h+=`<line class="st" x1="${ax}" y1="${ay}" x2="${gx}" y2="${gy}"/><circle class="gr" cx="${gx}" cy="${gy}" r="11"/><circle class="gt" cx="${gx}" cy="${gy}" r="22"/>`}
 if(ov._h!==h){ov._h=h;ov.innerHTML=h}}
let hovO=null,hov=0;const zeiger=new Map();let kneif=0;
const griff=e=>{const c=ov.querySelector('.gt');if(!c||!sel)return false;const r=cv.getBoundingClientRect();return Math.hypot(e.clientX-r.left-c.getAttribute('cx'),e.clientY-r.top-c.getAttribute('cy'))<22};
cv.addEventListener('pointerdown',e=>{cv.focus({preventScroll:true});down={x:e.clientX,y:e.clientY,m:0};if(st.mode==='grund'){zeiger.set(e.pointerId,e);if(zeiger.size===2){if(drag?.los){undo.pop();drag.o.position.copy(drag.p0)}drag=null;const[a,b]=[...zeiger.values()];kneif=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
  else if(griff(e))drag={o:sel,dreh:1,p0:sel.position.clone()};else{const o=greif(e);if(o){if(o!==sel)select(o);const[x,y]=boden(e);drag={o,ox:x-o.position.x,oy:y+o.position.z,p0:o.position.clone()}}else drag={pan:boden(e)}}}cv.setPointerCapture(e.pointerId)});
cv.addEventListener('pointermove',e=>{if(!down){const n=performance.now();if(n-hov>60&&e.pointerType==='mouse'&&!play){hov=n;if(st.mode==='grund'){const o=griff(e)?sel:greif(e);cv.style.cursor=griff(e)?'grabbing':o?'move':'grab';if(o!==hovO){hovO=o;dirty=true}on.hover?.(o&&o.userData.d.n,e)}else cv.style.cursor=pick(e)?'pointer':'grab'}return}
 const dx=e.clientX-down.x,dy=e.clientY-down.y;down.m+=Math.abs(dx)+Math.abs(dy);down.x=e.clientX;down.y=e.clientY;
 if(st.mode==='grund'){zeiger.set(e.pointerId,e);on.hover?.(null);if(zeiger.size===2){const[a,b]=[...zeiger.values()],d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);if(kneif&&d)zoom(kneif/d,{clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2});kneif=d;return}
  if(!drag)return;if(drag.pan){const p=boden(e);G.x+=drag.pan[0]-p[0];G.y+=drag.pan[1]-p[1];G.x=Math.min(13,Math.max(-1,G.x));G.y=Math.min(21,Math.max(-7,G.y));kam();return}
  if(!drag.los){if(down.m<6)return;push();drag.los=1}const o=drag.o,[x,y]=boden(e);
  if(drag.dreh){let a=Math.atan2(x-o.position.x,-(y+o.position.z));const g=a/RAD,n=Math.round(g/45)*45;a=Math.abs(g-n)<7?n*RAD:Math.round(g/5)*5*RAD;o.rotation.y=a}
  else{const r5=v=>Math.round(v*20)/20;o.position.x=r5(x-drag.ox);o.position.z=-r5(y-drag.oy);if(!e.shiftKey)rast(o);klemm(o)}R.shadowMap.needsUpdate=true;mark();on.zieh?.(true);return}
 if(st.mode==='plan')return;if(st.mode==='tour'){if(down.m>8){play=false;setMode('walk')}return}fly=null;yaw+=dx*.0042;pit=Math.max(-1.3,Math.min(1.3,pit+dy*.0042));dirty=true});
const up=e=>{on.zieh?.(false);zeiger.delete(e.pointerId);if(!down)return;if(st.mode==='grund'){if(drag?.los){klemm(drag.o);done(drag.o)}else if(drag?.pan&&down.m<6)select(null);else if(drag?.o&&VW<900){const y=px(drag.o.position)[1];if(y>VH*.42){const d=(y-VH*.3)*G.h/VH;if(G.quer)G.x+=d;else G.y-=d;kam()}}drag=null;if(!zeiger.size)down=null;return}if(down.m<6)select(pick(e));down=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',e=>{zeiger.delete(e.pointerId);if(drag?.los)done(drag.o);down=null;drag=null});
cv.addEventListener('pointerleave',()=>{on.hover?.(null);if(hovO){hovO=null;dirty=true}});
cv.addEventListener('wheel',e=>{if(st.mode!=='grund')return;e.preventDefault();zoom(Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.003),e)},{passive:false});
// ---------- Rollwände ----------
// Klappzahlenuhr zeigt die echte Uhrzeit
{const c=document.createElement('canvas');c.width=1024;c.height=448;const g=c.getContext('2d'),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.flipY=false;t.anisotropy=8;let alt='';
 const mal=()=>{const d=new Date(),z=String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0');if(z===alt)return;alt=z;g.fillStyle='#0e0e0f';g.fillRect(0,0,1024,448);g.textAlign='center';g.textBaseline='alphabetic';g.font='700 390px "Helvetica Neue",Arial,"Liberation Sans",sans-serif';
  [34,268,536,770].forEach((x,i)=>{const v=g.createLinearGradient(0,34,0,414);v.addColorStop(0,'#2b2b2e');v.addColorStop(.49,'#1d1d1f');v.addColorStop(.51,'#303033');v.addColorStop(1,'#222224');g.fillStyle=v;g.beginPath();g.roundRect(x,34,220,380,26);g.fill();g.fillStyle='#f0e2c4';g.save();g.translate(x+110,364);g.scale(.8,1);g.fillText(z[i],0,0);g.restore();g.fillStyle='#08080a';g.fillRect(x,221,220,6)});t.needsUpdate=true;dirty=true};
 byId.uhr?.traverse(m=>{if(m.isMesh&&m.material.name==='flipuhr'){m.material.map=t;m.material.emissiveMap=t;m.material.needsUpdate=true}});mal();setInterval(mal,5000)}
const ROLL=['roll1','roll2','dunkel','fotoecke'].map(id=>{const o=byId[id],t=[];o.traverse(m=>{if(m.isMesh&&/^(roll(tuch|bar)|blendtuch|fototuch)$/.test(m.material.name)){const g=m.geometry;g.computeBoundingBox();t.push([m,g.boundingBox.min.y,g.boundingBox.max.y,m.material.name!=='rollbar'])}});return{id,t}});
function rollen(){for(const{id,t}of ROLL){const k=Math.max(.015,st.roll[id]),T=t.find(x=>x[3]);if(!T)continue;const weg=(T[2]-T[1])*(1-k);for(const[m,,hi,tuch]of t)if(tuch){m.scale.y=k;m.position.y=hi*(1-k)}else m.position.y=weg}R.shadowMap.needsUpdate=true;dirty=true}
let rz={roll1:0,roll2:0,dunkel:0,fotoecke:1};export function setRoll(v,id){for(const k of id?[id]:['roll1','roll2','dunkel'])rz[k]=v;if(calm){Object.assign(st.roll,rz);rollen()}on.roll?.({...rz});dirty=true}
function rollStep(dt){let c=0;for(const k in rz){const d=rz[k]-st.roll[k];if(Math.abs(d)>.001){st.roll[k]+=Math.sign(d)*Math.min(Math.abs(d),dt/1.8);c=1}}if(c){rollen();if(Object.keys(rz).every(k=>Math.abs(rz[k]-st.roll[k])<.002))envDirty=true}
 fahr(dt);
 const dz=st.mode==='walk'&&cam.position.y>3.6&&-cam.position.z>14?st.roll.dunkel*(cam.position.x>7.1?.45+.45*st.roll.roll1:.55):0;if(Math.abs(dz-dk)>.004){dk+=(dz-dk)*Math.min(1,dt*3);apply();dirty=true}}
let dk=0;
rollen();
cv.addEventListener('keydown',e=>{const g=st.mode==='grund';if(g&&/^Arrow/.test(e.code)&&sel){e.preventDefault();if(!e.repeat)push();const s=e.shiftKey?.5:.1,v={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.code];if(G.quer){sel.position.x+=v[1]*s;sel.position.z-=v[0]*s}else{sel.position.x+=v[0]*s;sel.position.z+=v[1]*s}klemm(sel);done(sel);return}
 if(!g&&/^(Key[WASD]|Arrow|Shift)/.test(e.code)&&!e.ctrlKey&&!e.metaKey){keys[e.code]=1;if(st.mode==='tour')setMode('walk');if(st.mode==='walk')e.preventDefault()}if(g&&e.code==='KeyR'&&sel&&!e.ctrlKey&&!e.metaKey)rotate(e.shiftKey?-Math.PI/2:Math.PI/2);if(g&&(e.ctrlKey||e.metaKey)&&/^Key[ZY]$/.test(e.code)){e.key.toLowerCase()==='y'||e.shiftKey?redoLast():undoLast();e.preventDefault()}if(e.code==='Escape')select(null);if(g&&(e.code==='Delete'||e.code==='Backspace')){e.preventDefault();remove()}});addEventListener('keyup',e=>keys[e.code]=0);addEventListener('blur',()=>keys={});
{const j=$('#joy'),n=j.firstElementChild;let id=null;const mv=e=>{const r=j.getBoundingClientRect();let x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1,l=Math.max(1,Math.hypot(x,y));joy=[x/l,y/l];n.style.transform=`translate(${joy[0]*30}px,${joy[1]*30}px)`};j.onpointerdown=e=>{id=e.pointerId;j.setPointerCapture(id);if(st.mode!=='walk')setMode('walk');mv(e)};j.onpointermove=e=>e.pointerId===id&&mv(e);j.onpointerup=j.onpointercancel=()=>{id=null;joy=[0,0];n.style.transform=''}}
// ---------- Schilder in der Uebersicht ----------
const pv=new THREE.Vector3(),LBL=[['Auto','auto',1.9],['Versand','packen',2.2],['3D-Druck','drucker1',2.3],['Gym','gym',2.3],['Textil','presse',1.7],['Holz','werkbank',2.2],['Lounge','couchtisch',1.2],['Setups','desk1',1.6,'desk2'],['Film','film',1.8],['Werktische','multi1',1.3,'multi2'],['Schlafen','bett',.9],['Kleidung','shirtstange',1.7],['Fotowand','fotoecke',1.8],['Whiteboard','tafel',2],['Uhr','uhr',1],['Training','gymmatte',.6],['Küche','kueche',1.6],['Bad','dusche',2.4],['Schweißen','schweissen',1.8],['Hof','hofcouch',1],['Treppe',V(5.95,12,0),0],['Treppe',V(5.95,13.75,0),1],['Tor',V(3,.45,0),0],['Tür',V(7.4,.45,0),0],['12,00 m',V(6,-.6,0)],['20,00 m',V(-.7,10,0),2]].map(([t,a,h,b])=>{const e=document.createElement('span');e.textContent=t;if(a.isVector3)e.className=t.includes(',')?'dim':'fix';$('#labels').append(e);return{e,a,h,b}});
const px=p=>{pv.copy(p).project(cam);return[(pv.x+1)/2*VW,(1-pv.y)/2*VH]};
function labels(){const g=st.mode==='grund',s=st.mode==='plan'||g;$('#labels').hidden=!s;$('#ov').style.display=g?'':'none';if(!s)return;const L=[];
 for(const{e,a,h,b}of LBL){if(a.isVector3){const fx=e.className==='fix';e.hidden=fx?!g||h!==+st.ebene:g&&!!st.ebene;if(e.hidden)continue;pv.copy(a);if(g&&h===2)pv.x=G.quer?12.75:12.7}else{const o=byId[a],o2=b&&byId[b];e.hidden=!o.visible||g&&(o.position.y>2)!==!!st.ebene||sel===o;if(e.hidden)continue;pv.copy(o.position);if(o2?.visible)pv.add(o2.position).multiplyScalar(.5);if(!g)pv.y+=h}let[x,y]=px(pv.clone());if(!g&&y<150&&x<560){e.hidden=true;continue}if(g){for(let k=0;k<6;k++){const t=L.find(q=>Math.abs(q[0]-x)<(q[2]+e.offsetWidth)/2+2&&Math.abs(q[1]-y)<29);if(!t)break;y=t[1]+(y>VH*.6?-30:30)}L.push([x,y,e.offsetWidth])}if(g&&(y<116||y>VH-(VW<900?118:70))&&!st.ebene){e.hidden=true;continue}e.style.transform=`translate(${x}px,${y}px) translate(-50%,-50%)`}
 if(g)overlay()}
// ---------- Schleife ----------
let last=performance.now(),halt=false,seen=true,ft=[],lastTxt=-1;const io=new IntersectionObserver(e=>seen=e[0].isIntersecting);io.observe(stage);const ez=t=>t*t*(3-2*t);
function step(dt,now){
 if(fade){fade.t=Math.min(1,fade.t+dt/1.1);const e=ez(fade.t);for(const k of['sky','sun','work','warm','neon','ex'])mix[k]=fade.a[k]+(fade.b[k]-fade.a[k])*e;st.gate=fade.g0+(fade.g1-fade.g0)*e;apply();R.shadowMap.needsUpdate=true;if(fade.t>=1){fade=null;envDirty=true}else if((fade.n=(fade.n||0)+1)%14===0)envDirty=true}
 rollStep(dt);if(envDirty&&!mute&&st.mode!=='grund')probes();
 if(st.mode==='tour'){if(play){tt=Math.min(1,tt+dt/72);if(tt>=1)play=false;on.tour?.(tt,play);dirty=true}const i=Math.round(tt*(TOUR.length-1));if(i!==lastTxt){lastTxt=i;on.caption?.(text(i))}if(dirty){cam.position.copy(P1.getPoint(tt));look.copy(P2.getPoint(tt));cam.lookAt(look)}}
 if(fly){fly.t=Math.min(1,fly.t+dt/1.5);const e=ez(fly.t);cam.position.lerpVectors(fly.p0,fly.p1,e);look.lerpVectors(fly.l0,fly.l1,e);cam.fov=fly.f0+(fly.f1-fly.f0)*e;cam.updateProjectionMatrix();cam.lookAt(look);dirty=true;if(fly.t>=1){fly=null;syncYaw()}}
 else if(st.mode==='walk')walk(dt);else if(st.mode==='plan')oc.update();
 if(rain.visible){rain.material.uniforms.t.value=now/1000%900;dirty=!calm||dirty}
 if(dirty&&!mute){dirty=false;R.info.reset();grade.uniforms.t.value=now%97;C.render(dt);labels();return true}}
function loop(now){requestAnimationFrame(loop);const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;if(!seen||halt||document.hidden)return;if(step(dt,now)){ft.push(dt);if(ft.length>45){const a=ft.reduce((x,y)=>x+y)/ft.length;ft=[];if(a>.036&&q>.6&&!window.WERK_TEST){q=Math.max(.6,q*.82);if(q<.9){ao.configuration.aoSamples=8}if(q<.7)smaa.enabled=false;size()}}}else ft=[]}
try{const d=JSON.parse(localStorage.getItem('werk3-grundriss')||'null');if(d&&d.e)store={v:4,g:d.g!==false,a:['da','oben','weg'].includes(d.a)?d.a:'da',p:d.v>=2&&PLANS.some(p=>p.id===d.p)?d.p:'final',e:d.e};if(d&&d.e&&!(d.v>=4))for(const k in d.e)for(const i of['bett','shirtstange','film','fotoecke','leseecke','teppich2','pflanze3','tafel','leiter','sackkarre','werkwagen','bild1','bild2','bild3','hocker','pflanze1','regal_oben','kueche','picknick','grill','dart'])if(d.e[k]?.L)delete d.e[k].L[i]}catch{}
base(store.p);put(store.e[store.p]||{});st.auto=store.a;st.green=store.g;if(!st.green)st.roll.fotoecke=rz.fotoecke=0;[ah,ad]=soll();hebe();rollen();items.forEach(rezone);
export const pickAt=(x,y)=>pick({clientX:x,clientY:y})?.userData.id;
let mute=false;export const tick=(n,d=.1)=>{mute=true;for(let i=0;i<n;i++)step(d,performance.now());mute=false;dirty=true};
export const walkTest=(n,d=.05)=>{for(let i=0;i<n;i++)walk(d);return cam.position.toArray().map(v=>+v.toFixed(2)).join()};
export const boxes=()=>items.map(o=>{const b=hbox.get(o),r=v=>+v.toFixed(2);return[o.userData.id,r(o.userData.home[0].x),r(-o.userData.home[0].z),r(o.userData.home[0].y),Math.round(o.userData.home[1]*57.296),r(b.min.x),r(b.max.x),r(-b.max.z),r(-b.min.z),r(b.min.y),r(b.max.y),o.userData.phase].join(' ')}).join('\n');
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();halt=true;on.weg?.()});
export const stats=()=>({calls:R.info.render.calls,tris:R.info.render.triangles,q});
export const shot=(o={})=>{if(o.pos){st.mode='walk';fly=null;cam.position.copy(V(...o.pos));look.copy(V(...o.to));cam.fov=o.fov||66;cam.updateProjectionMatrix();cam.lookAt(look);syncYaw()}dirty=true;if(o.adv)step(o.adv,0);dirty=true;step(0,0)};
export const foto=(id,e,a='da')=>{st.auto=a;[ah,ad]=soll();base(id);items.forEach(rezone);st.phase=3;st.ebene=e;setMode('grund');fit(true);const n=[12.6,G.h][0];G.x=6;G.y=e?17:10;G.h=n;kam();showItems();dirty=true;step(0,0)};
export function start(){DA.clear();mix={...MOOD.tag};apply();setPhase(3);setMode('tour');setTour(0);save();if(calm){tt=.12;dirty=true}probes();probes();on.mix?.(st.k);requestAnimationFrame(loop)}
