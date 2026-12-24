// Time of day, sky dome, sun, image-based light, far shadows, water, distant hills of Taihu.
import * as THREE from 'three';
import { U, W, H, OX, OZ, lerp, clamp, sstep, bh, ground } from './core.js';
const C = (h) => new THREE.Color(h);
// hour: zenith, horizon, sun colour, sun power, sky light, fog
const K = [
  [0, '#05070f', '#111a2e', '#8fb0e8', 1.0, 0.42],
  [5, '#0b1430', '#3a3550', '#8aa0d0', 0.8, 0.42],
  [6.2, '#3a5a96', '#f0a070', '#ff9a55', 1.6, 0.5],
  [8, '#3f7cc4', '#cfdce6', '#ffe0b8', 3.4, 0.85],
  [12, '#2f6fc0', '#c4dcec', '#fff3e0', 4.3, 1],
  [15.4, '#3f7cc4', '#d6e0e2', '#ffe6c0', 4.2, 1],
  [16.6, '#4576b8', '#f0d2a8', '#ffc98a', 4, 0.95],
  [17.4, '#44689f', '#f6b880', '#ffa558', 3, 0.75],
  [18.2, '#2c3f7a', '#e8764c', '#ff7a44', 1.5, 0.55],
  [19.4, '#0e1838', '#4a3f62', '#8fa8e0', 0.9, 0.5],
  [24, '#05070f', '#111a2e', '#8fb0e8', 1.0, 0.42],
];
export const S = { hour: 16.2, overcast: 0, zen: C(0), hor: C(0), sun: C(0), pow: 1, amb: 1 };
export function makeSky(scene, renderer) {
  const u = {
    zen: { value: S.zen },
    hor: { value: S.hor },
    sunD: U.sun,
    sunC: { value: S.sun },
    night: U.night,
    time: U.time,
    noise: U.noise,
    oc: { value: 0 },
    moon: { value: new THREE.Vector3(0.3, 0.6, -0.5).normalize() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 d;uniform vec3 zen,hor,sunD,sunC,moon;uniform float night,time,oc;uniform sampler2D noise;
   float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
   void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,zen,1.-pow(1.-y,3.2));float s=max(dot(v,sunD),0.);
    c+=sunC*(pow(s,6.)*.16+pow(s,64.)*.35)*(1.-night)*(1.-oc*.8);
    float cov=0.;if(v.y>.015){vec2 q=v.xz/(v.y+.09)*.055+time*.00035;float n=texture2D(noise,q).r*.6+texture2D(noise,q*2.7+.3).g*.28+texture2D(noise,q*7.1).b*.14;
      cov=smoothstep(mix(.5,.22,oc),mix(.78,.6,oc),n)*smoothstep(.015,.16,v.y);float n2=texture2D(noise,q+sunD.xz*.012).r*.6+texture2D(noise,q*2.7+.3+sunD.xz*.03).g*.28;
      float lit=clamp(.62+(n-n2-.12)*2.6,0.,1.);vec3 cl=mix(mix(zen,hor,.55)*.75,hor*.55+sunC*.62,lit)*(1.-night*.8);cl+=sunC*pow(s,12.)*.5*(1.-cov)*(1.-night);cl=mix(cl,vec3(dot(cl,vec3(.33))),oc*.7);c=mix(c,cl,cov*.88);}
    c+=sunC*smoothstep(.99965,.9998,s)*22.*(1.-cov)*(1.-night);
    if(night>.02&&v.y>0.){vec3 g=floor(v*230.);float r=h(g);c+=step(.9972,r)*(1.-cov)*night*vec3(.8,.88,1.)*(.35+.65*fract(r*913.))*smoothstep(0.,.25,v.y);
      float m=dot(v,moon);c+=vec3(.95,.97,1.)*smoothstep(.99955,.99975,m)*2.*night+vec3(.3,.4,.6)*pow(max(m,0.),300.)*night*.5;}
    if(v.y<0.)c=mix(hor,hor*.55,clamp(-v.y*3.,0.,1.));gl_FragColor=vec4(c,1.);}`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat);
  dome.frustumCulled = false;
  dome.renderOrder = 4;
  scene.add(dome);
  const envS = new THREE.Scene(),
    d2 = new THREE.Mesh(dome.geometry, mat);
  envS.add(d2);
  const pm = new THREE.PMREMGenerator(renderer);
  let rt = null,
    last = 0,
    dirty = true;
  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.bias = -0.00006;
  sun.shadow.normalBias = 0.1;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x556044, 0.5);
  scene.add(hemi);
  scene.fog = new THREE.FogExp2(0xffffff, 0.0004);
  // heightfield sun shadow for everything beyond the real-time shadow map
  const fw = 700,
    fh = Math.round(H / 2),
    hf = new Uint16Array(fw * fh);
  for (let y = 0; y < fh; y++)
    for (let x = 0; x < fw; x++)
      hf[y * fw + x] = THREE.DataUtils.toHalfFloat(
        Math.max(ground(x * 2 - OX, y * 2 - OZ), bh[Math.min(H - 1, y * 2) * W + x * 2]),
      );
  const ht = new THREE.DataTexture(hf, fw, fh, THREE.RedFormat, THREE.HalfFloatType);
  ht.minFilter = ht.magFilter = THREE.LinearFilter;
  ht.needsUpdate = true;
  const srt = new THREE.WebGLRenderTarget(fw, fh),
    sq = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { t: { value: ht }, s: U.sun },
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec3 s;void main(){vec2 r=vec2(${W}.,${H}.);float h=texture2D(t,u).r+.4,m=1.;vec2 d=normalize(s.xz)/r;float k=max(s.y,.03)/length(s.xz);for(int i=1;i<70;i++){float q=float(i)*2.2*(1.+float(i)*.012);float e=textureLod(t,u+d*q,0.).r-(h+k*q);m=min(m,1.-clamp(e*.7,0.,1.));}gl_FragColor=vec4(m);}`,
      }),
    );
  sq.frustumCulled = false;
  const sS = new THREE.Scene();
  sS.add(sq);
  const sC = new THREE.Camera();
  U.farSh.value = srt.texture;
  const a = C(0),
    b = C(0),
    gr = C(0);
  function set(hr, oc) {
    S.hour = hr;
    S.overcast = oc;
    let i = 0;
    while (i < K.length - 2 && K[i + 1][0] <= hr) i++;
    const p = K[i],
      q = K[i + 1],
      t = (hr - p[0]) / (q[0] - p[0]);
    S.zen.copy(a.set(p[1])).lerp(b.set(q[1]), t);
    S.hor.copy(a.set(p[2])).lerp(b.set(q[2]), t);
    S.sun.copy(a.set(p[3])).lerp(b.set(q[3]), t);
    S.pow = lerp(p[4], q[4], t);
    S.amb = lerp(p[5], q[5], t);
    const n = 1 - clamp(sstep(5.2, 6.6, hr) - sstep(17.9, 19.2, hr));
    U.night.value = n;
    const l = S.hor.r * 0.3 + S.hor.g * 0.5 + S.hor.b * 0.2;
    gr.setRGB(l, l, l * 1.05);
    S.hor.lerp(gr, oc * 0.7).multiplyScalar(1 - oc * 0.18);
    S.zen.lerp(gr, oc * 0.8).multiplyScalar(1 - oc * 0.25);
    S.pow *= 1 - oc * 0.8;
    u.oc.value = oc;
    const g = ((hr - 6) / 12) * Math.PI;
    let el = Math.sin(g) * 0.86,
      az = Math.cos(g);
    if (el > 0.02) U.sun.value.set(az * 0.95, Math.max(el, 0.045), 0.5).normalize();
    else U.sun.value.copy(u.moon.value);
    sun.color.copy(S.sun);
    sun.intensity = S.pow;
    U.sunCol.value.copy(S.sun).multiplyScalar(S.pow);
    hemi.color.copy(S.zen).lerp(S.hor, 0.8);
    hemi.groundColor.copy(S.hor).multiplyScalar(0.35);
    hemi.intensity = S.amb * 1.05 + 0.12;
    U.amb.value.copy(S.hor).lerp(S.zen, 0.4).multiplyScalar(0.3);
    scene.fog.color.copy(S.hor).lerp(S.zen, 0.22);
    scene.fog.density = lerp(0.00036, 0.0011, oc);
    scene.environmentIntensity = lerp(0.55, 0.8, n);
    dirty = true;
  }
  function update(now, cam, f, rad) {
    dome.position.copy(cam.position);
    if (dirty && now - last > 0.18) {
      dirty = false;
      last = now;
      const o = pm.fromScene(envS, 0, 0.1, 100);
      if (rt) rt.dispose();
      rt = o;
      scene.environment = o.texture;
      renderer.setRenderTarget(srt);
      renderer.render(sS, sC);
      renderer.setRenderTarget(null);
    }
    const sh = sun.shadow,
      c = sh.camera;
    if (Math.abs(c.right - rad) > rad * 0.08) {
      c.left = c.bottom = -rad;
      c.right = c.top = rad;
      c.near = 10;
      c.far = 1500;
      c.updateProjectionMatrix();
      const k = (Math.max(1, rad / 75) * 2048) / sh.mapSize.x;
      sh.bias = -0.00006 * k;
      sh.normalBias = 0.1 * k;
    }
    const tx = (c.right * 2) / sh.mapSize.x,
      t = f.clone(),
      L = U.sun.value,
      r = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), L).normalize(),
      up = new THREE.Vector3().crossVectors(L, r);
    const x = Math.round(t.dot(r) / tx) * tx,
      y = Math.round(t.dot(up) / tx) * tx,
      z = t.dot(L);
    t.set(0, 0, 0).addScaledVector(r, x).addScaledVector(up, y).addScaledVector(L, z);
    sun.target.position.copy(t);
    sun.position.copy(t).addScaledVector(L, 700);
    U.shC.value.copy(t);
    U.shR.value = c.right;
  }
  return { set, update, sun, mat };
}
export function farLand(scene) {
  // surrounding fields, Taihu lake to the west and the hills on its far shore
  const g = new THREE.Group(),
    mk = (x0, z0, x1, z1) => {
      const m = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1);
      m.rotateX(-Math.PI / 2);
      m.translate((x0 + x1) / 2, -0.04, (z0 + z1) / 2);
      return m;
    };
  const mat = new THREE.MeshStandardMaterial({ roughness: 1 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { gA: U.grassA, gB: U.grassB, noise: U.noise, snow: U.snow });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nwp=position;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 wp;uniform vec3 gA,gB;uniform sampler2D noise;uniform float snow;',
      )
      .replace(
        '#include <map_fragment>',
        `vec2 q=wp.xz*mat2(.96,.28,-.28,.96)/vec2(170.,90.);vec2 id=floor(q);float r=fract(sin(dot(id,vec2(12.9,78.2)))*43758.5);vec2 f=abs(fract(q)-.5);float n=texture2D(noise,wp.xz*.004).r;
     diffuseColor.rgb=mix(gA,gB,n)*mix(.85,1.12,r);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.28,.17),step(.78,r)*.35);diffuseColor.rgb*=mix(.88,1.,smoothstep(.5,.47,max(f.x,f.y)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.85,.88,.92),snow*.8);`,
      );
  };
  const x0 = -OX,
    x1 = W - OX,
    z0 = -OZ,
    z1 = H - OZ,
    F = 5200;
  for (const q of [mk(-1750, z0, x0, z1), mk(x1, z0, F, z1), mk(-1750, -F, F, z0), mk(-1750, z1, F, F)]) {
    const m = new THREE.Mesh(q, mat);
    m.receiveShadow = true;
    m.renderOrder = 2.5;
    g.add(m);
  }
  const lake = new THREE.Mesh(
    mk(-9000, -F - 3000, -1750, F + 3000),
    new THREE.MeshStandardMaterial({ color: 0x5c7d8c, roughness: 0.16, metalness: 0.35 }),
  );
  g.add(lake);
  const hill = (R, h, c, seed) => {
    const n = 160,
      p = [],
      ix = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2,
        q = Math.max(
          0,
          0.45 * Math.sin(a * 7 + seed) +
            0.3 * Math.sin(a * 13 + seed * 2) +
            0.25 * Math.sin(a * 29 + seed) +
            0.25 * Math.sin(a * 53) * 0.4 +
            0.15,
        ),
        west = Math.cos(a) < -0.1 ? 1 : 0.45;
      p.push(Math.cos(a) * R, -20, Math.sin(a) * R, Math.cos(a) * R, q * h * west, Math.sin(a) * R);
      if (i < n) {
        const k = i * 2;
        ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    b.setIndex(ix);
    b.computeVertexNormals();
    return new THREE.Mesh(b, new THREE.MeshLambertMaterial({ color: c, side: 2 }));
  };
  g.add(hill(4700, 330, 0x3d5a50, 1.3), hill(6200, 560, 0x48606a, 4.1));
  scene.add(g);
}
