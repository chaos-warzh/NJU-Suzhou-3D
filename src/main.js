// Game loop, camera, controls, landmarks, HUD, post-processing and sound.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  U,
  W,
  H,
  OX,
  OZ,
  photoTextures,
  loadRasters,
  noiseTex,
  clamp,
  lerp,
  sstep,
  heightAt,
  bAt,
  waterAt,
  clsAt,
  inMap,
  solid,
  deckAt,
  SPOT,
} from './core.js';
import { makeSky, farLand, S } from './sky.js';
import { makeTerrain, makeWater, makeRoads } from './terrain.js';
import { makeBuildings } from './buildings.js';
import { makeTrees, makeGrass, makeLamps, makeWeather, SEASON } from './nature.js';
import { makePeople, makeTraffic } from './people.js';
import { tr, setLang, L, ZT } from './i18n.js';
import { makeMap } from './map.js';
import { makeNav } from './nav.js';
import { loadStudents, loadPlayer, poseStudent } from './student.js';
import { makeQuests, SPAWN, gateAt } from './quests.js';
const $ = (i) => document.getElementById(i),
  go = $('go'),
  fail = (m) => {
    go.textContent = tr(m);
    go.disabled = true;
  };
const step = (t, f) =>
  new Promise((r) => {
    go.textContent = tr(t);
    setTimeout(() => {
      f && f();
      r();
    }, 16);
  });
const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem('njusz') || '{}');
    } catch {
      return {};
    }
  })(),
  save = () => {
    try {
      localStorage.setItem('njusz', JSON.stringify(saved));
    } catch {}
  };
const touch = matchMedia('(pointer:coarse)').matches;
if (touch) document.body.classList.add('touch');
// plan x, plan y, arrival radius, label height, tour angle, distance, names, text
const LM = [
  [
    335,
    1142,
    30,
    14,
    0,
    95,
    '西区南门',
    'South Main Gate',
    'The west zone’s formal entrance on Taihu Avenue. The library stands straight ahead at the end of the axis.',
  ],
  [
    335,
    896,
    30,
    36,
    Math.PI,
    105,
    '图书馆',
    'Library',
    'A white block under a wide dark eave, raised on a colonnade around a roof garden. It doubles as the science and information centre.',
  ],
  [
    452,
    842,
    42,
    10,
    -1.9,
    90,
    '中央草坪',
    'Great Lawn and Lake',
    'The east–west axis runs from the west gate across this lawn, over the water and on to Zhuangli Hill.',
  ],
  [
    577,
    778,
    26,
    44,
    0,
    100,
    '北大楼',
    'North Building',
    'A new reading of the 1920s landmark on the Gulou campus: grey brick, dark hipped roofs and a central tower, raised so it can be seen from the main axes.',
  ],
  [
    577,
    902,
    26,
    28,
    0.6,
    95,
    '大礼堂',
    'Great Hall',
    'It shares a north–south axis with the North Building and sits on its own plinth beside the lake.',
  ],
  [
    372,
    808,
    34,
    32,
    0.5,
    120,
    '公共教学楼',
    'Public Teaching Building',
    '“NJU red” set against the grey brick of Suzhou gardens, with a long curved screen facing the water.',
  ],
  [
    174,
    590,
    34,
    32,
    0.9,
    150,
    '文体中心',
    'Sports and Arts Centre',
    'About 60,000 m² for the arts centre, gymnasium and pool. The outline takes its cue from a sail.',
  ],
  [
    447,
    440,
    34,
    14,
    0.7,
    105,
    '学生生活综合体',
    'Student Life Complex',
    'Residential colleges around water courtyards, with small dark-roofed Suzhou-style halls between the towers.',
  ],
  [
    768,
    352,
    30,
    20,
    1.2,
    95,
    '元和楼',
    'Yuanhe Building',
    'The east zone’s canteen: a white crescent with tall fins, wrapped around a round court near the east gate.',
  ],
  [
    930,
    516,
    34,
    30,
    1.7,
    125,
    '南雍楼',
    'Nanyong Building',
    'The east zone’s main teaching building, stepping along the foot of the hill beside the Jiuqu River.',
  ],
  [
    1200,
    890,
    40,
    38,
    2.3,
    150,
    '科创大厦',
    'Science and Innovation Building',
    'Four courtyard blocks in a grey stone grid with red window reveals, set on a round podium and joined by a long glass spine: the largest cluster in the east zone.',
  ],
  [
    885,
    356,
    17,
    9,
    0.7,
    46,
    '东区东门',
    'East Gate',
    'The ceremonial entrance to the east zone. A granite boulder engraved with the university’s name stands on the middle island, with a guard house on either side and Tianshu Building behind.',
  ],
  [
    929,
    328,
    15,
    9,
    2.4,
    42,
    '南京大学东站',
    'Nanjing University East tram stop',
    'Terminus of tram line T5, open since August 2023: an island platform in the middle of Putuoshan Road with an air-conditioned waiting room. Trams leave from the south side.',
  ],
  [
    342,
    530,
    15,
    9,
    -1.35,
    46,
    '生活水街',
    'Shop Street and Pools',
    'Shops along the west front of the student colleges, McDonald’s among them, look out over a chain of rectangular pools with small pavilions.',
  ],
  [
    546,
    664,
    24,
    12,
    -0.6,
    62,
    '紫园',
    'Purple Garden',
    'A Suzhou garden finished in 2025 on the north side of the North Building: a cloud-wing pavilion on a rockery, the open Zhanlu Hall, a crescent bridge and winding water inside white walls.',
  ],
  [
    548,
    978,
    17,
    14,
    0.6,
    60,
    '镜心湖',
    'Mirror-Heart Lake',
    'A double-eaved pavilion stands on a stone terrace in the lake, near an arched bridge and a white path across the water.',
  ],
  [
    1246,
    1000,
    30,
    80,
    0.4,
    170,
    '苏式园林',
    'Suzhou Gardens',
    'Two small classical gardens between the Science and Innovation Building and the glass tower of the academic exchange centre.',
  ],
].map((a, i) => ({
  i,
  x: a[0] - OX,
  z: a[1] - OZ,
  r: a[2],
  h: a[3],
  a: a[4],
  d: a[5],
  zh: a[6],
  en: a[7],
  t: a[8],
  tz: ZT[i],
}));
const SUM = { x: 172, z: 295 };
setLang(saved.lang ?? (/^zh/i.test(navigator.language || '') ? 'zh' : 'en'));
main().catch((e) => {
  console.error(e);
  fail('This device could not start WebGL 2');
});
async function main() {
  let q = saved.q ?? (touch ? 0 : 1);
  const cap = (u) => new URLSearchParams(location.search).get(u);
  if (cap('q')) q = +cap('q');
  // one invalid pixel would be smeared over the screen by the bloom pass, so every material drops them
  THREE.ShaderChunk.opaque_fragment +=
    '\nif(!(abs(gl_FragColor.r)+abs(gl_FragColor.g)+abs(gl_FragColor.b)<1.e4))gl_FragColor=vec4(.05,.06,.07,1.);';
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance', antialias: false });
  $('c').append(renderer.domElement);
  const cv = renderer.domElement;
  cv.tabIndex = 0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(58, 1, 0.25, 14000);
  cam.layers.enable(1);
  await step('Unrolling the campus plan…');
  await loadRasters();
  noiseTex();
  const photos = photoTextures();
  const sky = makeSky(scene, renderer);
  let lamps, trees, grass, wx, water, ppl, cars, ground_;
  await step('Raising Zhuangli Hill…', () => {
    lamps = makeLamps(scene);
    ground_ = makeTerrain(scene);
    farLand(scene);
  });
  await step('Filling the lakes and rivers…', () => {
    water = makeWater(scene);
    makeRoads(scene);
  });
  await step('Laying brick…', () => makeBuildings(scene));
  await step('Planting the hill…', () => {
    trees = makeTrees(scene);
    grass = makeGrass(scene, 26000, 80000);
    wx = makeWeather(scene);
  });
  await step('Waking the students…', () => {
    ppl = makePeople(scene, 70);
    cars = makeTraffic(scene);
  });
  // birds
  const bird = new THREE.InstancedMesh(
    new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, 0.25, -0.7, 0.12, 0, 0, 0, -0.2, 0, 0, 0.25, 0, 0, -0.2, 0.7, 0.12, 0],
        3,
      ),
    ),
    new THREE.MeshBasicMaterial({ color: 0x26242a, side: 2 }),
    26,
  );
  bird.frustumCulled = false;
  scene.add(bird);
  // post
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }),
    comp = new EffectComposer(renderer, rt);
  comp.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.7, 1.05);
  {
    const f = bloom.setSize.bind(bloom);
    bloom.setSize = (w, h) => f(w / 2, h / 2);
  }
  comp.addPass(bloom);
  {
    const m = bloom.materialHighPassFilter;
    m.fragmentShader = m.fragmentShader.replace(
      /vec4 texel = texture2D\( tDiffuse, vUv \);/,
      'vec4 texel = texture2D( tDiffuse, vUv );texel=vec4(min(max(texel.rgb,vec3(0.)),vec3(60.)),1.);',
    );
    m.needsUpdate = true;
  }
  const grade = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null },
      sp: { value: new THREE.Vector3() },
      ex: { value: 1 },
      ray: { value: 0 },
      time: U.time,
      night: U.night,
      asp: { value: 1 },
      sc: { value: new THREE.Color() },
    },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec3 sp,sc;uniform float ex,ray,time,night,asp;
   vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
   void main(){vec3 c=texture2D(tDiffuse,u).rgb;if(ray>.01){vec2 d=(sp.xy-u)/13.;float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5);vec2 p=u+d*j;float s=0.;for(int i=0;i<13;i++){vec3 k=textureLod(tDiffuse,clamp(p,0.,1.),0.).rgb;float l=dot(k,vec3(.33));s+=smoothstep(.75,2.2,l)*(1.-float(i)/15.);p+=d;}float f=length((sp.xy-u)*vec2(asp,1.));c+=sc*s/13.*ray*.32*smoothstep(1.3,0.,f);}
    c=aces(c*ex);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.97);c=mix(c*vec3(.99,1.,1.015),c*vec3(1.035,1.,.965),smoothstep(.05,.7,l));vec2 v=u-.5;c*=1.-dot(v,v)*.5;c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5)-.5)/170.;gl_FragColor=vec4(c,1.);}`,
  });
  comp.addPass(grade);
  // pr: pixel ratio cap, px: megapixel budget, g: near and far grass tufts, tr: detailed-tree radius
  const Q = [
    { pr: 0.7, px: 0.75, sh: 1024, g: [0, 0], tr: 35, ref: 0, np: 16, s: 0, bl: 0, r: 60 },
    { pr: 1, px: 1.3, sh: 2048, g: [11000, 16000], tr: 50, ref: 0, np: 30, s: 2, bl: 1, r: 75 },
    { pr: 1.35, px: 2.1, sh: 3072, g: [18000, 42000], tr: 70, ref: 1, np: 46, s: 2, bl: 1, r: 90 },
    { pr: 2, px: 3.2, sh: 3072, g: [26000, 80000], tr: 95, ref: 1, np: 60, s: 2, bl: 1, r: 105 },
  ];
  water.pre = () => trees.lite();
  let scale = 1,
    eco = 0,
    tk = 0,
    refl = 0,
    reflOn = 0;
  // The canvas keeps its size while the governor works: resizing it wipes it, which showed as a black flash. Only the internal picture is scaled.
  let cvs = '';
  function size() {
    const w = innerWidth,
      h = innerHeight,
      full = Math.min(devicePixelRatio || 1, Q[q].pr, Math.sqrt((Q[q].px * 1e6) / (w * h))),
      pr = full * scale,
      sm = Q[q].s && (pr > 1.45 || eco) ? 2 : Q[q].s;
    for (const t of [comp.renderTarget1, comp.renderTarget2])
      if (t.samples != sm) {
        t.samples = sm;
        t.dispose();
      }
    const key = [w, h, full].join();
    if (key != cvs) {
      cvs = key;
      renderer.setPixelRatio(full);
      renderer.setSize(w, h, false);
    }
    comp.setPixelRatio(pr);
    comp.setSize(w, h);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    grade.uniforms.asp.value = w / h;
  }
  function quality(n) {
    q = n;
    const s = Q[n];
    sky.sun.shadow.mapSize.set(s.sh, s.sh);
    if (sky.sun.shadow.map) {
      sky.sun.shadow.map.dispose();
      sky.sun.shadow.map = null;
    }
    grass.set(...s.g, n > 2 ? 58 : n > 1 ? 46 : 32);
    bloom.enabled = !!s.bl;
    size();
    press('qu', n);
  }
  addEventListener('resize', size);
  // the renderer has already listed what the main view needs when it reaches the shadow pass, so from here on
  // shadows and the lake mirror are drawn with the light tree models
  if (!cap('old')) {
    const f = sky.sun.shadow.updateMatrices.bind(sky.sun.shadow);
    sky.sun.shadow.updateMatrices = (...a) => {
      trees.lite();
      f(...a);
    };
  }
  // the mirror is only rendered while some water is really in view
  const wc = [];
  for (let x = -OX + 10; x < W - OX; x += 20)
    for (let z = -OZ + 10; z < H - OZ; z += 20) if (waterAt(x, z) > 0.45) wc.push([x, z]);
  let wi = 0,
    wl = -9,
    wh = null;
  const fr = new THREE.Frustum(),
    fm = new THREE.Matrix4(),
    sp = new THREE.Sphere(new THREE.Vector3(), 14);
  const sees = ([x, z]) => {
    const p = cam.position,
      d = Math.hypot(x - p.x, z - p.z);
    if (d > 600) return false;
    sp.center.set(x, -1, z);
    if (!fr.intersectsSphere(sp)) return false;
    for (let k = 1; k < 14; k++) {
      const t = k / 14,
        X = p.x + (x - p.x) * t,
        Z = p.z + (z - p.z) * t,
        y = p.y + (-1 - p.y) * t;
      if (Math.max(bAt(X, Z), heightAt(X, Z)) > y + 1.6) return false;
    }
    return true;
  };
  function reflect(dt) {
    if (!Q[q].ref || eco) reflOn = 0;
    else {
      fr.setFromProjectionMatrix(fm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      if (wh && sees(wh)) wl = T;
      else {
        wh = null;
        for (let i = 0; i < 160 && wc.length; i++) {
          const c = wc[(wi = (wi + 1) % wc.length)];
          if (sees(c)) {
            wh = c;
            wl = T;
            break;
          }
        }
      }
      reflOn = T - wl < 0.8 ? 1 : 0;
    }
    refl = clamp(refl + (reflOn ? 1 : -1) * dt * 4);
    water.on = refl > 0;
    water.material.uniforms.refl.value = refl;
  }
  const st = {
    hour: +(cap('t') ?? saved.hour ?? 14.6),
    season: cap('s') ?? saved.pickS ?? 'winter',
    w: cap('w') ?? 'clear',
    oc: 0,
  };
  const opts = (id, l, f) => {
    $(id).innerHTML = l.map(([k, n]) => `<button data-k="${k}" data-i="${n}">${tr(n)}</button>`).join('');
    $(id).onclick = (e) => {
      const k = e.target.dataset.k;
      if (k !== undefined) f(k);
    };
  };
  function press(id, k) {
    for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.k == k);
  }
  opts(
    'se',
    [
      ['spring', 'Spring'],
      ['summer', 'Summer'],
      ['autumn', 'Autumn'],
      ['winter', 'Winter'],
    ],
    (k) => {
      season(k);
      saved.pickS = k;
      save();
    },
  );
  opts(
    'we',
    [
      ['clear', 'Clear'],
      ['cloud', 'Cloudy'],
      ['rain', 'Rain / snow'],
    ],
    (k) => weather(k),
  );
  opts(
    'qu',
    [
      [0, 'Low'],
      [1, 'Med'],
      [2, 'High'],
      [3, 'Ultra'],
    ],
    (k) => {
      auto = false;
      scale = 1;
      eco = 0;
      gov = { n: 0, up: 0, cap: 1, stuck: 0, hold: 0, was: 0, off: 0 };
      saved.q = +k;
      save();
      quality(+k);
    },
  );
  const tod = $('tod');
  tod.value = st.hour;
  const time = (h) => {
    st.hour = h;
    sky.set(h, st.oc);
    const m = Math.round(h * 60) % 1440;
    $('tt').textContent = `${String((m / 60) | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  };
  tod.oninput = () => {
    time(+tod.value);
    saved.hour = st.hour;
    save();
  };
  function parts() {
    const s = SEASON[st.season],
      r = st.w == 'rain';
    if (r && st.season == 'winter') wx.set(2, 5200, '#ffffff');
    else if (r) wx.set(1, 4600, '#c8d4e0');
    else if (s.drop) wx.set(0, 320, s.drop);
    else wx.set(0, 0, '#fff');
  }
  function season(k) {
    st.season = k;
    const s = SEASON[k];
    trees.season(s);
    U.grassA.value.set(s.ga);
    U.grassB.value.set(s.gb);
    grass.fl.value = k == 'spring' ? 1 : 0;
    press('se', k);
    parts();
  }
  function weather(k) {
    st.w = k;
    press('we', k);
    parts();
  }
  season(st.season);
  weather(st.w);
  if (st.w != 'clear') st.oc = st.w == 'rain' ? 0.95 : 0.6;
  U.snow.value = SEASON[st.season].snow * 0.75;
  time(st.hour);
  quality(q);
  // player and camera
  const me = ppl.P[0],
    yaw0 = Math.atan2(Math.cos(SPOT.gate.an), Math.sin(SPOT.gate.an));
  Object.assign(me, { x: SPAWN[0], z: SPAWN[1], vy: 0, air: 0 });
  me.y = heightAt(me.x, me.z);
  me.h = yaw0 + Math.PI;
  ppl.off = true;
  let mode = 'title',
    yaw = yaw0,
    pit = 0.16,
    dist = 5.2,
    dT = 5.2,
    auto = saved.q === undefined && !cap('q'),
    tourT = 0;
  const fly = new THREE.Vector3(),
    fv = new THREE.Vector3(),
    cp = new THREE.Vector3(),
    look = new THREE.Vector3(),
    key = {},
    joy = { x: 0, y: 0 },
    done = new Set(saved.done || []);
  let target = 0;
  const modes = (m) => {
    if (m == mode) return;
    if (m == 'fly' && mode != 'fly') {
      fly.copy(cam.position);
      if (fly.y < me.y + 9) fly.y += 9;
      fv.set(0, 0, 0);
      const d = new THREE.Vector3();
      cam.getWorldDirection(d);
      yaw = Math.atan2(-d.x, -d.z);
      pit = clamp(-Math.asin(d.y), -1.4, 1.4);
      cy = yaw;
      cp_ = pit;
    }
    if ((m == 'walk' || m == 'bike') && (mode == 'fly' || mode == 'tour')) {
      let x = clamp(cam.position.x, -OX + 20, W - OX - 20),
        z = clamp(cam.position.z, -OZ + 20, H - OZ - 20);
      let f = 0;
      for (let r = 0; r < 90 && !f; r += 3)
        for (let a = 0; a < 12; a++) {
          const X = x + Math.cos(a * 0.52) * r,
            Z = z + Math.sin(a * 0.52) * r;
          if (free(X, Z)) {
            me.x = X;
            me.z = Z;
            me.y = heightAt(X, Z);
            f = 1;
            break;
          }
        }
    }
    mode = m;
    me.bike = m == 'bike' ? 1 : 0;
    ppl.bike.visible = !!me.bike;
    tourT = 0;
    if (m == 'walk' || m == 'bike') {
      pit = clamp(pit, -0.6, 1.4);
      snap = 1;
    }
    for (const b of document.querySelectorAll('[data-m]')) b.setAttribute('aria-pressed', b.dataset.m == m);
    if (m == 'walk') dT = 5.2;
    if (m == 'bike') dT = 6.6;
    $('ud').style.visibility = m == 'fly' ? 'visible' : 'hidden';
  };
  function free(x, z) {
    const dk = deckAt(x, z);
    if (!inMap(x, z, 3) || (dk === null && (waterAt(x, z) > 0.35 || solid(x, z))) || trunk(x, z, 0.42))
      return false;
    if (dk !== null) return true;
    for (const [a, b] of [
      [0.38, 0],
      [-0.38, 0],
      [0, 0.38],
      [0, -0.38],
    ]) {
      const h = bAt(x + a, z + b);
      if (h > 0 && h > heightAt(x, z) + 1.5 && !open_(x + a, z + b)) return false;
    }
    return true;
  }
  const open_ = () => false,
    trunks = new Map();
  for (const t of trees.list) {
    const k = Math.floor(t[0] / 6) * 4096 + Math.floor(t[1] / 6);
    trunks.has(k) ? trunks.get(k).push(t) : trunks.set(k, [t]);
  }
  const trunk = (x, z, r) => {
    const a = Math.floor(x / 6),
      b = Math.floor(z / 6);
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++)
        for (const t of trunks.get((a + i) * 4096 + b + j) || [])
          if (Math.abs(t[0] - x) < r && Math.abs(t[1] - z) < r && Math.hypot(t[0] - x, t[1] - z) < r)
            return true;
    return false;
  };
  document.querySelectorAll('[data-m]').forEach(
    (b) =>
      (b.onclick = () => {
        modes(b.dataset.m);
        cv.focus();
      }),
  );
  const nearest = () => {
    let b = -1,
      d = 1e9;
    for (const l of LM)
      if (!done.has(l.i)) {
        const k = Math.hypot(l.x - me.x, l.z - me.z);
        if (k < d) {
          d = k;
          b = l.i;
        }
      }
    return b;
  };
  $('nx').onclick = next;
  function next() {
    let i = target;
    do i = (i + 1) % LM.length;
    while (done.has(i) && done.size < LM.length && i != target);
    target = i;
    const l = LM[i];
    const a = l.a,
      X = l.x + Math.sin(a) * (l.r - 4) * 1.5,
      Z = l.z + Math.cos(a) * (l.r - 4) * 1.5;
    if (mode == 'fly' || mode == 'tour') modes('walk');
    let f = 0;
    for (let r = 0; r < 60 && !f; r += 2)
      for (let k = 0; k < 12; k++) {
        const x = X + Math.cos(k * 0.52) * r,
          z = Z + Math.sin(k * 0.52) * r;
        if (free(x, z)) {
          me.x = x;
          me.z = z;
          me.y = heightAt(x, z);
          yaw = Math.atan2(x - l.x, z - l.z);
          me.h = yaw + Math.PI;
          f = 1;
          break;
        }
      }
    snap = 1;
  }
  $('st').onclick = () => {
    const s = $('set');
    s.hidden = !s.hidden;
    $('st').setAttribute('aria-pressed', !s.hidden);
    document.body.classList.toggle('set', !s.hidden);
  };
  const KM = {
    KeyW: 'f',
    ArrowUp: 'f',
    KeyS: 'b',
    ArrowDown: 'b',
    KeyA: 'l',
    ArrowLeft: 'l',
    KeyD: 'r',
    ArrowRight: 'r',
    ShiftLeft: 's',
    ShiftRight: 's',
    Space: 'u',
    KeyC: 'd',
    ControlLeft: 'd',
  };
  // Browser shortcuts are not game keys. Ctrl is also "down" for the drone, so there it may be held with the movement keys.
  // macOS sends no keyup for a key released while Cmd is held, so pressing Cmd lets go of every key.
  const letGo = () => {
      for (const k in key) key[k] = 0;
    },
    shortcut = (e) => e.metaKey || e.altKey || (e.ctrlKey && !(mode == 'fly' && KM[e.code]));
  addEventListener('keydown', (e) => {
    if (e.key == 'Meta') letGo();
    if (shortcut(e)) return;
    if (e.target.tagName == 'INPUT' && e.code.startsWith('Arrow')) return;
    if (mode == 'title') {
      if (e.code == 'Enter' && !go.disabled && e.target == document.body) go.click();
      return;
    }
    if (shoot) {
      if (e.code == 'Escape' || e.code == 'KeyP') {
        e.preventDefault();
        photo(false);
        return;
      }
      if (e.code == 'Enter' && e.target.tagName != 'BUTTON') {
        snapPhoto();
        return;
      }
      if (mode != 'fly' || !KM[e.code]) return;
    }
    if (quests.talking) {
      if (['KeyG', 'Space', 'Enter'].includes(e.code) && !e.repeat) {
        e.preventDefault();
        quests.act();
      }
      return;
    }
    if (e.code == 'KeyM' || map.isOpen) {
      if (!e.repeat && (e.code == 'KeyM' || e.code == 'Escape')) {
        e.preventDefault();
        map.toggle();
      }
      return;
    }
    if (e.code == 'KeyG' && !e.repeat) {
      quests.prompt ? quests.act() : map.act();
      return;
    }
    if (e.code == 'KeyJ' && !e.repeat && !$('qst').hidden) {
      $('qst').click();
      return;
    }
    const k = KM[e.code];
    if (k) {
      if (e.target.tagName == 'BUTTON' && e.code == 'Space') return;
      key[k] = 1;
      e.preventDefault();
    }
    if (e.repeat) return;
    if (e.code == 'KeyE') modes(mode == 'bike' ? 'walk' : 'bike');
    if (e.code == 'KeyF') modes(mode == 'fly' ? 'walk' : 'fly');
    if (e.code == 'KeyN') next();
    if (e.code == 'KeyT') modes(mode == 'tour' ? 'walk' : 'tour');
    if (e.code == 'KeyO') $('st').click();
    if (e.code == 'KeyP') photo(true);
  });
  addEventListener('keyup', (e) => {
    const k = KM[e.code];
    if (k) key[k] = 0;
  });
  addEventListener('blur', letGo);
  // Hold a mouse button (or a finger) and drag to turn the view. Moving the cursor alone never changes it.
  let drag = null,
    sens = saved.sens ?? 1,
    inv = saved.inv ? -1 : 1,
    lastTurn = -9,
    vx = 0,
    vy = 0;
  const play = () => mode != 'title' && mode != 'tour';
  const turn = (x, y, k) => {
    yaw -= x * k * sens;
    pit = clamp(pit + y * k * sens * inv, mode == 'fly' ? -1.45 : -0.6, 1.4);
    lastTurn = T;
  };
  cv.style.cursor = 'grab';
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('pointerdown', (e) => {
    cv.focus();
    if (mode == 'title') return;
    if (mode == 'tour') modes('walk');
    if (drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    vx = vy = 0;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {}
    cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag || drag.id != e.pointerId || !play()) return;
    const k = e.pointerType == 'mouse' ? 0.0052 : 0.0065,
      dx = e.clientX - drag.x,
      dy = e.clientY - drag.y,
      n = performance.now(),
      d = Math.max(4, n - drag.t);
    turn(dx, dy, k);
    vx = lerp(vx, ((dx * k) / d) * 1000, 0.5);
    vy = lerp(vy, ((dy * k) / d) * 1000, 0.5);
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.t = n;
  });
  const drop = (e) => {
    if (!drag || drag.id != e.pointerId) return;
    if (performance.now() - drag.t > 70) vx = vy = 0;
    drag = null;
    cv.style.cursor = 'grab';
  };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, drop);
  cv.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const d = clamp(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160);
      dT = clamp(dT * Math.exp(d * 0.0013), 1.8, 20);
    },
    { passive: false },
  );
  $('sens').value = sens;
  $('sens').oninput = (e) => {
    sens = saved.sens = +e.target.value;
    save();
  };
  $('inv').onclick = () => {
    inv *= -1;
    saved.inv = inv < 0 ? 1 : 0;
    save();
    $('inv').setAttribute('aria-pressed', inv < 0);
  };
  $('inv').setAttribute('aria-pressed', inv < 0);
  const jo = $('joy'),
    kn = jo.firstElementChild;
  jo.onpointerdown = jo.onpointermove = (e) => {
    if (e.type == 'pointerdown') jo.setPointerCapture(e.pointerId);
    else if (!jo.hasPointerCapture(e.pointerId)) return;
    const b = jo.getBoundingClientRect();
    let x = (e.clientX - b.left - 62) / 46,
      y = (e.clientY - b.top - 62) / 46;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    joy.x = x;
    joy.y = y;
    kn.style.transform = `translate(${x * 38}px,${y * 38}px)`;
  };
  jo.onpointerup = jo.onpointercancel = () => {
    joy.x = joy.y = 0;
    kn.style.transform = '';
  };
  for (const [i, k] of [
    ['up', 'u'],
    ['dn', 'd'],
  ]) {
    $(i).onpointerdown = () => (key[k] = 1);
    $(i).onpointerup = $(i).onpointerleave = () => (key[k] = 0);
  }
  // sound: synthesised wind, water, rain, birds and steps
  let au = null;
  $('snd').onclick = () => {
    if (!au) {
      const c = new (window.AudioContext || webkitAudioContext)(),
        b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate),
        d = b.getChannelData(0);
      let l = 0;
      for (let i = 0; i < d.length; i++) {
        l = l * 0.97 + (Math.random() * 2 - 1) * 0.03;
        d[i] = l * 9;
      }
      const mk = (f, t) => {
        const s = c.createBufferSource();
        s.buffer = b;
        s.loop = true;
        const q = c.createBiquadFilter();
        q.type = t;
        q.frequency.value = f;
        const g = c.createGain();
        g.gain.value = 0;
        s.connect(q).connect(g).connect(M);
        s.start(0, Math.random() * 2);
        return g;
      };
      const M = c.createGain();
      M.gain.value = 0.5;
      M.connect(c.destination);
      au = {
        c,
        M,
        on: 0,
        wind: mk(420, 'lowpass'),
        rain: mk(2600, 'highpass'),
        wat: mk(900, 'bandpass'),
        chirp() {
          const o = c.createOscillator(),
            g = c.createGain(),
            t = c.currentTime,
            f = 2400 + Math.random() * 2200;
          o.frequency.setValueAtTime(f, t);
          const n = (2 + Math.random() * 4) | 0;
          g.gain.setValueAtTime(0, t);
          for (let i = 0; i < n; i++) {
            const a = t + i * 0.12;
            g.gain.linearRampToValueAtTime(0.035, a + 0.02);
            o.frequency.linearRampToValueAtTime(f * (1.25 - Math.random() * 0.4), a + 0.06);
            g.gain.linearRampToValueAtTime(0, a + 0.09);
          }
          o.connect(g).connect(M);
          o.start(t);
          o.stop(t + n * 0.12 + 0.1);
        },
        step(h) {
          const s = c.createBufferSource();
          s.buffer = b;
          const q = c.createBiquadFilter();
          q.type = 'bandpass';
          q.frequency.value = h ? 1500 : 700;
          const g = c.createGain(),
            t = c.currentTime;
          g.gain.setValueAtTime(h ? 0.28 : 0.5, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
          s.connect(q).connect(g).connect(M);
          s.start(t, Math.random() * 2, 0.12);
        },
        bell() {
          [660, 990, 1320].forEach((f, i) => {
            const o = c.createOscillator(),
              g = c.createGain(),
              t = c.currentTime + i * 0.1;
            o.frequency.value = f;
            g.gain.setValueAtTime(0.12, t);
            g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
            o.connect(g).connect(M);
            o.start(t);
            o.stop(t + 1.3);
          });
        },
      };
    }
    au.on ^= 1;
    au.on ? au.c.resume() : au.c.suspend();
    $('snd').setAttribute('aria-pressed', !!au.on);
  };
  // landmarks and minimap
  $('marks').innerHTML = LM.map(
    (l) => `<div class="mk"><b></b><span class="s"></span><br><span class="d"></span></div>`,
  ).join('');
  const mk = [...$('marks').children];
  mk.forEach((m, i) => {
    m.ds = m.querySelector('.d');
    m.classList.toggle('ok', done.has(i));
  });
  const mm = document.createElement('canvas');
  mm.width = W;
  mm.height = H;
  {
    const g = mm.getContext('2d'),
      d = g.createImageData(W, H),
      P = [
        [146, 150, 126],
        [92, 88, 98],
        [214, 208, 196],
        [140, 158, 96],
        [122, 150, 84],
        [70, 104, 62],
        [110, 140, 80],
        [92, 150, 176],
        [128, 122, 200],
        [96, 150, 70],
        [160, 160, 166],
      ];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const c = P[clsAt(x + 0.5 - OX, y + 0.5 - OZ)] || P[0],
          o = (y * W + x) * 4,
          b = bAt(x + 0.5 - OX, y + 0.5 - OZ);
        d.data.set(b ? [74, 42, 104, 255] : [...c, 255], o);
      }
    g.putImageData(d, 0, 0);
  }
  const mc = $('map').getContext('2d');
  function minimap() {
    const g = mc,
      px = mode == 'fly' ? fly.x : mode == 'tour' || mode == 'title' ? cam.position.x : me.x,
      pz = mode == 'fly' ? fly.z : mode == 'tour' || mode == 'title' ? cam.position.z : me.z,
      z = mode == 'fly' ? 0.62 : 1.05;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save();
    g.beginPath();
    g.arc(190, 190, 190, 0, 7);
    g.clip();
    g.fillStyle = '#92967e';
    g.fillRect(0, 0, 380, 380);
    g.translate(190, 190);
    g.rotate(yaw);
    g.scale(z, z);
    g.drawImage(mm, -px - OX, -pz - OZ);
    for (const l of LM) {
      let x = l.x - px,
        y = l.z - pz,
        r = Math.hypot(x, y),
        R = 170 / z;
      const t = l.i == target && !quests.active;
      if (r > R) {
        if (!t) continue;
        x *= R / r;
        y *= R / r;
      }
      g.save();
      g.translate(x, y);
      g.rotate(-yaw + Math.PI / 4);
      const s = (t ? 15 : 10) / z;
      g.fillStyle = '#f6f1e8';
      g.fillRect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4);
      g.fillStyle = done.has(l.i) ? '#5b2a86' : '#e2553b';
      g.fillRect(-s * 0.5, -s * 0.5, s, s);
      g.restore();
    }
    if (route && route.length > 1) {
      for (const [c, q] of [
        ['#2a1440', 11],
        ['#ffc23d', 6.5],
      ]) {
        g.strokeStyle = c;
        g.lineWidth = q / z;
        g.lineJoin = g.lineCap = 'round';
        g.beginPath();
        route.forEach((p, i) => (i ? g.lineTo(p[0] - px, p[1] - pz) : g.moveTo(p[0] - px, p[1] - pz)));
        g.stroke();
      }
    }
    for (const w of map.WP) {
      const x = w.x - px,
        y = w.z - pz;
      if (Math.hypot(x, y) > 176 / z) continue;
      g.beginPath();
      g.arc(x, y, 9 / z, 0, 7);
      g.fillStyle = w.on ? '#ffb52e' : '#8d8f96';
      g.fill();
      g.lineWidth = 3 / z;
      g.strokeStyle = '#2a1440';
      g.stroke();
    }
    g.restore();
    g.fillStyle = '#f6f1e8';
    g.strokeStyle = '#2a1440';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(190, 172);
    g.lineTo(203, 206);
    g.lineTo(190, 198);
    g.lineTo(177, 206);
    g.closePath();
    g.stroke();
    g.fill();
    g.save();
    g.translate(190, 190);
    g.rotate(yaw);
    g.translate(0, -172);
    g.rotate(-yaw);
    g.font = '600 26px Barlow,sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeText('N', 0, 0);
    g.fillText('N', 0, 0);
    g.restore();
  }
  let cardT = 0;
  const card = (l) => {
    const z = L == 'zh';
    $('c1').textContent = z ? l.zh : l.en;
    $('c2').textContent = z ? l.en : l.zh;
    $('c3').textContent = z && !l.raw ? l.tz : l.t;
    $('card').classList.add('on');
    cardT = 11;
  };
  let summit = saved.sum;
  // first visit: title, then character, then language, then the East Gate
  let stage = 0,
    pick = saved.who || 'male',
    bodies = {},
    titleK = 0;
  const heroP = {},
    body_ = (k) =>
      (heroP[k] ??= loadPlayer(scene, k)
        .then((s) => {
          bodies[k] = s;
          s.visible = false;
          return s;
        })
        .catch((e) => {
          delete heroP[k];
          throw e;
        }));
  const both = () => Promise.all([body_('male'), body_('female')]),
    actor = [
      { x: 0, z: 0, y: 0, h: 0, v: 0, ph: 0, spin: 0 },
      { x: 0, z: 0, y: 0, h: 0, v: 0, ph: 0, spin: 0 },
    ];
  function start() {
    if (mode != 'title') return;
    saved.on = 1;
    save();
    for (const k in bodies) bodies[k].visible = false;
    ppl.off = false;
    who(pick);
    if (st.hour != hour0) time(hour0);
    $('title').style.opacity = 0;
    $('title').style.pointerEvents = 'none';
    $('ch').hidden = $('lg').hidden = true;
    setTimeout(() => ($('title').hidden = true), 800);
    $('hud').classList.add('on');
    mode = 'x';
    modes('walk');
    yaw = cy = yaw0;
    pit = cp_ = 0.1;
    snap = 1;
    target = Math.max(0, nearest());
    quests.start();
    cv.focus();
  }
  const hour0 = st.hour;
  function choose(k) {
    pick = k;
    for (const b of document.querySelectorAll('[data-w]')) b.setAttribute('aria-pressed', b.dataset.w == k);
    const a = actor[k == 'male' ? 0 : 1];
    a.t0 = T;
    a.spin = 0;
  }
  async function flow(n) {
    if (n == 1) {
      go.disabled = true;
      go.textContent = tr('Waking the students…');
      try {
        await both();
      } catch {
        go.disabled = false;
        go.textContent = tr('Enter campus');
        return;
      }
      go.disabled = false;
      go.textContent = tr('Enter campus');
      time(cap('t') ? st.hour : 9.3);
      $('title').style.opacity = 0;
      $('title').style.pointerEvents = 'none';
      $('title').inert = true;
      choose(pick);
    }
    stage = n;
    $('ch').hidden = n != 1;
    $('lg').hidden = n != 2;
    (n == 1 ? document.querySelector(`[data-w=${pick}]`) : document.querySelector(`#lg [data-l=${L}]`)).focus(
      { preventScroll: true },
    );
  }
  go.onclick = () => (saved.on ? start() : flow(1));
  $('chg').onclick = () => flow(1);
  $('cok').onclick = () => flow(2);
  $('lok').onclick = () => start();
  $('lbk').onclick = () => flow(1);
  document.querySelectorAll('[data-w]').forEach((b) => {
    let x = null,
      mv = 0;
    b.onclick = () => {
      if (mv < 6) choose(b.dataset.w);
    };
    b.onpointerdown = (e) => {
      x = e.clientX;
      mv = 0;
      b.setPointerCapture(e.pointerId);
    };
    b.onpointermove = (e) => {
      if (x === null) return;
      const d = e.clientX - x;
      mv += Math.abs(d);
      x = e.clientX;
      actor[b.dataset.w == 'male' ? 0 : 1].spin += d * 0.011;
    };
    b.onpointerup = b.onpointercancel = () => (x = null);
  });
  // wide shot of the gate, moving in on the two students when a character is being chosen
  const A0 = new THREE.Vector3(),
    A1 = new THREE.Vector3(),
    B0 = new THREE.Vector3(),
    B1 = new THREE.Vector3();
  function titleCam(dt) {
    titleK = lerp(titleK, stage ? 1 : 0, 1 - Math.exp(-dt * 3));
    const k = titleK * titleK * (3 - 2 * titleK),
      tall = cam.aspect < 0.8,
      f = 30,
      hw = tall ? 1.45 : 2.1,
      hh = tall ? 1.8 : 1.5,
      d = Math.max(hw / (Math.tan(f * 0.00873) * cam.aspect), hh / Math.tan(f * 0.00873)),
      s = Math.sin(T * 0.12);
    const p = (a, c, y, o) => {
        const q = gateAt(a, c);
        return o.set(q[0], y, q[1]);
      },
      lift = tall ? 0.05 : 0;
    p(33 + s, -3 + s * 1.4, 3.6, A0);
    p(11 + d, 0, 1.25, A1);
    p(0, 0, 5.4, B0);
    p(11, 0, 0.74 - lift, B1);
    cam.position.copy(A0).lerp(A1, k);
    cam.lookAt(V.copy(B0).lerp(B1, k));
    for (const [i, w] of [
      [0, 'male'],
      [1, 'female'],
    ]) {
      const b = bodies[w],
        a = actor[i];
      if (!b) continue;
      b.visible = titleK > 0.02;
      const c = (i ? -1 : 1) * (tall ? 0.62 : 0.95),
        [x, z] = gateAt(11, c);
      a.step = lerp(a.step || 0, pick == w ? 1 : 0, 1 - Math.exp(-dt * 5));
      const q = gateAt(11 + a.step * 0.45, c);
      a.x = q[0];
      a.z = q[1];
      a.y = heightAt(x, z) + 0.0;
      a.h = yaw0 + a.spin;
      a.pose = pick == w ? (T - (a.t0 ?? T) < 2.6 ? 'wave' : 'hips') : '';
      poseStudent(b, a, i + 1);
    }
    return 30 + (1 - k) * 16;
  }
  // ---- photo mode
  let shoot = false,
    zoom = 1,
    shotURL = null,
    shotBlob = null,
    dl = null;
  const poses = [
    ['', 'Stand'],
    ['wave', 'Wave'],
    ['cheer', 'Cheer'],
    ['hips', 'Hands on hips'],
    ['think', 'Think'],
  ];
  if (self.claude?.use)
    self.claude
      .use('downloads')
      .then((d) => (dl = d))
      .catch(() => {});
  else
    dl = {
      save: async (o) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(o.data);
        a.download = o.filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 9e3);
      },
    };
  opts('po', poses, (k) => {
    me.pose = k;
    press('po', k);
  });
  press('po', '');
  function photo(on) {
    if (mode == 'title' || quests.talking || on == shoot) return;
    if (on && mode == 'tour') modes('walk');
    shoot = on;
    hush();
    document.body.classList.toggle('photo', on);
    $('ph').hidden = !on;
    zoom = 1;
    $('zm2').value = 1;
    if (on) {
      $('set').hidden || $('st').click();
      nv.trail(null);
      nv.vis(false);
      $('po').hidden = $('fc').hidden = mode == 'fly' || mode == 'bike';
      $('shut').focus({ preventScroll: true });
    } else {
      me.pose = '';
      press('po', '');
      $('shot').hidden = true;
      nv.vis(true);
      cv.focus();
    }
  }
  function snapPhoto() {
    const w = innerWidth,
      k = Math.min(2, 2560 / w, Math.max(1, devicePixelRatio || 1) * 1.5);
    try {
      comp.setPixelRatio(k);
      renderer.setPixelRatio(k);
      renderer.setSize(w, innerHeight, false);
      comp.setSize(w, innerHeight);
      renderer.shadowMap.needsUpdate = true;
      comp.render();
      const c = document.createElement('canvas');
      c.width = cv.width;
      c.height = cv.height;
      c.getContext('2d').drawImage(cv, 0, 0);
      cvs = '';
      size();
      comp.render();
      $('fl').classList.remove('go');
      void $('fl').offsetWidth;
      $('fl').classList.add('go');
      au?.on && au.step(1);
      c.toBlob(
        (b) => {
          if (!b || !shoot) return;
          shotBlob = b;
          if (shotURL) URL.revokeObjectURL(shotURL);
          shotURL = URL.createObjectURL(b);
          $('si').src = shotURL;
          $('shot').hidden = false;
          $('sv').hidden = !dl;
          $('sm').textContent = tr(dl ? 'Photo taken.' : 'Right-click or long-press the photo to save it.');
        },
        'image/jpeg',
        0.93,
      );
    } catch {
      cvs = '';
      size();
    }
  }
  $('pho').onclick = () => photo(true);
  $('px').onclick = () => photo(false);
  $('shut').onclick = snapPhoto;
  $('sx').onclick = () => {
    $('shot').hidden = true;
  };
  $('zm2').oninput = (e) => (zoom = +e.target.value);
  $('fc').onclick = () => {
    me.h = yaw;
    lastTurn = T;
  };
  $('sv').onclick = async () => {
    try {
      await dl.save({ filename: `campus-${Date.now()}.jpg`, data: shotBlob });
      $('sm').textContent = tr('Photo saved.');
    } catch {
      $('sm').textContent = tr('Not saved. Right-click or long-press the photo to save it.');
    }
  };
  $('rq').onclick = () => {
    quests.reset();
    $('st').click();
    cv.focus();
  };
  // language: buttons on the title screen and in the settings
  const lang = (k) => {
    setLang(k);
    saved.lang = k;
    save();
    for (const b of document.querySelectorAll('[data-l]')) b.setAttribute('aria-pressed', b.dataset.l == k);
    mk.forEach((m, i) => {
      m.firstElementChild.textContent = k == 'zh' ? LM[i].zh : LM[i].en;
      m.children[1].textContent = k == 'zh' ? LM[i].en : LM[i].zh;
    });
    if (document.body.dataset.ready && !go.disabled) go.textContent = tr('Enter campus');
    quests.text();
    $('card').classList.remove('on');
    map.names();
    hudT = 0;
  };
  document.querySelectorAll('[data-l]').forEach((b) => (b.onclick = () => lang(b.dataset.l)));
  // campus map and teleport points
  // guidance to a place chosen on the map
  const nv = makeNav(scene, free);
  let gd = null,
    route = null,
    info = null,
    gT = 0,
    gone = 0;
  const guide = {
    to: () => gd?.l,
    route: () => route,
    info: () => info,
    start(p) {
      if (quests.run) return;
      if (!p.q && quests.active) quests.pause();
      gd = { l: p.l, x: p.x, z: p.z, r: p.w ? 0 : p.l.r || 0, q: p.q };
      if (p.l.i !== undefined) target = p.l.i;
      nv.go(gd);
      nv.light(p.x, p.z);
      gT = 0;
      gone = 0;
      $('nav').hidden = false;
      $('nav').classList.remove('end');
      document.body.classList.add('gd');
    },
    stop() {
      gd = route = info = null;
      nv.clear();
      $('nav').hidden = true;
      $('wpt').hidden = true;
      document.body.classList.remove('gd');
    },
  };
  $('nx2').onclick = () => {
    const g = gd;
    guide.stop();
    if (g?.q) quests.pause();
    cv.focus();
  };
  function guiding(dt) {
    if (shoot) {
      nv.trail(null);
      $('wpt').hidden = true;
      return;
    }
    if (gone > 0 && (gone -= dt) <= 0 && !gd) $('nav').hidden = true;
    if (!gd) return;
    const foot = mode == 'walk' || mode == 'bike';
    if (mode == 'tour') {
      nv.trail(null);
      $('nav').hidden = $('wpt').hidden = true;
      return;
    }
    $('nav').hidden = false;
    const px = foot ? me.x : fly.x,
      pz = foot ? me.z : fly.z,
      D = Math.hypot(gd.x - px, gd.z - pz);
    if ((gT -= dt) <= 0) {
      gT = 0.2;
      route = foot ? nv.path(px, pz) : null;
      info =
        route && route.length > 1
          ? nv.advise(route, yaw)
          : {
              L: D,
              rel:
                ((((Math.atan2(gd.x - px, -(gd.z - pz)) + yaw + Math.PI) % 6.2832) + 6.2832) % 6.2832) -
                Math.PI,
              turn: 0,
              far: foot && !route && nv.ready,
            };
      const i = info,
        a = Math.abs(i.rel),
        near = i.turn && i.td < 90,
        t = !foot
          ? tr('Fly this way')
          : a > 2.2
            ? tr('Turn around')
            : a > 0.55
              ? tr(i.rel < 0 ? 'Head left' : 'Head right')
              : i.far
                ? tr('No walking route from here. Follow the arrow.')
                : near && i.td < 11
                  ? tr(i.turn < 0 ? 'Turn left now' : 'Turn right now')
                  : near
                    ? tr(i.turn < 0 ? 'In {} m, turn left' : 'In {} m, turn right', Math.round(i.td / 5) * 5)
                    : tr(i.turn ? 'Go straight ahead' : 'Straight to your destination');
      $('n1').textContent = t;
      $('n2').textContent = L == 'zh' ? gd.l.zh : gd.l.en;
      $('n3').textContent =
        foot && route
          ? tr('{} m · about {} min on foot', Math.round(i.L), Math.max(1, Math.round(i.L / 110)))
          : tr('{} m', Math.round(i.L));
      $('nar').style.transform =
        `rotate(${(foot && route && near && a < 0.7 && i.td < 25 ? i.rel + i.turn * clamp((25 - i.td) / 16) : i.rel) * 57.3}deg)`;
      if (gd.q) {
        if (foot && (D < 4 || (route && i.L < 2.2 && D < 7))) {
          guide.stop();
          return;
        }
      } else if (D < 6 || (gd.r && D < gd.r) || (foot && route && i.L < 6)) {
        const l = gd.l;
        guide.stop();
        gone = 4.5;
        $('nav').hidden = false;
        $('nav').classList.add('end');
        $('n1').textContent = tr('You have arrived');
        $('n2').textContent = L == 'zh' ? l.zh : l.en;
        $('n3').textContent = L == 'zh' ? l.en : l.zh;
        au?.on && au.bell();
        return;
      }
    }
    nv.trail(route, T, info.L);
    nv.glow(clamp((D - 5) / 25));
    // marker on the destination, held at the edge of the screen when it is out of view
    const w = innerWidth,
      h = innerHeight,
      m = $('wpt');
    V.set(gd.x, heightAt(gd.x, gd.z) + 3.2, gd.z).project(cam);
    const b = V.z > 1;
    let x = b ? -V.x : V.x,
      y = b ? -V.y : V.y;
    const lx = 1 - 110 / w,
      ty = 1 - 250 / h,
      by = 1 - 330 / h,
      out = b || Math.abs(x) > lx || y > ty || y < -by;
    if (out) {
      const s = Math.max(Math.abs(x) / lx, y > 0 ? y / ty : -y / by, 1e-3);
      x /= s;
      y /= s;
      if (b && Math.abs(y) < 0.02) y = -0.02;
    }
    m.hidden = false;
    m.style.transform = `translate(${(x * 0.5 + 0.5) * w}px,${(-y * 0.5 + 0.5) * h}px)`;
    m.classList.toggle('out', out);
    m.firstElementChild.style.transform = out ? `rotate(${Math.atan2(x * w, y * h)}rad)` : '';
    $('wd').textContent = tr('{} m', Math.round(info.L));
  }
  let busy = 0,
    quests = null,
    tk_ = null;
  const pos = () =>
      mode == 'fly'
        ? { x: fly.x, z: fly.z, yaw }
        : mode == 'tour'
          ? { x: cam.position.x, z: cam.position.z, yaw }
          : { x: me.x, z: me.z, yaw },
    hush = () => {
      for (const k in key) key[k] = 0;
      joy.x = joy.y = 0;
      vx = vy = 0;
      drag = null;
    };
  const map = makeMap({
    scene,
    LM,
    SUM,
    free,
    saved,
    save,
    getPos: pos,
    nav: guide,
    bell: () => au?.on && au.bell(),
    found: (l) => card(l),
    onOpen: (o) => {
      hush();
      document.body.classList.toggle('mapon', o);
      if (!o) {
        last = performance.now();
        ft = [];
        cv.focus();
      }
    },
    teleport: (w) => {
      if (busy) return;
      busy = 1;
      const f = $('fade');
      f.classList.add('on');
      setTimeout(() => {
        if (mode != 'walk') modes('walk');
        let ok = 0;
        const a0 = Math.atan2(w.l.x - w.x, w.l.z - w.z);
        for (let r = 1.9; r < 9 && !ok; r += 0.8)
          for (let k = 0; k < 16; k++) {
            const a = a0 + Math.PI + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.39,
              x = w.x + Math.sin(a) * r,
              z = w.z + Math.cos(a) * r;
            if (free(x, z) && Math.abs(heightAt(x, z) - w.y) < 1.2) {
              me.x = x;
              me.z = z;
              ok = 1;
              break;
            }
          }
        if (!ok) {
          me.x = w.x + 1.5;
          me.z = w.z;
        }
        me.y = heightAt(me.x, me.z);
        me.vy = me.air = me.v = 0;
        yaw = a0 + Math.PI;
        pit = 0.14;
        me.h = a0;
        snap = 1;
        hudT = 0;
        au?.on && au.bell();
        setTimeout(() => {
          f.classList.remove('on');
          busy = 0;
        }, 260);
      }, 380);
    },
  });
  quests = makeQuests({
    scene,
    free,
    me,
    saved,
    save,
    guide,
    nv,
    bell: () => au?.on && au.bell(),
    hero: () => ppl.hero,
    onTalk: (on, n) => {
      hush();
      if (on) {
        me.v = 0;
        if (mode == 'bike') modes('walk');
        if (n) {
          me.h = Math.atan2(n.x - me.x, n.z - me.z);
          const a = Math.atan2(me.x - n.x, me.z - n.z);
          let d = ((((yaw - a + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI,
            s = d < 0 ? -1 : 1;
          tk_ = { y: a + s * 0.62, d0: dT };
        }
      } else {
        if (tk_) dT = tk_.d0;
        tk_ = null;
        cv.focus();
      }
    },
  });
  const ZN = LM.concat(
    map.WP.map((w) => w.l).filter((l) => l.i === undefined && l.en != 'Zhuangli Hill Summit'),
  );
  map.done = () => done;
  $('map').onclick = $('mp').onclick = () => map.toggle();
  $('map').onkeydown = (e) => {
    if (e.key == 'Enter') {
      e.preventDefault();
      map.toggle();
    }
  };
  let snap = 1,
    last = performance.now(),
    ft = [],
    hudT = 0,
    stepA = 0,
    bT = 0,
    T = 0;
  const piv = new THREE.Vector3();
  let cy = yaw,
    cp_ = pit,
    reach = 5,
    roll = 0;
  const V = new THREE.Vector3(),
    V2 = new THREE.Vector3(),
    bo = new THREE.Object3D();
  const tourAt = (l, t, o) => {
    const a = l.a + t * 0.05 - 0.25;
    return o.set(
      l.x + Math.sin(a) * l.d,
      heightAt(l.x + Math.sin(a) * l.d, l.z + Math.cos(a) * l.d) * 0.6 + l.h * 0.75 + 14,
      l.z + Math.cos(a) * l.d,
    );
  };
  lang(L);
  function tick(dt) {
    T += dt;
    U.time.value = T;
    const wantO = st.w == 'rain' ? 0.95 : st.w == 'cloud' ? 0.6 : 0;
    if (Math.abs(st.oc - wantO) > 0.004) {
      st.oc += clamp(wantO - st.oc, -dt * 0.35, dt * 0.35);
      sky.set(st.hour, st.oc);
    }
    const rain = st.w == 'rain' && st.season != 'winter';
    U.wet.value += clamp((rain ? 1 : 0) - U.wet.value, -dt * 0.12, dt * 0.3);
    const sn = SEASON[st.season].snow * (st.w == 'rain' ? 1 : 0.75);
    U.snow.value += clamp(sn - U.snow.value, -dt * 0.5, dt * 0.3);
    let ix = (key.r ? 1 : 0) - (key.l ? 1 : 0) + joy.x,
      iy = (key.f ? 1 : 0) - (key.b ? 1 : 0) - joy.y;
    if (quests.talking || (shoot && mode != 'fly')) {
      ix = iy = 0;
      key.u = 0;
    }
    let il = Math.hypot(ix, iy);
    if (tk_ && !drag) {
      let d = ((((tk_.y - yaw + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI;
      yaw += d * (1 - Math.exp(-dt * 3));
      pit = lerp(pit, 0.1, 1 - Math.exp(-dt * 3));
      dT = lerp(dT, 3.6, 1 - Math.exp(-dt * 3));
    }
    if (il > 1) {
      ix /= il;
      iy /= il;
      il = 1;
    }
    if (!drag && play() && Math.abs(vx) + Math.abs(vy) > 0.02) {
      yaw -= vx * dt * sens;
      pit = clamp(pit + vy * dt * sens * inv, mode == 'fly' ? -1.45 : -0.6, 1.4);
      const k = Math.exp(-dt * 7);
      vx *= k;
      vy *= k;
      lastTurn = T;
    } // short glide after release
    {
      const k = 1 - Math.exp(-dt * 45);
      cy += (yaw - cy) * k;
      cp_ += (pit - cp_) * k;
    }
    let fx = me.x,
      fz = me.z,
      fy = me.y,
      fov = 58;
    if (mode == 'walk' || mode == 'bike') {
      const b = mode == 'bike',
        run = key.s || (il > 0.97 && (joy.x || joy.y));
      let v = il * (b ? (run ? 11 : 7.2) : run ? 6 : 2);
      me.v = lerp(me.v, v, Math.min(1, dt * (b ? 1.8 : 8)));
      if (il > 0.05) {
        const a = Math.atan2(
          -Math.sin(yaw) * iy + Math.cos(yaw) * ix,
          -Math.cos(yaw) * iy - Math.sin(yaw) * ix,
        );
        let d = ((((a - me.h + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI;
        me.h += d * Math.min(1, dt * (b ? 3.4 : 10));
      }
      const mx = Math.sin(me.h) * me.v * dt,
        mz = Math.cos(me.h) * me.v * dt,
        n = Math.ceil(Math.hypot(mx, mz) / 0.3) || 1;
      for (let i = 0; i < n; i++) {
        const t = (x, z) => free(x, z) && heightAt(x, z) - me.y < 0.75;
        const x = me.x + mx / n,
          z = me.z + mz / n;
        if (t(x, z)) {
          me.x = x;
          me.z = z;
        } else if (t(x, me.z)) me.x = x;
        else if (t(me.x, z)) me.z = z;
        else {
          me.v *= 0.6;
          break;
        }
      }
      const g = heightAt(me.x, me.z);
      if (key.u && !me.air && !b) {
        me.vy = 4.6;
        me.air = 1;
      }
      if (me.air || g < me.y - 0.5) {
        me.air = 1;
        me.vy -= 12 * dt;
        me.y += me.vy * dt;
        if (me.y <= g) {
          me.y = g;
          me.air = 0;
          me.vy = 0;
        }
      } else me.y = lerp(me.y, g, Math.min(1, dt * 16));
      me.ph += dt * (b ? me.v * 1.1 : me.v * lerp(4.1, 2.35, clamp((me.v - 2) / 3)));
      if (!b && me.v > 0.4 && !me.air) {
        const s = Math.floor(me.ph / Math.PI);
        if (s != stepA) {
          stepA = s;
          const c = clsAt(me.x, me.z);
          au?.on && au.step(c == 1 || c == 2);
        }
      }
      if (b) {
        const k = ppl.bike;
        k.position.set(me.x, me.y, me.z);
        k.rotation.set(0, me.h, 0);
        ppl.w1.rotation.x += (me.v * dt) / 0.34;
        ppl.w2.rotation.x += (me.v * dt) / 0.34;
      }
      // Orbit camera: only the pivot is damped, the orbit itself is exact, so the view never swims while turning.
      const E = (k) => 1 - Math.exp(-dt * k),
        hy = me.y + (b ? 1.7 : 1.55);
      if (snap) {
        piv.set(me.x, hy, me.z);
        cy = yaw;
        cp_ = pit;
        dist = dT;
      }
      piv.x = lerp(piv.x, me.x, E(22));
      piv.z = lerp(piv.z, me.z, E(22));
      piv.y = lerp(piv.y, hy, E(me.air ? 14 : 9));
      dist = lerp(dist, dT, E(9));
      if (me.v > 1 && T - lastTurn > 1.6 && !drag) {
        let d = ((((me.h + Math.PI - yaw + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI;
        if (Math.abs(d) < 2.3) yaw += d * E(b ? 1.1 : 0.55);
      } // drift back behind the player
      const cs = Math.cos(cp_),
        dx = Math.sin(cy) * cs,
        dy = Math.sin(cp_),
        dz = Math.cos(cy) * cs,
        sd = 0.38 * clamp(dist / 4),
        sx = Math.cos(cy) * sd,
        sz = -Math.sin(cy) * sd,
        px = piv.x + sx,
        pz = piv.z + sz,
        hit = (k) => {
          const x = px + dx * k,
            y = piv.y + dy * k,
            z = pz + dz * k;
          return bAt(x, z) > Math.max(y, heightAt(x, z) + 0.5) - 0.2 || (k > 0.9 && trunk(x, z, 0.55));
        };
      let dd = dist;
      for (let k = 0.3; k <= dist + 0.3; k += 0.2)
        if (hit(k)) {
          let lo = k - 0.2,
            hi = k;
          for (let n = 0; n < 4; n++) {
            const m = (lo + hi) / 2;
            hit(m) ? (hi = m) : (lo = m);
          }
          dd = Math.max(0.7, lo - 0.3);
          break;
        }
      reach = snap ? dd : lerp(reach, dd, dd < reach ? E(26) : E(4.5));
      cam.position.set(px + dx * reach, piv.y + dy * reach, pz + dz * reach);
      const fl = Math.max(heightAt(cam.position.x, cam.position.z) + 0.35, -0.6);
      if (cam.position.y < fl) cam.position.y = fl;
      cam.rotation.set(-cp_, cy, 0, 'YXZ');
      fov = 58 + clamp((me.v - 3) / 8) * 9;
      snap = 0;
    } else if (mode == 'fly') {
      me.v = 0;
      const sp = key.s ? 75 : 24;
      V.set(
        -Math.sin(yaw) * Math.cos(pit) * iy + Math.cos(yaw) * ix,
        -Math.sin(pit) * iy + (key.u ? 1 : 0) - (key.d ? 1 : 0),
        -Math.cos(yaw) * Math.cos(pit) * iy - Math.sin(yaw) * ix,
      ).multiplyScalar(sp);
      fv.lerp(V, Math.min(1, dt * 2.2));
      fly.addScaledVector(fv, dt);
      fly.x = clamp(fly.x, -1300, 1300);
      fly.z = clamp(fly.z, -1200, 1200);
      const g = Math.max(heightAt(fly.x, fly.z), bAt(fly.x, fly.z), -0.4) + 1.6;
      fly.y = clamp(fly.y, g, 420);
      cam.position.copy(fly);
      roll = lerp(roll, -clamp((ix * 0.06 * fv.length()) / 24, -0.1, 0.1), 1 - Math.exp(-dt * 4));
      cam.rotation.set(-cp_, cy, roll, 'YXZ');
      fx = fly.x - Math.sin(yaw) * Math.min(90, fly.y);
      fz = fly.z - Math.cos(yaw) * Math.min(90, fly.y);
      fy = heightAt(fx, fz);
      fov = 62;
    } else {
      tourT += dt;
      const D = 13,
        i = mode == 'title' ? 3 : ((tourT / D) | 0) % LM.length,
        l = LM[i],
        t = mode == 'title' ? T : tourT % D;
      if (mode == 'title') fov = titleCam(dt);
      else {
        tourAt(l, t, V);
        cam.position.copy(V);
        cam.lookAt(l.x, l.h * 0.4, l.z);
        fov = 50;
        if (target != i || t < dt * 2) {
          target = i;
          card(l);
        }
      }
      yaw = Math.atan2(cam.position.x - l.x, cam.position.z - l.z);
      me.v = 0;
      fx = l.x;
      fz = l.z;
      fy = 0;
      if (mode == 'title') {
        yaw = yaw0;
        [fx, fz] = gateAt(11, 0);
      }
    }
    if (shoot) fov = fov / zoom;
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov = lerp(cam.fov, fov, mode == 'title' ? 1 : Math.min(1, dt * 4));
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
    const alt = cam.position.y - heightAt(cam.position.x, cam.position.z);
    {
      const n = mode == 'fly' || mode == 'tour' ? clamp((alt - 8) * 0.03, 0.25, 5) : 0.25;
      if (Math.abs(n - cam.near) > cam.near * 0.12 || (n == 0.25 && cam.near != 0.25)) {
        cam.near = n;
        cam.updateProjectionMatrix();
      }
    }
    const rad =
      mode == 'title'
        ? lerp(Q[q].r * 1.3, 16, titleK)
        : mode == 'walk' || mode == 'bike'
          ? Q[q].r
          : clamp(alt * 2.6 + 90, 130, 430);
    V.set(fx, fy, fz);
    if (mode == 'walk' || mode == 'bike')
      V.addScaledVector(V2.set(-Math.sin(yaw), 0, -Math.cos(yaw)), rad * 0.55);
    sky.update(T, cam, V, rad);
    V.set(fx, fy, fz);
    ppl.update(dt, V, mode == 'title' ? 0 : mode == 'fly' && alt > 140 ? 0 : Q[q].np);
    cars.update(dt);
    trees.update(cam.position, Q[q].tr * (eco ? 0.5 : 1));
    {
      const k = mode == 'title' || mode == 'tour' ? 0 : 0.62;
      V2.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      grass.cp.value.copy(cam.position).addScaledVector(V2, grass.R.value * k);
      grass.cn.value.copy(cam.position).addScaledVector(V2, grass.Rn.value * k);
    }
    grass.show(Q[q].g[0] > 0 && alt < 40);
    reflect(dt);
    {
      const s = renderer.shadowMap;
      tk ^= 1;
      if (q > 1 && (!cap('hold') || cap('alt'))) {
        s.autoUpdate = false;
        s.needsUpdate = !!tk || !sky.sun.shadow.map;
        water.skip = !!tk;
      } else {
        s.autoUpdate = true;
        water.skip = false;
      }
    }
    ground_.wet(U.wet.value > 0.01);
    wx.u.cp.value.copy(cam.position);
    wx.u.li.value = lerp(0.95, 0.16, U.night.value);
    lamps.update();
    const wu = water.material.uniforms;
    wu.time.value = T * 0.55;
    wu.sunDirection.value.copy(U.sun.value);
    wu.sunColor.value.copy(S.sun).multiplyScalar(clamp(S.pow / 4));
    wu.sky.value.copy(S.hor).lerp(S.zen, 0.72).multiplyScalar(0.62);
    wu.dim.value = lerp(1, 0.08, U.night.value);
    for (let i = 0; i < 26; i++) {
      const a = T * 0.16 + i * 0.24 + (i % 3),
        R = 90 + ((i * 37) % 60);
      bo.position.set(
        -120 + Math.cos(a) * R * 1.5,
        46 + ((i * 13) % 24) + Math.sin(T + i) * 2,
        170 + Math.sin(a) * R,
      );
      bo.rotation.set(0, -a, 0);
      const f = Math.sin(T * 7 + i * 2);
      bo.scale.set(1.3, 1 + f * 5, 1.3);
      bo.updateMatrix();
      bird.setMatrixAt(i, bo.matrix);
    }
    bird.instanceMatrix.needsUpdate = true;
    bird.visible = U.night.value < 0.5 && st.w != 'rain';
    V.copy(U.sun.value).multiplyScalar(1000).add(cam.position).project(cam);
    cam.getWorldDirection(V2);
    const f = V2.dot(U.sun.value);
    grade.uniforms.sp.value.copy(V).multiplyScalar(0.5).addScalar(0.5);
    grade.uniforms.ray.value = Q[q].bl ? clamp(f * 2) * (1 - U.night.value) * (1 - st.oc) : 0;
    grade.uniforms.sc.value.copy(S.sun);
    grade.uniforms.ex.value = lerp(1.55, 2.1, U.night.value);
    bloom.strength = lerp(0.16, 0.5, U.night.value);
    if (au?.on) {
      au.wind.gain.value = 0.16 + Math.sin(T * 0.3) * 0.06 + (mode == 'fly' ? 0.25 : me.v * 0.02);
      au.rain.gain.value = rain ? 0.34 : 0;
      let k = 0;
      for (let a = 0; a < 8; a++)
        k = Math.max(
          k,
          waterAt(cam.position.x + Math.cos(a * 0.8) * 14, cam.position.z + Math.sin(a * 0.8) * 14),
        );
      au.wat.gain.value = k * 0.12;
      bT -= dt;
      if (bT < 0) {
        bT = 1 + Math.random() * 4;
        if (U.night.value < 0.4 && !rain) au.chirp();
      }
    }
    if (mode != 'title') {
      if (quests.run) quests.runYaw = yaw;
      quests.update(dt, T, (mode == 'walk' || mode == 'bike') && !map.isOpen && !busy && !shoot, mode);
    }
    guiding(dt);
    map.update(
      dt,
      T,
      me.x,
      me.z,
      (mode == 'walk' || mode == 'bike') && !map.isOpen && !busy && !quests.prompt && !shoot,
    );
    hudT -= dt;
    if (mode != 'title') hud(dt);
  }
  function hud(dt) {
    const tl = mode == 'tour' ? LM[target] : 0,
      px = tl ? tl.x : mode == 'fly' ? fly.x : me.x,
      pz = tl ? tl.z : mode == 'fly' ? fly.z : me.z,
      w = innerWidth,
      h = innerHeight,
      put = [];
    const cx = $('card').classList.contains('on') ? 380 : 330,
      cy = $('card').classList.contains('on') ? 360 : quests.active ? 165 : 130;
    for (const l of [...LM].sort(
      (a, b) =>
        (b.i == target) - (a.i == target) || Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz),
    )) {
      const m = mk[l.i],
        d = Math.hypot(l.x - px, l.z - pz),
        t = l.i == target && !quests.active;
      V.set(l.x, l.h + 5, l.z).project(cam);
      const sx = (V.x * 0.5 + 0.5) * w,
        sy = (-V.y * 0.5 + 0.5) * h,
        hit =
          (sx < cx + 70 && sy < cy) ||
          (gd && Math.abs(sx - w / 2) < 270 && sy < 150) ||
          put.some(([a, b]) => Math.abs(a - sx) < 150 && Math.abs(b - sy) < 58);
      const show =
        (!hit || (t && !(sx < cx + 70 && sy < cy))) &&
        V.z < 1 &&
        Math.abs(V.x) < 1 &&
        V.y < 0.95 &&
        V.y > -0.8 &&
        (t || d < (mode == 'fly' ? 700 : 230)) &&
        mode != 'tour' &&
        gd?.l != l;
      m.style.display = show ? '' : 'none';
      if (show) {
        put.push([sx, sy]);
        m.style.transform = `translate(${(V.x * 0.5 + 0.5) * w}px,${(-V.y * 0.5 + 0.5) * h}px) translate(-50%,-50%)`;
        m.style.opacity = t ? 1 : clamp(1.25 - d / (mode == 'fly' ? 700 : 260), 0.35, 1);
        m.classList.toggle('near', t);
        m.ds.textContent = t ? tr('{} m', Math.round(d)) : '';
      }
      if (
        d < l.r &&
        (mode == 'walk' || mode == 'bike' || (mode == 'fly' && fly.y < l.h + 25)) &&
        !done.has(l.i)
      ) {
        done.add(l.i);
        saved.done = [...done];
        save();
        m.classList.add('ok');
        card(l);
        au?.on && au.bell();
        const n = nearest();
        if (n >= 0 && gd?.l.i === undefined) target = n;
        else if (n >= 0 && gd.l.i == l.i) target = n;
      }
    }
    if (!summit && Math.hypot(px - SUM.x, pz - SUM.z) < 14 && mode != 'fly') {
      summit = saved.sum = 1;
      save();
      card({
        zh: '庄里山顶',
        en: 'Zhuangli Hill summit',
        t: 'A Suzhou-style watchtower stands on the south peak, facing the North Building’s tower across the campus. The hill is about 70 m high here.',
        tz: '南峰上矗立着苏式瞭望亭，与校园另一侧北大楼的塔楼遥遥相对。此处山高约 70 米。',
      });
      au?.on && au.bell();
    }
    if (cardT > 0 && (cardT -= dt) <= 0) $('card').classList.remove('on');
    if (hudT > 0) return;
    hudT = 0.06;
    minimap();
    const l = LM[target],
      all = done.size == LM.length;
    $('on').textContent = all
      ? tr(summit ? 'Campus complete' : 'Climb Zhuangli Hill')
      : tr('Find: {}', L == 'zh' ? l.zh : l.en);
    $('od').textContent = all
      ? summit
        ? tr('All landmarks and the summit')
        : tr('Summit {} m away', Math.round(Math.hypot(SUM.x - px, SUM.z - pz)))
      : tr('{} of {} landmarks found', done.size, LM.length) +
        (gd ? '' : ' · ' + tr('{} m away', Math.round(Math.hypot(l.x - px, l.z - pz))));
    $('op').style.width = (done.size / LM.length) * 100 + '%';
    let b = null,
      bd = 95;
    for (const k of ZN) {
      const d = Math.hypot(k.x - px, k.z - pz);
      if (d < bd) {
        bd = d;
        b = k;
      }
    }
    const hill = clsAt(px, pz) == 5 || heightAt(px, pz) > 8;
    {
      const e = px > 150 || (pz < -250 && px > -70),
        zh = hill ? '庄里山' : b ? b.zh : e ? '东区' : '西区',
        en = hill ? 'Zhuangli Hill' : b ? b.en : e ? 'East zone' : 'West zone',
        up = hill ? ', ' + tr('{} m up', Math.round(heightAt(px, pz))) : '',
        z = L == 'zh';
      $('zz').textContent = z ? zh : en;
      $('ze').textContent = (z ? en : zh) + (z ? up.replace(', ', '，') : up);
    }
  }
  // Governor: holds the frame rate by adjusting internal resolution a little at a time, for every quality level.
  let gov = { n: 0, up: 0, cap: 1, stuck: 0, hold: 0, was: 0, off: 0 };
  function govern(f) {
    const G = gov;
    if (++G.n < 2 || G.off) return;
    const set = (k) => {
      scale = k;
      size();
    };
    if (f < 56) {
      G.up = 0;
      if (G.hold) {
        G.cap = Math.max(0.5, scale * 0.94);
        G.hold = 0;
      }
      if (G.was && f < G.was * 1.03) G.stuck++;
      else G.stuck = 0;
      G.was = f;
      if (G.stuck > 2 || scale <= 0.56) {
        if (auto && q > 0) {
          Object.assign(G, { n: 0, stuck: 0, was: 0, cap: 1 });
          scale = 1;
          return quality(q - 1);
        }
        if (!eco) {
          eco = 1;
          Object.assign(G, { stuck: 0, was: 0 });
          return set(Math.max(scale, 0.75));
        }
        if (G.stuck > 2) {
          G.off = 1;
          return set(0.8);
        }
        return;
      }
      set(Math.max(0.55, scale * clamp(Math.sqrt(f / 58), 0.8, 0.95)));
    } else {
      G.was = 0;
      G.stuck = 0;
      if (G.hold && ++G.hold > 6) G.hold = 0;
      if (f > 57 && scale < G.cap && ++G.up > 4) {
        G.up = 0;
        G.hold = 1;
        set(Math.min(G.cap, scale * 1.06));
      }
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    let raw = (now - last) / 1000;
    last = now;
    if (document.hidden || map.isOpen) return;
    const dt = Math.min(raw, 0.05);
    tick(dt);
    renderer.info.reset();
    comp.render();
    if (raw < 0.5) {
      ft.push(raw);
      if (ft.length >= 40) {
        const s = [...ft].sort((a, b) => a - b)[24],
          f = 1 / s;
        ft = [];
        $('fps').textContent = Math.round(f) + ' fps';
        if (mode != 'title') govern(f);
        $('fps').textContent = tr('{} fps, {}% resolution', Math.round(f), Math.round(scale * 100));
      }
    }
  }
  window.__game = {
    gov: (f) => (govern(f), { q, scale, eco, off: gov.off }),
    quality,
    free,
    view: () => ({ yaw, pit, cy, cp_, reach, piv: piv.toArray() }),
    renderer,
    comp,
    cam,
    scene,
    tick,
    ppl,
    me,
    trees,
    lamps,
    modes,
    LM,
    water,
    map,
    lang,
    done,
    guide,
    nv,
    quests,
    flow,
    photo,
    snapPhoto,
    bodies,
    set: (o) => {
      if (o.yaw !== undefined) yaw = o.yaw;
      if (o.pit !== undefined) pit = o.pit;
      if (o.fly) fly.set(...o.fly);
      if (o.me) {
        me.x = o.me[0];
        me.z = o.me[1];
        me.y = heightAt(me.x, me.z);
        snap = 1;
      }
      if (o.dist) dist = dT = o.dist;
    },
    start,
    time,
    season,
    weather,
  };
  tick(0.016);
  await step('Preparing graphics…');
  for (const o of [wx.mesh, ...grass.meshes]) ((o.userData.v = o.visible), (o.visible = true));
  renderer.setRenderTarget(comp.renderTarget1);
  const ready = renderer.compileAsync(scene, cam);
  renderer.setRenderTarget(null);
  await ready;
  for (const o of [wx.mesh, ...grass.meshes]) o.visible = o.userData.v;
  if (!cap('hold')) {
    comp.render();
    last = performance.now();
    requestAnimationFrame(frame);
  }
  // heavier assets arrive after the campus is already playable
  const rich = async () => {
    await photos();
    ppl.crowd(await loadStudents(scene, 69));
    if (mode == 'title') await body_(pick);
    await quests.npc();
  };
  async function who(k) {
    press('wh', k);
    saved.who = pick = k;
    save();
    try {
      const b = await body_(k);
      if (mode != 'title' && pick == k) ppl.player(b);
    } catch {}
  }
  opts(
    'wh',
    [
      ['male', 'Male student'],
      ['female', 'Female student'],
    ],
    (k) => who(k),
  );
  press('wh', pick);
  if (!saved.on) both().catch(() => {});
  const richP = rich()
    .catch((e) => console.warn(e))
    .then(() => {
      if (!cap('hold')) {
        ground_.warm(renderer, scene, cam, comp.renderTarget1);
      }
    })
    .then(() => {
      document.body.dataset.rich = '1';
      if (!cap('hold')) setTimeout(() => nv.prepare(), 400);
    });
  go.disabled = false;
  go.textContent = tr('Enter campus');
  $('chg').hidden = !saved.on;
  $('tl').hidden = !saved.on;
  document.body.dataset.ready = '1';
}
