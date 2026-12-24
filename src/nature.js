// Trees with two detail levels, wind-blown grass, street lamps, weather particles, birds.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  U,
  W,
  H,
  OX,
  OZ,
  rng,
  clsAt,
  bAt,
  waterAt,
  heightAt,
  ground,
  inMap,
  curve,
  PLAT,
  STAIR,
  clamp,
  KEEP,
  solid,
  gardenXY,
  SPOT,
} from './core.js';
// species: broadleaf camphor, sweetgum (maple avenue), cherry, conifer
const SP = [
  { h: 9, r: 3.4, tr: 0.24 },
  { h: 12, r: 3, tr: 0.24 },
  { h: 5.5, r: 2.8, tr: 0.16 },
  { h: 14, r: 2.2, tr: 0.2 },
];
export const SEASON = {
  spring: {
    leaf: ['#5f8f34', '#7fa83c', '#f3b3c6', '#4f7a34'],
    ga: '#4c7a26',
    gb: '#7f9c3c',
    drop: '#f6c3d2',
    snow: 0,
  },
  summer: {
    leaf: ['#3f7029', '#4f8130', '#4b7a2c', '#3d6a2c'],
    ga: '#3f6a20',
    gb: '#6b8a30',
    drop: '',
    snow: 0,
  },
  autumn: {
    leaf: ['#6b7a3c', '#bd5a44', '#d3a33a', '#4c6236'],
    ga: '#5f7f2c',
    gb: '#8f9a42',
    drop: '#d8712a',
    snow: 0,
  },
  winter: {
    leaf: ['#4c6236', '#8a5a36', '#7a5a44', '#4e6440'],
    ga: '#6e6c3c',
    gb: '#8f8658',
    drop: '',
    snow: 0.9,
  },
};
function leafTex(k) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'),
    r = rng(40 + k);
  g.fillStyle = 'rgba(120,130,110,0)';
  g.fillRect(0, 0, 256, 256);
  const n = k == 3 ? 150 : k == 2 ? 170 : 135;
  for (let i = 0; i < n; i++) {
    const a = r() * 7,
      d = Math.sqrt(r()) * 108,
      x = 128 + Math.cos(a) * d,
      y = 128 + Math.sin(a) * d,
      l = (150 + r() * 105) | 0;
    g.save();
    g.translate(x, y);
    g.rotate(r() * 7);
    g.fillStyle = `rgb(${l},${l},${l})`;
    g.beginPath();
    if (k == 3) {
      g.ellipse(0, 0, 22, 2.6, 0, 0, 7);
      g.fill();
      g.rotate(0.5);
      g.beginPath();
      g.ellipse(0, 0, 18, 2.4, 0, 0, 7);
    } else if (k == 1) {
      for (let j = 0; j < 5; j++) {
        const b = (j - 2) * 0.62;
        g.moveTo(0, 0);
        g.lineTo(Math.cos(b - 0.2) * 8, Math.sin(b - 0.2) * 8);
        g.lineTo(Math.cos(b) * 17, Math.sin(b) * 17);
        g.lineTo(Math.cos(b + 0.2) * 8, Math.sin(b + 0.2) * 8);
      }
    } else if (k == 2) {
      for (let j = 0; j < 5; j++) {
        g.moveTo(0, 0);
        g.ellipse(Math.cos(j * 1.257) * 5, Math.sin(j * 1.257) * 5, 5, 4, j * 1.257, 0, 7);
      }
    } else g.ellipse(0, 0, 13, 6, 0, 0, 7);
    g.fill();
    g.restore();
  }
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 10, 10);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}
function treeGeo(k, near, seed) {
  const r = rng(seed),
    s = SP[k],
    G = [],
    tag = (g, v) => {
      const n = g.attributes.position.count,
        a = new Float32Array(n).fill(v);
      g.setAttribute('lf', new THREE.BufferAttribute(a, 1));
      if (!v) {
        const u = g.attributes.uv;
        for (let i = 0; i < n; i++) u.setXY(i, 0.015, 0.985);
      }
      return g.index ? g.toNonIndexed() : g;
    };
  const cy = (r0, r1, h, seg) => new THREE.CylinderGeometry(r1, r0, h, seg, 1, true).translate(0, h / 2, 0);
  const th = s.h * (k == 3 ? 0.95 : 0.6);
  G.push(tag(cy(s.tr * 1.15, s.tr * 0.35, th, near ? 7 : 4), 0));
  if (near && k != 3)
    for (let i = 0; i < 6; i++) {
      const g = cy(s.tr * 0.5, 0.03, s.h * 0.38, 5);
      g.rotateZ(0.5 + r() * 0.5);
      g.rotateY(i * 1.05 + r());
      g.translate(0, s.h * (0.24 + r() * 0.22), 0);
      G.push(tag(g, 0));
    }
  const bl = [];
  if (k == 3) {
    const m = near ? 11 : 7;
    for (let i = 0; i < m; i++) {
      const f = i / (m - 1),
        R = s.r * (1 - f * 0.86) + 0.3;
      bl.push([0, s.h * (0.16 + f * 0.84), 0, R, 0.5 + 0.15 * R, near ? Math.ceil(9 - f * 4) : 4]);
    }
  } else {
    const m = near ? 9 : 3;
    for (let i = 0; i < m; i++) {
      const a = i * 2.4 + r(),
        d = (i ? 1 : 0) * s.r * (near ? 0.62 : 0.45),
        y = k == 1 ? 0.42 + 0.5 * (i / m) : 0.52 + 0.36 * r();
      const R = s.r * (near ? 0.56 : 0.78) * (k == 1 ? 1.1 - 0.45 * (i / m) : 1);
      bl.push([
        Math.cos(a) * d * (k == 1 ? 1 - (0.5 * i) / m : 1),
        s.h * y,
        Math.sin(a) * d * (k == 1 ? 1 - (0.5 * i) / m : 1),
        R,
        R * 0.78,
        near ? 11 : 6,
      ]);
    }
  }
  const ctr = new THREE.Vector3(0, s.h * (k == 3 ? 0.4 : 0.6), 0);
  for (const [x, y, z, R, Ry, n] of bl)
    for (let i = 0; i < n; i++) {
      const sz = R * (near ? 1.25 : 1.85) * (0.8 + r() * 0.5),
        g = new THREE.PlaneGeometry(sz, sz),
        d = new THREE.Vector3().setFromSphericalCoords(
          1,
          Math.acos(1 - 1.7 * ((i + 0.5) / n)),
          i * 2.4 + r() * 0.8,
        );
      const o = new THREE.Object3D();
      o.position.set(x + d.x * R * 0.62, y + d.y * Ry * 0.62, z + d.z * R * 0.62);
      o.lookAt(
        o.position.x + d.x + (r() - 0.5) * 0.9,
        o.position.y + d.y + (r() - 0.5) * 0.9 + (k == 3 ? 1.2 : 0),
        o.position.z + d.z + (r() - 0.5) * 0.9,
      );
      o.rotateZ(r() * 6);
      o.updateMatrix();
      g.applyMatrix4(o.matrix);
      const p = g.attributes.position,
        nn = g.attributes.normal,
        v = new THREE.Vector3();
      for (let j = 0; j < 4; j++) {
        v.fromBufferAttribute(p, j).sub(ctr);
        v.x *= 1.2;
        v.normalize().add(d.clone().multiplyScalar(0.6)).normalize();
        nn.setXYZ(j, v.x, v.y, v.z);
      }
      G.push(tag(g, 0.55 + 0.45 * clamp((y + d.y * Ry) / s.h)));
    }
  return mergeGeometries(G);
}
export function makeTrees(scene) {
  const tex = SP.map((_, k) => leafTex(k)),
    mk = () =>
      SP.map((s, k) => {
        const o = { map: tex[k], alphaTest: 0.42, side: THREE.DoubleSide },
          m = new THREE.MeshLambertMaterial(o);
        m.userData.c = { value: new THREE.Color() };
        m.onBeforeCompile = (q) => {
          Object.assign(q.uniforms, {
            time: U.time,
            snow: U.snow,
            lc: m.userData.c,
            sunD: U.sun,
            sunC: U.sunCol,
            lamp: U.lamp,
            night: U.night,
            tBark: U.tBark,
            ambC: U.amb,
          });
          q.vertexShader = q.vertexShader
            .replace(
              '#include <common>',
              '#include <common>\nattribute float lf;varying float vL,vR;varying vec3 wp,wN;uniform float time;',
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>\nvL=lf;vec4 io=instanceMatrix*vec4(0.,0.,0.,1.);vR=fract(io.x*.371+io.z*.713);float sw=sin(time*1.3+io.x*.13+io.z*.1)+.5*sin(time*2.9+io.x);transformed.xz+=vec2(sw,sw*.6)*.0009*position.y*position.y;if(lf>0.)transformed+=normal*sin(time*3.1+dot(position,vec3(2.1,1.7,2.9))+io.x)*.05;wp=(instanceMatrix*vec4(transformed,1.)).xyz;wN=mat3(instanceMatrix)*normal;`,
            );
          q.fragmentShader = q.fragmentShader
            .replace(
              '#include <common>',
              '#include <common>\nvarying float vL,vR;varying vec3 wp,wN;uniform float snow,night;uniform vec3 lc,sunD,sunC;uniform sampler2D lamp,tBark;uniform vec3 ambC;',
            )
            .replace(
              '#include <map_fragment>',
              `vec4 tx=texture2D(map,vMapUv);if(vL>0.)diffuseColor.a=tx.a;vec3 lcol=lc*(.55+.75*tx.r)*mix(.35,1.1,(vL-.55)/.45);lcol=mix(lcol,lcol*vec3(1.35,.92,.55),smoothstep(.5,1.,vR)*.45);lcol*=.78+.4*fract(vR*7.);diffuseColor.rgb=vL>0.?lcol:vec3(.20,.165,.13)*(.25+1.35*texture2D(tBark,vec2(atan(wN.z,wN.x)*.32,wp.y*.55)).r);vec3 NN=normalize(wN);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),snow*smoothstep(.35,.9,NN.y)*.8);`,
            )
            .replace(
              '#include <normal_fragment_begin>',
              '#include <normal_fragment_begin>\nif(vL>0.)normal=normalize((viewMatrix*vec4(NN,0.)).xyz);',
            )
            .replace(
              '#include <emissivemap_fragment>',
              `if(vL>0.){vec3 V=normalize(wp-cameraPosition);totalEmissiveRadiance+=lcol*sunC*pow(max(dot(V,sunD),0.),3.)*.22*(1.-night);}totalEmissiveRadiance+=diffuseColor.rgb*ambC*(1.45+.45*NN.y);if(night>.01){vec2 lu=(wp.xz+vec2(${OX}.,${OZ}.))/vec2(${W}.,${H}.);totalEmissiveRadiance+=diffuseColor.rgb*texture2D(lamp,lu).r*vec3(1.,.72,.42)*night*1.6;}`,
            );
        };
        return m;
      }),
    mats = mk(),
    fmats = mats;
  const near = SP.map((_, k) => treeGeo(k, 1, k + 3)),
    far = SP.map((_, k) => treeGeo(k, 0, k + 3));
  const T = [],
    r = rng(77),
    clear = (x, z, m) => {
      for (let i = 0; i < 8; i++)
        if (bAt(x + Math.cos(i * 0.785) * m, z + Math.sin(i * 0.785) * m) > 0) return 0;
      for (const p of [...PLAT, ...STAIR])
        if (x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m) return 0;
      return !bAt(x, z);
    };
  const kp = KEEP(),
    add = (x, z, k, s) => {
      const t = [x, z, k, s * (0.8 + r() * 0.45), r() * 6.28];
      if (!kp.some((q) => Math.hypot(x - q[0], z - q[1]) < q[2]) && !solid(x, z)) T.push(t);
    };
  for (let z = -OZ + 3; z < H - OZ - 3; z += 6.7)
    for (let x = -OX + 3; x < W - OX - 3; x += 6.7) {
      const a = x + (r() - 0.5) * 5.4,
        b = z + (r() - 0.5) * 5.4;
      if (
        clsAt(a, b) != 5 ||
        clsAt(a + 3, b) == 1 ||
        clsAt(a - 3, b) == 1 ||
        clsAt(a, b + 3) == 1 ||
        clsAt(a, b - 3) == 1
      )
        continue;
      const h = Math.hypot(a - 172, b - 295);
      if (h < 13) continue;
      const q = r();
      add(a, b, q < 0.74 ? 0 : q < 0.85 ? 1 : q < 0.9 ? 2 : 3, 1);
    }
  const cl = (x, z) => x > -420 && x < -190 && z > 200 && z < 292; // keep the great lawn open
  for (let z = -OZ + 8; z < H - OZ - 8; z += 11)
    for (let x = -OX + 8; x < W - OX - 8; x += 11) {
      const a = x + (r() - 0.5) * 8,
        b = z + (r() - 0.5) * 8,
        c = clsAt(a, b);
      if ((c != 3 && c != 4) || waterAt(a, b) > 0.05 || cl(a, b) || !clear(a, b, 4.5)) continue;
      if (
        [
          [3, 0],
          [-3, 0],
          [0, 3],
          [0, -3],
        ].some(([i, j]) => {
          const v = clsAt(a + i, b + j);
          return v != 3 && v != 4;
        })
      )
        continue;
      const wt = waterAt(a + 7, b) + waterAt(a - 7, b) + waterAt(a, b + 7) + waterAt(a, b - 7),
        q = r();
      if (q > 0.62 + wt * 0.3) continue;
      add(a, b, wt > 0.2 ? (r() < 0.5 ? 3 : 0) : r() < 0.35 ? 0 : r() < 0.5 ? 1 : 2, 0.8);
    }
  for (const [k, sp, off, s] of [
    ['ringE', 1, 8.4, 10],
    ['ringW', 1, 8.4, 10],
  ]) {
    const c = curve(k),
      L = c.getLength(),
      n = (L / s) | 0;
    for (let i = 1; i < n; i++) {
      const p = c.getPointAt(i / n),
        t = c.getTangentAt(i / n);
      for (const e of [-1, 1]) {
        const x = p.x - t.z * off * e,
          z = p.z + t.x * off * e;
        if (clsAt(x, z) != 1 && clsAt(x, z) != 2 && clsAt(x, z) != 7 && clear(x, z, 2.5)) add(x, z, sp, 1);
      }
    }
  }
  for (const k of ['taihu', 'changxiang', 'kunlun', 'putuo']) {
    const c = curve(k),
      L = c.getLength(),
      n = (L / 11) | 0,
      o = { taihu: 27, changxiang: 21, kunlun: 23, putuo: 22 }[k];
    for (let i = 1; i < n; i++) {
      const p = c.getPointAt(i / n),
        t = c.getTangentAt(i / n);
      if (Math.hypot(p.x, p.z) > 1300) continue;
      for (const e of [-1, 1]) {
        const x = p.x - t.z * o * e + r() * 3,
          z = p.z + t.x * o * e + r() * 3;
        if (![1, 7, 2].includes(clsAt(x, z)) && waterAt(x, z) < 0.05 && clear(x, z, 3)) add(x, z, 0, 1);
      }
    }
  }
  for (let x = 292; x < 472; x += 8.4)
    for (const y of [(1200 + 366) / 1.9143, (1200 + 513) / 1.9143])
      if (Math.abs(x - 335) > 12) add(x - OX, y - OZ, 0, 0.95);
  for (let x = 166; x < 278; x += 9)
    for (const y of [(1200 + 402) / 1.9143, (1200 + 473) / 1.9143]) add(x - OX, y - OZ, 2, 1.1);
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) add(1200 + e * 9 - OX, 898 + i * 7 - OZ, 2, 1.25);
  // belts outside the mapped area hide its edge
  for (let i = 0; i < 1700; i++) {
    const s = i % 4,
      o = 8 + r() * r() * 230;
    let x, z;
    if (s < 2) {
      x = -OX - 60 + r() * (W + 120);
      z = s ? H - OZ + o + 26 : -OZ - o;
    } else {
      z = -OZ - 60 + r() * (H + 120);
      x = s == 2 ? -OX - o : W - OX + o;
    }
    let bad = 0;
    for (const k of ['taihu', 'changxiang', 'kunlun', 'putuo'])
      for (const p of RP[k] || (RP[k] = curve(k).getSpacedPoints(160)))
        if (Math.hypot(p.x - x, p.z - z) < 27) bad = 1;
    if (!bad) add(x, z, r() < 0.7 ? 0 : r() < 0.5 ? 1 : 3, 1);
  }
  // small ornamental trees inside the garden and around the gates (2 = ginkgo, 1 = maple, 3 = pine)
  const gd = (a, b, k, s) => {
    const q = gardenXY(a, b);
    T.push([...q, k, s, r() * 6.28]);
  };
  for (const [a, b, k, s] of [
    [558, 486, 1, 0.42],
    [640, 424, 1, 0.4],
    [646, 372, 1, 0.36],
    [486, 533, 1, 0.36],
    [434, 548, 1, 0.34],
    [520, 600, 1, 0.4],
    [430, 424, 1, 0.36],
    [460, 405, 0, 0.42],
    [495, 395, 0, 0.4],
    [404, 440, 0, 0.38],
    [660, 440, 0, 0.4],
    [540, 540, 3, 0.4],
    [626, 544, 3, 0.42],
    [690, 535, 3, 0.4],
    [812, 440, 0, 0.42],
    [808, 470, 0, 0.38],
    [690, 300, 0, 0.4],
    [715, 290, 1, 0.34],
    [800, 300, 0, 0.42],
    [500, 618, 2, 0.4],
    [450, 622, 0, 0.4],
    [590, 558, 0, 0.36],
  ])
    gd(a, b, k, s);
  {
    const g = SPOT.gate,
      u = Math.cos(g.an),
      w = Math.sin(g.an);
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const a = -7 - i * 8.5,
          c = s * 31;
        T.push([g.x + u * a - w * c - 0, g.z + w * a + u * c, 2, 0.85, r() * 6]);
      }
  }
  const C = 110,
    ch = new Map();
  for (const t of T) {
    const k = Math.floor(t[0] / C) + ',' + Math.floor(t[1] / C);
    if (!ch.has(k)) ch.set(k, []);
    ch.get(k).push(t);
  }
  const cells = [],
    o = new THREE.Object3D();
  for (const [k, l] of ch) {
    const [a, b] = k.split(',').map(Number),
      cell = { x: (a + 0.5) * C, z: (b + 0.5) * C, n: [], f: [] };
    for (let s = 0; s < 4; s++) {
      const q = l.filter((t) => t[2] == s);
      if (!q.length) continue;
      for (let i = q.length - 1; i > 0; i--) {
        const j = (r() * (i + 1)) | 0;
        [q[i], q[j]] = [q[j], q[i]];
      }
      for (const [gs, ar] of [
        [near, 'n'],
        [far, 'f'],
      ]) {
        const m = new THREE.InstancedMesh(gs[s], (ar == 'n' ? mats : fmats)[s], q.length);
        m.userData.n = q.length;
        q.forEach((t, i) => {
          o.position.set(t[0], heightAt(t[0], t[1]) - 0.15, t[1]);
          o.rotation.set(0, t[4], 0);
          o.scale.set(t[3], t[3] * (0.9 + (t[4] % 1) * 0.25), t[3]);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        });
        m.castShadow = true;
        m.receiveShadow = ar == 'n';
        m.computeBoundingSphere();
        m.visible = false;
        scene.add(m);
        cell[ar].push(m);
      }
    }
    cells.push(cell);
  }
  return {
    count: T.length,
    list: T,
    season(s) {
      mats.forEach((m, k) => m.userData.c.value.set(s.leaf[k]));
    },
    update(p, R) {
      for (const c of cells) {
        const d = Math.hypot(
            Math.max(0, Math.abs(c.x - p.x) - C / 2),
            Math.max(0, Math.abs(c.z - p.z) - C / 2),
            Math.max(0, p.y - 20),
          ),
          n = (c.near = d < R),
          o = Math.min(1, 0.02 + d / 1000),
          k = clamp(1.3 - d / 1300, 0.55, 1);
        for (const m of c.n) {
          m.visible = n;
          m.renderOrder = o;
        }
        for (const m of c.f) {
          m.visible = !n;
          m.renderOrder = o;
          m.count = Math.ceil(m.userData.n * k);
        }
      }
    },
    lite() {
      for (const c of cells)
        if (c.near) {
          for (const m of c.n) m.visible = false;
          for (const m of c.f) m.visible = true;
        }
    },
  };
}
const RP = {};
export function makeGrass(scene, NN, NF) {
  const cp = { value: new THREE.Vector3() },
    cn = { value: new THREE.Vector3() },
    Rn = { value: 20 },
    R = { value: 46 },
    fl = { value: 0 };
  const mk = (N, far) => {
    const g = new THREE.InstancedBufferGeometry(),
      p = [],
      ix = [];
    for (const [b, a] of [
      [0, 0],
      [1, 1.2],
      [2, 2.5],
    ]) {
      const c = Math.cos(a),
        s = Math.sin(a),
        dx = [-0.02, 0.04, -0.05][b],
        dz = [0.03, -0.04, 0.02][b],
        o = b * (far ? 3 : 5);
      for (const [x, y] of far
        ? [
            [-0.034, 0],
            [0.034, 0],
            [0, 1],
          ]
        : [
            [-0.022, 0],
            [0.022, 0],
            [-0.016, 0.5],
            [0.016, 0.5],
            [0, 1],
          ])
        p.push(x * c + dx * 2, y, x * s + dz * 2);
      far ? ix.push(o, o + 1, o + 2) : ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setIndex(ix);
    const a = new Float32Array(N * 4),
      r = rng(far ? 19 : 9);
    for (let i = 0; i < a.length; i++) a[i] = r();
    g.setAttribute('ia', new THREE.InstancedBufferAttribute(a, 4));
    g.instanceCount = N;
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.45 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, {
        cp: far ? cp : cn,
        R: far ? R : Rn,
        cn,
        Rn,
        fl,
        time: U.time,
        hT: U.hTex,
        sA: U.splatA,
        sB: U.splatB,
        noise: U.noise,
        gA: U.grassA,
        gB: U.grassB,
        snow: U.snow,
        sunD: U.sun,
        sunC: U.sunCol,
        night: U.night,
      });
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 ia;uniform vec3 cp,cn;uniform float R,Rn,time;uniform sampler2D hT,sA,sB,noise;varying vec3 vC;varying float vy,vf;varying vec3 wp;',
        )
        .replace(
          '#include <beginnormal_vertex>',
          'vec3 objectNormal=normalize(vec3((ia.z-.5)*.5,1.,(ia.w-.5)*.5));',
        )
        .replace(
          '#include <begin_vertex>',
          `vec2 b=ia.xy*2.*R;vec2 q=cp.xz+mod(b-cp.xz,2.*R)-R;vec2 uv2=(q+vec2(${OX}.,${OZ}.))/vec2(${W}.,${H}.);vec4 A=texture2D(sA,uv2),B=texture2D(sB,uv2);float ok=smoothstep(.72,.9,A.b)+.42*smoothstep(.8,.95,A.a)*step(.4,ia.z);ok*=step(B.a,.12)*step(max(A.r,A.g),.12)*step(0.,uv2.x)*step(uv2.x,1.)*step(0.,uv2.y)*step(uv2.y,1.);
      float d=distance(q,cp.xz)/R;float n=texture2D(noise,q*.02).g,hh=(.16+.3*n*n+.12*ia.z+.5*smoothstep(.03,.12,B.a))*smoothstep(1.,.72,d)*ok${far ? '*smoothstep(.7,.97,distance(q,cn.xz)/Rn)' : ''};float an=ia.w*6.28;vec3 t=position;t.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*t.xz*(1.+d*1.6);t.y*=hh;float wv=texture2D(noise,q*.012+time*vec2(.035,.02)).r-.45;t.xz+=(vec2(wv,wv*.6)*1.1+(ia.zw-.5)*.35)*position.y*position.y*hh*1.6;vy=position.y;vf=ia.z;
      vec3 transformed=vec3(q.x,texture2D(hT,uv2).r-.03,q.y)+t;if(hh<.02)transformed.y-=50.;wp=transformed;`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vy,vf;varying vec3 wp;uniform vec3 gA,gB,sunD,sunC;uniform sampler2D noise;uniform float snow,fl,night;',
        )
        .replace(
          '#include <map_fragment>',
          `float n1=texture2D(noise,wp.xz*.013).r,n3=texture2D(noise,wp.xz*.11).g;vec3 c=mix(gA,gB,clamp(n1*.8+n3*.7-.3,0.,1.));c*=mix(.62,1.5,vy);c=mix(c,c*vec3(1.25,1.1,.7),step(.75,vf)*vy);if(fl>0.&&vf>.965&&vy>.7)c=vf>.985?vec3(.85,.7,.12):vec3(.75,.7,.85);diffuseColor.rgb=mix(c,vec3(.8,.84,.9),snow*smoothstep(.3,1.,vy)*.8);`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',
        )
        .replace(
          '#include <emissivemap_fragment>',
          'totalEmissiveRadiance+=diffuseColor.rgb*sunC*pow(max(dot(normalize(wp-cameraPosition),sunD),0.),4.)*.25*vy*(1.-night);',
        );
    };
    const q = new THREE.Mesh(g, m);
    q.frustumCulled = false;
    q.receiveShadow = true;
    q.layers.set(1);
    q.renderOrder = far ? 1.6 : 1.5;
    scene.add(q);
    return q;
  };
  const a = mk(NN, 0),
    b = mk(NF, 1);
  return {
    meshes: [a, b],
    cp,
    cn,
    R,
    Rn,
    fl,
    set(n, f, r) {
      a.geometry.instanceCount = n;
      b.geometry.instanceCount = f;
      R.value = r;
    },
    show(v) {
      a.visible = b.visible = v;
    },
  };
}
export function makeLamps(scene) {
  const L = [],
    r = rng(4),
    kp = KEEP(),
    ok = (x, z) =>
      inMap(x, z, 4) &&
      bAt(x, z) == 0 &&
      waterAt(x, z) < 0.02 &&
      !solid(x, z) &&
      !kp.some((q) => Math.hypot(x - q[0], z - q[1]) < q[2] * 0.8);
  const c0 = (k, s, o) => {
    const c = curve(k),
      n = (c.getLength() / s) | 0;
    for (let i = 1; i < n; i++) {
      const p = c.getPointAt(i / n),
        t = c.getTangentAt(i / n),
        e = i % 2 ? 1 : -1;
      const x = p.x - t.z * o * e,
        z = p.z + t.x * o * e;
      if (ok(x, z)) L.push([x, z, Math.atan2(t.z * e, -t.x * e) + Math.PI / 2 + Math.PI, o > 12 ? 9 : 5.6]);
    }
  };
  c0('ringE', 26, 6);
  c0('ringW', 26, 6);
  c0('taihu', 34, 20.5);
  c0('changxiang', 34, 15.5);
  c0('kunlun', 34, 17.5);
  c0('putuo', 34, 16.5);
  for (let z = -OZ + 10; z < H - OZ - 10; z += 17)
    for (let x = -OX + 30; x < W - OX - 10; x += 17) {
      const a = x + (r() - 0.5) * 6,
        b = z + (r() - 0.5) * 6;
      if (clsAt(a, b) == 2 && ok(a, b) && heightAt(a, b) < 1) L.push([a, b, r() * 6, 4]);
    }
  const post = mergeGeometries([
      new THREE.CylinderGeometry(0.05, 0.09, 1, 6).translate(0, 0.5, 0),
      new THREE.BoxGeometry(0.9, 0.02, 0.12).translate(0.42, 0.995, 0),
    ]),
    head = new THREE.BoxGeometry(0.6, 0.012, 0.2).translate(0.65, 0.982, 0);
  const pm = new THREE.InstancedMesh(
      post,
      new THREE.MeshStandardMaterial({ color: 0x2c2d30, roughness: 0.5, metalness: 0.5 }),
      L.length,
    ),
    hm = new THREE.MeshStandardMaterial({ color: 0xddddcc, emissive: 0xffc98a, emissiveIntensity: 0 }),
    he = new THREE.InstancedMesh(head, hm, L.length),
    o = new THREE.Object3D();
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'lighter';
  const gp = [];
  L.forEach(([x, z, a, h], i) => {
    o.position.set(x, ground(x, z), z);
    o.rotation.set(0, -a, 0);
    o.scale.set(1, h, 1);
    o.updateMatrix();
    pm.setMatrixAt(i, o.matrix);
    he.setMatrixAt(i, o.matrix);
    const R = h * 2.3,
      q = g.createRadialGradient(x + OX, z + OZ, 0, x + OX, z + OZ, R);
    q.addColorStop(0, 'rgba(255,255,255,.8)');
    q.addColorStop(0.3, 'rgba(255,255,255,.32)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.fillRect(x + OX - R, z + OZ - R, 2 * R, 2 * R);
    gp.push(x + Math.cos(a) * 0.65, ground(x, z) + h * 0.97, z + Math.sin(a) * 0.65);
  });
  pm.castShadow = true;
  scene.add(pm, he);
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  U.lamp.value = t;
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
  const pts = new THREE.Points(
    pg,
    new THREE.ShaderMaterial({
      uniforms: { n: U.night, s: { value: 900 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'uniform float s,n;varying float a;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(s*2.6/-p.z,90.);a=n*clamp(900./-p.z*.4,0.,1.);if(n<.01)gl_Position=vec4(9.);}',
      fragmentShader:
        'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float g=pow(max(1.-d,0.),3.);gl_FragColor=vec4(vec3(1.,.7,.4)*g*a*.9,1.);}',
    }),
  );
  pts.frustumCulled = false;
  scene.add(pts);
  return {
    n: L.length,
    update() {
      hm.emissiveIntensity = U.night.value * 9;
    },
    list: L,
  };
}
export function makeWeather(scene) {
  const N = 5200,
    g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(N * 4),
    r = rng(2);
  for (let i = 0; i < a.length; i++) a[i] = r();
  g.setAttribute('ia', new THREE.InstancedBufferAttribute(a, 4));
  const u = {
    time: U.time,
    mode: { value: 0 },
    col: { value: new THREE.Color() },
    cp: { value: new THREE.Vector3() },
    li: { value: 1 },
  };
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      side: 2,
      vertexShader: `attribute vec4 ia;uniform float time,mode;uniform vec3 cp;varying vec2 q;varying float al;void main(){float B=mode<.5?34.:mode<1.5?26.:30.;float sp=mode<.5?1.1:mode<1.5?19.:1.7;vec3 o=ia.xyz*B;o.y-=time*sp*(.75+.5*ia.w);if(mode<.5||mode>1.5){o.x+=sin(time*.8+ia.w*40.)*1.2+time*.9;o.z+=cos(time*.6+ia.w*70.)*1.;}else o.x+=time*2.;vec3 c=cp;o=c+mod(o-c,B)-B*.5;vec4 p=viewMatrix*vec4(o,1.);q=position.xy;
     if(mode>.5&&mode<1.5){vec3 up=(viewMatrix*vec4(-.1,1.,0.,0.)).xyz;vec3 sd=normalize(cross(up,p.xyz));p.xyz+=up*q.y*.34+sd*q.x*.006*(1.+length(p.xyz)*.12);al=.3;}else{float s=mode<.5?.055:.032,t=time*3.*ia.w+ia.x*30.;vec2 k=mode<.5?vec2(q.x*cos(t),q.y*(.6+.4*sin(t*1.3))):q;p.xy+=mat2(cos(t),sin(t),-sin(t),cos(t))*k*s;al=.95;}
     al*=smoothstep(2.,5.,-p.z)*smoothstep(B*.5,B*.3,length(o-c));gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform vec3 col;uniform float li;varying vec2 q;varying float al;void main(){float d=length(q);if(d>1.)discard;gl_FragColor=vec4(col*li,al*(1.-smoothstep(.6,1.,d)));}`,
    }),
  );
  m.frustumCulled = false;
  m.layers.set(1);
  scene.add(m);
  return {
    mesh: m,
    u,
    set(mode, n, c) {
      m.visible = n > 0;
      u.mode.value = mode;
      g.instanceCount = n;
      u.col.value.set(c);
    },
  };
}
