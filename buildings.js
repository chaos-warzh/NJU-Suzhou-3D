// Extrudes the traced footprints; one shader draws bays, brick, frames, glass with parallax rooms, and roofs.
import * as THREE from 'three';
import { U, W, H, OX, OZ, BLD, rng, clamp, heightAt, clsAt, solid } from './core.js';
import { makePlaces } from './places.js';
// bay, floor height, window width/height ratio | wall | frame | accent | kind
const ST = [
  [3.4, 4.2, 0.44, 0.66, '#8a857e', '#4d1f1b', '#4d1f1b', 1],
  [4.2, 4.4, 0.9, 0.55, '#a29a90', '#38383a', '#76332b', 2],
  [2.6, 4.7, 0.86, 0.82, '#8e3029', '#c9c8c4', '#b9bab8', 5],
  [3.4, 3.4, 0.5, 0.6, '#beb3a5', '#4a4541', '#a39687', 3],
  [1.3, 30, 0.62, 0.96, '#7d2522', '#4a1514', '#7d2522', 9],
  [1.8, 4, 0.9, 0.9, '#d4d8d8', '#8a9092', '#d4d8d8', 5],
  [3.5, 4.1, 0.62, 0.68, '#8f867c', '#b32b26', '#8f867c', 6],
  [4, 3.2, 0.3, 0.42, '#ebe8df', '#4c3b30', '#ebe8df', 0],
  [1.1, 4.5, 0.62, 0.88, '#3c3b3c', '#2a2a2b', '#55504b', 5],
  [2.4, 30, 0.8, 0.97, '#e6e6e2', '#b9bcbd', '#e6e6e2', 5],
  [5.4, 6.4, 0.5, 0.82, '#8a857e', '#4a1f1c', '#8a3a30', 1],
  [8.6, 14, 0.8, 0.84, '#cdc8bf', '#33302e', '#cdc8bf', 5],
  [3.6, 9, 0.74, 0.9, '#3a3939', '#222', '#3a3939', 1],
  [5, 9.5, 0.6, 0.72, '#6d6a66', '#2b2827', '#6d6a66', 1],
  [2.8, 4.4, 0.36, 0.62, '#76332b', '#3a1a17', '#5b2420', 2],
  [1.1, 40, 0, 0, '#d9dbdc', '#9a9fa4', '#d9dbdc', 7],
  [1.9, 4, 0.93, 0.88, '#dfe3e4', '#aab4b8', '#dfe3e4', 5],
  [4, 4, 0, 0, '#a9a7a2', '#999', '#a5a5a1', 0],
  [5, 4.4, 0.94, 0.5, '#e3e2de', '#4a4d50', '#d2d0cb', 2],
  [2.2, 2.2, 0.8, 0.8, '#86201f', '#5a1414', '#c4c4c4', 4],
  [6, 4.6, 0.66, 0.34, '#e9e8e4', '#3a3a3b', '#e9e8e4', 10],
  [3.6, 3.5, 0.84, 0.72, '#b4b5b3', '#5b6064', '#6a3fa0', 11],
  [1.3, 3.5, 0.78, 0.8, '#4a2320', '#2c1412', '#4a2320', 0],
  [3.4, 4, 0.66, 0.64, '#8f8d8a', '#c0342b', '#8f8d8a', 12],
  [3.4, 4, 0.7, 0.95, '#665c55', '#3b3f44', '#665c55', 13],
];
const PG = (c) => {
  let a = 0;
  for (let i = 0; i < c.length; i++) {
    const p = c[i],
      q = c[(i + 1) % c.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
};
export function makeBuildings(scene) {
  const P = [],
    N = [],
    T = [],
    A = [],
    I = [];
  const v = (x, y, z, nx, ny, nz, u, w, s, L, h, r) => {
    P.push(x, y, z);
    N.push(nx, ny, nz);
    T.push(u, w);
    A.push(s, L, h, r);
    return P.length / 3 - 1;
  };
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  const wall = (x0, z0, x1, z1, b, h, s, r, top = h) => {
    const dx = x1 - x0,
      dz = z1 - z0,
      L = Math.hypot(dx, dz);
    if (L < 0.05) return;
    const nx = dz / L,
      nz = -dx / L;
    quad(
      v(x0, b, z0, nx, 0, nz, 0, 0, s, L, h, r),
      v(x0, b + top, z0, nx, 0, nz, 0, top, s, L, h, r),
      v(x1, b + top, z1, nx, 0, nz, L, top, s, L, h, r),
      v(x1, b, z1, nx, 0, nz, L, 0, s, L, h, r),
    );
  };
  const cap = (o, hs, y, s, r) => {
    const c = o.map((p) => new THREE.Vector2(...p)),
      h = hs.map((q) => q.map((p) => new THREE.Vector2(...p))),
      f = THREE.ShapeUtils.triangulateShape(c, h),
      all = [...c, ...h.flat()],
      k = all.map((p) => v(p.x, y, p.y, 0, 1, 0, p.x, p.y, s, 1, 1, r));
    for (const t of f) {
      const [a, b, d] = t.map((i) => all[i]),
        cr = (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x);
      cr < 0 ? I.push(k[t[0]], k[t[1]], k[t[2]]) : I.push(k[t[0]], k[t[2]], k[t[1]]);
    }
  };
  const box = (cx, cz, lx, lz, a, b, h, s, r, roof = 100) => {
    const c = Math.cos(a),
      q = Math.sin(a),
      k = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([i, j]) => [
        cx + ((i * lx) / 2) * c - ((j * lz) / 2) * q,
        cz + ((i * lx) / 2) * q + ((j * lz) / 2) * c,
      ]);
    for (let i = 0; i < 4; i++) wall(...k[i], ...k[(i + 1) % 4], b, h, s, r);
    cap(k, [], b + h, roof, r);
  };
  const offset = (c, d) =>
    c.map((p, i) => {
      const a = c[(i + c.length - 1) % c.length],
        b = c[(i + 1) % c.length],
        n = (u, w) => {
          const x = w[0] - u[0],
            y = w[1] - u[1],
            l = Math.hypot(x, y) || 1;
          return [y / l, -x / l];
        },
        n1 = n(a, p),
        n2 = n(p, b),
        k = d / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
      return [p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k];
    });
  const ledge = (c, b, th, d, s, h = [], top = 100) => {
    const o = offset(c, d);
    for (let i = 0; i < o.length; i++) wall(...o[i], ...o[(i + 1) % o.length], b, th, s, 0.5);
    cap(o, h, b + th, top, 0.5);
    const o2 = o.map((p) => v(p[0], b, p[1], 0, -1, 0, 0, 0, s, 1, 1, 0.5)),
      f = h.length
        ? []
        : THREE.ShapeUtils.triangulateShape(
            o.map((p) => new THREE.Vector2(...p)),
            [],
          );
    for (const t of f) I.push(o2[t[0]], o2[t[1]], o2[t[2]]);
    if (h.length)
      for (let i = 0; i < o.length; i++) {
        const a = o[i],
          b2 = o[(i + 1) % o.length],
          p = c[i],
          q = c[(i + 1) % c.length];
        quad(...[a, b2, q, p].map((k) => v(k[0], b, k[1], 0, -1, 0, 0, 0, s, 1, 1, 0.5)));
      }
  };
  const tri3 = (a, b, c, s, uvw) => {
    const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a));
    if (n.lengthSq() < 1e-9) return;
    n.normalize();
    const f = n.y < 0 ? -1 : 1;
    n.multiplyScalar(f);
    const k = [a, b, c].map((q, i) => v(q.x, q.y, q.z, n.x, n.y, n.z, ...uvw(q), s, 1, 1, 0.5));
    f > 0 ? I.push(...k) : I.push(k[0], k[2], k[1]);
  };
  // Suzhou roof: concave slopes, corners sweeping upward
  function swept(cx, cz, L, D, an, y0, rh, up, s = 101) {
    const c = Math.cos(an),
      q = Math.sin(an),
      rid = Math.max(0, L / 2 - D / 2) * 0.92,
      W = (x, z, y) => new THREE.Vector3(cx + x * c - z * q, y, cz + x * q + z * c),
      n = 10,
      m = 6;
    const pt = (side, a, t) => {
      const e = Math.abs(a) ** 3.2,
        ex = e * up * 0.55 * (1 - t);
      let x, z;
      if (side % 2) {
        const k = side == 1 ? 1 : -1;
        x = k * lerp_(L / 2 + ex, rid, t);
        z = a * k * lerp_(D / 2 + ex, 0, t);
      } else {
        const k = side == 0 ? -1 : 1;
        z = k * lerp_(D / 2 + ex, 0, t);
        x = -a * k * lerp_(L / 2 + ex, rid, t);
      }
      return W(x, z, y0 + rh * Math.pow(t, 1.45) + up * e * Math.pow(1 - t, 2.2));
    };
    for (let sd = 0; sd < 4; sd++)
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++) {
          const a0 = -1 + (2 * i) / n,
            a1 = -1 + (2 * (i + 1)) / n,
            t0 = j / m,
            t1 = (j + 1) / m,
            k = [pt(sd, a0, t0), pt(sd, a1, t0), pt(sd, a1, t1), pt(sd, a0, t1)],
            uv =
              sd % 2
                ? (z) => [-(z.x - cx) * q + (z.z - cz) * c, z.y]
                : (z) => [(z.x - cx) * c + (z.z - cz) * q, z.y];
          tri3(k[0], k[1], k[2], s, uv);
          tri3(k[0], k[2], k[3], s, uv);
          if (!j) {
            const lo = k.slice(0, 2).map((z) => z.clone().add(new THREE.Vector3(0, -0.28, 0)));
            tri3(k[0], k[1], lo[1], 105, (_) => [0, 0]);
            tri3(k[0], lo[1], lo[0], 105, (_) => [0, 0]);
            const cn = W(0, 0, y0 - 0.1);
            tri3(lo[0], lo[1], cn, 105, (_) => [0, 0]);
          }
        }
    box(cx, cz, rid * 2 + 0.5, 0.4, an, y0 + rh - 0.12, 0.55, 105, 0.5, 105);
  }
  const lerp_ = (a, b, t) => a + (b - a) * t;
  function hallS(x, z, L, D, an, b, h, rh, up) {
    // timber hall with columns
    const px = x - OX,
      pz = z - OZ,
      c = Math.cos(an),
      q = Math.sin(an);
    box(px, pz, L + 1.6, D + 1.6, an, b - 1.2, 1.7, 17, 0.5);
    box(px, pz, L - 2, D - 2, an, b + 0.5, h - 0.5, 22, 0.5);
    const nx = Math.round(L / 3),
      nz = Math.max(1, Math.round(D / 3));
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= nz; j++)
        if (!i || !j || i == nx || j == nz) {
          const u = (i / nx - 0.5) * L,
            w = (j / nz - 0.5) * D;
          box(px + u * c - w * q, pz + u * q + w * c, 0.3, 0.3, an, b + 0.5, h - 0.4, 106, 0.5);
        }
    swept(px, pz, L + 3.4, D + 3.4, an, b + h, rh, up);
  }
  function pav(x, z, w, an, b, h, rh, up) {
    const px = x - OX,
      pz = z - OZ,
      c = Math.cos(an),
      q = Math.sin(an);
    box(px, pz, w + 0.8, w + 0.8, an, b - 0.8, 1.2, 17, 0.5);
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        box(
          px + (i * c - j * q) * w * 0.42,
          pz + (i * q + j * c) * w * 0.42,
          0.32,
          0.32,
          an,
          b + 0.4,
          h,
          106,
          0.5,
        );
    for (const k of [0, 1]) {
      const m = k ? [w * 0.84, 0.12] : [0.12, w * 0.84];
      for (const e of [-1, 1]) {
        const u = k ? 0 : e * w * 0.42,
          t = k ? e * w * 0.42 : 0;
        box(px + u * c - t * q, pz + u * q + t * c, m[0], m[1], an, b + 0.8, 0.12, 106, 0.5);
        box(px + u * c - t * q, pz + u * q + t * c, m[0], m[1], an, b + h - 0.2, 0.5, 106, 0.5);
      }
    }
    swept(px, pz, w + 2.6, w + 2.6, an, b + h + 0.3, rh, up);
  }
  function roofed(c, o) {
    // hip, gable, tower and vault roofs over a rectangle
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    let [a, b, , d] = c;
    let l1 = Math.hypot(b[0] - a[0], b[1] - a[1]),
      l2 = Math.hypot(d[0] - a[0], d[1] - a[1]);
    let ux = (b[0] - a[0]) / l1,
      uz = (b[1] - a[1]) / l1,
      L = l1,
      D = l2;
    const cx = (c[0][0] + c[2][0]) / 2,
      cz = (c[0][1] + c[2][1]) / 2;
    if (l2 > l1) {
      ux = (d[0] - a[0]) / l2;
      uz = (d[1] - a[1]) / l2;
      L = l2;
      D = l1;
    }
    const w = (s, t, y) => V(cx + ux * s - uz * t, y, cz + uz * s + ux * t),
      y0 = o.b + o.h,
      rh = o.rh || Math.min(L, D) * 0.32,
      e = o.r == 'g' ? 0.9 : o.r == 't' ? 1.6 : 2.4;
    if (o.r == 'z') {
      const n = Math.round(L / 5);
      for (let i = 0; i < n; i++) {
        const a = -L / 2 + (L * i) / n,
          m = -L / 2 + (L * (i + 0.5)) / n,
          b2 = -L / 2 + (L * (i + 1)) / n,
          E = D / 2 + 1.4,
          uv = (k) => [(k.x - cx) * ux + (k.z - cz) * uz, 0];
        for (const [p, q, hp, hq] of [
          [a, m, 0, rh],
          [m, b2, rh, 0],
        ]) {
          const k = [w(p, -E, y0 + hp), w(q, -E, y0 + hq), w(q, E, y0 + hq), w(p, E, y0 + hp)];
          tri3(k[0], k[1], k[2], 107, uv);
          tri3(k[0], k[2], k[3], 107, uv);
        }
        for (const e of [-1, 1])
          tri3(w(a, (e * D) / 2, y0), w(b2, (e * D) / 2, y0), w(m, (e * D) / 2, y0 + rh), 109, (_) => [0, 0]);
        for (const e of [-1, 1]) {
          const g = w(a, e * (D / 2 + 0.9), 0);
          box(g.x, g.z, 0.5, 1.8, Math.atan2(uz, ux), o.b, o.h + 0.3, 17, 0.5, 107);
        }
      }
      return;
    }
    if (o.r == 'v') {
      const n = 18;
      for (let i = 0; i < n; i++) {
        const q = (k) => {
            const t = -D / 2 - 0.5 + ((D + 1) * k) / n;
            return [t, y0 + rh * (1 - (t / (D / 2 + 0.5)) ** 2)];
          },
          A0 = q(i),
          B0 = q(i + 1),
          p = [
            w(-L / 2 - 1, A0[0], A0[1]),
            w(L / 2 + 1, A0[0], A0[1]),
            w(L / 2 + 1, B0[0], B0[1]),
            w(-L / 2 - 1, B0[0], B0[1]),
          ],
          uv = (k) => [(k.x - cx) * ux + (k.z - cz) * uz, 0];
        tri3(p[0], p[1], p[2], 102, uv);
        tri3(p[0], p[2], p[3], 102, uv);
        for (const s of [-1, 1]) {
          const x = s * (L / 2 + 0.02),
            a = w(x, A0[0], y0 - 0.1),
            b = w(x, B0[0], y0 - 0.1),
            c1 = w(x, B0[0], B0[1]),
            d1 = w(x, A0[0], A0[1]);
          const nx = ux * s,
            nz = uz * s,
            k = [a, b, c1, d1].map((z) => v(z.x, z.y, z.z, nx, 0, nz, 0, z.y - y0, 17, 1, 99, 0.5));
          quad(...k);
        }
      }
      const nr = Math.round(L / 7);
      for (let r = 0; r <= nr; r++) {
        const s = -L / 2 + (L * r) / nr;
        for (let i = 0; i < n; i++) {
          const q = (k) => {
              const t = -D / 2 - 0.5 + ((D + 1) * k) / n;
              return [t, y0 + rh * (1 - (t / (D / 2 + 0.5)) ** 2) + 0.7];
            },
            a = q(i),
            b = q(i + 1),
            x = [
              w(s - 0.35, a[0], a[1]),
              w(s + 0.35, a[0], a[1]),
              w(s + 0.35, b[0], b[1]),
              w(s - 0.35, b[0], b[1]),
            ];
          tri3(x[0], x[1], x[2], 104, (_) => [0, 0]);
          tri3(x[0], x[2], x[3], 104, (_) => [0, 0]);
          for (const k of [-0.35, 0.35]) {
            const g = [
              w(s + k, a[0], a[1]),
              w(s + k, b[0], b[1]),
              w(s + k, b[0], b[1] - 0.8),
              w(s + k, a[0], a[1] - 0.8),
            ].map((z) => v(z.x, z.y, z.z, ux * Math.sign(k), 0, uz * Math.sign(k), 0, 0, 104, 1, 1, 0.5));
            quad(...g);
          }
        }
      }
      return;
    }
    // profile steps from eave to ridge with a slight upturned eave
    const pr =
        o.r == 'g'
          ? [
              [1, 0],
              [0.5, 0.42],
              [0, 1],
            ]
          : [
              [1, 0.05],
              [0.82, 0.13],
              [0.5, 0.44],
              [0.24, 0.74],
              [0, 1],
            ],
      hD = D / 2 + e,
      hL = L / 2 + e,
      gb = o.r == 'g',
      rid = gb ? hL : Math.max(0, hL - hD * (o.r == 't' ? 1 : 0.98));
    const ring = ([k, y]) => {
      const x = gb ? hL : rid + (hL - rid) * k,
        z = hD * k,
        Y = y0 - 0.25 + rh * y;
      return [w(-x, -z, Y), w(x, -z, Y), w(x, z, Y), w(-x, z, Y)];
    };
    for (let i = 0; i < pr.length - 1; i++) {
      const p = ring(pr[i]),
        q = ring(pr[i + 1]);
      for (let j = 0; j < 4; j++) {
        const side = j % 2,
          k = (j + 1) % 4;
        if (side && gb) {
          for (const t of [
            [p[j], p[k], q[k]],
            [p[j], q[k], q[j]],
          ]) {
            const s = j == 1 ? 1 : -1,
              x = s * (hL - 0.9),
              f = t.map((z) => {
                const S = (z.x - cx) * ux + (z.z - cz) * uz,
                  dd = x - S;
                return v(z.x + ux * dd, z.y, z.z + uz * dd, ux * s, 0, uz * s, 0, 0, 17 + 90, 1, 1, 0.5);
              });
            I.push(...f);
          }
          continue;
        }
        const uv = side
          ? (z) => [-(z.x - cx) * uz + (z.z - cz) * ux, z.y]
          : (z) => [(z.x - cx) * ux + (z.z - cz) * uz, z.y];
        tri3(p[j], p[k], q[k], 101, uv);
        tri3(p[j], q[k], q[j], 101, uv);
      }
    }
    const ey = ring(pr[0]),
      so = ey.map((z) => v(z.x, z.y - 0.02, z.z, 0, -1, 0, 0, 0, 105, 1, 1, 0.5));
    quad(so[0], so[1], so[2], so[3]);
    for (let j = 0; j < 4; j++) {
      const a = ey[j],
        b = ey[(j + 1) % 4],
        n = V(b.z - a.z, 0, -(b.x - a.x)).normalize(),
        k = [
          [a, -0.4],
          [a, 0.06],
          [b, 0.06],
          [b, -0.4],
        ].map(([z, y]) => v(z.x, z.y + y, z.z, n.x, 0, n.z, 0, 0, 105, 1, 1, 0.5));
      quad(...k);
    }
    const an = Math.atan2(uz, ux),
      yr = y0 - 0.25 + rh;
    box(cx, cz, rid * 2 + 0.6, 0.55, an, yr - 0.15, 0.7, 105, 0.5, 105);
    if (!gb) {
      for (const s of [-1, 1])
        for (const t of [-1, 1]) {
          const a = w(s * rid, 0, yr),
            b = w(s * hL, t * hD, y0 - 0.1);
          const n = 4;
          for (let i = 0; i < n; i++) {
            const f = pr[Math.min(4, i)],
              g = pr[Math.min(4, i + 1)],
              q = (k) => w(s * (rid + (hL - rid) * k[0]), t * hD * k[0], y0 - 0.25 + rh * k[1] + 0.18),
              A1 = q(f),
              B1 = q(g),
              dx = B1.x - A1.x,
              dz = B1.z - A1.z,
              l = Math.hypot(dx, dz) || 1,
              ox = (-dz / l) * 0.25,
              oz = (dx / l) * 0.25;
            tri3(
              V(A1.x - ox, A1.y, A1.z - oz),
              V(A1.x + ox, A1.y, A1.z + oz),
              V(B1.x + ox, B1.y, B1.z + oz),
              105,
              (_) => [0, 0],
            );
            tri3(
              V(A1.x - ox, A1.y, A1.z - oz),
              V(B1.x + ox, B1.y, B1.z + oz),
              V(B1.x - ox, B1.y, B1.z - oz),
              105,
              (_) => [0, 0],
            );
          }
        }
    }
    if (o.n == 'hall') box(cx, cz, L * 0.5, D * 0.5, an, yr - rh * 0.52, rh * 0.5, 105, 0.5, 105);
  }
  const R = rng(5);
  BLD.forEach((o, bi) => {
    const fx = (r) => r.map((p) => [p[0] - OX, p[1] - OZ]);
    let c = fx(o.p);
    if (PG(c) < 0) c.reverse();
    const hs = o.o.map((h) => {
        const q = fx(h);
        if (PG(q) > 0) q.reverse();
        return q;
      }),
      r = R(),
      fl = o.r == 'f',
      par = fl ? (o.s == 23 ? 2.6 : o.n == 'nanyong' || o.h < 8 ? 0.5 : 1.15) : 0;
    for (const g of [c, ...hs])
      for (let i = 0; i < g.length; i++) wall(...g[i], ...g[(i + 1) % g.length], o.b, o.h, o.s, r, o.h + par);
    if (o.b <= 3)
      for (let i = 0; i < c.length; i++) {
        const a = c[i],
          b = c[(i + 1) % c.length];
        wall(...a, ...b, o.b - 2.5, 2.5, 17, r);
      }
    if (fl) {
      cap(
        c,
        hs,
        o.b + o.h,
        (o.h < 8.5 && o.s != 8 && o.s != 7) || (o.n == 'teach' && o.h == 19) || o.n == 'canteen2' ? 103 : 100,
        r,
      );
      if ([1, 2, 18].includes(o.s) && !hs.length && o.h > 12 && c.length < 30)
        for (let y = ST[o.s][1]; y <= o.h + 0.1; y += ST[o.s][1] * (o.s == 2 ? 1 : 2))
          ledge(
            c,
            o.b + Math.min(y, o.h) - 0.22,
            0.34,
            o.s == 2 ? 1.2 : o.s == 18 ? 0.9 : 0.5,
            o.s == 2 ? 106 : o.s == 18 ? 107 : 17,
          );
      if (o.s == 20) {
        ledge(c, o.b + o.h + 0.2, 0.9, 4.6, 105, hs, 105);
        ledge(c, o.b - 0.5, 0.6, 0.7, 105);
        for (const h of hs) cap(h.slice().reverse(), [], o.b + 9, 103, r);
      }
      if (o.n == 'pubres' && o.b) ledge(c, o.b + o.h - 0.1, 0.8, 1.2, 105);
      if (o.n == 'lib' && o.s == 5) {
        const m = c.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]),
          k = m[1] < 330 ? -1 : 1;
        box(m[0], m[1] + k * 7, 34, 14, 0, 6.4, 0.7, 105, 0.5, 105);
      }
      if (o.s == 16) ledge(c, o.h + 0.2, 1.1, 0.9, 17);
      if (o.n == 'stand') ledge(c, o.h, 0.7, 3.4, 107, [], 107);
      if (o.n == 'icc' && o.s == 24) ledge(c, o.b + o.h - 0.2, 0.3, 0.1, 105, hs);
      if (o.n == 'tianshu' && o.b) ledge(c, o.b - 0.5, 0.7, 1.6, 17);
      if (o.n == 'nanyong' && o.h > 20 && !hs.length) ledge(c, 5.2, 0.6, 3.4, 17);
      if (o.s == 9 && o.n == 'yuanhe') ledge(c, o.h, 0.9, 1, 107, [], 109);
      if (o.n == 'teach' && o.h == 19)
        for (let i = 0; i < c.length; i++) {
          const a = c[i],
            b = c[(i + 1) % c.length],
            L = Math.hypot(b[0] - a[0], b[1] - a[1]);
          box(
            (a[0] + b[0]) / 2 - ((b[1] - a[1]) / -L) * 1.6,
            (a[1] + b[1]) / 2 + ((b[0] - a[0]) / L) * 1.6,
            L - 3,
            1.3,
            Math.atan2(b[1] - a[1], b[0] - a[0]),
            19,
            1,
            17,
            0.5,
            103,
          );
        }
      // roof plant
      let x0 = 1e9,
        z0 = 1e9,
        x1 = -1e9,
        z1 = -1e9;
      for (const p of c) {
        x0 = Math.min(x0, p[0]);
        x1 = Math.max(x1, p[0]);
        z0 = Math.min(z0, p[1]);
        z1 = Math.max(z1, p[1]);
      }
      const inp = (x, z, g) => {
          let k = 0;
          for (let i = 0, j = g.length - 1; i < g.length; j = i++)
            if (
              g[i][1] > z != g[j][1] > z &&
              x < ((g[j][0] - g[i][0]) * (z - g[i][1])) / (g[j][1] - g[i][1]) + g[i][0]
            )
              k ^= 1;
          return k;
        },
        ok = (x, z, m) =>
          [
            [0, 0],
            [m, m],
            [-m, m],
            [m, -m],
            [-m, -m],
          ].every(([a, b]) => inp(x + a, z + b, c) && !hs.some((h) => inp(x + a, z + b, h)));
      if (
        o.h > 12 &&
        ![20, 9].includes(o.s) &&
        o.n != 'beida' &&
        o.n != 'icc' &&
        o.n != 'teach' &&
        o.n != 'canteen2'
      ) {
        let n = Math.min(o.n == 'nanyong' ? 8 : 26, (((x1 - x0) * (z1 - z0)) / 130) | 0);
        const e = c[1],
          an = Math.atan2(e[1] - c[0][1], e[0] - c[0][0]);
        for (let i = 0; i < n * 3 && n; i++) {
          const x = x0 + R() * (x1 - x0),
            z = z0 + R() * (z1 - z0),
            big = R() < 0.14;
          if (!ok(x, z, big ? 5 : 3)) continue;
          n--;
          big
            ? box(x, z, 7, 5, an, o.b + o.h, 3.2, 17, r)
            : box(x, z, 1.4 + R() * 2.4, 1.2 + R() * 1.4, an, o.b + o.h, 0.7 + R() * 1.3, 17, r);
        }
        if ((o.s == 1 || o.s == 18) && !hs.length)
          for (let x = x0 + 4; x < x1 - 4; x += 2.6)
            for (let z = z0 + 4; z < z1 - 4; z += 4.2)
              if (ok(x, z, 2.2) && ((x * 0.13) | 0) % 3) {
                const y = o.b + o.h + 0.4,
                  k = [
                    [x - 1.1, y + 0.2, z + 1.2],
                    [x + 1.1, y + 0.2, z + 1.2],
                    [x + 1.1, y + 1.1, z - 0.9],
                    [x - 1.1, y + 1.1, z - 0.9],
                  ].map((q) => new THREE.Vector3(...q));
                tri3(k[0], k[1], k[2], 108, (_) => [0, 0]);
                tri3(k[0], k[2], k[3], 108, (_) => [0, 0]);
              }
      }
    } else roofed(c, o);
  });
  // gate frames
  const S = 1340 / 700;
  for (const [x, z, a, l] of [[318, 222, -0.15, 20]]) {
    const px = x - OX,
      pz = z - OZ,
      c = Math.cos(a),
      q = Math.sin(a);
    box(px, pz, l, 7, a, 6.2, 1.2, 17, 0.5, 100);
    for (const k of [-0.46, -0.2, 0.2, 0.46])
      box(
        px + c * l * k,
        pz + q * l * k,
        k * k > 0.1 ? 3 : 1.2,
        k * k > 0.1 ? 5 : 1.2,
        a,
        -0.3,
        6.5,
        k * k > 0.1 ? 0 : 17,
        0.5,
      );
  }
  {
    const u = (x, z) => [(x + 1340) / S - OX, (z + 1437) / S - OZ];
    let [x, z] = u(1120, 664);
    box(x, z, 34, 17, 0, 6.6, 0.9, 107, 0.5, 107);
    for (const i of [-15, -5, 5, 15]) box(x + i, z + 7.5, 0.5, 0.5, 0, -0.2, 7, 104, 0.5);
    const an = Math.atan2(205, 125),
      q = (a, b) => {
        const p = [
          (264 + (328 - 264) * b + (388 - 264) * a + 1340) / S - OX,
          (578 + (540 - 578) * b + (783 - 578) * a + 312) / S - OZ,
        ];
        return p;
      };
    for (const [a, b, L, W] of [
      [0.17, 0.72, 28, 11],
      [0.55, 0.72, 34, 11],
    ]) {
      const p = q(a, b);
      box(...p, L, W, an, 25, 2.6, 109, 0.5, 109);
    }
  }
  // villas on the river island
  {
    const r = rng(21);
    for (let i = 0; i < 13; i++)
      for (let j = 0; j < 8; j++) {
        const x = 1322 + j * 27 + i * 3 + (r() - 0.5) * 5,
          z = 628 + i * 25 - j * 3 + (r() - 0.5) * 4;
        if (Math.hypot((x - 1425) / 125, (z - 790) / 172) > 1 || (x < W - 4 && clsAt(x - OX, z - OZ) != 0))
          continue;
        const px = x - OX,
          pz = z - OZ,
          k = [
            [-6, -4.6],
            [6, -4.6],
            [6, 4.6],
            [-6, 4.6],
          ].map(([a, b]) => [px + a, pz + b]);
        for (let e = 0; e < 4; e++) wall(...k[e], ...k[(e + 1) % 4], -0.2, 6.8, 7, r());
        roofed(k, { b: 0, h: 6.6, rh: 3, r: 'g' });
      }
  }
  // North Building tower: stone corner piers, glazed shaft, belfry and swept roof
  {
    const x0 = 1092 / S,
      x1 = 1116 / S,
      z0 = 1366 / S,
      z1 = 1396 / S,
      mx = (x0 + x1) / 2,
      mz = (z0 + z1) / 2,
      hw = (x1 - x0) / 2,
      hd = (z1 - z0) / 2;
    for (const i of [-1, 1])
      for (const j of [-1, 1]) box(mx + i * hw - OX, mz + j * hd - OZ, 3.4, 3.4, 0, 3.5, 28, 10, 0.4, 17);
    box(mx - OX, mz - OZ, hw * 2 + 4.4, hd * 2 + 4.4, 0, 31, 1, 105, 0.5);
    for (const i of [-1, -0.33, 0.33, 1])
      for (const j of [-1, 1]) {
        box(mx + i * hw - OX, mz + j * hd - OZ, 0.7, 0.7, 0, 32, 4.4, 106, 0.5);
        if (Math.abs(i) < 1) box(mx + j * hw - OX, mz + i * hd - OZ, 0.7, 0.7, 0, 32, 4.4, 106, 0.5);
      }
    swept(mx - OX, mz - OZ, hw * 2 + 8, hd * 2 + 8, 0, 36.2, 3.7, 0.55);
    box(mx - OX, (1200 + 212) / S - OZ, 13, 7, 0, 8.6, 0.8, 105, 0.5, 105);
    for (const i of [-1, 1]) box(mx + i * 5.4 - OX, (1200 + 217) / S - OZ, 0.9, 0.9, 0, 4, 4.6, 10, 0.5);
  }
  // Suzhou gardens: timber halls, pavilions; watchtower on the summit
  hallS(1262, 966, 15, 8, 0.05, 0.2, 3.6, 3.4, 1.5);
  hallS(1352, 958, 17, 9, 1.45, 0.2, 3.9, 3.8, 1.7);
  pav(1240, 973, 4.6, 0.3, 0.1, 3, 2.6, 1.3);
  pav(1331, 940, 4.6, 0.2, 0.1, 3, 2.6, 1.3);
  pav(519, 720, 4.8, 0.3, 0.1, 3, 2.6, 1.3);
  {
    const y = heightAt(172, 295);
    box(172, 295, 10, 10, 0.5, y - 2, 4.2, 13, 0.5);
    box(172, 295, 10.8, 10.8, 0.5, y + 2.2, 0.5, 17, 0.5);
    pav(872, 905, 6.4, 0.5, y + 3.1, 3.6, 3.4, 2);
  }
  makePlaces(scene, { box, swept, hallS, pav, tri3, solid });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2));
  g.setAttribute('bA', new THREE.Float32BufferAttribute(A, 4));
  g.setIndex(I);
  const col = (k) =>
      ST.map((s) => {
        const c = new THREE.Color(s[k]);
        return new THREE.Vector3(c.r, c.g, c.b);
      }),
    n = ST.length,
    mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      p1: { value: ST.map((a) => new THREE.Vector4(a[0], a[1], a[2], a[3])) },
      cW: { value: col(4) },
      cF: { value: col(5) },
      cA: { value: col(6) },
      kd: { value: ST.map((a) => a[7]) },
      noise: U.noise,
      snow: U.snow,
      wet: U.wet,
      night: U.night,
      time: U.time,
      lamp: U.lamp,
      tBrick: U.tBrick,
      tStone: U.tStone,
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 bA;varying vec4 vA;varying vec2 vU;varying vec3 wp,wn;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=bA;vU=uv;wp=position;wn=normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vA;varying vec2 vU;varying vec3 wp,wn;uniform vec4 p1[${n}];uniform vec3 cW[${n}],cF[${n}],cA[${n}];uniform float kd[${n}];uniform sampler2D noise,lamp,tBrick,tStone;uniform float snow,wet,night,time;
float bR=.85,bM=0.;vec3 bE=vec3(0.),bN=vec3(0.);float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
float bx(vec2 f,vec2 a,vec2 b,vec2 w){vec2 q=smoothstep(a-w,a+w,f)*(1.-smoothstep(b-w,b+w,f));return q.x*q.y;}
vec3 room(vec2 f,vec2 sz,vec3 vd,float id,float lit){ // interior mapping
 float D=5.5;vec3 o=vec3(clamp(f,.001,.999)*sz,0.),d=vd;d.x+=d.x<0.?-1e-3:1e-3;d.y+=d.y<0.?-1e-3:1e-3;vec3 t=vec3(d.x>0.?(sz.x-o.x)/d.x:-o.x/d.x,d.y>0.?(sz.y-o.y)/d.y:-o.y/d.y,D/max(d.z,1e-3));float m=min(t.x,min(t.y,t.z));vec3 h=o+d*m;vec3 wl=mix(vec3(.62,.58,.5),vec3(.5,.56,.6),fract(id*7.));vec3 c;
 if(m==t.z){c=wl;vec2 q=h.xy/sz;c=mix(c,vec3(.24,.16,.1),step(.12,q.x)*step(q.x,.55)*step(q.y,.55)*step(.5,fract(id*13.)));}else if(m==t.y){c=d.y>0.?vec3(.75):vec3(.3,.22,.16);if(d.y>0.)c+=lit*3.*step(abs(fract(h.x/sz.x*2.)-.5),.12)*step(.2,fract(h.z*.5));}else c=wl*.8;
 float dk=step(h.y,.9)*step(1.8,h.z)*step(.5,fract(h.x*.6+id));c=mix(c,vec3(.32,.24,.17),dk*.7);return c*(1.-.55*h.z/D*(1.-lit*.6));}`,
      )
      .replace(
        '#include <map_fragment>',
        `int si=int(vA.x+.5);float sd=floor(vA.w*200.+.5)/200.;vec3 c=vec3(.6);vec3 nn=normalize(wn)*(gl_FrontFacing?1.:-1.);float dist=length(vViewPosition),nr=1.-smoothstep(25.,110.,dist);float nz=texture2D(noise,wp.xz*.02+wp.y*.013).r;
if(si<${n}){vec4 p=p1[si];float k=kd[si];c=cW[si];float L=vA.y,H=vA.z,v=vU.y,u=vU.x;float nb=max(1.,floor(L/p.x+.4)),bw=L/nb,nf=max(1.,floor(H/p.y+.4)),fh=H/nf;vec2 q=vec2(u/bw,v/fh),f=fract(q),id=floor(q);vec2 wd=fwidth(q)*.75;float fade=smoothstep(.9,.25,max(wd.x,wd.y));float inb=step(v,H-.02)*step(1.,L/2.2);
 vec3 T=normalize(vec3(-nn.z,0.,nn.x));if((k>.5&&k<1.5)||(k>5.5&&k<6.5)||k>12.5){float bz=.12;vec2 b=vec2(u/.48,v/bz);b.x+=.5*mod(floor(b.y),2.);float r=h1(floor(b));vec2 g=abs(fract(b)-.5);float mo=1.-smoothstep(.40,.47,g.y)*.9;mo*=1.-smoothstep(.45,.485,g.x)*.9;float bn=1.-smoothstep(9.,38.,dist);{vec2 bu=vec2(u,v)/2.7;float l0=texture2D(tBrick,bu).r,far=texture2D(tBrick,bu*.31).r;c*=mix(.9+.2*far,.42+1.08*l0,bn);c*=.9+.2*r*bn;bN+=(T*(l0-texture2D(tBrick,bu+vec2(.004,0.)).r)+vec3(0.,1.,0.)*(l0-texture2D(tBrick,bu+vec2(0.,.004)).r))*1.6*bn;bR=.9;}c*=.86+.3*nz;c=mix(c,c*vec3(1.06,.98,.92),step(.8,r)*bn);}
 float g0=0.;vec2 lo=vec2(.5-p.z*.5,.52-p.w*.5),hi=vec2(.5+p.z*.5,.52+p.w*.5);float hs=h1(id+sd*91.);
 if(k>1.5&&k<2.5){float pn=step(.72,h1(vec2(floor(id.x/2.),sd*31.+floor(id.y/3.))));c=mix(c,cA[si],pn);lo.x=mix(lo.x,.28,pn);hi.x=mix(hi.x,.72,pn);c*=.92+.12*nz;}
 if(k>2.5&&k<3.5){float x=u/.42,r=h1(vec2(floor(x),sd*7.));float sf=smoothstep(.5,.2,fwidth(x));c=mix(c,mix(cA[si],c*1.12,step(.45,r)),sf*.8);float gx=smoothstep(.0,.12,fract(x));c*=mix(1.,.72+.28*gx,sf);bN+=T*(gx-.8)*.2*sf;}
 if(k>3.5&&k<4.5){float r=h1(floor(vec2(u,v)/1.1)+sd*17.);float sf=smoothstep(.6,.2,fwidth(u/1.1));c=mix(c,mix(c*(.55+.9*r),cA[si],step(.9,r)),sf);bM=.35;bR=.42;vec2 e=abs(fract(vec2(u,v)/1.1)-.5);c*=mix(1.,1.-.6*step(.455,max(e.x,e.y)),sf*nr);inb*=step(.82,h1(floor(id/vec2(3.,1.))+3.))*step(v,H*.5);}
 if(k>6.5&&k<7.5){float x=fract(u/1.1);float sf=smoothstep(.5,.2,fwidth(u/1.1));bN+=T*cos(x*6.283)*.35*sf;c*=mix(1.,.8+.2*sin(x*6.283),sf);bM=.7;bR=.38;}
if(si==2)c=mix(c,cA[si],max(step(f.x,lo.x),step(hi.x,f.x))*step(1.2,mod(v,fh)));
 if(k>8.5&&k<9.5)c*=.8+.35*step(.5,fract(u/bw*1.))+.1*nz;
 if(k>9.5&&k<10.5){inb*=step(.62,h1(floor(id/vec2(2.,1.))+sd*7.));vec2 e=abs(fract(vec2(u/3.,v/1.53))-.5);c*=1.-.16*step(.49,max(e.x,e.y))*nr;}
 if(k>11.5&&k<12.5){float o=bx(f,lo,hi,max(wd,vec2(.004)))*inb;c=mix(c,cF[si]*(.8+.2*f.y),o);lo.x+=.1;hi.y-=.03;c*=.93+.12*nz;vec2 e=abs(fract(vec2(u/bw*2.,v/fh))-.5);c*=1.-.2*step(.485,max(e.x,e.y))*nr;}
 if(k>12.5){float rl=step(.955,f.y)*step(.72,h1(floor(id/vec2(1.,3.))+sd));c=mix(c,vec3(.45,.05,.04),rl*.8);}
 if(k>10.5&&k<11.5){float sg=mod(id.x+id.y,2.);lo.x+=.05*sg;hi.x-=.05*(1.-sg);float pu=step(.6,h1(id+sd*5.));c*=.93+.14*h1(id*vec2(1.,3.));vec2 e=abs(fract(vec2(u/bw,v/fh))-.5);c*=1.-.25*step(.488,max(e.x,e.y))*nr;float w0=bx(f,lo,hi,max(wd,vec2(.004)))*inb;c=mix(c,mix(c*.32,cA[si],pu*step(f.x,lo.x+.12)),w0);lo.x+=.12;lo.y+=.24;hi.x-=.03;hi.y-=.04;float rl=step(f.y,lo.y+.02)*w0;c=mix(c,vec3(.55,.62,.65)*.7,rl*.6);}
 if(k>5.5&&k<6.5){float o=bx(f,lo,hi,max(wd,vec2(.004)))*inb;c=mix(c,cF[si]*(.75+.25*f.y),o);lo.x+=.07;hi.y-=.2;c*=.94+.1*nz;}

 float win=p.z>0.?bx(f,lo,hi,max(wd,vec2(.004)))*inb:0.;float par=step(H,v);
 vec2 fr=vec2(.1/bw,.1/fh);float ins=bx(f,lo+fr,hi-fr,max(wd,vec2(.004))); vec2 wi=(f-lo)/(hi-lo);float mu=p.z>.8?step(.965,fract(wi.x*2.+.017)):step(abs(wi.x-.5),.018);mu=max(mu,step(abs(wi.y-.68),.014)*step(p.y,20.));float rev=smoothstep(.0,.16,1.-wi.y)*smoothstep(.0,.07,wi.x)*.6+.4;
 float litp=night*step(si==3?.52:.62,h1(id*1.7+sd*13.+floor(time*.004)));vec3 V=normalize(cameraPosition-wp),R=-V;vec3 vd=vec3(dot(R,-T),R.y,max(-dot(R,nn),.05));vd.x=dot(R,T);
 if(win>.001){vec3 rm=room(clamp(wi,0.,1.),(hi-lo)*vec2(bw,fh),vd,hs,litp);rm=mix(vec3(.3),rm,fade*(1.-smoothstep(120.,260.,dist)));float fz=pow(1.-clamp(dot(V,nn),0.,1.),4.);vec3 warm=mix(vec3(1.,.74,.42),vec3(.85,.93,1.),step(.62,fract(hs*31.)));
  float gl=win*ins*(1.-mu*fade);vec3 tint=(si==16||si==24)?vec3(.13,.25,.36):vec3(.2,.245,.27);c=mix(c,mix((k>5.5&&k<6.5)||(k>11.5&&k<12.5)?vec3(.07,.07,.075):cF[si],tint,gl)*mix(1.,rev,fade*.8),win);bM=mix(bM,.88,gl);bR=mix(bR,.07+.05*hs,gl);bN*=1.-win;bN+=(vec3(h1(id+3.),h1(id+5.),h1(id+9.))-.5)*.02*gl;
  bE+=gl*(rm*.10*(1.-fz)*(1.-night)+rm*warm*litp*1.35+warm*litp*.05);}
 c*=mix(1.,.62+.38*smoothstep(0.,5.,v),.8);if(par>.5)c=mix(cW[si],vec3(.6),.3);
 c*=1.-.14*smoothstep(.4,.8,texture2D(noise,vec2(u*.05,v*.006)).g);
}else{float r=sd;vec2 q=vU;
 if(si==100){c=mix(vec3(.50,.50,.48),vec3(.60,.59,.56),texture2D(noise,wp.xz*.05).r)*(.86+.2*r);vec2 e=abs(fract(wp.xz/3.)-.5);c*=1.-.12*step(.48,max(e.x,e.y))*nr;}
 else if(si==101){float x=vU.x/.42,sf=smoothstep(.6,.2,fwidth(x)),a=fract(x);c=vec3(.115,.12,.132)*(.8+.5*nz)*(.6+.8*texture2D(tStone,vU*.4).r);c*=mix(.85,.5+.6*sin(a*3.14),sf);vec3 T=normalize(cross(nn,vec3(0.,1.,0.))+1e-5);vec3 X=normalize(cross(vec3(0.,1.,0.),nn)+1e-5);bN+=X*cos(a*3.14)*.4*sf;float y=fract(wp.y/.16);c*=mix(1.,.82+.18*smoothstep(0.,.3,y),sf*nr);bR=.82;}
 else if(si==102){float x=vU.x/.6,sf=smoothstep(.6,.2,fwidth(x));c=vec3(.56,.58,.6)*(1.-.25*smoothstep(.88,.94,fract(x))*sf);bM=.6;bR=.42;}
 else if(si==103){c=vec3(.13,.19,.06)*(.7+.7*texture2D(noise,wp.xz*.09).r);bR=1.;}
 else if(si==104){c=vec3(.66,.67,.68);bM=.5;bR=.4;}else if(si==105){c=vec3(.075,.072,.075);bR=.55;}else if(si==106){c=vec3(.17,.045,.032);bR=.45;}else if(si==107){c=vec3(.8,.79,.75);}else if(si==109){c=vec3(.12,.15,.16);bM=.7;bR=.12;vec2 e=abs(fract(wp.xz/vec2(1.6,40.))-.5);c=mix(c,vec3(.72),step(.4,e.x));}else if(si==108){c=vec3(.02,.035,.085);bM=.6;bR=.16;}}
float up=smoothstep(.25,.8,nn.y);float sn=snow*up*smoothstep(.1,.5,nz+.25);c=mix(c,vec3(.82,.86,.92),sn);bM*=1.-sn;c*=1.-.25*wet*(1.-bM);bR=mix(bR,bR*.6,wet);
vec2 lu=(wp.xz+nn.xz*2.+vec2(${OX}.,${OZ}.))/vec2(${W}.,${H}.);bE+=c*texture2D(lamp,lu).r*vec3(1.,.7,.4)*night*1.5*exp(-max(wp.y-1.,0.)*.22)*(1.-bM);diffuseColor.rgb=c;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=bR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=bM;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(bN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=bE;');
  };
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  m.renderOrder = 0.12;
  scene.add(m);
  // sign on the south tower
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 200;
  const x = cv.getContext('2d');
  x.fillStyle = '#c9a2ff';
  x.font = '700 150px "Noto Serif SC","Noto Serif CJK SC",serif';
  x.textAlign = 'center';
  x.fillText('南京大学 苏州', 512, 150);
  const t = new THREE.CanvasTexture(cv);
  document.fonts
    .load('700 40px "Noto Serif SC"', '南京大学苏州')
    .then((f) => {
      if (f.length) {
        x.clearRect(0, 0, 1024, 200);
        x.fillText('南京大学 苏州', 512, 150);
        t.needsUpdate = true;
      }
    })
    .catch(() => {});
  t.colorSpace = THREE.SRGBColorSpace;
  const sg = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 7.8),
    new THREE.MeshBasicMaterial({ map: t, transparent: true }),
  );
  sg.position.set((1097 + 1340) / S - OX + 0.5, 50, (571 + 1437) / S - OZ);
  sg.rotation.y = Math.PI / 2;
  scene.add(sg);
  {
    const b = sg.clone();
    b.position.set((1041 + 1340) / S - OX, 50, (626 + 1437) / S - OZ + 0.5);
    b.rotation.y = 0;
    scene.add(b);
  }
  const hx = 1105 / S - OX,
    hz = (1200 + 437.5) / S - OZ,
    dm = new THREE.Group(),
    dg = new THREE.SphereGeometry(13.5, 20, 7, 0, Math.PI * 2, 0, 0.86);
  dm.add(
    new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: 0x37474d, metalness: 0.85, roughness: 0.12 })),
  );
  const wf = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(13.7, 6)),
    new THREE.LineBasicMaterial({ color: 0xe8ecec }),
  );
  {
    const p = wf.geometry.attributes.position,
      k = [];
    for (let i = 0; i < p.count; i += 2)
      if (p.getY(i) > 8.8 && p.getY(i + 1) > 8.8)
        for (const j of [i, i + 1]) k.push(p.getX(j), p.getY(j), p.getZ(j));
    wf.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(k, 3));
  }
  dm.add(wf);
  dm.position.set(hx, 3 + 16 - 0.25 + 5.5 * 0.62 - 8.9, hz);
  scene.add(dm);
  const rk = new THREE.IcosahedronGeometry(1, 2),
    rp = rk.attributes.position,
    rr = rng(12),
    hh = {};
  for (let i = 0; i < rp.count; i++) {
    const k = [rp.getX(i), rp.getY(i), rp.getZ(i)].map((q) => q.toFixed(2)).join();
    const f = hh[k] || (hh[k] = 0.6 + rr() * 0.65);
    rp.setXYZ(i, rp.getX(i) * f, rp.getY(i) * f, rp.getZ(i) * f);
  }
  rk.computeVertexNormals();
  const pos = [];
  for (let i = 0; i < 9000 && pos.length < 620; i++) {
    const x = 1215 + rr() * 150 - OX,
      z = 915 + rr() * 80 - OZ;
    if (clsAt(x, z) == 7) continue;
    let n = 0;
    for (let a = 0; a < 8; a++) n += clsAt(x + Math.cos(a * 0.785) * 2.4, z + Math.sin(a * 0.785) * 2.4) == 7;
    if (n && n < 7) pos.push([x, z]);
  }
  const ri = new THREE.InstancedMesh(
      rk,
      new THREE.MeshStandardMaterial({ color: 0xa49b8a, roughness: 0.95, flatShading: true }),
      pos.length,
    ),
    ob = new THREE.Object3D();
  pos.forEach(([x, z], i) => {
    const q = 0.3 + rr() * rr() * 0.85;
    ob.position.set(x, -0.2, z);
    ob.rotation.set(rr() * 6, rr() * 6, rr() * 6);
    ob.scale.set(q * 1.2, q * (0.7 + rr() * 0.8), q);
    ob.updateMatrix();
    ri.setMatrixAt(i, ob.matrix);
  });
  ri.castShadow = ri.receiveShadow = true;
  scene.add(ri);
  {
    const f = new THREE.Group(),
      st = new THREE.MeshStandardMaterial({ color: 0xc9c5bb, roughness: 0.7 }),
      wt = new THREE.MeshStandardMaterial({ color: 0x4a7f8f, roughness: 0.08, metalness: 0.4 });
    f.add(
      new THREE.Mesh(new THREE.TorusGeometry(7, 0.45, 8, 48).rotateX(Math.PI / 2).translate(0, 0.25, 0), st),
      new THREE.Mesh(new THREE.CircleGeometry(7, 48).rotateX(-Math.PI / 2).translate(0, 0.3, 0), wt),
      new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.1, 1.5, 16).translate(0, 0.8, 0), st),
    );
    f.position.set(335 - OX, 0, 855 - OZ);
    scene.add(f);
  }
  return { mesh: m, tris: I.length / 3 };
}
