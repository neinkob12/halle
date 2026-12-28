// Verkleinert die GLBs: WebP-Texturen, Meshopt. node optimize.mjs in.glb out.glb
import {createRequire} from 'module'; const rq=createRequire(process.env.NM+'/');
const {NodeIO}=rq('@gltf-transform/core'),{ALL_EXTENSIONS}=rq('@gltf-transform/extensions'),F=rq('@gltf-transform/functions'),{MeshoptEncoder}=rq('meshoptimizer'),sharp=rq('sharp');
const [i,o]=process.argv.slice(2);await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder});
const d=await io.read(i);const hall=/halle\.glb$/.test(i);const home=new Map(d.getRoot().listNodes().map(n=>[n.getName(),{t:n.getTranslation(),r:n.getRotation()}]));
await d.transform(F.dedup(),F.prune({keepAttributes:true}));
const big=/sofa|welle|flipuhr|schnitz|whiteb|tafel|mid_century|rug|E_scr|E_beamer/;const col=new Set(),arch=new Set();
for(const m of d.getRoot().listMaterials()){const t=m.getBaseColorTexture();if(t)col.add(t);if(hall&&/^(brick|floor|deck|plaster|roof)$/.test(m.getName()))arch.add(t)}
await Promise.all(d.getRoot().listTextures().map(async t=>{const n=t.getName()+t.getURI();let s=arch.has(t)?2048:hall?1024:big.test(n)&&col.has(t)?1024:512;
 const b=await sharp(t.getImage()).resize(s,s,{fit:'inside',withoutEnlargement:true}).webp({quality:col.has(t)?80:74}).toBuffer();t.setImage(b).setMimeType('image/webp')}));
d.createExtension(rq('@gltf-transform/extensions').EXTTextureWebP).setRequired(true);
await d.transform(F.weld(),F.meshopt({encoder:MeshoptEncoder,level:'medium',quantizePosition:14,quantizeTexcoord:14,quantizeNormal:10}));
// Quantisierung verschiebt Bezugspunkte: Netz unter einen eigenen Knoten haengen, Ankerpunkt am Boden behalten
if(!hall)for(const n of d.getRoot().listNodes()){const h=home.get(n.getName());if(!h)continue;const w=d.createNode(n.getName()).setExtras(n.getExtras()).setTranslation(h.t).setRotation(h.r);const inv=(q=>[-q[0],-q[1],-q[2],q[3]])(h.r),rot=(q,v)=>{const[x,y,z,a]=q,c=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],u=c([x,y,z],v),k=c([x,y,z],u);return v.map((e,i)=>e+2*(a*u[i]+k[i]))};
 n.setName(n.getName()+'_netz').setExtras({}).setTranslation(rot(inv,n.getTranslation().map((e,i)=>e-h.t[i]))).setRotation([0,0,0,1]);for(const s of d.getRoot().listScenes())if(s.listChildren().includes(n)){s.removeChild(n);w.addChild(n);s.addChild(w)}}
await io.write(o,d);console.log(o,d.getRoot().listMaterials().length,'mats',d.getRoot().listTextures().length,'tex');
