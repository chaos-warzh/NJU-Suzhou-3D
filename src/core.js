// Shared state, raster lookups (ground class, height, building mask) and noise textures.
import * as THREE from 'three';
import { W, H, BLD, CLS, HGT } from './data.js';
export { W, H, BLD };
export const OX = 700,
  OZ = 610; // plan metres -> world: x-OX, y-OZ (north = -z)
export const w = (x, y) => [x - OX, y - OZ];
export const U = {
  time: { value: 0 },
  snow: { value: 0 },
  wet: { value: 0 },
  night: { value: 0 },
  sun: { value: new THREE.Vector3(0, 1, 0) },
  sunCol: { value: new THREE.Color(1, 1, 1) },
  grassA: { value: new THREE.Color() },
  grassB: { value: new THREE.Color() },
  shC: { value: new THREE.Vector3() },
  shR: { value: 100 },
  noise: { value: null },
  splatA: { value: null },
  splatB: { value: null },
  lamp: { value: null },
  farSh: { value: null },
  hTex: { value: null },
  tBrick: { value: null },
  tGrass: { value: null },
  tBark: { value: null },
  tAsph: { value: null },
  tStone: { value: null },
  amb: { value: new THREE.Color() },
};
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
  lerp = (a, b, t) => a + (b - a) * t,
  sstep = (a, b, v) => {
    v = clamp((v - a) / (b - a));
    return v * v * (3 - 2 * v);
  };
/** The same angle between -180 and 180 degrees, in radians. */
export const wrapAngle = (a) => ((((a + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI;
/** Share of the remaining distance to cover in dt seconds; the same movement at every frame rate. */
export const damping = (rate, dt) => 1 - Math.exp(-dt * rate);
export function rng(s) {
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const S = 1340 / 700; // class raster pixels per metre
// hand-placed features: walkable decks over water, blocked cells, clearings and positions shared between modules
export const DECKS = [],
  POOLS = {
    x0: 655,
    x1: 677,
    y: [
      [634, 683, 663],
      [703, 806, 753],
      [824, 901, 875],
      [907, 947, 0],
      [967, 1062, 1001],
    ],
  };
export const gardenXY = (a, b) => [(1088 + (a - 704) * 0.314) / S - OX, (1306 + (b - 490) * 0.314) / S - OZ];
export const SPOT = {
  gate: { x: 1702 / S - OX, z: 680 / S - OZ, an: Math.atan2(-0.574, 0.819) },
  st: 46,
  stone2: { x: 2402 / S - OX, z: 2164 / S - OZ, ry: 0.12 },
  bend: [
    { x: 0, z: 0, ry: 0 },
    { x: 0, z: 0, ry: 0 },
  ],
  lake: { x: 1062 / S - OX, z: 1872 / S - OZ },
  lakeW: [1036 / S - OX, 1884 / S - OZ],
  arch: { x: 965 / S - OX, z: 1711 / S - OZ, an: 0, l: 25 },
};
// Zhuangli Hill passage, centre line in plan pixels; one warning sign on the right-hand side at each end
{
  const P = [
      [1262, 1352],
      [1305, 1313],
      [1365, 1285],
      [1450, 1270],
      [1520, 1245],
      [1570, 1205],
      [1640, 1155],
    ],
    put = (b, i, j) => {
      const a = P[i],
        c = P[j],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]),
        u = [(c[0] - a[0]) / l, (c[1] - a[1]) / l],
        t = 0.72;
      b.x = (a[0] + (c[0] - a[0]) * t - u[1] * 19) / S - OX;
      b.z = (a[1] + (c[1] - a[1]) * t + u[0] * 19) / S - OZ;
      b.ry = Math.atan2(-u[0], -u[1]);
      b.u = u;
    };
  put(SPOT.bend[0], 0, 1);
  put(SPOT.bend[1], 6, 5);
}
const gx = (a, b, r) => [...gardenXY(a, b), r];
export const KEEP = () => [
  ...SPOT.bend.flatMap((b) => [0, 8, 16].map((k) => [b.x - b.u[0] * k, b.z - b.u[1] * k, k ? 5 : 4])),
  [SPOT.gate.x, SPOT.gate.z, 30],
  [856 - OX, 376 - OZ, 17],
  [846 - OX, 364 - OZ, 13],
  [866 - OX, 388 - OZ, 13],
  gx(368, 599, 8),
  [SPOT.stone2.x, SPOT.stone2.z + 4, 13],
  [72 - OX, 652 - OZ, 26],
  [335 - OX, 1164 - OZ, 24],
  ...[1010, 1040, 1070, 1100, 1130].map((y) => [342 - OX, y - OZ, 31]),
  [SPOT.lake.x, SPOT.lake.z, 9],
  [SPOT.arch.x, SPOT.arch.z, 11],
  gx(470, 520, 26),
  gx(620, 460, 30),
  gx(740, 400, 24),
  gx(600, 360, 22),
];
const sol = new Uint8Array(W * H);
export function solidFill(x0, z0, x1, z1) {
  for (
    let z = Math.max(0, Math.round(z0 + OZ));
    z < Math.min(H, Math.max(Math.round(z0 + OZ) + 1, Math.round(z1 + OZ)));
    z++
  )
    for (
      let x = Math.max(0, Math.round(x0 + OX));
      x < Math.min(W, Math.max(Math.round(x0 + OX) + 1, Math.round(x1 + OX)));
      x++
    )
      sol[z * W + x] = 1;
}
export const solid = (x, z) => {
  x = Math.floor(x + OX);
  z = Math.floor(z + OZ);
  return x >= 0 && z >= 0 && x < W && z < H && sol[z * W + x] == 1;
};
for (const [a, b] of POOLS.y) solidFill(POOLS.x0 / S - OX, a / S - OZ, POOLS.x1 / S - OX, b / S - OZ);
// 1 m cells that a bridge or platform touches, so that the exact test runs only there
const dkm = new Uint8Array(W * H);
let dkn = 0;
function deckCells() {
  for (; dkn < DECKS.length; dkn++) {
    const d = DECKS[dkn],
      r = Math.hypot(d.l, d.w) / 2 + 1;
    for (let j = Math.max(0, Math.floor(d.z - r + OZ)); j <= Math.min(H - 1, d.z + r + OZ); j++)
      for (let i = Math.max(0, Math.floor(d.x - r + OX)); i <= Math.min(W - 1, d.x + r + OX); i++)
        dkm[j * W + i] = 1;
  }
}
export function deckAt(x, z) {
  if (dkn < DECKS.length) deckCells();
  const i = Math.floor(x + OX),
    j = Math.floor(z + OZ);
  if (i < 0 || j < 0 || i >= W || j >= H || !dkm[j * W + i]) return null;
  for (const d of DECKS) {
    const c = Math.cos(d.an),
      s = Math.sin(d.an),
      a = (x - d.x) * c + (z - d.z) * s,
      b = -(x - d.x) * s + (z - d.z) * c;
    if (Math.abs(a) < d.l / 2 && Math.abs(b) < d.w / 2) return d.y(a / d.l + 0.5);
  }
  return null;
}
let cls, cw, ch, hg, hw, hh, wb;
export let bh; // bh: building top height per metre cell
// raised plinths of the North Building and Great Hall, with stairs (plan px of the source map)
const p = (x0, y0, x1, y1, h, h1) => ({
  x0: x0 / S - OX,
  z0: (y0 + 1200) / S - OZ,
  x1: x1 / S - OX,
  z1: (y1 + 1200) / S - OZ,
  h,
  h1,
});
export const PLAT = [p(1000, 147, 1207, 194, 4), p(1028, 194, 1178, 255, 4), p(1034, 363, 1172, 526, 3)];
export const STAIR = [
  p(1062, 255, 1144, 283, 4, 0),
  p(1062, 343, 1144, 363, 0, 3),
  p(1080, 526, 1126, 540, 3, 0),
];
async function img(u) {
  const i = new Image();
  i.src = u;
  await i.decode();
  const c = document.createElement('canvas');
  c.width = i.width;
  c.height = i.height;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(i, 0, 0);
  return x.getImageData(0, 0, c.width, c.height);
}
function blur(a, W, H, r) {
  const t = new Float32Array(a.length),
    n = 2 * r + 1;
  for (let y = 0; y < H; y++) {
    const o = y * W,
      e = o + W - 1;
    let s = 0;
    for (let i = -r; i <= r; i++) s += a[o + clamp(i, 0, W - 1)];
    for (let x = 0; x < W; x++) {
      t[o + x] = s / n;
      const u = o + x + r + 1,
        v = o + x - r;
      s += a[u > e ? e : u] - a[v < o ? o : v];
    }
  }
  const s = new Float32Array(W);
  for (let i = -r; i <= r; i++) {
    const o = clamp(i, 0, H - 1) * W;
    for (let x = 0; x < W; x++) s[x] += t[o + x];
  }
  for (let y = 0; y < H; y++) {
    const o = y * W,
      p = Math.min(H - 1, y + r + 1) * W,
      q = Math.max(0, y - r) * W;
    for (let x = 0; x < W; x++) {
      a[o + x] = s[x] / n;
      s[x] += t[p + x] - t[q + x];
    }
  }
  return a;
}
export { blur };
const tex = (d, w, h, f, t, lin = true) => {
  const x = new THREE.DataTexture(d, w, h, f, t);
  x.minFilter = x.magFilter = lin ? THREE.LinearFilter : THREE.NearestFilter;
  x.wrapS = x.wrapT = THREE.ClampToEdgeWrapping;
  x.needsUpdate = true;
  return x;
};
export async function loadRasters() {
  const a = await img(CLS),
    b = await img(HGT);
  cw = a.width;
  ch = a.height;
  cls = new Uint8Array(cw * ch);
  for (let i = 0; i < cls.length; i++) cls[i] = Math.round(a.data[i * 4] / 17); // stored as 4-bit grey
  hw = b.width;
  hh = b.height;
  hg = new Float32Array(hw * hh);
  for (let i = 0; i < hg.length; i++) hg[i] = b.data[i * 4] / 3;
  blur(hg, hw, hh, 1);
  // half-resolution coverage -> smooth splat masks (thresholded in the shader for crisp edges)
  const X = cw >> 1,
    Y = ch >> 1,
    ch_ = [1, 2, -1, 5, 8, 9, 10, 7],
    A = new Uint8Array(X * Y * 4),
    B = new Uint8Array(X * Y * 4);
  ch_.forEach((c, k) => {
    const m = new Float32Array(X * Y);
    for (let y = 0; y < Y; y++)
      for (let x = 0; x < X; x++) {
        let s = 0;
        for (let j = 0; j < 4; j++) {
          const v = cls[(y * 2 + (j >> 1)) * cw + x * 2 + (j & 1)];
          s += c < 0 ? (v == 3 || v == 4 || v == 6 || v == 0 ? 1 : 0) : v == c ? 1 : 0;
        }
        m[y * X + x] = s / 4;
      }
    blur(m, X, Y, 1);
    const D = k < 4 ? A : B;
    for (let i = 0; i < m.length; i++) D[i * 4 + (k & 3)] = m[i] * 255;
  });
  U.splatA.value = tex(A, X, Y, THREE.RGBAFormat, THREE.UnsignedByteType);
  U.splatB.value = tex(B, X, Y, THREE.RGBAFormat, THREE.UnsignedByteType);
  wb = new Float32Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) wb[y * W + x] = clsPx(x + 0.5, y + 0.5) == 7 ? 1 : 0;
  blur(wb, W, H, 3);
  blur(wb, W, H, 3);
  // building height raster
  bh = new Float32Array(W * H);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  for (const o of [...BLD].sort((a, b) => a.b + a.h - b.b - b.h)) {
    g.fillStyle = `rgb(${Math.round((o.b + o.h) * 2)},0,0)`;
    g.beginPath();
    for (const r of [o.p, ...o.o]) {
      r.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
      g.closePath();
    }
    g.fill('evenodd');
  }
  const d = g.getImageData(0, 0, W, H).data;
  for (let i = 0; i < bh.length; i++) bh[i] = d[i * 4] / 2;
  const hf = new Uint16Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      hf[y * W + x] = THREE.DataUtils.toHalfFloat(ground(x + 0.5 - OX, y + 0.5 - OZ));
  U.hTex.value = tex(hf, W, H, THREE.RedFormat, THREE.HalfFloatType);
}
function clsPx(x, y) {
  x = clamp(Math.floor(x * S), 0, cw - 1);
  y = clamp(Math.floor(y * S), 0, ch - 1);
  return cls[y * cw + x];
}
export const clsAt = (x, z) => (x < -OX || z < -OZ || x >= W - OX || z >= H - OZ ? 0 : clsPx(x + OX, z + OZ));
export const inMap = (x, z, m = 0) => x > m - OX && z > m - OZ && x < W - OX - m && z < H - OZ - m;
export const bAt = (x, z) => {
  x = Math.floor(x + OX);
  z = Math.floor(z + OZ);
  return x < 0 || z < 0 || x >= W || z >= H ? 0 : bh[z * W + x];
};
const bil = (a, W, H, x, y) => {
  x = clamp(x, 0, W - 1.001);
  y = clamp(y, 0, H - 1.001);
  const i = x | 0,
    j = y | 0,
    u = x - i,
    v = y - j,
    o = j * W + i;
  return lerp(lerp(a[o], a[o + 1], u), lerp(a[o + W], a[o + W + 1], u), v);
};
export function waterAt(x, z) {
  return inMap(x, z) ? bil(wb, W, H, x + OX - 0.5, z + OZ - 0.5) : 0;
}
export function ground(x, z) {
  const h = bil(hg, hw, hh, (x + OX) / 4, (z + OZ) / 4),
    q = waterAt(x, z);
  return lerp(h, -3.4, sstep(0.2, 0.98, q));
}
export function heightAt(x, z) {
  let g = ground(x, z);
  if (DECKS.length) {
    const d = deckAt(x, z);
    if (d !== null) return Math.max(d, g);
  }
  for (const s of STAIR)
    if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1)
      return Math.max(g, lerp(s.h, s.h1, (z - s.z0) / (s.z1 - s.z0)) + 0.07);
  for (const s of PLAT) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return Math.max(g, s.h);
  return g;
}
export function noiseTex() {
  const N = 256,
    d = new Uint8Array(N * N * 4);
  for (let k = 0; k < 4; k++) {
    const r = rng(11 + k * 7);
    let f = new Float32Array(N * N);
    for (let o = 4, a = 1; o <= (k < 2 ? 64 : 128); o *= 2, a *= 0.55) {
      const g = new Float32Array(o * o);
      for (let i = 0; i < g.length; i++) g[i] = r();
      for (let y = 0; y < N; y++)
        for (let x = 0; x < N; x++) {
          const u = (x / N) * o,
            v = (y / N) * o,
            i = u | 0,
            j = v | 0,
            fu = u - i,
            fv = v - j,
            su = fu * fu * (3 - 2 * fu),
            sv = fv * fv * (3 - 2 * fv),
            q = (a, b) => g[(b % o) * o + (a % o)];
          f[y * N + x] +=
            a * lerp(lerp(q(i, j), q(i + 1, j), su), lerp(q(i, j + 1), q(i + 1, j + 1), su), sv);
        }
    }
    let mn = 9,
      mx = -9;
    for (const v of f) {
      mn = Math.min(mn, v);
      mx = Math.max(mx, v);
    }
    for (let i = 0; i < f.length; i++) d[i * 4 + k] = ((f[i] - mn) / (mx - mn)) * 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  U.noise.value = t;
}
// centre lines of the real roads (plan metres)
export const ROADS = {
  taihu: {
    w: 40,
    p: [
      [-1500, 1010],
      [-500, 1100],
      [80, 1203],
      [167, 1219],
      [387, 1238],
      [631, 1215],
      [1038, 1191],
      [1367, 1162],
      [1800, 1150],
      [2900, 1300],
    ],
  },
  changxiang: {
    w: 30,
    p: [
      [-110, -420],
      [7, 14],
      [36, 174],
      [41, 247],
      [34, 566],
      [28, 798],
      [40, 1154],
      [52, 1210],
      [90, 1700],
    ],
  },
  kunlun: {
    w: 34,
    p: [
      [-900, 330],
      [-200, 240],
      [69, 208],
      [232, 185],
      [370, 149],
      [519, 104],
      [653, 47],
      [747, 0],
      [1150, -250],
    ],
  },
  putuo: {
    w: 32,
    p: [
      [892, 353.5],
      [943, 319],
      [1088, 232],
      [1226, 168],
      [1284, 145],
      [1382, 112],
      [2100, -60],
    ],
  },
  tram5: {
    w: 11.4,
    p: [
      [925, 331],
      [943, 319],
      [1088, 232],
      [1226, 168],
      [1284, 145],
      [1382, 112],
      [2100, -60],
    ],
  },
  ringE: {
    w: 9,
    p: [
      [602, 200],
      [675, 232],
      [718, 319],
      [805, 454],
      [856, 566],
      [907, 653],
      [994, 733],
      [1040, 800],
      [1060, 849],
      [1074, 943],
      [1121, 1034],
      [1190, 1088],
      [1260, 1106],
      [1371, 1112],
    ],
  },
  ringW: {
    w: 9,
    p: [
      [590, 200],
      [566, 205],
      [508, 276],
      [501, 348],
      [525, 410],
      [559, 472],
      [581, 581],
      [610, 653],
      [664, 704],
      [675, 769],
      [639, 871],
      [631, 943],
      [646, 1016],
      [631, 1081],
    ],
  },
};
export const curve = (k) =>
  new THREE.CatmullRomCurve3(
    ROADS[k].p.map(([x, y]) => new THREE.Vector3(x - OX, 0, y - OZ)),
    false,
    'centripetal',
  );

// photographic CC0 surfaces (Poly Haven); a flat grey stands in until each one arrives
export function photoTextures() {
  const jobs = [];
  for (const [k, f] of [
    ['tBrick', 'brick'],
    ['tGrass', 'grass'],
    ['tBark', 'bark'],
    ['tAsph', 'asphalt'],
    ['tStone', 'stone'],
  ]) {
    const d = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    d.wrapS = d.wrapT = THREE.RepeatWrapping;
    d.needsUpdate = true;
    U[k].value = d;
    jobs.push(() =>
      new THREE.TextureLoader()
        .loadAsync(f + '.webp')
        .then((t) => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = 8;
          U[k].value = t;
        })
        .catch(() => {}),
    );
  }
  return () => Promise.all(jobs.map((j) => j()));
}

// settles snow on planted surfaces of an ordinary material: green ones only, or (all) whatever faces the sky
export function snowy(m, all) {
  m.onBeforeCompile = (s) => {
    s.uniforms.snow = U.snow;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float snow;')
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
  {vec3 k=diffuseColor.rgb;float sn=${all ? 'smoothstep(.15,.75,dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)))' : 'smoothstep(.005,.05,k.g-max(k.r,k.b))'};diffuseColor.rgb=mix(k,vec3(.8,.84,.9),clamp(sn*snow*1.15,0.,.93));}`,
      );
  };
  m.customProgramCacheKey = () => 'snow' + (all ? 1 : 0);
  return m;
}
