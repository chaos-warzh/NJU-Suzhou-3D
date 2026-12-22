// Skinned students. Body meshes are derived from wang-jiahao/gulou (MIT) on the CC0 MakeHuman base; the animation is ours.
import * as THREE from 'three';
import {clamp,lerp,U} from './core.js';
const TOP=['#22304a','#d9d3c5','#7b2a2a','#4a5d45','#8c8f96','#c08a3e','#39393f','#5b2a86','#a9b8c9'],PANT=['#23262e','#2f3d57','#5b5648','#17181c','#6f7683'],TEE=['#ece8df','#dfe3e8','#c7ccd2','#f1ede6'],PACK=['#2a2d33','#5a3b2a','#33475b','#7a2b2b','#b9b1a0'],HAIR=['#120d0a','#1c130e','#2a1b12'];
const lin=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};
const memo={};const load=f=>memo[f]??=load_(f).catch(e=>{delete memo[f];throw e});
async function load_(f){const z=atob(await(await fetch(f)).text()),y=new Uint8Array(z.length);for(let i=0;i<y.length;i++)y[i]=z.charCodeAt(i);const b=y.buffer,h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,0,1024))),n=h.n,o=1024,g=new THREE.BufferGeometry(),q=new Int16Array(b,o,n*3),p=new Float32Array(n*3);for(let i=0;i<p.length;i++)p[i]=q[i]/16000;
  g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(b,o+n*6,n*4),4,true));g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint8Array(b,o+n*14,n*4),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(new Uint8Array(b,o+n*18,n*4),4,true));g.setIndex(new THREE.BufferAttribute(new Uint16Array(b,o+n*24,h.t),1));
  const nn=new Float32Array(n*3),s=g.attributes.normal;for(let i=0;i<n;i++){nn[i*3]=s.getX(i);nn[i*3+1]=s.getY(i);nn[i*3+2]=s.getZ(i)}g.setAttribute('normal',new THREE.BufferAttribute(nn,3));g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,0),1.4);g.boundingBox=new THREE.Box3(new THREE.Vector3(-1,0,-1),new THREE.Vector3(1,2,1));
  return{g,raw:new Uint8Array(b,o+n*10,n*4),n,rest:h.rest}}
const S=new Float32Array(256);for(let i=0;i<256;i++){const v=i/255;S[i]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4}
function tint(m,c){const a=new Float32Array(m.n*3);for(let i=0;i<m.n;i++){const k=m.raw[i*4+3],t=k==1?c.top:k==2?c.pant:k==3?c.tee:k==4?c.pack:k==5?c.hair:null;for(let j=0;j<3;j++)a[i*3+j]=t?t[j]:S[m.raw[i*4+j]]*(k==6?c.skin:1)}const g=new THREE.BufferGeometry();for(const k in m.g.attributes)g.setAttribute(k,m.g.attributes[k]);g.setIndex(m.g.index);g.setAttribute('color',new THREE.BufferAttribute(a,3));g.boundingSphere=m.g.boundingSphere;g.boundingBox=m.g.boundingBox;return g}
const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,envMapIntensity:.8,side:2});
function body(m,g){const s=new THREE.SkinnedMesh(g,mat),B=m.rest.map(()=>new THREE.Bone());m.rest.forEach((r,i)=>{B[i].position.set(r[1],r[2],r[3]);r[0]<0?s.add(B[i]):B[r[0]].add(B[i])});s.updateMatrixWorld(true);s.bind(new THREE.Skeleton(B));s.boundingSphere=m.g.boundingSphere.clone();s.castShadow=s.receiveShadow=true;s.userData.y=m.rest[0][2];s.userData.B=B;return s}
export async function loadStudents(scene,n){
  const files=['crowd-male.txt','crowd-female.txt'],ms=await Promise.all(files.map(load)),V=[];const pick=(a,i)=>a[i%a.length];
  for(let i=0;i<14;i++)V.push([i%2,tint(ms[i%2],{top:lin(pick(TOP,i*5+2)),pant:lin(pick(PANT,i*3)),tee:lin(pick(TEE,i)),pack:lin(pick(PACK,i*2+1)),hair:lin(pick(HAIR,i)),skin:.9+.12*((i*7%5)/4)})]);
  const list=[];for(let i=0;i<n;i++){const v=V[i%14],s=body(ms[v[0]],v[1]);s.visible=false;scene.add(s);list.push(s)}return list}
// people of the quests: own colours, no backpack
export async function loadNPC(scene,list){const ms=await Promise.all(['crowd-male.txt','crowd-female.txt'].map(load));return list.map(n=>{const m=ms[n.who],g=tint(m,{top:lin(n.top),pant:lin(n.pant),tee:lin(n.tee),pack:lin(n.top),hair:lin(HAIR[n.who]),skin:1});if(n.bare){const a=m.g.index.array,o=[];for(let i=0;i<a.length;i+=3)if(![0,1,2].some(k=>m.raw[a[i+k]*4+3]==4))o.push(a[i],a[i+1],a[i+2]);g.setIndex(o)}const s=body(m,g);s.visible=false;s.layers.set(1);scene.add(s);return s})}
export async function loadPlayer(scene,who){const m=await load(`student-${who}.txt`),s=body(m,tint(m,{top:lin('#5b2a86'),pant:lin('#22262f'),tee:lin('#ece8df'),pack:lin('#2f3340'),hair:lin(HAIR[1]),skin:1}));s.frustumCulled=false;scene.add(s);return s}
// joints: 0 Hips 1 Spine 2 Spine1 3 Spine2 4 Neck 5 Head | 6-8 L arm, forearm, hand | 9-11 R | 12-14 L thigh, shin, foot | 15-17 R
export function poseStudent(s,a,i){const B=s.userData.B,sn=Math.sin(a.ph),cs=Math.cos(a.ph),k=clamp(a.v/1.4),R=clamp((a.v-2)/3),bk=a.bike,amp=lerp(.42,.82,R)*k,t=U.time.value,br=Math.sin(t*1.6+i)*.012;
  s.position.set(a.x,a.y,a.z);s.rotation.y=a.h;B[0].position.y=s.userData.y+(bk?.09:(Math.abs(cs)-1)*.032*k-R*.03+Math.abs(sn)*.05*R);B[0].position.z=bk?-.2:0;B[0].rotation.set(bk?.22:R*.1+k*.02,sn*.09*k,cs*.025*k);
  B[1].rotation.set(bk?.24:R*.08+br,-sn*.1*k,0);B[3].rotation.set(bk?.2:R*.05,-sn*.1*k,0);B[4].rotation.x=bk?-.25:-R*.08;B[5].rotation.set(bk?-.25:-R*.1-br,Math.sin(t*.37+i*2.1)*.16*(1-k),0);
  for(const L of[1,0]){const e=L?1:-1,sw=(L?1:-1)*sn,q=L?6:9,w=L?12:15,c=(L?1:-1)*cs;let hp=-sw*amp,kn=(Math.max(0,c)*.95*(1+R*.75)+.05)*k+.02;if(bk){const p=a.ph+(L?0:Math.PI);hp=-1.3-Math.sin(p)*.33;kn=1.42+Math.cos(p)*.42}
    B[w].rotation.set(hp,0,-.095*e);B[w+1].rotation.set(kn,0,0);B[w+2].rotation.x=bk?.1:clamp(-(hp+kn)*.55,-.5,.45);
    let ar=sw*amp*.85,el=.12+k*.22+R*1.05;if(bk){ar=-1.02;el=.32}B[q].rotation.set(ar,0,(bk?-.55:-.62+R*.06)*e);B[q+1].rotation.set(.8-el,0,0);B[q+2].rotation.set(.12,0,0)}
  const p=a.pose;if(!p||a.v>.3||bk)return;
  // arm angles for the right arm (shoulder x y z, elbow x y), mirrored for the left; k blends two sets
  const A=(q,m,n,k=0)=>{const g=q==9?1:-1,v=m.map((x,j)=>n?lerp(x,n[j],k):x);B[q].rotation.set(v[0],v[1]*g,v[2]*g);B[q+1].rotation.set(v[3],v[4]*g,0)},up=[-.7,.3,.46,-.07,.77],dn=[-.4,.5,.31,.07,.48];
  if(p=='sit'){B[0].position.y=s.userData.y-.42;B[0].position.z=.02;for(const w of[12,15]){B[w].rotation.x=-1.5;B[w+1].rotation.x=1.5;B[w+2].rotation.x=0}B[1].rotation.x=.12+Math.sin(t*.5+i)*.03;const r=Math.max(0,Math.sin(t*.7+i*1.9)-.6);A(6,up,dn,.15);A(9,up,dn,.15-r*1.2);B[5].rotation.x=.22;B[5].rotation.y=Math.sin(t*.5+i*2.3)*.45}
  else if(p=='wave')A(9,[-1.34,.27,-.5+Math.sin(t*7)*.06,-.43,.33+Math.sin(t*7)*.35]);
  else if(p=='chat'){A(9,[-.15,.39,.42,-.59+Math.sin(t*2.6)*.22,.24]);B[5].rotation.x=Math.sin(t*2.1)*.06}
  else if(p=='cheer'){const j=Math.sin(t*6)*.06;for(const q of[6,9])A(q,[-.3,.48,-1.63+j,0,-.77]);B[5].rotation.x=-.12}
  else if(p=='hips'){A(6,[.52,.09,.05,-.1,1.16]);A(9,[.52,.09,.05,-.1,1.16])}
  else if(p=='think'){A(9,[-.52,.78,.63,-1.13,1.02]);B[5].rotation.set(.08,-.12,-.05)}}
