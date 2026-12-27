import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {N8AOPass} from 'n8ao';
import {ITEMS,PHASES} from './data.js';
const $=s=>document.querySelector(s),V=(x,y,z)=>new THREE.Vector3(x,z,-y); // Blender-Koordinaten rein, three raus
const stage=$('#stage'),cv=$('#gl'),MZ=2.9,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const R=new THREE.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',stencil:false});
R.info.autoReset=false;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;R.toneMapping=THREE.AgXToneMapping;
const S=new THREE.Scene(),cam=new THREE.PerspectiveCamera(60,1.6,.08,220);cam.rotation.order='YXZ';
const GR=['sky','work','warm','neon'];
const MOOD={tag:{sky:1,sun:1,work:.25,warm:.35,neon:.5,ex:.95,gate:1},abend:{sky:.012,sun:0,work:0,warm:1,neon:.8,ex:1.75,gate:0},arbeit:{sky:.45,sun:0,work:1.5,warm:.3,neon:.3,ex:.35,gate:0},regen:{sky:.01,sun:0,work:.06,warm:.9,neon:1.1,ex:2,gate:1,rain:1}};
export const st={mood:'tag',k:{...MOOD.tag},phase:3,mode:'tour',edit:false,floor:'alle',removed:new Set(),gate:1};
let mix={...st.k},dirty=true,envDirty=true;
// ---------- Laden mit Fortschritt ----------
const got={},tot={'assets/halle.glb':1,'assets/items.glb':1,lm:1};
const prog=(k,v)=>{got[k]=v;const p=Object.values(got).reduce((a,b)=>a+b,0)/3;$('#bar i').style.width=(p*100).toFixed(0)+'%';$('#loadtxt').textContent=`Halle wird aufgebaut, ${(p*100).toFixed(0)} %`};
const SIZE=window.WERK_SIZES||{};
async function buf(u){const r=await fetch(u);if(!r.ok)throw Error(u+' '+r.status);const n=SIZE[u]||12e6,rd=r.body.getReader(),c=[];let l=0;for(;;){const{done,value}=await rd.read();if(done)break;c.push(value);l+=value.length;prog(u,Math.min(1,l/n))}prog(u,1);return new Blob(c).arrayBuffer()}
const GL=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),TL=new THREE.TextureLoader();
// Texturen als <img> laden: fetch() auf blob:-Adressen ist in strengen Umgebungen gesperrt
GL.register(p=>{p.textureLoader=new THREE.TextureLoader();return{name:"img"}});
const lmTex=async(n,g)=>{const t=await TL.loadAsync(`assets/lm_${n}_${g}.webp`);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.channel=1;t.anisotropy=4;return t};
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
const skyT=await TL.loadAsync('assets/sky.jpg');skyT.mapping=THREE.EquirectangularReflectionMapping;skyT.colorSpace=THREE.SRGBColorSpace;S.background=skyT;
const PM=new THREE.PMREMGenerator(R),skyEnv=PM.fromEquirectangular(skyT).texture;S.environment=skyEnv;
prog('lm',.1);
// ---------- Aufbau ----------
const meta=await(await fetch('assets/lm.json')).json();const LT={};let nl=0;
const [gh,gi]=await Promise.all([buf('assets/halle.glb').then(b=>GL.parseAsync(b,'')),buf('assets/items.glb').then(b=>GL.parseAsync(b,'')),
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
const cubeT=new THREE.WebGLCubeRenderTarget(256,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter}),cc=new THREE.CubeCamera(.1,80,cubeT);const ENV=[];
const items=[],byId={},root=new THREE.Group();S.add(root);const mats=new Map();
const zoneMat=(m,z)=>{const k=m.uuid+z;if(!mats.has(k)){const c=m.clone();c.name=m.name;c.userData.z=z;c.envMap=ENV[z]||skyEnv;mats.set(k,c)}return mats.get(k)};
for(const o of [...gi.scene.children]){const id=o.name.replace(/^I_/,''),d=ITEMS[id];if(!d){console.warn('ohne Daten',id);continue}
 root.add(o);o.userData={...o.userData,id,d,phase:o.userData.phase||1,home:[o.position.clone(),o.rotation.y]};o.rotation.order='YXZ';items.push(o);byId[id]=o;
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
const ao=new N8AOPass(S,cam,4,4);Object.assign(ao.configuration,{aoRadius:.75,distanceFalloff:.5,intensity:2.6,gammaCorrection:false,halfRes:true,aoSamples:12,denoiseSamples:6,denoiseRadius:10});ao.configuration.color=new THREE.Color(0,0,0);C.addPass(ao);
const bloom=new UnrealBloomPass(new THREE.Vector2(4,4),.22,.65,1.4);C.addPass(bloom);C.addPass(new OutputPass());
const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},t:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D tDiffuse;uniform float t;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23))+t)*43758.5);}void main(){vec3 c=texture2D(tDiffuse,u).rgb;c=mix(c,c*c*(3.-2.*c),.42);float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.12);vec2 d=u-.5;c*=1.-dot(d,d)*.42;c+=(h(gl_FragCoord.xy)-.5)*.012;gl_FragColor=vec4(c,1.);}'});C.addPass(grade);const smaa=new SMAAPass(4,4);C.addPass(smaa);
let q=Math.min(devicePixelRatio||1,1.5),VW=0,VH=0;
export function offset(){const o=st.mode==='plan'&&VW>900&&$('#panel').classList.contains('open')?140:0;if(o)cam.setViewOffset(VW,VH,o,0,VW,VH);else cam.clearViewOffset();dirty=true}
function size(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;VW=w;VH=h;cam.aspect=w/h;offset();cam.updateProjectionMatrix();R.setPixelRatio(q);R.setSize(w,h,false);C.setPixelRatio(q);C.setSize(w,h);dirty=true}
const rso=new ResizeObserver(size);rso.observe(stage);size();
// ---------- Licht anwenden ----------
function apply(){const k=mix;U.kS.value=k.sky;U.kW.value=k.work;U.kH.value=k.warm;U.kN.value=k.neon;sun.intensity=5*k.sun;sun.visible=k.sun>.02;
 fill.intensity=k.sky*.38+k.work*.16+k.warm*.055;fill.color.setRGB(1,.98-.12*(1-Math.min(1,k.sky+k.work)),.96-.3*(1-Math.min(1,k.sky+k.work)));
 for(const l of PL)l.intensity=l.userData.i*k[l.userData.g]*.9;S.backgroundIntensity=k.sky*1.25;S.environmentIntensity=k.sky*1.1+.004;
 const e={E_work:[k.work,5],E_warm:[k.warm,9],E_neon:[k.neon,6]};for(const n in e)for(const m of EMIS[n])m.emissiveIntensity=Math.max(.015,Math.min(1,e[n][0]))*e[n][1];
 for(const m of glassM){m.envMapIntensity=k.sky*.9+.02;m.color.setScalar(k.sky<.1?.02:.8);m.opacity=k.sky<.1?.35:.1}
 R.toneMappingExposure=2**k.ex;rain.visible=!!st.rain;
 if(yardM){const wet=!!st.rain;yardM.roughnessMap=wet?null:yardM.userData.r;yardM.roughness=wet?.13:1;yardM.envMapIntensity=1;yardM.needsUpdate=yardM.userData.w!==wet;yardM.userData.w=wet}
 const g=H.gate;if(g){const s=Math.max(.02,1-st.gate);g.scale.y=g.userData.s0?g.userData.s0*s:s;g.position.y=4*(1-s);g.visible=s>.03}dirty=true}
function probes(){const tm=R.toneMapping,vis=root.visible;R.toneMapping=THREE.NoToneMapping;root.visible=false;const au=S.environmentIntensity;R.shadowMap.needsUpdate=true;
 PROBE.forEach((p,i)=>{cc.position.copy(p);cc.update(R,S);const old=ENV[i];ENV[i]=PM.fromCubemap(cubeT.texture).texture;ENV[i].userData={};if(old)old.dispose?.()});
 root.visible=vis;R.toneMapping=tm;for(const m of mats.values()){m.envMap=ENV[m.userData.z];m.envMapIntensity=1.5}
 for(const m of LMAT){m.envMap=ENV[0];m.envMapIntensity=1;const b=m.userData.box.value;b[0].copy(BOX[0][0]);b[1].copy(BOX[0][1]);b[2].copy(PROBE[0])}
 R.shadowMap.needsUpdate=true;envDirty=false;dirty=true}
for(const m of LMAT)m.envMap=skyEnv;for(const m of LMAT)m.envMapIntensity=0;
// ---------- Phasen, Ebenen ----------
function showItems(){let c=0,n=0;for(const o of items){const u=o.userData,up=o.position.y>2.5;o.visible=u.phase<=st.phase&&!st.removed.has(u.id);if(o.visible){n++;if(!u.d.have)c+=u.d.p}if(st.mode==='plan'&&st.floor==='unten'&&up)o.visible=false}
 H.struct.traverse(m=>{if(m.isMesh&&/deck/.test(m.material.name))m.visible=!(st.mode==='plan'&&st.floor==='unten')});
 R.shadowMap.needsUpdate=true;dirty=true;on.cost?.(c,n)}
export const on={};
export function setPhase(p){st.phase=p;showItems()}
export function setMood(m,quick){st.mood=m;const t=MOOD[m];st.rain=!!t.rain;st.k={...t};st.gateT=t.gate;fade={a:{...mix},b:{...t},g0:st.gate,g1:t.gate,t:quick||calm?1:0};on.mix?.(st.k)}
export function setLight(g,v){st.k[g]=v;mix[g]=v;apply();clearTimeout(envT);envT=setTimeout(()=>envDirty=true,160)}
export function setGate(v){fade={a:{...mix},b:{...st.k},g0:st.gate,g1:v,t:0};st.gateT=v}
let envT,fade=null;
// ---------- Kamera ----------
const TOUR=[// x,y,z  Ziel  Text
 [[3.6,-7.5,1.7],[4.2,8,2.2],'Der Hof. Das Tor ist 4 Meter breit.'],[[4.0,-1.2,1.7],[5.4,14,2],'Vorne parkt das Auto, rechts wird versendet.'],[[5.6,1.9,1.65],[8.6,7,1.4],'Rechts vom Auto bleibt der Weg frei.'],[[7.6,3.6,1.65],[11.6,2.9,1.1],'Versand: Papier, Waage, Etiketten, Regal. Alles in zwei Schritten.'],[[7.3,6.6,1.65],[11.4,9.4,1.1],'3D-Druck: Halter, Clips und Lampen laufen hier.'],[[7.2,9.2,1.65],[11.6,11.8,1.05],'Textil: pressen, nähen, zuschneiden.'],[[4.6,8.9,1.65],[.6,11.6,1.2],'Werkbank und Holz, mit Abstand zum Schweißplatz.'],[[4.7,13.2,1.65],[2.6,19,1.2],'Lounge unter der Ebene: Beamer, Couch, Dart.'],[[4.5,14.7,1.5],[2.2,19.4,1.0],'Hier endet der Tag.'],[[6.9,14.4,1.6],[9.4,18.6,.9],'Billard, Küche, Bad. Das kommt ganz zum Schluss.'],[[6,9.4,1.8],[5.95,14,3.1],'Hoch auf die Zwischenebene.'],[[5.95,14.5,4.6],[8.8,19.6,3.6],'Oben ist es ruhig: Arbeitsplätze am Fenster.'],[[6.3,16.4,4.55],[2,18.9,3.3],'Rückzugsort. Übernachten nur mit Genehmigung.'],[[5.2,14.7,4.7],[5.2,3,1.2],'Blick zurück über die ganze Halle.'],[[6.6,.8,1.75],[5.2,14,1.9],'Werk 3.']];
const P1=new THREE.CatmullRomCurve3(TOUR.map(t=>V(...t[0])),false,'centripetal'),P2=new THREE.CatmullRomCurve3(TOUR.map(t=>V(...t[1])),false,'centripetal');
let tt=0,play=false,look=new THREE.Vector3(),yaw=0,pit=0,keys={},joy=[0,0],fly=null,level=0;
export const VIEWS={eingang:[[6.6,.5,1.75],[5.4,14,1.75],70],versand:[[7.6,5.6,1.6],[11.6,2,1],66],druck:[[7.6,6.4,1.6],[11.5,7.8,1.05],66],textil:[[7.4,8.9,1.6],[11.8,11.8,1.05],66],holz:[[3.9,9.15,1.6],[.55,12.1,1.1],70],auto:[[6.4,7.4,1.7],[2.4,2.6,.9],66],lounge:[[4.5,14.45,1.5],[2.2,19.2,.95],76],billard:[[6.75,14.4,1.65],[9.5,17.6,.7],70],ebene:[[4.2,14.6,4.55],[9.9,19.6,3.75],72],schlaf:[[5.6,15.2,4.45],[1.6,19.4,3.1],72],hof:[[1.5,-8.5,1.7],[5.6,4,2],62]};
const oc=new OrbitControls(cam,cv);oc.enabled=false;oc.enableDamping=!calm;oc.maxPolarAngle=1.45;oc.minDistance=4;oc.maxDistance=48;oc.addEventListener('change',()=>dirty=true);
const yard=['hull','yard'];
export function setMode(m){st.mode=m;const pl=m==='plan';H.hull.visible=!pl;H.yard.traverse(x=>{if(x.isMesh&&!/asphalt/.test(x.material.name))x.visible=!pl});cut.forEach(x=>x.visible=!pl);oc.enabled=pl;play=m==='tour'&&!calm;S.background=pl?new THREE.Color(0x24211f):skyT;S.fog=null;
 if(pl){flyTo(V(-7,-9,17),V(6.2,10.2,0),42);oc.target.copy(V(6.2,10.2,0))}else{cam.fov=66;cam.updateProjectionMatrix()}
 if(m==='walk'){if(cam.position.y>9||cam.position.distanceTo(V(6,8,1.7))>16){cam.position.copy(V(6.6,.7,1.7));look.copy(V(5.4,12,1.6))}syncYaw()}
 offset();cam.near=pl?.5:.08;cam.updateProjectionMatrix();apply();showItems();on.mode?.(m)}
function syncYaw(){const d=look.clone().sub(cam.position);yaw=Math.atan2(-d.x,-d.z);pit=Math.atan2(d.y,Math.hypot(d.x,d.z));level=cam.position.y>3.6?1:0}
export function topView(){if(st.mode!=='plan')setMode('plan');flyTo(V(6,9.9,33),V(6,10,0),42);oc.target.copy(V(6,10,0))}
function flyTo(p,t,f){fly={p0:cam.position.clone(),l0:look.clone(),f0:cam.fov,p1:p,l1:t,f1:f,t:calm?1:0}}
export function view(id){const v=VIEWS[id];if(st.mode==='plan')setMode('walk');if(st.mode==='tour')setMode('walk');if(cam.position.y>8){cam.position.copy(V(...v[0]));}flyTo(V(...v[0]),V(...v[1]),v[2])}
export function setTour(v){tt=v;look.copy(P2.getPoint(v));cam.position.copy(P1.getPoint(v));cam.lookAt(look);dirty=true}
export const togglePlay=()=>{if(tt>=1)tt=0;play=!play;return play};
const HGT=(x,z)=>{const y=-z;if(x>5.4&&x<6.5&&y>10&&y<14.15)return level||y<11.6||cam.position.y>2.2?Math.min(MZ,Math.max(0,(y-10.1)/3.95*MZ)):0;return cam.position.y>3.4&&y>=13.95?MZ:0};
function hit(x,z,fy){if(x<.3||x>11.7||z<-19.7)return true;if(z>-.35){if(z>9||x<-3||x>15)return true;if(z<.35&&!((x>1.3&&x<4.7&&st.gate>.6)))return true}
 if(fy<.5&&x>5.35&&x<6.55&&z<-11.2&&z>-14)return true;
 if(fy>=MZ-.4&&z>-14.2&&!(x>5.5&&x<6.4))return true;
 for(const o of items){if(!o.visible||/teppich|fotoecke|gym|lift/.test(o.userData.id)||Math.abs(o.position.y-fy)>1)continue;const b=hbox.get(o),dx=x-o.position.x,dz=z-o.position.z,c=Math.cos(-o.rotation.y),s=Math.sin(-o.rotation.y),lx=dx*c+dz*s,lz=-dx*s+dz*c;const g=o.userData.id==='buehne'?-9:.16;if(o.userData.id==='beamer'&&lz<-.6)continue;if(lx>b.min.x-g&&lx<b.max.x+g&&lz>(o.userData.id==='beamer'?-.55:b.min.z-g)&&lz<b.max.z+g&&!(o.userData.id==='beamer'&&lz>.8))return true}return false}
function walk(dt){let f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy[1],s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy[0];if(f||s){fly=null;const v=(keys.ShiftLeft?4.4:2.3)*dt,l=Math.max(1,Math.hypot(f,s)),sx=Math.sin(yaw),cz=Math.cos(yaw),dx=(-sx*f+cz*s)/l*v,dz=(-cz*f-sx*s)/l*v,p=cam.position,fy=HGT(p.x,p.z),inside=hit(p.x,p.z,fy);if(inside||!hit(p.x+dx,p.z,fy))p.x+=dx;if(inside||!hit(p.x,p.z+dz,fy))p.z+=dz;dirty=true}
 if(!fly){const h=HGT(cam.position.x,cam.position.z)+1.68,d=h-cam.position.y;if(Math.abs(d)>.002){cam.position.y+=d*Math.min(1,dt*9);dirty=true}cam.rotation.set(pit,yaw,0);look.copy(cam.position).add(new THREE.Vector3(0,0,-3).applyEuler(cam.rotation))}}
// ---------- Eingabe ----------
const ray=new THREE.Raycaster(),mp=new THREE.Vector2();let down=null,sel=null,drag=null;const undo=[];
const boxH=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1,1,1)),new THREE.LineBasicMaterial({color:0xff8a66,toneMapped:false,depthTest:false,transparent:true}));boxH.visible=false;boxH.renderOrder=9;S.add(boxH);
const pick=e=>{const r=cv.getBoundingClientRect();mp.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);cam.updateMatrixWorld();ray.setFromCamera(mp,cam);const tg=[root,...['struct','shell'].map(k=>H[k])];const h=ray.intersectObjects(tg,true).find(h=>!h.object.userData.shadow&&vis(h.object)&&!(st.mode==='plan'&&h.object.parent===H.shell));return h?.object.userData.item||null};
const vis=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
function mark(){boxH.visible=!!sel&&sel.visible;if(sel){const b=hbox.get(sel);b.getSize(boxH.scale).addScalar(.06);b.getCenter(boxH.position).applyAxisAngle(new THREE.Vector3(0,1,0),sel.rotation.y).add(sel.position);boxH.rotation.y=sel.rotation.y}dirty=true}
export function select(o){sel=typeof o==='string'?byId[o]:o;mark();on.select?.(sel&&{id:sel.userData.id,...sel.userData.d,phase:sel.userData.phase})}
const save=()=>{const L={};for(const o of items){const h=o.userData.home;if(o.position.distanceTo(h[0])>.01||Math.abs(o.rotation.y-h[1])>.01)L[o.userData.id]=[+o.position.x.toFixed(2),+o.position.z.toFixed(2),+o.rotation.y.toFixed(3)]}const d={L,x:[...st.removed]};try{localStorage.setItem('werk3-layout',JSON.stringify(d))}catch{}on.layout?.(d);return d};
const push=o=>undo.push([o,o.position.clone(),o.rotation.y,new Set(st.removed)]);
const done=o=>{rezone(o);mark();showItems();save()};
export function rotate(a){if(!sel)return;push(sel);sel.rotation.y+=a;done(sel)}
export function remove(){if(!sel)return;push(sel);st.removed.add(sel.userData.id);const s=sel;select(null);done(s)}
export function undoLast(){const u=undo.pop();if(!u)return;u[0].position.copy(u[1]);u[0].rotation.y=u[2];st.removed=u[3];done(u[0])}
export function resetLayout(){for(const o of items){o.position.copy(o.userData.home[0]);o.rotation.y=o.userData.home[1];rezone(o)}st.removed.clear();undo.length=0;select(null);showItems();save()}
export function loadLayout(d){for(const id in d.L||{}){const o=byId[id],v=d.L[id];if(o&&v.every(Number.isFinite)){o.position.x=v[0];o.position.z=v[1];o.rotation.y=v[2];rezone(o)}}st.removed=new Set((d.x||[]).filter(i=>byId[i]))}
cv.addEventListener('pointerdown',e=>{cv.focus({preventScroll:true});down={x:e.clientX,y:e.clientY,m:0};if(st.edit){const o=pick(e);if(o){select(o);push(o);const pl=new THREE.Plane(new THREE.Vector3(0,1,0),-o.position.y),p=new THREE.Vector3();ray.ray.intersectPlane(pl,p);drag={o,pl,off:p.sub(o.position)};oc.enabled=false}}cv.setPointerCapture(e.pointerId)});
let hov=0;cv.addEventListener('pointermove',e=>{if(!down){const n=performance.now();if(n-hov>90&&e.pointerType==='mouse'&&!play){hov=n;cv.style.cursor=pick(e)?'pointer':'grab'}return}const dx=e.clientX-down.x,dy=e.clientY-down.y;down.m+=Math.abs(dx)+Math.abs(dy);down.x=e.clientX;down.y=e.clientY;
 if(drag){pick(e);const p=new THREE.Vector3();if(ray.ray.intersectPlane(drag.pl,p)){p.sub(drag.off);const s=v=>Math.round(v*20)/20;drag.o.position.x=Math.min(14,Math.max(-1,s(p.x)));drag.o.position.z=Math.min(9,Math.max(-19.8,s(p.z)));mark()}return}
 if(st.mode==='plan')return;if(st.mode==='tour'){if(down.m>8){play=false;setMode('walk')}return}fly=null;yaw+=dx*.0042;pit=Math.max(-1.3,Math.min(1.3,pit+dy*.0042));dirty=true});
const up=e=>{if(!down)return;if(drag){if(down.m<4)undo.pop();else done(drag.o);drag=null;oc.enabled=st.mode==='plan'}else if(down.m<6){const o=pick(e);select(o)}down=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',()=>{down=null;drag=null;oc.enabled=st.mode==='plan'});
cv.addEventListener('keydown',e=>{if(/^(Key[WASD]|Arrow|Shift)/.test(e.code)){keys[e.code]=1;if(st.mode==='tour')setMode('walk');if(st.mode==='walk')e.preventDefault()}if(e.code==='KeyR'&&sel&&st.edit)rotate(Math.PI/12);if((e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){undoLast();e.preventDefault()}if(e.code==='Escape')select(null);if(e.code==='Delete'&&st.edit)remove()});addEventListener('keyup',e=>keys[e.code]=0);addEventListener('blur',()=>keys={});
{const j=$('#joy'),n=j.firstElementChild;let id=null;const mv=e=>{const r=j.getBoundingClientRect();let x=(e.clientX-r.left)/r.width*2-1,y=(e.clientY-r.top)/r.height*2-1,l=Math.max(1,Math.hypot(x,y));joy=[x/l,y/l];n.style.transform=`translate(${joy[0]*30}px,${joy[1]*30}px)`};j.onpointerdown=e=>{id=e.pointerId;j.setPointerCapture(id);if(st.mode!=='walk')setMode('walk');mv(e)};j.onpointermove=e=>e.pointerId===id&&mv(e);j.onpointerup=j.onpointercancel=()=>{id=null;joy=[0,0];n.style.transform=''}}
// ---------- Schilder in der Uebersicht ----------
const LB=[['Auto',3,3.4,1.9],['Versand',11,3,2.4],['3D-Druck',11.3,7.6,2.3],['Gym',9.4,6.6,2.4],['Textil',10.6,11.6,1.7],['Holz',1.6,11.2,2.1],['Lounge',3,17,1.6],['Billard',9.2,16.2,1.4],['Hof',9.6,-3.4,1.2],['12,00 m',6,-.6,0,1],['20,00 m',-.7,10,0,1],['5,20 m',12.2,0,2.6,1]].map(([t,x,y,z,d])=>{const e=document.createElement('span');e.textContent=t;if(d)e.className='dim';$('#labels').append(e);return[e,V(x,y,z)]});const pv=new THREE.Vector3();
function labels(){const s=st.mode==='plan';$('#labels').hidden=!s;if(s)for(const[e,p]of LB){pv.copy(p).project(cam);e.style.transform=`translate(${(pv.x+1)/2*VW}px,${(1-pv.y)/2*VH}px) translate(-50%,-50%)`}}
// ---------- Schleife ----------
let last=performance.now(),seen=true,ft=[],lastTxt=-1;const io=new IntersectionObserver(e=>seen=e[0].isIntersecting);io.observe(stage);const ez=t=>t*t*(3-2*t);
function step(dt,now){
 if(fade){fade.t=Math.min(1,fade.t+dt/1.1);const e=ez(fade.t);for(const k of['sky','sun','work','warm','neon','ex'])mix[k]=fade.a[k]+(fade.b[k]-fade.a[k])*e;st.gate=fade.g0+(fade.g1-fade.g0)*e;apply();R.shadowMap.needsUpdate=true;if(fade.t>=1){fade=null;envDirty=true}else if((fade.n=(fade.n||0)+1)%14===0)envDirty=true}
 if(envDirty)probes();
 if(st.mode==='tour'){if(play){tt=Math.min(1,tt+dt/72);if(tt>=1)play=false;on.tour?.(tt,play);dirty=true}const i=Math.round(tt*(TOUR.length-1));if(i!==lastTxt){lastTxt=i;on.caption?.(TOUR[i][2])}if(dirty){cam.position.copy(P1.getPoint(tt));look.copy(P2.getPoint(tt));cam.lookAt(look)}}
 if(fly){fly.t=Math.min(1,fly.t+dt/1.5);const e=ez(fly.t);cam.position.lerpVectors(fly.p0,fly.p1,e);look.lerpVectors(fly.l0,fly.l1,e);cam.fov=fly.f0+(fly.f1-fly.f0)*e;cam.updateProjectionMatrix();cam.lookAt(look);dirty=true;if(fly.t>=1){fly=null;syncYaw()}}
 else if(st.mode==='walk')walk(dt);else if(st.mode==='plan')oc.update();
 if(rain.visible){rain.material.uniforms.t.value=now/1000%900;dirty=!calm||dirty}
 if(dirty){dirty=false;R.info.reset();grade.uniforms.t.value=now%97;C.render(dt);labels();return true}}
function loop(now){requestAnimationFrame(loop);const dt=Math.max(0,Math.min(.1,(now-last)/1000));last=now;if(!seen||document.hidden)return;if(step(dt,now)){ft.push(dt);if(ft.length>45){const a=ft.reduce((x,y)=>x+y)/ft.length;ft=[];if(a>.036&&q>.6&&!window.WERK_TEST){q=Math.max(.6,q*.82);if(q<.9){ao.configuration.aoSamples=8}if(q<.7)smaa.enabled=false;size()}}}else ft=[]}
try{const d=JSON.parse(localStorage.getItem('werk3-layout')||'null');if(d)loadLayout(d)}catch{}
export const pickAt=(x,y)=>pick({clientX:x,clientY:y})?.userData.id;
export const walkTest=(n,d=.05)=>{for(let i=0;i<n;i++)walk(d);return cam.position.toArray().map(v=>+v.toFixed(2)).join()};
export const stats=()=>({calls:R.info.render.calls,tris:R.info.render.triangles,q});
export const shot=(o={})=>{if(o.pos){st.mode='walk';fly=null;cam.position.copy(V(...o.pos));look.copy(V(...o.to));cam.fov=o.fov||66;cam.updateProjectionMatrix();cam.lookAt(look);syncYaw()}dirty=true;if(o.adv)step(o.adv,0);dirty=true;step(0,0)};
export function start(){mix={...MOOD.tag};apply();setPhase(3);setMode('tour');setTour(0);if(calm){tt=.12;dirty=true}probes();probes();on.mix?.(st.k);requestAnimationFrame(loop)}
