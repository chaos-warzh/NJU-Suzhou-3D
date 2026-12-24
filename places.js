// Places modelled one by one from photographs: East Gate and engraved stone, tram terminus, west and south gates,
// the shop street with its rectangular pools, the North Building garden, and the lake pavilion, bridge and causeway.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  U,
  OX,
  OZ,
  rng,
  curve,
  heightAt,
  solidFill,
  DECKS,
  deckAt,
  SPOT,
  gardenXY,
  POOLS,
  snowy,
} from './core.js';
// ginkgo leaf outline, used for the centre of the motto line and for the teleport points
export function leafGeo(s = 1) {
  const h = new THREE.Shape();
  h.moveTo(-0.035, -1);
  h.quadraticCurveTo(-0.05, -0.6, -0.06, -0.42);
  h.bezierCurveTo(-0.3, -0.3, -0.85, -0.12, -1.02, 0.18);
  h.bezierCurveTo(-1, 0.42, -0.82, 0.55, -0.62, 0.58);
  h.quadraticCurveTo(-0.5, 0.72, -0.34, 0.68);
  h.quadraticCurveTo(-0.2, 0.76, -0.09, 0.66);
  h.lineTo(0, 0.2);
  h.lineTo(0.09, 0.66);
  h.quadraticCurveTo(0.2, 0.76, 0.34, 0.68);
  h.quadraticCurveTo(0.5, 0.72, 0.62, 0.58);
  h.bezierCurveTo(0.82, 0.55, 1, 0.42, 1.02, 0.18);
  h.bezierCurveTo(0.85, -0.12, 0.3, -0.3, 0.06, -0.42);
  h.quadraticCurveTo(0.05, -0.6, 0.05, -1);
  h.closePath();
  const g = new THREE.ExtrudeGeometry(h, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 1,
    curveSegments: 8,
  });
  g.translate(0, 0, -0.05);
  g.scale(s, s, s);
  return g;
}
const S = 1340 / 700,
  X = (x) => x / S - OX,
  Z = (y) => y / S - OZ,
  TAU = Math.PI * 2;
export function makePlaces(scene, K) {
  const parts = [],
    r = rng(31),
    { box, swept, hallS, pav, tri3 } = K;
  // coloured solids, merged into one mesh at the end
  const add = (g, c, x, y, z, ry = 0) => {
    g = g.index ? g.toNonIndexed() : g;
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    for (const k of Object.keys(g.attributes)) if (k != 'position' && k != 'normal') g.deleteAttribute(k);
    const q = new THREE.Color(c),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      a[i * 3] = q.r;
      a[i * 3 + 1] = q.g;
      a[i * 3 + 2] = q.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    parts.push(g);
  };
  const B = (x, z, lx, lz, an, y, h, c) => add(new THREE.BoxGeometry(lx, h, lz), c, x, y + h / 2, z, -an);
  const cyl = (x, z, r0, r1, y, h, c, n = 10) =>
    add(new THREE.CylinderGeometry(r1, r0, h, n), c, x, y + h / 2, z);
  const frame = (x, z, an) => {
    const u = Math.cos(an),
      w = Math.sin(an);
    return {
      an,
      p: (a, c) => [x + u * a - w * c, z + w * a + u * c],
      B(a, c, la, lc, y, h, col) {
        const q = this.p(a, c);
        B(...q, la, lc, an, y, h, col);
      },
    };
  };
  const flat = (pts, y, c, o = 1, opt = {}) => {
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))),
      g = new THREE.ShapeGeometry(s);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({
        color: c,
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -o,
        polygonOffsetUnits: -o * 2,
        ...opt,
      }),
    );
    {
      const q = new THREE.Color(c);
      if (q.g > q.r && q.g > q.b) snowy(m.material);
    }
    m.position.y = y;
    m.receiveShadow = true;
    m.renderOrder = 2.1 + o * 0.05;
    scene.add(m);
    return m;
  };
  // ground patterns, repeated in metres
  const pat = (m, f) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    f(c.getContext('2d'), rng(9));
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / m, 1 / m);
    t.anisotropy = 8;
    return t;
  };
  const MOSS = {
      map: pat(5, (g, q) => {
        g.fillStyle = '#b8bfa8';
        g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 5200; i++) {
          g.fillStyle = q() < 0.5 ? 'rgba(60,80,30,.3)' : 'rgba(235,240,190,.3)';
          g.fillRect(q() * 256, q() * 256, 2 + q() * 3, 2 + q() * 3);
        }
      }),
    },
    PEB = {
      map: pat(1.5, (g, q) => {
        g.fillStyle = '#8f897c';
        g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 900; i++) {
          const v = (150 + q() * 90) | 0;
          g.fillStyle = `rgb(${v},${v - 8},${v - 24})`;
          g.beginPath();
          g.ellipse(q() * 256, q() * 256, 4 + q() * 3, 3 + q() * 2, q() * 3, 0, 7);
          g.fill();
        }
        g.strokeStyle = '#4b4a47';
        g.lineWidth = 7;
        for (const [x, y] of [
          [0, 0],
          [256, 0],
          [0, 256],
          [256, 256],
          [128, 128],
        ])
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2 + Math.PI / 4;
            g.beginPath();
            g.arc(x + Math.cos(a) * 32, y + Math.sin(a) * 32, 32, a - 2, a + 2);
            g.stroke();
          }
        g.beginPath();
        g.moveTo(128, 0);
        g.lineTo(256, 128);
        g.lineTo(128, 256);
        g.lineTo(0, 128);
        g.closePath();
        g.stroke();
      }),
    },
    SLAB = {
      map: pat(3.2, (g, q) => {
        g.fillStyle = '#8a8a8a';
        g.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 4; y++)
          for (let x = 0; x < 2; x++) {
            const v = (205 + q() * 50) | 0;
            g.fillStyle = `rgb(${v},${v},${v})`;
            g.fillRect(((x * 128 + (y & 1) * 64) % 256) + 1, y * 64 + 1, 126, 62);
          }
        for (let i = 0; i < 2500; i++) {
          g.fillStyle = `rgba(${q() < 0.5 ? '0,0,0' : '255,255,255'},.08)`;
          g.fillRect(q() * 256, q() * 256, 2, 2);
        }
      }),
    };
  const strip = (pts, w, y, c, o, opt) => {
    const c3 = new THREE.CatmullRomCurve3(
        pts.map(([x, z]) => new THREE.Vector3(x, 0, z)),
        false,
        'centripetal',
      ),
      n = Math.max(8, (c3.getLength() / 2) | 0),
      a = [],
      b = [];
    for (let i = 0; i <= n; i++) {
      const p = c3.getPointAt(i / n),
        t = c3.getTangentAt(i / n);
      a.push([p.x - (t.z * w) / 2, p.z + (t.x * w) / 2]);
      b.unshift([p.x + (t.z * w) / 2, p.z - (t.x * w) / 2]);
    }
    return flat([...a, ...b], y, c, o, opt);
  };
  const waterM = new THREE.MeshStandardMaterial({
    color: 0x2f4b42,
    roughness: 0.06,
    metalness: 0.35,
    envMapIntensity: 1.3,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -6,
  });
  const pond = (pts, y) => {
    const m = flat(pts, y, 0, 2);
    m.material = waterM;
    return m;
  };
  // lettering
  const sign = (
    t,
    w,
    h,
    x,
    y,
    z,
    ry,
    {
      bg,
      fg = '#fff',
      font = '700',
      fam = '"Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif',
      sub,
      band,
      k = 0.62,
      sp = 0,
      glow = 0.15,
    } = {},
  ) => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = Math.round((1024 * h) / w);
    const g = c.getContext('2d');
    const draw = () => {
      g.clearRect(0, 0, c.width, c.height);
      if (bg) {
        g.fillStyle = bg;
        g.fillRect(0, 0, c.width, c.height);
      }
      if (band) {
        g.fillStyle = band[0];
        g.fillRect(0, 0, c.width, c.height * 0.2);
        g.fillStyle = '#fff';
        g.font = `600 ${c.height * 0.13}px sans-serif`;
        g.textAlign = 'right';
        g.textBaseline = 'middle';
        g.fillText(band[1], c.width * 0.96, c.height * 0.1);
      }
      g.fillStyle = fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const s = c.height * k,
        cy = sub ? c.height * (band ? 0.53 : 0.4) : c.height * 0.52;
      g.font = `${font} ${s}px ${fam}`;
      if (sp) {
        const n = [...t];
        n.forEach((q, i) => g.fillText(q, c.width / 2 + (i - (n.length - 1) / 2) * s * sp, cy));
      } else g.fillText(t, c.width / 2, cy, c.width * 0.94);
      if (sub) {
        g.font = `600 ${c.height * 0.15}px sans-serif`;
        g.fillText(sub, c.width / 2, c.height * 0.84, c.width * 0.94);
      }
    };
    draw();
    const tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    document.fonts
      ?.load(`${font} 40px ${fam}`, t)
      .then((f) => {
        if (f.length) {
          draw();
          tx.needsUpdate = true;
        }
      })
      .catch(() => {});
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        map: tx,
        emissiveMap: tx,
        emissive: 0xffffff,
        emissiveIntensity: glow,
        transparent: !bg,
        alphaTest: bg ? 0 : 0.35,
        roughness: 0.5,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    m.position.set(x, y, z);
    m.rotation.y = ry;
    scene.add(m);
    return m;
  };
  const brush = '"Ma Shan Zheng","STXingkai","Xingkai SC","Noto Serif SC","Noto Serif CJK SC",serif';
  // ---- weathered granite boulder with gilded engraving, about 10.5 x 3.2 m
  const gran = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d'),
      q = rng(5);
    g.fillStyle = '#a99c8b';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 60; i++) {
      const x = q() * 512,
        y = q() * 512,
        R = 30 + q() * 110,
        z = g.createRadialGradient(x, y, 0, x, y, R),
        k = q() < 0.5 ? '120,96,80' : '190,182,168';
      z.addColorStop(0, `rgba(${k},.35)`);
      z.addColorStop(1, `rgba(${k},0)`);
      g.fillStyle = z;
      g.fillRect(0, 0, 512, 512);
    }
    for (let i = 0; i < 26000; i++) {
      const v = q();
      g.fillStyle =
        v < 0.4 ? 'rgba(70,60,54,.35)' : v < 0.7 ? 'rgba(225,215,200,.35)' : 'rgba(150,105,85,.3)';
      g.fillRect(q() * 512, q() * 512, 1 + q() * 2, 1 + q() * 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  })();
  function boulder(x, z, ry, y = 0, k = 1) {
    const g = new THREE.IcosahedronGeometry(1, 14),
      p = g.attributes.position,
      uv = [],
      n3 = (a, b, c) =>
        Math.sin(a * 2.1 + b * 1.3) * 0.5 +
        Math.sin(b * 3.7 - c * 2.9 + a) * 0.3 +
        Math.sin(a * 6.1 + c * 5.3) * 0.14 +
        Math.sin(b * 11 + a * 9) * 0.05;
    for (let i = 0; i < p.count; i++) {
      let a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i);
      const n = 1 + 0.13 * n3(a * 1.4, b * 1.8, c * 1.6),
        top = b > 0 ? 1 - 0.16 * Math.max(0, -a) - 0.1 * Math.max(0, a - 0.5) + 0.05 * Math.sin(a * 7) : 1;
      const sx = Math.sign(a) * Math.pow(Math.abs(a), 0.82),
        X_ = sx * 5.25 * n,
        Y_ = Math.max(-0.35, (b * 0.5 + 0.5) * 3.35 * top * n - 0.1),
        Zb = c * 1.35 * n,
        Z_ = Math.max(-1, Math.min(0.92 + 0.05 * n3(X_ * 0.8, Y_ * 1.3, 2), Zb * 1.25));
      p.setXYZ(i, X_ * k, Y_ * k, Z_ * k);
      uv.push(X_ / 3.2, Y_ / 3.2 + Z_ * 0.2);
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(
      g,
      new THREE.MeshStandardMaterial({ map: gran, bumpMap: gran, bumpScale: 2.5, roughness: 0.92 }),
    );
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    const d = k * 1.03,
      s = (dx, dy, c, e) => {
        const q = sign(
          '南京大学',
          7.4 * k,
          1.7 * k,
          x + Math.sin(ry) * (d + e) + Math.cos(ry) * dx,
          y + 1.72 * k + dy,
          z + Math.cos(ry) * (d + e) - Math.sin(ry) * dx,
          ry,
          { fg: c, fam: brush, font: '400', k: 0.82, sp: 1.42, glow: 0.32 },
        );
        q.material.roughness = 0.35;
        return q;
      };
    s(0.035, -0.035, '#3b2a18', 0);
    const q = s(0, 0, '#d9a63a', 0.012);
    q.material.metalness = 0.55;
    solidFill(
      x - 4.8 * k * Math.abs(Math.cos(ry)) - 1,
      z - 4.8 * k * Math.abs(Math.sin(ry)) - 1,
      x + 4.8 * k * Math.abs(Math.cos(ry)) + 1,
      z + 4.8 * k * Math.abs(Math.sin(ry)) + 1,
    );
  }
  const ell = (f, a, c, ra, rc, n = 28, e = 0.6) =>
    Array.from({ length: n }, (_, i) => {
      const t = (i / n) * TAU,
        u = Math.cos(t),
        w = Math.sin(t);
      return f.p(a + Math.sign(u) * Math.abs(u) ** e * ra, c + Math.sign(w) * Math.abs(w) ** e * rc);
    });
  const island = (f, a, c, ra, rc, green = 1) => {
    const g = new THREE.ExtrudeGeometry(
      new THREE.Shape(ell(f, a, c, ra, rc).map(([x, z]) => new THREE.Vector2(x, -z))),
      { depth: 0.2, bevelEnabled: false },
    );
    g.rotateX(-Math.PI / 2);
    add(g, '#c3bfb5', 0, 0, 0);
    if (green) flat(ell(f, a, c, ra - 0.45, rc - 0.45), 0.215, 0x54792f);
  };
  const shrubs = [],
    shrub = (x, z, s, c = '#4f7a2e', y = 0, h = 0.8) => shrubs.push([x, y + s * h * 0.45, z, s, s * h, c]);
  // white stone balustrade along a polyline, as on the bridges and the lake terrace
  const balus = (pts, y = 0, h = 1.05, gap = 2.2) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]],
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        L = Math.hypot(dx, dz),
        n = Math.max(1, Math.round(L / gap)),
        an = Math.atan2(dz, dx);
      for (let k = 0; k <= n; k++) {
        if (k == n && i < pts.length - 2) break;
        const x = a[0] + (dx * k) / n,
          z = a[1] + (dz * k) / n;
        B(x, z, 0.24, 0.24, an, y, h + 0.12, '#dedad0');
        add(new THREE.CylinderGeometry(0.1, 0.14, 0.22, 6), '#e6e2d8', x, y + h + 0.22, z);
      }
      const mx = (a[0] + b[0]) / 2,
        mz = (a[1] + b[1]) / 2;
      B(mx, mz, L, 0.16, an, y + h - 0.16, 0.16, '#dedad0');
      B(mx, mz, L, 0.12, an, y + 0.08, h * 0.5, '#d3cfc4');
    }
  };

  // ================= East Gate: three islands across the road, name stone in the middle, guard houses either side
  {
    const G = SPOT.gate,
      f = frame(G.x, G.z, G.an),
      ry = Math.atan2(Math.cos(G.an), Math.sin(G.an));
    island(f, 1, 0, 5.2, 7.6);
    boulder(...f.p(0, 0), ry, 0.12);
    for (let i = 0; i < 46; i++) {
      const c = (r() - 0.5) * 13,
        a = 1.9 + r() * 2.6;
      shrub(...f.p(a, c), 0.38 + r() * 0.3, ['#d86a8e', '#e0a23a', '#4f7a2e', '#c84f6d'][i & 3], 0.2, 0.75);
    }
    for (let i = 0; i < 12; i++) shrub(...f.p(-2.6 - r(), (r() - 0.5) * 11), 0.7 + r() * 0.5, '#3f6a2a', 0.2);
    for (const s of [-1, 1]) {
      const c = s * 15;
      island(f, 0, c, 7.6, 3.1);
      // guard house: brick plinth, glass box, thin over-sailing roof
      f.B(0, c, 5.4, 3.2, 0.2, 0.75, '#77716a');
      f.B(0, c, 5.2, 3, 0.95, 1.85, '#1c2529');
      for (const a of [-2.6, -0.9, 0.9, 2.6])
        for (const e of [-1.55, 1.55]) f.B(a, c + e, 0.12, 0.1, 0.2, 2.75, '#3b3d40');
      f.B(0, c, 8.6, 5.2, 2.95, 0.28, '#d8d6d0');
      f.B(0, c, 8.3, 4.9, 2.85, 0.1, '#34373a');
      f.B(3.2, c, 0.9, 3.1, 0.2, 2.7, '#77716a');
      f.B(-3.2, c, 0.9, 3.1, 0.2, 2.7, '#77716a');
      solidFill(...f.p(0, c).map((v) => v - 3), ...f.p(0, c).map((v) => v + 3));
      // lanes: barrier posts, arms, card readers and pedestrian gates
      for (const q of [c - s * 3.6, c + s * 3.6]) {
        f.B(1.2, q, 0.38, 0.38, 0, 1.15, '#e8e8e6');
        const arm = q < c ? -1 : 1;
        for (let i = 0; i < 6; i++)
          f.B(1.2, q + arm * (0.5 + i * 0.62), 0.09, 0.62, 0.98, 0.12, i & 1 ? '#f1f1ef' : '#c8382c');
        f.B(-1.4, q, 0.3, 0.3, 0, 1.35, '#2a2d31');
      }
      for (let i = 0; i < 4; i++) {
        const q = s * (22.2 + i * 1.15);
        f.B(0, q, 1.5, 0.22, 0, 1.05, '#c9ccce');
        f.B(0, q + s * 0.5, 0.06, 0.62, 0.35, 0.55, '#6fa7b5');
      }
      // stone fence with carved panels closing off the sides
      for (let i = 0; i < 5; i++) {
        const q = s * (28 + i * 3.1);
        f.B(0, q - s * 1.5, 0.6, 0.6, 0, 2.5, '#d9d5ca');
        f.B(0, q, 0.24, 2.6, 0.15, 1.75, '#cfcabd');
        f.B(0.13, q, 0.05, 2.1, 0.45, 1.15, '#e6e2d7');
        f.B(0, q, 0.34, 2.7, 1.9, 0.16, '#dedad0');
      }
      f.B(0, s * 42.2, 0.6, 0.6, 0, 2.5, '#d9d5ca');
    }
    {
      const q = [
        [1631, 681],
        [1647, 673],
        [1683, 739],
        [1667, 747],
      ].map(([a, b]) => [X(a), Z(b)]);
      pond(q, 0.12);
      {
        const c = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2];
        for (let u = -1; u <= 1; u += 0.06)
          for (let v = -1; v <= 1; v += 0.06) {
            const e = [(q[1][0] - q[0][0]) / 2, (q[1][1] - q[0][1]) / 2],
              f = [(q[3][0] - q[0][0]) / 2, (q[3][1] - q[0][1]) / 2],
              x = c[0] + e[0] * u + f[0] * v,
              z = c[1] + e[1] * u + f[1] * v;
            solidFill(x - 0.4, z - 0.4, x + 0.4, z + 0.4);
          }
      }
      for (let i = 0; i < 4; i++) {
        const a = q[i],
          b = q[(i + 1) % 4],
          dx = b[0] - a[0],
          dz = b[1] - a[1];
        B(
          (a[0] + b[0]) / 2,
          (a[1] + b[1]) / 2,
          Math.hypot(dx, dz) + 0.4,
          0.4,
          Math.atan2(dz, dx),
          0,
          0.2,
          '#4a4b4d',
        );
      }
    }
    // the road bridge just outside, with its white balustrades
    for (const s of [-1, 1]) balus([f.p(14, s * 17.6), f.p(74, s * 17.6)]);
    sign(
      '南京大学苏州校区东门',
      9,
      0.8,
      ...(() => {
        const q = f.p(2.72, 15);
        return [q[0], 3.1, q[1]];
      })(),
      ry,
      { fg: '#4b2170', k: 0.7, bg: '#eceae4' },
    );
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const q = f.p(9 + i * 3, s * 24.5);
        cyl(...q, 0.09, 0.07, 0, 0.9, '#d7d3c8', 8);
      }
  }

  // ================= South stone, in front of the academic exchange centre
  {
    const p = SPOT.stone2;
    boulder(p.x, p.z, p.ry, 0.02);
    for (let i = 0; i < 26; i++)
      shrub(
        p.x + (r() - 0.5) * 15,
        p.z - 2.6 - r() * 2.4,
        0.6 + r() * 0.7,
        ['#3f6a2a', '#547f31', '#7d3a2c'][i % 3],
      );
  }

  // ================= Tram terminus "NJU East": island platform in the median of Putuoshan Road
  {
    const c = curve('tram5'),
      L = c.getLength(),
      P = c.getPointAt(SPOT.st / L),
      t = c.getTangentAt(SPOT.st / L),
      an = Math.atan2(t.z, t.x),
      f = frame(P.x, P.z, an),
      W_ = 4.2,
      L_ = 38;
    SPOT.station = { x: P.x, z: P.z, an };
    f.B(0, 0, L_, W_, -0.2, 0.5, '#b9b6ae');
    f.B(0, 0, L_ - 0.3, W_ - 0.3, 0.3, 0.03, '#8f8c86');
    for (const s of [-1, 1]) {
      f.B(0, s * (W_ / 2 - 0.5), L_ - 1, 0.36, 0.33, 0.012, '#d9b13a');
      f.B(0, s * (W_ / 2 - 0.08), L_, 0.16, 0.3, 0.035, '#e8e6e0');
    }
    for (let i = 0; i < 4; i++)
      f.B(-L_ / 2 - 0.5 - i * 0.75, 0, 0.75, W_ - 0.6, -0.2, 0.4 - i * 0.1, '#a7a49c'); // ramp to the gate side
    const col = '#54585d';
    for (let i = 0; i < 7; i++) {
      const a = -15 + i * 5;
      f.B(a, 0, 0.26, 0.26, 0.3, 3.3, col);
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(0.14, 0.14, 2.2);
        g.rotateX(s * 0.17);
        add(
          g,
          col,
          ...(() => {
            const q = f.p(a, s * 1.15);
            return [q[0], 3.86, q[1]];
          })(),
          -an,
        );
      }
    }
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(33, 0.12, 2.75);
      g.rotateX(s * 0.17);
      add(
        g,
        '#d5d8da',
        ...(() => {
          const q = f.p(0, s * 1.3);
          return [q[0], 4.02, q[1]];
        })(),
        -an,
      );
      f.B(0, s * 2.66, 33, 0.1, 4.1, 0.26, '#5b2a86');
    }
    f.B(0, 0, 33, 0.5, 3.72, 0.14, '#3b3e42');
    // air-conditioned waiting room
    const gl = new THREE.Mesh(
      new THREE.BoxGeometry(9, 2.3, 2.2),
      new THREE.MeshStandardMaterial({
        color: 0x8fb2ba,
        transparent: true,
        opacity: 0.34,
        roughness: 0.05,
        metalness: 0.2,
        depthWrite: false,
      }),
    );
    gl.position.set(P.x, 1.5, P.z);
    gl.rotation.y = -an;
    scene.add(gl);
    f.B(0, 0, 9.1, 2.3, 2.62, 0.14, '#3b3e42');
    f.B(0, 0, 9.1, 2.3, 0.3, 0.1, '#3b3e42');
    for (const a of [-4.5, -1.5, 1.5, 4.5])
      for (const s of [-1, 1]) f.B(a, s * 1.1, 0.1, 0.1, 0.3, 2.4, '#3b3e42');
    f.B(2.9, 0, 0.7, 1.7, 2.76, 0.5, '#c9ccce');
    for (const a of [-3, 0, 3]) f.B(a, 0.55, 1.8, 0.4, 0.75, 0.07, '#a8794c');
    for (const a of [-9, 9]) {
      f.B(a, 0, 2, 0.5, 0.72, 0.08, '#a8794c');
      f.B(a - 0.7, 0, 0.1, 0.4, 0.3, 0.42, col);
      f.B(a + 0.7, 0, 0.1, 0.4, 0.3, 0.42, col);
    }
    for (const a of [-12.4, 12.4]) {
      f.B(a, 0, 2.5, 0.16, 0.55, 2.3, '#2f3236');
      for (const s of [-1, 1]) {
        const q = f.p(a, s * 0.095);
        sign('南京大学东', 2.4, 1.45, q[0], 1.75, q[1], -an + (s > 0 ? 0 : Math.PI), {
          bg: '#fbfbf9',
          fg: '#111',
          k: 0.34,
          sub: 'Nanjing University East',
          band: ['#5b2a86', 'Line T5'],
          glow: 0.25,
        });
      }
    }
    for (const s of [-1, 1]) {
      const q = f.p(0, s * 2.73);
      sign('南京大学东  Nanjing University East', 12, 0.5, q[0], 4.23, q[1], -an + (s > 0 ? 0 : Math.PI), {
        bg: '#5b2a86',
        k: 0.62,
        glow: 0.3,
      });
    }
    for (const a of [-17, 17]) f.B(a, 0, 0.5, 0.45, 0.3, 1.55, '#2a6f8c');
    for (const s of [-1, 1]) {
      f.B(-L_ / 2 + 1, s * 3.6, 0.5, 2.2, 0.1, 1.1, '#c8382c');
      f.B(-L_ / 2 + 0.7, s * 3.6, 1.2, 0.3, 0.1, 0.6, '#54585d');
    } // buffer stops
    solidFill(P.x - 2, P.z - 2, P.x + 2, P.z + 2);
    // overhead line
    for (let s = 6; s < L - 10 && s < 620; s += 32) {
      const p = c.getPointAt(s / L),
        q = c.getTangentAt(s / L),
        a = Math.atan2(q.z, q.x),
        k = frame(p.x, p.z, a),
        o = Math.abs(s - SPOT.st) < 22 ? 0 : 0;
      if (Math.abs(s - SPOT.st) < 20) continue;
      k.B(0, 0, 0.2, 0.2, 0, 6.6, '#6a6e73');
      k.B(0, 0, 0.1, 8, 6, 0.1, '#6a6e73');
      for (const e of [-3.6, 3.6]) k.B(0, e, 0.08, 0.08, 5.55, 0.5, '#40444a');
    }
    for (const e of [-3.6, 3.6]) {
      const w = [];
      for (let i = 0; i <= 60; i++) {
        const u = Math.min(1, (i * 10) / L),
          p = c.getPointAt(u),
          q = c.getTangentAt(u);
        w.push(new THREE.Vector3(p.x - q.z * e, 5.5, p.z + q.x * e));
      }
      scene.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(w),
          new THREE.LineBasicMaterial({ color: 0x33363a }),
        ),
      );
    }
    // bus stop beside the road
    {
      const k = frame(...f.p(-4, 20.5), an);
      k.B(0, 0, 9, 0.12, 2.7, 0.12, '#3b3e42');
      k.B(0, 0.2, 9, 1.9, 2.8, 0.12, '#cfd3d5');
      for (const a of [-4.2, 0, 4.2]) k.B(a, 0.8, 0.14, 0.14, 0, 2.75, '#3b3e42');
      k.B(0, 0.8, 8.4, 0.06, 0.5, 1.7, '#9fbcc2');
      k.B(-1.6, 0.35, 3, 0.4, 0.42, 0.08, '#a8794c');
    }
  }

  // ================= West Gate: white symmetrical stone gatehouse; South Gate: two lodges and a planted oval
  {
    const x = X(72 * S),
      z = Z(652 * S),
      f = frame(x, z, Math.PI / 2),
      w = '#e3e0d8',
      d = '#c9c5bb';
    for (const s of [-1, 1]) {
      f.B(s * 8.2, 0, 4.6, 9, 0, 6.4, w);
      f.B(s * 15, 0, 9.4, 6.6, 0, 5, w);
      f.B(s * 15, 0, 10.2, 7.4, 5, 0.55, '#efede7');
      for (let i = 0; i < 4; i++)
        for (const e of [-1, 1]) f.B(s * (12 + i * 2), e * 3.32, 0.8, 0.08, 0.9, 3.1, '#4a4c4e');
      f.B(s * 21.6, 0, 4, 2.4, 0, 3.4, d);
      solidFill(
        ...(() => {
          const a = f.p(s * 5.9, -4),
            b = f.p(s * 20, 4);
          return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
        })(),
      );
    }
    f.B(0, 0, 22, 9.6, 6.4, 0.6, '#efede7');
    f.B(0, 0, 18.4, 8.2, 7, 1.2, w);
    f.B(0, 0, 19.4, 9, 8.2, 0.5, '#efede7');
    f.B(0, 0, 9, 5, 8.7, 0.7, w);
    for (const s of [-1, 1]) f.B(s * 3.9, -0.5, 0.35, 0.35, 0, 1.2, '#d9d9d6');
    sign('南京大学', 7, 1.5, x - 4.2, 7.62, z, -Math.PI / 2, {
      fg: '#5b2a86',
      fam: brush,
      font: '400',
      k: 0.86,
      sp: 1.1,
    });
  }
  {
    const x = X(335 * S),
      z = Z(1166 * S),
      f = frame(x, z, 0);
    for (const s of [-1, 1]) {
      f.B(s * 15.5, 0, 9, 4.6, 0, 3.5, '#8c8780');
      f.B(s * 15.5, -2.33, 7, 0.08, 0.9, 2.1, '#1f282c');
      f.B(s * 15.5, 2.33, 7, 0.08, 0.9, 2.1, '#1f282c');
      f.B(s * 15.5, 0, 11, 6.6, 3.5, 0.35, '#d8d6d0');
      flat(ell(f, s * 15.5, 0, 5.2, 3, 20, 0.25), 3.87, 0x4f7d31);
      solidFill(x + s * 15.5 - 4.6, z - 2.6, x + s * 15.5 + 4.6, z + 2.6);
    }
    island(f, 0, 0, 9, 4.4);
    for (let i = 0; i < 70; i++)
      shrub(
        x + ((i % 35) - 17) * 0.42,
        z + 1.5 + (i > 34 ? 0.5 : 0),
        0.34,
        i % 4 ? '#7b3fb0' : '#a46bd0',
        0.2,
        0.8,
      );
    solidFill(x - 8, z - 3.6, x + 8, z + 3.6);
    f.B(0, -26, 16, 2.2, 0, 1.5, '#dcd8ce');
    sign('南京大学', 9, 1.15, x, 0.8, z - 24.88, 0, {
      fg: '#5b2a86',
      fam: brush,
      font: '400',
      k: 0.9,
      sp: 1.5,
    });
  }

  // ================= Shop street: rectangular pools in front of the shops, crossed by slabs, with small pavilions
  {
    const st = '#a9a69e',
      x0 = X(POOLS.x0),
      x1 = X(POOLS.x1),
      mx = (x0 + x1) / 2;
    POOLS.y.forEach(([a, b, pv]) => {
      const z0 = Z(a),
        z1 = Z(b),
        mz = (z0 + z1) / 2,
        l = z1 - z0,
        w = x1 - x0;
      B(x0, mz, 0.55, l, 0, 0, 0.42, st);
      B(x1, mz, 0.55, l, 0, 0, 0.42, st);
      B(mx, z0, w + 0.55, 0.55, 0, 0, 0.42, st);
      B(mx, z1, w + 0.55, 0.55, 0, 0, 0.42, st);
      pond(
        [
          [x0, z0],
          [x1, z0],
          [x1, z1],
          [x0, z1],
        ],
        0.3,
      );
      // stepping line of low jets and lotus
      for (let i = 0; i < l / 2.4; i++) {
        const lx = x0 + 1.2 + r() * (w - 2.4),
          lz = z0 + 1 + r() * (l - 2);
        for (let k = 0; k < 4; k++)
          add(
            new THREE.CylinderGeometry(0.32 + r() * 0.2, 0.3, 0.02, 9),
            r() < 0.5 ? '#5a8a45' : '#6f9a4c',
            lx + (r() - 0.5) * 1.4,
            0.325,
            lz + (r() - 0.5) * 1.4,
          );
        if (r() < 0.4) add(new THREE.SphereGeometry(0.13, 6, 5), '#e9a7bf', lx, 0.46, lz);
      }
      if (pv) {
        const pz = Z(pv);
        pav(mx + OX, pz + OZ, 3.7, 0, 0.35, 2.7, 2, 1);
        B(mx, pz, w + 0.6, 1.5, 0, 0.38, 0.1, '#c9c6bd');
      }
    });
    for (const [a, b] of [
      [1079, 1100],
      [1110, 1132],
      [1160, 1184],
      [1191, 1212],
    ]) {
      const z0 = Z(a),
        z1 = Z(b),
        x = X(659);
      B(x, (z0 + z1) / 2, 5, z1 - z0, 0, 0, 0.45, '#b9b6ae');
      B(x, (z0 + z1) / 2, 4.4, z1 - z0 - 0.6, 0, 0.4, 0.1, '#4d6b2c');
      for (let i = 0; i < 7; i++)
        shrub(x + (r() - 0.5) * 3.4, z0 + 1 + r() * (z1 - z0 - 2), 0.6 + r() * 0.5, '#4f7a2e', 0.45);
    }
    // shopfronts face the pools
    const shop = (yy0, yy1, xf, name, bg, fg, aw) => {
      const z0 = Z(yy0),
        z1 = Z(yy1),
        mz = (z0 + z1) / 2,
        l = z1 - z0,
        x = X(xf) - 0.12;
      B(x, mz, 0.16, l - 0.8, 0, 0.15, 3.3, '#2b2d2f');
      for (let i = 0, n = Math.round((l - 1) / 2.6); i < n; i++) {
        const z = z0 + 0.9 + ((l - 1.8) * (i + 0.5)) / n;
        B(x - 0.1, z, 0.05, (l - 1.8) / n - 0.18, 0, 0.35, 2.55, '#7d8f93');
        B(x - 0.13, z, 0.04, (l - 1.8) / n - 0.5, 0, 1.1, 1.3, '#d9b77c');
      }
      B(x - 0.75, mz, 1.5, l - 0.8, 0, 3.28, 0.14, aw);
      B(x - 0.2, mz, 0.3, l - 0.6, 0, 3.42, 1.05, bg);
      sign(name, Math.min(l - 1, name.length * 0.62 + 1.4), 0.86, x - 0.36, 3.95, mz, -Math.PI / 2, {
        fg,
        k: 0.74,
        glow: 0.55,
      });
      for (let i = 0, n = (l / 7) | 0; i < n; i++) {
        const z = z0 + (l * (i + 0.5)) / n,
          xx = x - 2.5;
        if (xx < x1 + 1) break;
        cyl(xx, z, 0.04, 0.04, 0, 2.4, '#dcdcd8', 6);
        add(new THREE.ConeGeometry(1.35, 0.5, 8), aw, xx, 2.55, z);
        cyl(xx, z, 0.5, 0.5, 0.68, 0.05, '#e9e5da', 12);
        for (const e of [-0.85, 0.85]) cyl(xx, z + e, 0.2, 0.17, 0, 0.45, '#7a5a3c', 8);
      }
    };
    shop(979, 1047, 681, "麦当劳  McDonald's", '#8f1d1a', '#ffc72c', '#b3261e');
    shop(886, 913, 681, '便利店', '#2f6b4a', '#fff', '#2f6b4a');
    shop(835, 877, 681, '咖啡  Coffee', '#3a2a20', '#f1e6d2', '#5b4331');
    shop(769, 789, 677, '文创', '#5b2a86', '#fff', '#5b2a86');
    shop(706, 733, 679, '水果 · 轻食', '#4d6b2c', '#fff', '#4d6b2c');
  }

  // ================= North Building garden, laid out from the published design plan
  {
    const G = (a, b) => gardenXY(a, b),
      R = [],
      rock = (x, y, z, s, k = 1) => R.push([x, y, z, s, k]);
    const ring = [
      [386, 636],
      [386, 400],
      [402, 385],
      [470, 366],
      [512, 352],
      [645, 316],
      [668, 292],
      [745, 262],
      [790, 270],
      [826, 335],
      [832, 440],
      [800, 470],
      [706, 492],
      [706, 545],
      [612, 560],
      [548, 566],
      [546, 636],
    ].map((p) => G(...p));
    flat(ring, 0.05, 0x6f8a48, 1, MOSS);
    const main = [
        [455, 455],
        [470, 446],
        [500, 448],
        [520, 438],
        [545, 430],
        [590, 428],
        [620, 418],
        [638, 404],
        [660, 394],
        [688, 393],
        [693, 428],
        [680, 450],
        [656, 462],
        [648, 478],
        [648, 503],
        [676, 494],
        [694, 498],
        [690, 516],
        [664, 536],
        [636, 535],
        [618, 526],
        [614, 512],
        [624, 508],
        [624, 489],
        [610, 493],
        [586, 490],
        [565, 484],
        [545, 492],
        [522, 502],
        [505, 522],
        [490, 536],
        [470, 533],
        [455, 515],
        [447, 488],
      ].map((p) => G(...p)),
      creek = [
        [398, 520],
        [414, 512],
        [438, 520],
        [456, 545],
        [444, 568],
        [416, 562],
        [399, 544],
      ].map((p) => G(...p));
    for (const q of [main, creek]) {
      pond(q, 0.09);
      let x0 = 1e9,
        z0 = 1e9,
        x1 = -1e9,
        z1 = -1e9;
      const inp = (x, z) => {
        let k = 0;
        for (let i = 0, j = q.length - 1; i < q.length; j = i++)
          if (
            q[i][1] > z != q[j][1] > z &&
            x < ((q[j][0] - q[i][0]) * (z - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]
          )
            k ^= 1;
        return k;
      };
      for (const p of q) {
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        z0 = Math.min(z0, p[1]);
        z1 = Math.max(z1, p[1]);
      }
      for (let x = Math.floor(x0); x <= x1; x++)
        for (let z = Math.floor(z0); z <= z1; z++) if (inp(x + 0.5, z + 0.5)) solidFill(x, z, x + 1, z + 1);
      for (let i = 0; i < q.length; i++) {
        const a = q[i],
          b = q[(i + 1) % q.length],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = Math.ceil(l / 0.75);
        for (let k = 0; k < n; k++) {
          const t = k / n;
          rock(
            a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 0.5,
            0.05,
            a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 0.5,
            0.32 + r() * r() * 0.75,
            0.8 + r() * 0.7,
          );
        }
      }
    }
    // pebble paths, bridges and the entrance court
    const pth = { color: 0xb8aa90 };
    strip(
      [
        [402, 600],
        [450, 592],
        [500, 580],
        [535, 556],
        [560, 515],
        [600, 505],
      ].map((p) => G(...p)),
      4.2,
      0.11,
      0xd8cbb0,
      3,
      PEB,
    );
    strip(
      [
        [664, 500],
        [690, 478],
        [700, 440],
        [698, 385],
      ].map((p) => G(...p)),
      3.6,
      0.11,
      0xd8cbb0,
      3,
      PEB,
    );
    strip(
      [
        [455, 440],
        [480, 428],
        [520, 420],
        [552, 410],
      ].map((p) => G(...p)),
      1.8,
      0.11,
      0xd8cbb0,
      3,
      PEB,
    );
    strip(
      [
        [540, 560],
        [590, 552],
        [640, 548],
        [700, 540],
      ].map((p) => G(...p)),
      2.4,
      0.11,
      0xd8cbb0,
      3,
      PEB,
    );
    const rect = (a, b, c, d) => [G(a, b), G(c, b), G(c, d), G(a, d)];
    flat(rect(705, 375, 778, 492), 0.1, 0x74757a, 3, SLAB);
    flat(
      [G(778, 378), G(806, 350), G(838, 372), G(850, 402), G(826, 432), G(778, 434)],
      0.1,
      0x83858a,
      3,
      SLAB,
    );
    for (const [a, b, c, d] of [
      [710, 380, 773, 432],
      [714, 450, 768, 482],
    ]) {
      for (const [p, q, e, g] of [
        [a, b, c, b + 2],
        [a, d - 2, c, d],
        [a, b, a + 2, d],
        [c - 2, b, c, d],
      ])
        flat(rect(p, q, e, g), 0.112, 0xbdb9ae, 4);
    }
    flat(rect(724, 390, 759, 421), 0.112, 0xa9a59b, 4);
    flat(rect(729, 394, 754, 417), 0.116, 0x7b7770, 5);
    flat(
      ell(
        {
          p: (a, c) => {
            const q = G(741, 466);
            return [q[0] + a, q[1] + c];
          },
        },
        0,
        0,
        1.5,
        1.5,
        24,
        1,
      ),
      0.115,
      0xc4c0b5,
      5,
    );
    // Zhanlu Hall and its gallery, Wenmei hall by the west wall, the small moon-gate lodge
    const an = -0.262,
      at = (a, b) => {
        const q = G(a, b);
        return [q[0] + OX, q[1] + OZ];
      };
    hallS(...at(600, 398), 13.2, 8.6, an, 0.12, 3.7, 3.6, 1.7);
    hallS(...at(533, 376), 5, 3.6, an + Math.PI / 2, 0.1, 2.9, 2, 0.9);
    hallS(...at(630, 344), 5.4, 3.4, an + Math.PI / 2, 0.1, 2.9, 2, 0.9);
    hallS(...at(576, 350), 17, 2.6, an, 0.1, 2.8, 1.5, 0.6);
    hallS(...at(420, 490), 8.2, 5.6, Math.PI / 2, 0.12, 3, 2.6, 1.3);
    hallS(...at(577, 530), 7, 4, 0, 0.1, 2.9, 2.1, 0.7);
    pav(...at(407, 588), 2.8, 0, 0.1, 2.5, 1.7, 0.8);
    for (const [a, b, rx, rz] of [
      [600, 398, 6, 5],
      [576, 350, 8, 2.5],
      [577, 530, 3.4, 2],
      [420, 490, 2.6, 3.6],
    ]) {
      const q = G(a, b);
      solidFill(q[0] - rx, q[1] - rz, q[0] + rx, q[1] + rz);
    }
    // white garden walls with dark tiled copings and lattice windows
    const wall = (pts, h = 3) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i],
          b = pts[i + 1],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz),
          t = Math.atan2(dz, dx),
          mx = (a[0] + b[0]) / 2,
          mz = (a[1] + b[1]) / 2;
        B(mx, mz, l + 0.3, 0.36, t, 0, h, '#eeece6');
        B(mx, mz, l + 0.36, 0.44, t, 0, 0.5, '#8b8a86');
        B(mx, mz, l + 0.36, 0.5, t, h - 0.16, 0.16, '#74736f');
        for (const s of [-1, 1]) {
          const g = new THREE.BoxGeometry(l + 0.4, 0.12, 0.62);
          g.rotateX(s * 0.55);
          add(g, '#24272a', mx - Math.sin(t) * s * 0.26, h + 0.17, mz + Math.cos(t) * s * 0.26, -t);
        }
        B(mx, mz, l + 0.4, 0.16, t, h + 0.28, 0.16, '#1e2124');
        for (let k = 0, n = (l / 4.6) | 0; k < n; k++) {
          const u = (k + 0.5) / n;
          for (const s of [-1, 1]) {
            const x = a[0] + dx * u - Math.sin(t) * s * 0.19,
              z = a[1] + dz * u + Math.cos(t) * s * 0.19;
            B(x, z, 1.15, 0.05, t, 1.25, 1.05, '#6f6e6a');
            B(x - Math.sin(t) * s * 0.02, z + Math.cos(t) * s * 0.02, 0.92, 0.05, t, 1.36, 0.83, '#23282a');
            for (const e of [-0.23, 0, 0.23])
              B(
                x + Math.cos(t) * e - Math.sin(t) * s * 0.04,
                z + Math.sin(t) * e + Math.cos(t) * s * 0.04,
                0.05,
                0.04,
                t,
                1.36,
                0.83,
                '#d9d6cd',
              );
            B(x - Math.sin(t) * s * 0.04, z + Math.cos(t) * s * 0.04, 0.92, 0.04, t, 1.74, 0.05, '#d9d6cd');
          }
        }
        for (let k = 0; k < l; k += 0.8)
          solidFill(
            a[0] + (dx * k) / l - 0.4,
            a[1] + (dz * k) / l - 0.4,
            a[0] + (dx * k) / l + 0.4,
            a[1] + (dz * k) / l + 0.4,
          );
      }
    };
    wall(
      [
        [388, 572],
        [388, 404],
      ].map((p) => G(...p)),
    );
    wall(
      [
        [388, 404],
        [391, 393],
        [400, 385],
        [416, 379],
        [470, 366],
        [508, 354],
      ].map((p) => G(...p)),
    );
    wall(
      [
        [388, 636],
        [388, 626],
      ].map((p) => G(...p)),
    );
    wall(
      [
        [650, 314],
        [668, 310],
      ].map((p) => G(...p)),
      2.6,
    );
    wall(
      [
        [794, 362],
        [810, 366],
        [822, 376],
        [830, 392],
      ].map((p) => G(...p)),
      2.8,
    );
    // west entrance: tall white wall, grey brick surround
    {
      const q = G(388, 599),
        f = frame(q[0], q[1], Math.PI / 2);
      for (const s of [-1, 1]) {
        f.B(s * 3.7, 0, 2.2, 0.5, 0, 4.6, '#f0eee8');
        f.B(s * 2.5, 0, 0.36, 0.62, 0, 3.7, '#8a8883');
        f.B(s * 3.7, 0, 2.24, 0.56, 0, 0.8, '#8a8883');
      }
      f.B(0, 0, 9.6, 0.5, 3.95, 0.95, '#f0eee8');
      f.B(0, 0, 5.3, 0.62, 3.62, 0.36, '#8a8883');
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(10.2, 0.14, 0.85);
        g.rotateX(s * 0.55);
        const p = f.p(0, s * 0.36);
        add(g, '#24272a', p[0], 5.12, p[1], -Math.PI / 2);
      }
      f.B(0, 0, 10.2, 0.2, 5.26, 0.22, '#1e2124');
      /* read from right to left, as on a traditional name board */ sign(
        '園紫',
        2.2,
        0.62,
        q[0] - 0.34,
        4.42,
        q[1],
        -Math.PI / 2,
        { bg: '#6f6c62', fg: '#e7dfc8', fam: brush, font: '400', k: 0.86, sp: 1.25 },
      );
    }
    // screen wall behind the court, with diamond-set brick, pine and rocks
    {
      const q = G(747, 364),
        f = frame(q[0], q[1], 0);
      f.B(0, 0, 15, 0.5, 0, 4.6, '#f0eee8');
      f.B(0, 0.27, 8.8, 0.08, 0.9, 3.2, '#85837e');
      for (let i = 0; i < 9; i++)
        for (let j = 0; j < 3; j++) {
          const g = new THREE.BoxGeometry(0.66, 0.66, 0.05);
          g.rotateZ(Math.PI / 4);
          add(g, (i + j) & 1 ? '#77756f' : '#8f8d87', q[0] + (i - 4) * 0.96, 1.55 + j * 0.96, q[1] + 0.32);
        }
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(15.6, 0.14, 0.9);
        g.rotateX(s * 0.55);
        add(g, '#24272a', q[0], 4.8, q[1] + s * 0.38);
      }
      f.B(0, 0, 15.6, 0.2, 4.95, 0.24, '#1e2124');
      f.B(0, 1.3, 13.6, 1.9, 0, 0.55, '#a19f98');
      f.B(0, 1.3, 13.2, 1.5, 0.5, 0.08, '#4d6b2c');
      for (let i = 0; i < 9; i++)
        rock(q[0] + (r() - 0.5) * 11, 0.55, q[1] + 1.2 + r() * 0.6, 0.3 + r() * 0.4, 1.2);
      solidFill(q[0] - 7.5, q[1] - 1, q[0] + 7.5, q[1] + 2);
    }
    // cloud-pruned black pine in front of the screen
    {
      const q = G(740, 373);
      for (const [x, y, z, l, a] of [
        [0, 0.5, 0, 1.1, 0.25],
        [0.3, 1.4, 0, 1, 0.7],
        [-0.45, 1.9, 0.05, 1.2, -0.9],
      ]) {
        const g = new THREE.CylinderGeometry(0.07, 0.11, l, 6);
        g.rotateZ(-a);
        add(g, '#4a3a2c', q[0] + x, y + l * 0.4, q[1] + z);
      }
      for (const [x, y, s] of [
        [-1.5, 2.1, 0.95],
        [-0.6, 2.7, 0.85],
        [0.5, 2.45, 0.9],
        [1.4, 1.75, 0.95],
        [-2.2, 1.5, 0.7],
        [0.1, 1.5, 0.6],
      ])
        shrub(q[0] + x, q[1] + (r() - 0.5) * 0.5, s, '#2f4a2a', y, 0.38);
    }
    // Yunyi Pavilion high on its rockery
    {
      const q = G(757, 318),
        h = 3.1;
      for (let i = 0; i < 230; i++) {
        const t = r() * TAU,
          d = Math.sqrt(r()) * 8,
          k = 1 - d / 8.6,
          y = Math.max(0, h * Math.min(1, k * 1.75) - r() * 0.5);
        if (d < 2.3 && y > h - 1.2) continue;
        rock(
          q[0] - 2 + Math.cos(t) * d * 1.35,
          y,
          q[1] - 0.5 + Math.sin(t) * d * 0.85,
          0.55 + r() * 0.75,
          1 + r() * 0.6,
        );
      }
      cyl(q[0], q[1], 3.4, 2.6, 0, h + 0.1, '#a79d86', 9);
      hexPav(q[0], q[1], 1.75, h + 0.1, 2.7, 1);
      solidFill(q[0] - 9, q[1] - 5.5, q[0] + 6, q[1] + 4.5);
    }
    // bridges: one arched (Chuiyue), two flat
    const br = (a, b, w, h, n = 9) => {
      const p = G(...a),
        q = G(...b),
        dx = q[0] - p[0],
        dz = q[1] - p[1],
        l = Math.hypot(dx, dz),
        t = Math.atan2(dz, dx),
        y = (u) => 0.14 + h * Math.sin(Math.PI * u);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n,
          g = new THREE.BoxGeometry(l / n + 0.05, 0.22, w);
        g.rotateZ(Math.atan2(y((i + 1) / n) - y(i / n), l / n));
        add(g, '#cfcabd', p[0] + dx * u, y(u), p[1] + dz * u, -t);
        for (const s of [-1, 1]) {
          const x = p[0] + dx * u - Math.sin(t) * s * (w / 2 - 0.12),
            z = p[1] + dz * u + Math.cos(t) * s * (w / 2 - 0.12);
          if (h > 0.3 || i % 2 == 0) {
            B(x, z, 0.18, 0.18, t, y(u), 0.72, '#dedad0');
          }
          const e = new THREE.BoxGeometry(l / n + 0.05, 0.13, 0.13);
          e.rotateZ(Math.atan2(y((i + 1) / n) - y(i / n), l / n));
          add(e, '#dedad0', x, y(u) + 0.62, z, -t);
        }
      }
      DECKS.push({ x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, an: t, l, w, y: (u) => y(u) + 0.1 });
    };
    br([606, 500], [668, 496], 3.6, 0.85, 13); // zigzag crossings, from bank to bank, with a small platform at every turn
    const zig = (P, w) => {
      for (let i = 0; i < P.length - 1; i++) {
        const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) * 0.164;
        br(P[i], P[i + 1], w, 0.02, Math.max(3, Math.round(l / 1.1)));
      }
      for (let i = 1; i < P.length - 1; i++) {
        const [x, z] = G(...P[i]);
        B(x, z, w + 0.25, w + 0.25, 0, 0.03, 0.222, '#cfcabd');
        DECKS.push({ x, z, an: 0, l: w + 0.25, w: w + 0.25, y: (_) => 0.25 });
      }
    };
    zig(
      [
        [463, 441],
        [523, 470],
        [508, 524],
      ],
      1.6,
    );
    zig(
      [
        [446, 508],
        [422, 530],
        [427, 577],
      ],
      1.7,
    );
    strip(
      [
        [466, 434],
        [463, 443],
      ].map((p) => G(...p)),
      1.8,
      0.11,
      0xd8cbb0,
      3,
      PEB,
    );
    strip(
      [
        [508, 520],
        [513, 542],
        [523, 566],
      ].map((p) => G(...p)),
      1.8,
      0.11,
      0xd8cbb0,
      3,
      PEB,
    );
    strip(
      [
        [427, 574],
        [430, 597],
      ].map((p) => G(...p)),
      1.8,
      0.11,
      0xd8cbb0,
      3,
      PEB,
    );
    strip(
      [
        [444, 510],
        [456, 528],
        [466, 592],
      ].map((p) => G(...p)),
      1.6,
      0.11,
      0xd8cbb0,
      3,
      PEB,
    );
    // no bank stones where a bridge lands
    for (let i = R.length - 1; i >= 0; i--) {
      const [x, y, z, s] = R[i];
      if (
        y < 0.5 &&
        [
          [0, 0],
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([a, b]) => deckAt(x + a * s * 0.9, z + b * s * 0.9) !== null)
      )
        R.splice(i, 1);
    }
    let RK = new THREE.IcosahedronGeometry(1, 3);
    RK.deleteAttribute('uv');
    RK.deleteAttribute('normal');
    RK = mergeVertices(RK, 0.001);
    const q = RK.attributes.position,
      sh = new Float32Array(q.count * 3);
    for (let i = 0; i < q.count; i++) {
      const a = q.getX(i),
        b = q.getY(i),
        c = q.getZ(i),
        d = Math.sin(a * 4.1 + b * 2.3) * Math.sin(b * 3.7 + c * 4.4) * Math.sin(c * 3.9 - a * 2.7),
        m = 0.86 + 0.55 * d - 0.16 * Math.max(0, Math.sin(a * 7 + c * 6) * Math.sin(b * 8));
      q.setXYZ(i, a * m, b * m, c * m);
      sh.fill(0.62 + 0.55 * Math.min(0.75, Math.max(0, m - 0.5)), i * 3, i * 3 + 3);
    }
    RK.setAttribute('color', new THREE.BufferAttribute(sh, 3));
    RK.computeVertexNormals();
    const im = new THREE.InstancedMesh(
        RK,
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, vertexColors: true }),
        R.length,
      ),
      o = new THREE.Object3D(),
      c = new THREE.Color();
    R.forEach(([x, y, z, s, k], i) => {
      o.position.set(x, y + s * 0.2, z);
      o.rotation.set(r() * 0.7, r() * 6, r() * 0.7);
      o.scale.set(s, s * k, s * 0.85);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
      im.setColorAt(i, c.set(['#c8bda3', '#b5ab95', '#d6ccb4', '#a39c8c'][(r() * 4) | 0]));
    });
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
    // planting
    for (let i = 0; i < 190; i++) {
      const a = 390 + r() * 300,
        b = 380 + r() * 250,
        [x, z] = G(a, b);
      if (SOL(x, z) || (a > 548 && b > 545) || (b > 505 && b < 612 && a > 400 && a < 610)) continue;
      shrub(
        x,
        z,
        0.45 + r() * 0.65,
        ['#4f7a2e', '#3f6a2a', '#688c37', '#7f3f35', '#5d7f33'][(r() * 5) | 0],
        0.05,
      );
    }
    for (let i = 0; i < 40; i++) {
      const [x, z] = G(790 + r() * 36, 436 + r() * 28);
      shrub(x, z, 0.5 + r() * 0.6, '#4f7a2e', 0.05);
    }
  }
  function SOL(x, z) {
    return K.solid(x, z);
  }
  // six-sided Suzhou pavilion; e = number of eaves
  function hexPav(x, z, R, y, h, e) {
    const n = 6,
      a0 = Math.PI / 6,
      P = (q, k) => [x + Math.cos(a0 + (q * TAU) / n) * k, z + Math.sin(a0 + (q * TAU) / n) * k];
    cyl(x, z, R * 1.16, R * 1.16, y - 0.3, 0.55, '#e2dfd7', 6);
    for (let i = 0; i < n; i++) {
      const [a, b] = P(i, R);
      box(a, b, 0.22, 0.22, 0, y + 0.2, h, 106, 0.5);
      const c = P(i + 1, R),
        mx = (a + c[0]) / 2,
        mz = (b + c[1]) / 2,
        l = Math.hypot(c[0] - a, c[1] - b),
        t = Math.atan2(c[1] - b, c[0] - a);
      box(mx, mz, l, 0.1, t, y + h - 0.35, 0.5, 106, 0.5);
      if (i != 1)
        for (const [q, d] of [
          [0.62, 0.1],
          [0.34, 0.08],
        ])
          box(mx, mz, l, 0.12, t, y + 0.2 + q, d, 106, 0.5);
    }
    const roof = (R0, R1, y0, rh, up) => {
      const m = 6,
        s = 8,
        pt = (i, u, v) => {
          const w = u * 2 - 1,
            k = Math.abs(w) ** 3,
            rad = R0 + (R1 - R0) * v,
            a = P(i, rad * (1 + 0.16 * k * (1 - v))),
            b = P(i + 1, rad * (1 + 0.16 * k * (1 - v)));
          return new THREE.Vector3(
            a[0] + (b[0] - a[0]) * u,
            y0 + rh * Math.pow(v, 1.7) + up * k * Math.pow(1 - v, 2),
            a[1] + (b[1] - a[1]) * u,
          );
        };
      for (let i = 0; i < n; i++) {
        const t = a0 + ((i + 0.5) * TAU) / n,
          uv = (q) => [-(q.x - x) * Math.sin(t) + (q.z - z) * Math.cos(t), q.y];
        for (let j = 0; j < s; j++)
          for (let k = 0; k < m; k++) {
            const q = [
              pt(i, j / s, k / m),
              pt(i, (j + 1) / s, k / m),
              pt(i, (j + 1) / s, (k + 1) / m),
              pt(i, j / s, (k + 1) / m),
            ];
            tri3(q[0], q[1], q[2], 101, uv);
            tri3(q[0], q[2], q[3], 101, uv);
            if (!k) {
              const d = q.slice(0, 2).map((w) => w.clone().add(new THREE.Vector3(0, -0.16, 0)));
              tri3(q[0], q[1], d[1], 106, (_) => [0, 0]);
              tri3(q[0], d[1], d[0], 106, (_) => [0, 0]);
              tri3(d[0], d[1], new THREE.Vector3(x, y0 - 0.02, z), 106, (_) => [0, 0]);
            }
          }
        for (let k = 0; k < m; k++) {
          const p = pt(i, 0, k / m),
            q = pt(i, 0, (k + 1) / m),
            l = p.distanceTo(q),
            g = new THREE.BoxGeometry(l + 0.05, 0.16, 0.14);
          g.rotateZ(Math.asin((q.y - p.y) / l));
          add(
            g,
            '#1b1e21',
            (p.x + q.x) / 2,
            (p.y + q.y) / 2 + 0.06,
            (p.z + q.z) / 2,
            -Math.atan2(q.z - p.z, q.x - p.x),
          );
        }
      }
    };
    let y1 = y + 0.2 + h;
    if (e > 1) {
      roof(R * 1.62, R * 0.86, y1, R * 0.5, 0.62);
      y1 += R * 0.5;
      for (let i = 0; i < n; i++) {
        const a = P(i, R * 0.8),
          b = P(i + 1, R * 0.8);
        box(
          (a[0] + b[0]) / 2,
          (a[1] + b[1]) / 2,
          Math.hypot(b[0] - a[0], b[1] - a[1]),
          0.14,
          Math.atan2(b[1] - a[1], b[0] - a[0]),
          y1 - 0.15,
          0.85,
          106,
          0.5,
        );
      }
      y1 += 0.62;
      roof(R * 1.4, 0.12, y1, R * 1.1, 0.62);
      y1 += R * 1.1;
    } else {
      roof(R * 1.62, 0.12, y1, R * 1.15, 0.7);
      y1 += R * 1.15;
    }
    cyl(x, z, 0.16, 0.2, y1 - 0.1, 0.35, '#d9d5ca', 8);
    add(new THREE.SphereGeometry(0.24, 8, 6), '#d9d5ca', x, y1 + 0.42, z);
  }

  // ================= Mirror-heart lake: double-eaved pavilion on a balustraded terrace, stone arch bridge
  {
    const { x, z } = SPOT.lake,
      T = Array.from({ length: 6 }, (_, i) => [
        x + Math.cos((i * TAU) / 6) * 6.4,
        z + Math.sin((i * TAU) / 6) * 5.6,
      ]);
    cyl(x, z, 6.3, 6.2, -3.4, 3.7, '#cfcabd', 6);
    const w = SPOT.lakeW,
      dx = w[0] - x,
      dz = w[1] - z,
      l = Math.hypot(dx, dz),
      t = Math.atan2(dz, dx);
    B(x + dx * 0.5, z + dz * 0.5, l, 2.6, t, -0.6, 0.88, '#cfcabd');
    for (let i = 0; i < 6; i++) {
      const a = T[i],
        b = T[(i + 1) % 6],
        m = [(a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z];
      if (m[0] * dx + m[1] * dz > 0.8 * Math.hypot(...m) * l) continue;
      balus([a, b], 0.28, 0.95, 2);
    }
    for (const s of [-1, 1]) {
      const o = [-Math.sin(t) * s * 1.15, Math.cos(t) * s * 1.15],
        a = 5.6 / l;
      balus(
        [
          [x + dx * a + o[0], z + dz * a + o[1]],
          [x + dx * 0.97 + o[0], z + dz * 0.97 + o[1]],
        ],
        0.28,
        0.95,
        2,
      );
    }
    hexPav(x, z, 3, 0.55, 3.4, 2);
    DECKS.push(
      { x, z, an: 0, l: 11, w: 9.6, y: (_) => 0.3 },
      { x: x + dx * 0.5, z: z + dz * 0.5, an: t, l: l + 3, w: 2.6, y: (_) => 0.3 },
    );
    solidFill(x - 0.6, z - 0.6, x + 0.6, z + 0.6);
    const b = SPOT.arch,
      f = frame(b.x, b.z, b.an),
      L = b.l,
      y = (u) => 0.1 + 1.7 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))),
      n = 18;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n,
        a = (u - 0.5) * L,
        sl = Math.atan2(y((i + 1) / n) - y(i / n), L / n),
        q = f.p(a, 0),
        g = new THREE.BoxGeometry(L / n + 0.06, 0.3, 4);
      g.rotateZ(sl);
      add(g, '#d3cfc4', q[0], y(u), q[1], -b.an);
      for (let k = 0; k < 4; k++) {
        const e = u + (k - 1.5) / n / 4,
          ea = (e - 0.5) * L,
          lo = Math.abs(ea) < 3.4 ? -1.2 + 2.55 * Math.sqrt(1 - (ea / 3.4) ** 2) : -1.4,
          hi = y(e) - 0.06;
        if (hi > lo) f.B(ea, 0, L / n / 4 + 0.02, 3.7, lo, hi - lo, '#c4bfb3');
      }
      for (const s of [-1, 1]) {
        const e = new THREE.BoxGeometry(L / n + 0.06, 0.16, 0.16);
        e.rotateZ(sl);
        const p = f.p(a, s * 1.85);
        add(e, '#e2dfd6', p[0], y(u) + 1, p[1], -b.an);
        if (i % 2 == 0) f.B(a, s * 1.85, 0.22, 0.22, y(u), 1.2, '#e2dfd6');
        else f.B(a, s * 1.85, L / n, 0.1, y(u) + 0.2, 0.55, '#d8d4ca');
      }
    }
    DECKS.push({ x: b.x, z: b.z, an: b.an, l: L, w: 3.8, y: (u) => y(u) + 0.15 });
  }
  // white stone path winding across the lake
  {
    const q = new THREE.CatmullRomCurve3(
        [
          [984, 1713],
          [1005, 1724],
          [1051, 1731],
          [1096, 1743],
          [1136, 1769],
          [1164, 1787],
          [1200, 1804],
        ].map(([a, b]) => new THREE.Vector3(X(a), 0, Z(b))),
      ),
      n = 46,
      P = q.getSpacedPoints(n);
    for (let i = 0; i < n; i++) {
      const a = P[i],
        b = P[i + 1],
        t = Math.atan2(b.z - a.z, b.x - a.x),
        l = a.distanceTo(b),
        x = (a.x + b.x) / 2,
        z = (a.z + b.z) / 2;
      B(x, z, l + 0.35, 3, t, -1.4, 1.62, '#cfccc3');
      DECKS.push({ x, z, an: t, l: l + 1, w: 3, y: (_) => 0.24 });
    }
  }
  // ================= Motto line on the East Gate lawn: eight standing characters with a gap in the middle
  {
    const x = 859.4 - OX,
      z = 374.6 - OZ,
      ry = 2.096,
      u = [Math.cos(ry), -Math.sin(ry)],
      n = [Math.sin(ry), Math.cos(ry)];
    [...'誠樸雄偉勵學敦行'].forEach((t, i) => {
      const d = (i - 3.5) * 2.75 + (i > 3 ? 1.25 : -1.25);
      for (let k = 0; k < 4; k++) {
        const q = sign(
          t,
          2.1,
          2.1,
          x + u[0] * d + n[0] * k * 0.05,
          1.42,
          z + u[1] * d + n[1] * k * 0.05,
          ry,
          {
            fg: k < 3 ? '#cfccc4' : '#ffffff',
            fam: '"Noto Serif SC","Noto Serif CJK SC","Songti SC",serif',
            font: '900',
            k: 0.86,
            glow: k < 3 ? 0.1 : 0.42,
          },
        );
        q.material.side = 2;
        q.castShadow = !k;
      }
      for (const e of [-0.55, 0.55])
        cyl(x + u[0] * (d + e), z + u[1] * (d + e), 0.035, 0.035, 0, 0.75, '#dcdad4', 6);
    });
    const g = leafGeo(1.02),
      m = new THREE.Mesh(
        g,
        new THREE.MeshStandardMaterial({
          color: 0xe0a82e,
          roughness: 0.4,
          metalness: 0.3,
          emissive: 0xc07a10,
          emissiveIntensity: 0.35,
        }),
      );
    m.position.set(x + n[0] * 0.08, 1.5, z + n[1] * 0.08);
    m.rotation.y = ry;
    m.castShadow = true;
    scene.add(m);
    cyl(x, z, 0.32, 0.26, 0, 0.5, '#dcdad4', 12);
  }
  // ================= Winding-road warning signs at both mouths of the Zhuangli Hill passage
  {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d'),
      tri = (m, f) => {
        const a = [
          [256, 34 + m * 1.35],
          [496 - m * 1.17, 450 - m * 0.68],
          [16 + m * 1.17, 450 - m * 0.68],
        ];
        g.beginPath();
        g.lineJoin = 'round';
        a.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
        g.closePath();
        g.fillStyle = g.strokeStyle = f;
        g.lineWidth = 26;
        g.stroke();
        g.fill();
      };
    tri(4, '#f7c600');
    tri(20, '#141414');
    tri(50, '#f7c600');
    g.strokeStyle = '#141414';
    g.lineWidth = 27;
    g.lineCap = 'butt';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(238, 410);
    g.lineTo(238, 376);
    g.bezierCurveTo(238, 340, 290, 346, 290, 312);
    g.bezierCurveTo(290, 278, 236, 284, 236, 250);
    g.lineTo(236, 222);
    g.stroke();
    g.fillStyle = '#141414';
    g.beginPath();
    g.moveTo(236, 162);
    g.lineTo(270, 228);
    g.lineTo(202, 228);
    g.closePath();
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const face = new THREE.MeshStandardMaterial({
      map: t,
      emissiveMap: t,
      emissive: 0xffffff,
      emissiveIntensity: 0.22,
      alphaTest: 0.5,
      roughness: 0.45,
    });
    for (const q of SPOT.bend) {
      const y = heightAt(q.x, q.z),
        n = [Math.sin(q.ry), Math.cos(q.ry)];
      cyl(q.x, q.z, 0.055, 0.055, y - 0.3, 3.7, '#aeb3b6', 10);
      const back = new THREE.CylinderGeometry(0.74, 0.74, 0.03, 3);
      back.rotateY(Math.PI);
      back.rotateX(Math.PI / 2);
      add(back, '#8d9296', q.x + n[0] * 0.07, y + 2.83, q.z + n[1] * 0.07, q.ry);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), face);
      m.position.set(q.x + n[0] * 0.1, y + 2.95, q.z + n[1] * 0.1);
      m.rotation.y = q.ry;
      m.castShadow = true;
      scene.add(m);
      sign('连续弯路 减速慢行', 1.5, 0.36, q.x + n[0] * 0.1, y + 1.98, q.z + n[1] * 0.1, q.ry, {
        bg: '#f7c600',
        fg: '#141414',
        k: 0.52,
        glow: 0.22,
      });
      solidFill(q.x - 0.4, q.z - 0.4, q.x + 0.4, q.z + 0.4);
    }
  }
  // purple cycle lanes on the road below the student quarter
  for (const [o, q] of [
    [-1, 0],
    [1, 0],
  ]) {
    const p = [
      [205, 1249],
      [560, 1248],
      [790, 1247],
      [975, 1243],
      [1020, 1232],
      [1088, 1207],
    ].map(([a, b]) => [X(a), Z(b) + o * 5.2]);
    strip(p, 1.7, 0.085, 0x8a7cc4, 4);
  }

  // one mesh per 160 m tile, so only what is in view is drawn
  const tiles = new Map(),
    pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  let tris = 0;
  for (const g of parts) {
    const p = g.attributes.position,
      k = Math.floor(p.getX(0) / 160) + ',' + Math.floor(p.getZ(0) / 160);
    if (!tiles.has(k)) tiles.set(k, []);
    tiles.get(k).push(g);
    tris += p.count / 3;
  }
  for (const l of tiles.values()) {
    const m = new THREE.Mesh(mergeGeometries(l), pm);
    m.castShadow = m.receiveShadow = true;
    m.renderOrder = 0.13;
    scene.add(m);
  }
  {
    const g = new THREE.IcosahedronGeometry(0.6, 2),
      q = g.attributes.position,
      hh = {},
      rr = rng(3);
    for (let i = 0; i < q.count; i++) {
      const k = [q.getX(i), q.getY(i), q.getZ(i)].map((v) => v.toFixed(2)).join(),
        w = hh[k] || (hh[k] = 0.82 + rr() * 0.36);
      q.setXYZ(i, q.getX(i) * w, q.getY(i) * w, q.getZ(i) * w);
    }
    g.computeVertexNormals();
    const sm = snowy(new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), 1),
      by = new Map();
    for (const q of shrubs) {
      const k = Math.floor(q[0] / 160) + ',' + Math.floor(q[2] / 160);
      by.has(k) ? by.get(k).push(q) : by.set(k, [q]);
    }
    for (const L of by.values()) {
      const im = new THREE.InstancedMesh(g, sm, L.length),
        o = new THREE.Object3D(),
        c = new THREE.Color();
      L.forEach(([x, y, z, s, h, k], i) => {
        o.position.set(x, y, z);
        o.rotation.y = r() * 6;
        o.scale.set(s, h, s);
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
        im.setColorAt(i, c.set(k).multiplyScalar(0.8 + r() * 0.35));
      });
      im.castShadow = im.receiveShadow = true;
      scene.add(im);
    }
  }
  return { tris };
}
