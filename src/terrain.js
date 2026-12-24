// Ground mesh with splat shading, water surface, road ribbons, sports decals.
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { U, W, H, OX, OZ, ground, PLAT, STAIR, curve, ROADS, bh, blur, snowy } from './core.js';
export function makeTerrain(scene) {
  // light pools (lamps) and contact shade next to buildings, one texel per metre
  // glossy version only for rain; the dry one skips reflections, which is most of the cost
  const mat = new THREE.MeshLambertMaterial(),
    wetM = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.8 }),
    list = [];
  const ao = new Float32Array(W * H);
  for (let i = 0; i < ao.length; i++) ao[i] = bh[i] > 1 ? 1 : 0;
  blur(ao, W, H, 3);
  blur(ao, W, H, 2);
  const ad = new Uint8Array(W * H);
  for (let i = 0; i < ad.length; i++) ad[i] = ao[i] * 255;
  const aot = new THREE.DataTexture(ad, W, H, THREE.RedFormat);
  aot.minFilter = aot.magFilter = THREE.LinearFilter;
  aot.unpackAlignment = 1;
  aot.needsUpdate = true;
  for (const M of [mat, wetM])
    M.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        ambC: U.amb,
        sA: U.splatA,
        sB: U.splatB,
        noise: U.noise,
        gA: U.grassA,
        gB: U.grassB,
        snow: U.snow,
        wet: U.wet,
        lamp: U.lamp,
        night: U.night,
        far: U.farSh,
        shC: U.shC,
        shR: U.shR,
        aot: { value: aot },
        time: U.time,
        tGrass: U.tGrass,
        tAsph: U.tAsph,
        tStone: U.tStone,
      });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 wp;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
#define DRY ${M == mat ? 1 : 0}
uniform vec3 ambC;varying vec3 wp;uniform sampler2D sA,sB,noise,lamp,far,aot,tGrass,tAsph,tStone;uniform vec3 gA,gB,shC;uniform float snow,wet,night,shR,time;float gRough;vec3 gN;float gL;
float ed(float v){float w=max(fwidth(v)*.7,.03);return smoothstep(.5-w,.5+w,v);}`,
        )
        .replace(
          '#include <map_fragment>',
          `vec2 uv=(wp.xz+vec2(${OX}.,${OZ}.))/vec2(${W}.,${H}.);vec4 a=texture2D(sA,uv),b=texture2D(sB,uv);float dist=length(vViewPosition),nr=1.-smoothstep(30.,140.,dist),n2=1.-smoothstep(12.,55.,dist);
vec4 na=texture2D(noise,wp.xz*.013),nb=texture2D(noise,wp.xz*.11),nc=texture2D(noise,wp.xz*.9);float ns=na.r*.5+nb.g*.5;
vec3 c=mix(gA,gB,clamp(na.r*.8+nb.g*.7-.3,0.,1.))*(.82+.36*nc.b*nr+.18*(1.-nr));float gt=texture2D(tGrass,wp.xz*.29).r,gt2=texture2D(tGrass,wp.xz*mat2(.8,.6,-.6,.8)*.047).r;c*=mix(1.,.45+1.1*gt,nr)*(.66+.68*gt2);gRough=.95;gN=vec3((nb.x-.5)*.25,1.,(nb.y-.5)*.25);
float fo=ed(a.a);c=mix(c,mix(vec3(.10,.085,.045),gA*.55,clamp(nb.r*1.6-.4,0.,1.))*(.7+.6*nc.g),fo);
c=mix(c,c*(.45+1.1*texture2D(tStone,wp.xz*.4).r),fo*nr);float slope=1.-normalize(cross(dFdx(wp),dFdy(wp))*(gl_FrontFacing?1.:1.)).y;
float bk=smoothstep(.08,.5,b.a);c=mix(c,vec3(.19,.17,.12)*(.7+.6*nc.r),bk*smoothstep(-.1,-.7,wp.y));
float pl=ed(a.g);{vec2 q=wp.xz/vec2(1.2,.6);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q),i=floor(q);float r=fract(sin(dot(i,vec2(27.1,61.7)))*4375.5);float jt=smoothstep(0.,.03+fwidth(q.x),min(f.x,1.-f.x))*smoothstep(0.,.06+fwidth(q.y),min(f.y,1.-f.y));
 vec2 Q=abs(fract(wp.xz/9.6)-.5);float band=step(.468,max(Q.x,Q.y));vec3 s=mix(vec3(.43,.415,.39),vec3(.52,.505,.475),mix(.5,r,nr))*(.86+.28*ns);s=mix(s,vec3(.27,.265,.265),band*.75);s*=mix(1.,.55+.45*jt,n2);s*=mix(1.,.72+.38*texture2D(tAsph,wp.xz*.7).r,n2);c=mix(c,s,pl);gRough=mix(gRough,mix(.62,.72,nc.r),pl);}
float rd=ed(a.r);{vec3 s=vec3(.078,.08,.086)*(.8+.4*ns);s*=mix(1.,.3+.92*texture2D(tAsph,wp.xz*.45).r,nr);c=mix(c,s,rd);gRough=mix(gRough,.86,rd);
 float cb=smoothstep(.34,.4,a.r)*(1.-smoothstep(.52,.58,a.r))*(1.-smoothstep(120.,320.,dist))*(1.-fo)*step(b.a,.25);c=mix(c,vec3(.56,.55,.52),cb*.85);}
float tr=ed(b.r);c=mix(c,mix(vec3(.15,.19,.52),vec3(.055,.09,.27),step(170.,wp.x))*(.85+.3*nc.r),tr);float pt=ed(b.g);c=mix(c,vec3(.07,.22,.045)*(.85+.3*nc.g),pt);c=mix(c,vec3(.18,.2,.24),ed(b.b));gRough=mix(gRough,.9,max(tr,pt));
float ab=texture2D(aot,uv).r;c*=1.-.5*smoothstep(0.,.5,ab);
float sn=snow*smoothstep(.12,.6,ns+.36-rd*.42-pl*.2-fo*.12);c=mix(c,vec3(.80,.84,.9),sn);gRough=mix(gRough,.7,sn);
float pud=wet*smoothstep(.56,.7,na.g*.55+nb.r*.45)*max(rd,pl);c*=mix(1.,.6,wet*(1.-sn));gRough=mix(gRough,mix(.5,.38,max(rd,pl)),wet);gRough=mix(gRough,.04,pud);gN=mix(gN,vec3(0.,1.,0.),pud);
if(DRY==0&&pud>.1){vec2 rq=wp.xz*2.2,ri=floor(rq);float rr=fract(sin(dot(ri,vec2(91.7,17.3)))*8431.);vec2 rf=fract(rq)-.5;float rl=length(rf),ph=fract(time*1.4+rr);gN.xz+=normalize(rf+1e-4)*sin((rl-ph*.5)*50.)*smoothstep(.08,0.,abs(rl-ph*.5))*(1.-ph)*.3*n2;}
vec2 sd=abs(wp.xz-shC.xz);float out_=smoothstep(shR*.7,shR*.95,max(sd.x,sd.y));float fs=texture2D(far,uv).r;c*=mix(1.,mix(.42,1.,fs),out_*(1.-night));
gL=0.;vec3 lp=texture2D(lamp,uv).r*vec3(1.,.72,.42);diffuseColor.rgb=c;`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
        .replace(
          '#include <normal_fragment_maps>',
          'normal=normalize(normal+(viewMatrix*vec4(gN.x,0.,gN.z,0.)).xyz);',
        )
        .replace(
          '#include <emissivemap_fragment>',
          'totalEmissiveRadiance+=lp*night*(c*2.6+.012);if(DRY==1)totalEmissiveRadiance+=c*ambC*1.25;',
        );
    };
  const N = 9,
    M = 8,
    geoms = [];
  for (let j = 0; j < M; j++)
    for (let i = 0; i < N; i++) {
      const x0 = (i * W) / N - OX,
        x1 = ((i + 1) * W) / N - OX,
        z0 = (j * H) / M - OZ,
        z1 = ((j + 1) * H) / M - OZ,
        g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 60, 60);
      g.rotateX(-Math.PI / 2);
      g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      const p = g.attributes.position,
        n = g.attributes.normal,
        v = new THREE.Vector3();
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k),
          z = p.getZ(k);
        p.setY(k, ground(x, z));
        v.set(
          ground(x - 1.5, z) - ground(x + 1.5, z),
          3,
          ground(x, z - 1.5) - ground(x, z + 1.5),
        ).normalize();
        n.setXYZ(k, v.x, v.y, v.z);
      }
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      m.renderOrder = 2;
      scene.add(m);
      list.push(m);
    }
  return {
    warm(r, scene, cam, rt) {
      const o = list[0],
        m = new THREE.Mesh(o.geometry, wetM);
      m.receiveShadow = true;
      const t = r.getRenderTarget();
      r.setRenderTarget(rt);
      r.compileAsync(m, cam, scene).catch(() => {});
      r.setRenderTarget(t);
    },
    wet(v) {
      const k = v ? wetM : mat;
      if (list[0].material != k) for (const m of list) m.material = k;
    },
  };
}
export function makeWater(scene) {
  const c = 256,
    d = new Uint8Array(c * c * 4),
    h = (x, y) => {
      let s = 0;
      for (const [a, b, A, f] of [
        [1, 2, 1, 0.3],
        [3, -1, 0.8, 1.7],
        [-2, 3, 0.7, 4.1],
        [5, 4, 0.4, 0.9],
        [-6, 5, 0.35, 2.2],
        [8, -3, 0.25, 5],
        [4, 9, 0.22, 3.3],
        [-11, 7, 0.14, 1.1],
        [13, 10, 0.1, 2.7],
      ])
        s += A * Math.sin(((a * x + b * y) / c) * Math.PI * 2 + f);
      return s;
    };
  for (let y = 0; y < c; y++)
    for (let x = 0; x < c; x++) {
      const o = (y * c + x) * 4,
        a = (h(x + 1, y) - h(x - 1, y)) * 1.5,
        b = (h(x, y + 1) - h(x, y - 1)) * 1.5,
        l = Math.hypot(a, b, 1);
      d[o] = ((a / l) * 0.5 + 0.5) * 255;
      d[o + 1] = ((b / l) * 0.5 + 0.5) * 255;
      d[o + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      d[o + 3] = 255;
    }
  const nt = new THREE.DataTexture(d, c, c);
  nt.wrapS = nt.wrapT = THREE.RepeatWrapping;
  nt.minFilter = THREE.LinearMipmapLinearFilter;
  nt.magFilter = THREE.LinearFilter;
  nt.generateMipmaps = true;
  nt.needsUpdate = true;
  const g = new THREE.PlaneGeometry(W, H);
  const wt = new Water(g, {
    textureWidth: 768,
    textureHeight: 512,
    waterNormals: nt,
    sunDirection: U.sun.value,
    sunColor: 0xffffff,
    waterColor: 0x16332f,
    distortionScale: 1.6,
    fog: true,
  });
  wt.material.uniforms.size.value = 5;
  wt.material.uniforms.shallow = { value: new THREE.Color(0.09, 0.17, 0.14) };
  wt.material.uniforms.sky = { value: new THREE.Color() };
  wt.material.uniforms.refl = { value: 1 };
  wt.material.uniforms.dim = { value: 1 };
  wt.material.fragmentShader = `uniform sampler2D mirrorSampler,normalSampler;uniform float time;uniform vec3 sunColor,sunDirection,eye,waterColor,shallow,sky;uniform float refl,dim;varying vec4 mirrorCoord;varying vec4 worldPosition;
#include <common>
#include <fog_pars_fragment>
void main(){vec2 w=worldPosition.xz;vec3 ev=eye-worldPosition.xyz;float d=length(ev);vec3 E=ev/d;float near=1.-smoothstep(20.,220.,d);
vec2 n=(texture2D(normalSampler,w*.021+vec2(time*.012,time*.007)).xy-.5)*1.1+(texture2D(normalSampler,w*.057-vec2(time*.015,-time*.011)).xy-.5)*.9+(texture2D(normalSampler,w*.19+vec2(-time*.03,time*.022)).xy-.5)*.55*near;
vec3 N=normalize(vec3(n.x*.1,1.,n.y*.1));float F=.035+.965*pow(1.-max(dot(E,N),0.),4.2);
vec2 uv=mirrorCoord.xy/mirrorCoord.w+n*vec2(.02,.034)*(.3+.7*near);vec3 R=mix(sky,texture2D(mirrorSampler,uv).rgb,refl);
vec3 c=mix(waterColor,shallow,.35+.5*max(dot(E,N),0.))*dim;c=mix(c,R,F);vec3 H=normalize(E+sunDirection);c+=sunColor*pow(max(dot(normalize(vec3(n.x*.3,1.,n.y*.3)),H),0.),420.)*7.;
gl_FragColor=vec4(c,1.);
#include <fog_fragment>
}`;
  wt.rotation.x = -Math.PI / 2;
  wt.position.set(0, -0.95, H / 2 - OZ);
  wt.updateMatrixWorld();
  wt.renderOrder = 3;
  scene.add(wt);
  const f = wt.onBeforeRender;
  wt.on = true;
  let n = 0;
  wt.skip = false;
  wt.onBeforeRender = (r, s, c) => {
    if (!wt.on) return (n = 0);
    if (wt.skip && n) return;
    n = 1;
    wt.pre?.();
    f(r, s, c);
  };
  return wt;
}
const cv = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
export { cv };
function ribbon(k, tex, len, y, wd) {
  const c = curve(k),
    L = c.getLength(),
    n = Math.ceil(L / 6),
    P = c.getSpacedPoints(n),
    p = [],
    u = [],
    ix = [],
    w = (wd || ROADS[k].w) / 2;
  for (let i = 0; i <= n; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[Math.min(n, i + 1)],
      dx = b.x - a.x,
      dz = b.z - a.z,
      l = Math.hypot(dx, dz),
      q = P[i];
    for (const s of [-1, 1]) {
      p.push(q.x - (dz / l) * w * s, y, q.z + (dx / l) * w * s);
      u.push((s + 1) / 2, ((i / n) * L) / len);
    }
    if (i < n) {
      const o = i * 2;
      ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) {
    ix.reverse();
    g.setIndex(ix);
    g.computeVertexNormals();
  }
  tex.wrapT = THREE.RepeatWrapping;
  return new THREE.Mesh(
    g,
    snowy(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.8,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        depthWrite: false,
      }),
    ),
  );
}
export function makeRoads(scene) {
  const asphalt = (g, w, h) => {
    g.fillStyle = '#4b4c50';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < (w * h) / 14; i++) {
      g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},.05)`;
      g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
    }
  };
  const big = (lanes, tram) =>
    cv(512, 512, (g, w, h) => {
      asphalt(g, w, h);
      const m = tram ? 0.13 : 0.05;
      g.fillStyle = '#eee';
      for (const s of [0, 1]) {
        for (let i = 1; i < lanes; i++) {
          const x =
            (s ? 0.5 + m + ((0.5 - m - 0.02) * i) / lanes : 0.02 + ((0.5 - m - 0.02) * i) / lanes) * w;
          g.fillRect(x - 1.5, 0, 3, h * 0.4);
        }
        g.fillRect((s ? 0.98 : 0.02) * w - 1.5, 0, 3, h);
        g.fillRect((s ? 0.5 + m + 0.006 : 0.5 - m - 0.006) * w - 1.5, 0, 3, h);
      }
      g.fillStyle = '#4f7138';
      g.fillRect((0.5 - m) * w, 0, 2 * m * w, h);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(${(60 + Math.random() * 60) | 0},${(100 + Math.random() * 60) | 0},50,.35)`;
        g.fillRect((0.5 - m + Math.random() * 2 * m) * w, Math.random() * h, 3, 3);
      }
      g.fillStyle = '#bdb9ae';
      for (const x of [0.5 - m, 0.5 + m]) g.fillRect(x * w - 3, 0, 6, h);
      if (tram)
        for (const x of [-0.085, -0.05, 0.05, 0.085]) {
          g.fillStyle = '#8d9094';
          g.fillRect((0.5 + x) * w - 2, 0, 4, h);
        }
    });
  for (const [k, l, t] of [
    ['kunlun', 3],
    ['putuo', 3],
    ['changxiang', 3],
    ['taihu', 4, 1],
  ]) {
    const m = ribbon(k, big(l, t), 14, 0.05 + (t ? 0.02 : 0));
    m.receiveShadow = true;
    scene.add(m);
  }
  const red = cv(256, 512, (g, w, h) => {
    asphalt(g, w, h);
    g.fillStyle = '#9c4634';
    g.fillRect(0, 0, w * 0.2, h);
    g.fillStyle = '#ddd';
    g.fillRect(w * 0.2, 0, 3, h);
    g.fillStyle = '#e8c14a';
    g.fillRect(w * 0.6 - 1.5, 0, 3, h * 0.45);
  });
  for (const k of ['ringE', 'ringW']) {
    const m = ribbon(k, red, 8, 0.07);
    m.receiveShadow = true;
    scene.add(m);
  }
  const trk = cv(512, 256, (g, w, h) => {
    g.fillStyle = '#55753a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${(60 + Math.random() * 70) | 0},${(100 + Math.random() * 60) | 0},50,.4)`;
      g.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    }
    const u = w / 11.4;
    g.fillStyle = '#bdb9ae';
    g.fillRect(0, 0, u * 0.3, h);
    g.fillRect(w - u * 0.3, 0, u * 0.3, h);
    for (const c of [-3.6, 3.6])
      for (const e of [-0.72, 0.72]) {
        g.fillStyle = '#8b8880';
        g.fillRect((5.7 + c + e - 0.22) * u, 0, 0.44 * u, h);
        g.fillStyle = '#d2d5d7';
        g.fillRect((5.7 + c + e - 0.045) * u, 0, 0.09 * u, h);
      }
  });
  {
    const m = ribbon('tram5', trk, 6, 0.12);
    m.receiveShadow = true;
    m.renderOrder = 2.4;
    scene.add(m);
  }
  // sports
  const S = 1340 / 700,
    dec = (tex, cx, cy, w, h, a) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.92,
          transparent: true,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
          depthWrite: false,
        }),
      );
      m.rotation.set(-Math.PI / 2, 0, a);
      m.position.set(cx - OX, 0.06, cy - OZ);
      m.receiveShadow = true;
      scene.add(m);
    };
  const track = (c0, c1 = '#8f959c') =>
    cv(1024, ((1024 * 176) / 94) | 0, (g, w, h) => {
      const m = w / 94,
        R = 47 * m;
      const oval = (o, f) => {
        g.beginPath();
        g.arc(w / 2, R, R - o * m, Math.PI, 0);
        g.arc(w / 2, h - R, R - o * m, 0, Math.PI);
        g.closePath();
        f ? g.fill() : g.stroke();
      };
      g.fillStyle = c0;
      oval(0, 1);
      g.strokeStyle = '#f3ece2';
      g.lineWidth = 1.6;
      for (let i = 0; i <= 8; i++) oval(0.4 + i * 1.22);
      g.fillStyle = c1;
      oval(10.6, 1);
      const x0 = w / 2 - 34 * m,
        y0 = h / 2 - 52.5 * m;
      for (let i = 0; i < 15; i++) {
        g.fillStyle = i % 2 ? '#4f8a35' : '#5b9a3d';
        g.fillRect(x0, y0 + i * 7 * m, 68 * m, 7 * m);
      }
      g.strokeStyle = '#fff';
      g.lineWidth = 2.2;
      g.strokeRect(x0, y0, 68 * m, 105 * m);
      g.beginPath();
      g.moveTo(x0, h / 2);
      g.lineTo(x0 + 68 * m, h / 2);
      g.stroke();
      g.beginPath();
      g.arc(w / 2, h / 2, 9.15 * m, 0, 7);
      g.stroke();
      for (const s of [-1, 1]) {
        const y = h / 2 + s * 52.5 * m;
        g.strokeRect(w / 2 - 20.15 * m, s > 0 ? y - 16.5 * m : y, 40.3 * m, 16.5 * m);
        g.strokeRect(w / 2 - 9.16 * m, s > 0 ? y - 5.5 * m : y, 18.3 * m, 5.5 * m);
      }
    });
  dec(track('#8b7cc8', '#a497da'), 271, 506, 94, 176, 0);
  dec(track('#3c4f94'), 1010, 654, 92, 176, 0.49);
  const court = (t, b) =>
    cv(256, 440, (g, w, h) => {
      g.fillStyle = b == 2 ? '#2b66ab' : b ? '#34457f' : t ? '#3b6b4b' : '#9c4a3e';
      g.fillRect(0, 0, w, h);
      g.fillStyle = b == 2 ? '#3f8ad0' : b ? '#4a62a8' : t ? '#33608f' : '#b96a4d';
      g.fillRect(24, 24, w - 48, h - 48);
      g.strokeStyle = '#fff';
      g.lineWidth = 3;
      g.strokeRect(24, 24, w - 48, h - 48);
      g.beginPath();
      g.moveTo(24, h / 2);
      g.lineTo(w - 24, h / 2);
      g.stroke();
      if (t) {
        g.strokeRect(50, 24, w - 100, h - 48);
        g.strokeRect(50, h * 0.28, w - 100, h * 0.44);
      } else {
        g.beginPath();
        g.arc(w / 2, h / 2, 26, 0, 7);
        g.stroke();
        for (const y of [24, h - 24]) {
          g.strokeRect(w / 2 - 34, y < 99 ? y : y - 84, 68, 84);
          g.beginPath();
          g.arc(w / 2, y < 99 ? y + 22 : y - 22, 92, y < 99 ? 0 : Math.PI, y < 99 ? Math.PI : 7);
          g.stroke();
        }
      }
    });
  const bb = court(0, 2),
    tn = court(1, 2);
  for (const x of [215.5, 231]) for (const y of [356, 391]) dec(bb, x, y, 14.6, 30, 0);
  for (const x of [251, 265]) for (const y of [356, 391]) dec(tn, x, y, 12.6, 30, 0);
  for (let i = 0; i < 6; i++) dec(bb, 231 + i * 16.2, 613, 14.6, 28, 0);
  for (let i = 0; i < 3; i++) dec(tn, 449 + i * 12.4, 395, 11.4, 22, 0);
  for (let i = 0; i < 5; i++) dec(tn, 512 + i * 12.4, 606, 11.4, 21, 0);
  const bB = court(0, 1),
    bT = court(1, 1);
  const ca = Math.cos(-0.52),
    sa = Math.sin(-0.52);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++) {
      const u = (i - 1.5) * 16.5,
        v = (j - 0.5) * 31;
      dec(i ? bB : bT, 1073 + u * ca - v * sa, 776 + u * sa + v * ca, 14.6, 28.5, 0.52);
    }
  // plinths and steps
  const st = new THREE.MeshStandardMaterial({ color: 0x9b9890, roughness: 0.8 }),
    add = (x0, y0, z0, x1, y1, z1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), st);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
    };
  const pave = cv(512, 512, (g, w) => {
    g.fillStyle = '#a5a29a';
    g.fillRect(0, 0, w, w);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 4; x++) {
        const l = (150 + Math.random() * 30) | 0;
        g.fillStyle = `rgb(${l},${l - 3},${l - 10})`;
        g.fillRect(((x + (y & 1) * 0.5) % 4) * 128 + 1, y * 64 + 1, 126, 62);
      }
  });
  pave.wrapS = pave.wrapT = THREE.RepeatWrapping;
  for (const s of PLAT) {
    add(s.x0, -2.5, s.z0, s.x1, s.h - 0.02, s.z1);
    const t = pave.clone();
    t.repeat.set((s.x1 - s.x0) / 5, (s.z1 - s.z0) / 5);
    t.needsUpdate = true;
    const q = new THREE.Mesh(
      new THREE.PlaneGeometry(s.x1 - s.x0 + 0.5, s.z1 - s.z0 + 0.5),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }),
    );
    q.rotation.x = -Math.PI / 2;
    q.position.set((s.x0 + s.x1) / 2, s.h + 0.01, (s.z0 + s.z1) / 2);
    q.receiveShadow = true;
    scene.add(q);
  }
  for (const s of STAIR) {
    const n = Math.round(Math.abs(s.h - s.h1) / 0.16),
      d = (s.z1 - s.z0) / n;
    for (let i = 0; i < n; i++)
      add(
        s.x0,
        -0.5,
        s.z0 + i * d,
        s.x1,
        Math.max(s.h, s.h1) - (s.h > s.h1 ? i : n - 1 - i) * 0.16,
        s.z0 + (i + 1) * d,
      );
  }
}
