// Player, students, bicycles, cars and the T1 tram: all instanced parts posed on the CPU.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { poseStudent } from './student.js';
import { rng, heightAt, clsAt, bAt, waterAt, curve, inMap, lerp, clamp, U, solid, SPOT } from './core.js';
const cap = (r, l, y, sx = 1, sz = 1) =>
  new THREE.CapsuleGeometry(r, l, 4, 10).scale(sx, 1, sz).translate(0, y, 0);
// part: geometry, parent joint offset
const PART = {
  hip: cap(0.13, 0.12, 0, 1.15, 0.85).rotateZ(0),
  torso: mergeGeometries([
    cap(0.165, 0.26, 0.26, 1.18, 0.76),
    new THREE.CylinderGeometry(0.188, 0.198, 0.16, 16, 1, true).scale(1.02, 1, 0.76).translate(0, 0.04, 0),
    new THREE.TorusGeometry(0.082, 0.028, 8, 18).rotateX(Math.PI / 2 + 0.15).translate(0, 0.52, 0),
    ...[-1, 1].map((i) => new THREE.SphereGeometry(0.085, 10, 8).translate(i * 0.185, 0.45, 0)),
  ]),
  pack: mergeGeometries([
    new THREE.CapsuleGeometry(0.13, 0.16, 6, 12).scale(1.1, 1, 0.62).translate(0, 0.28, -0.2),
    new THREE.CapsuleGeometry(0.08, 0.08, 4, 8)
      .rotateZ(Math.PI / 2)
      .scale(1, 1, 0.6)
      .translate(0, 0.2, -0.285),
    ...[-1, 1].map((i) =>
      new THREE.TorusGeometry(0.15, 0.017, 6, 14, Math.PI)
        .rotateZ(-Math.PI / 2)
        .rotateY(-Math.PI / 2)
        .translate(i * 0.105, 0.34, -0.02),
    ),
  ]),
  neck: new THREE.CylinderGeometry(0.05, 0.055, 0.12, 8).translate(0, 0.56, 0),
  head: mergeGeometries([
    new THREE.SphereGeometry(0.122, 18, 16).scale(0.88, 1.12, 0.98).translate(0, 0.715, 0.01),
    new THREE.SphereGeometry(0.018, 8, 6).scale(0.8, 1, 1.1).translate(0, 0.7, 0.128),
    ...[-1, 1].map((i) =>
      new THREE.SphereGeometry(0.026, 8, 6).scale(0.5, 1.1, 0.8).translate(i * 0.108, 0.71, 0),
    ),
  ]),
  hair: mergeGeometries([
    new THREE.SphereGeometry(0.137, 18, 14, 0, 6.3, 0, 1.8)
      .scale(0.94, 1.08, 1.04)
      .rotateX(-0.42)
      .translate(0, 0.735, -0.012),
    new THREE.SphereGeometry(0.118, 14, 12).scale(0.98, 1.05, 0.72).translate(0, 0.7, -0.058),
    ...[-1, 0, 1].map((i) =>
      new THREE.SphereGeometry(0.05, 8, 6).scale(1.1, 0.55, 0.7).translate(i * 0.055, 0.81, 0.085),
    ),
  ]),
  eye: new THREE.SphereGeometry(0.011, 8, 6).scale(1, 1.35, 0.6),
  ul: cap(0.085, 0.3, -0.2),
  ll: cap(0.066, 0.3, -0.2),
  ft: new THREE.CapsuleGeometry(0.05, 0.15, 4, 8)
    .rotateX(Math.PI / 2)
    .scale(1, 0.85, 1)
    .translate(0, -0.425, 0.05),
  ua: cap(0.06, 0.21, -0.13),
  la: cap(0.05, 0.19, -0.13),
  hand: new THREE.SphereGeometry(0.045, 8, 6).translate(0, -0.29, 0),
};
const TOPS = [
    '#8a2f2a',
    '#e8e4da',
    '#2f4a6d',
    '#3d3d42',
    '#c9a24b',
    '#5d7d5a',
    '#b8b9bf',
    '#7a5a86',
    '#1f2a3a',
  ],
  BOT = ['#2b3547', '#1d1e22', '#6d6350', '#45566e'],
  HAIR = ['#17130f', '#201812', '#2b1d14'],
  SKIN = ['#e6bf9d', '#dcae8a', '#edcbae'];
export function makePeople(scene, N) {
  const r = rng(31),
    M = {},
    cnt = {
      hip: 1,
      torso: 1,
      pack: 1,
      neck: 1,
      head: 1,
      hair: 1,
      eye: 2,
      ul: 2,
      ll: 2,
      ft: 2,
      ua: 2,
      la: 2,
      hand: 2,
    };
  for (const k in PART) {
    const m = new THREE.InstancedMesh(
      PART[k],
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      N * cnt[k],
    );
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    M[k] = m;
  }
  const P = [],
    col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const me = i == 0,
      a = {
        x: 0,
        z: 0,
        y: 0,
        h: r() * 6.28,
        sp: 1.1 + r() * 0.5,
        ph: r() * 6,
        v: 0,
        t: 0,
        run: 0,
        idle: 0,
        s: me ? 1 : 0.94 + r() * 0.1,
        me,
        bike: 0,
        tk: 0,
      };
    const top = me ? '#5b2a86' : TOPS[(r() * TOPS.length) | 0],
      sk = SKIN[(r() * 3) | 0];
    const set = (k, c) => {
      for (let j = 0; j < cnt[k]; j++) M[k].setColorAt(i * cnt[k] + j, col.set(c));
    };
    set('torso', top);
    set('ua', top);
    set('la', r() < 0.5 || me ? top : sk);
    const b = me ? '#22262f' : BOT[(r() * 4) | 0];
    set('hip', b);
    set('ul', b);
    set('ll', b);
    set('ft', me ? '#f2f2f0' : r() < 0.5 ? '#e9e9e6' : '#26262a');
    set('pack', me ? '#2f3340' : TOPS[(r() * TOPS.length) | 0]);
    for (const k of ['neck', 'head', 'hand']) set(k, sk);
    set('hair', HAIR[(r() * 3) | 0]);
    set('eye', '#1a1210');
    P.push(a);
  }
  const root = new THREE.Matrix4(),
    A = new THREE.Matrix4(),
    B = new THREE.Matrix4(),
    C = new THREE.Matrix4(),
    T = new THREE.Matrix4(),
    e = new THREE.Euler(),
    q = new THREE.Quaternion(),
    v = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1);
  const J = (o, p, x, y, z, rx, ry = 0, rz = 0) =>
    o.multiplyMatrices(p, T.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
  let real = null,
    hero = null,
    tk = 0;
  const box = (on) => {
    for (const k in M) M[k].visible = on;
  };
  function pose(i) {
    if (!i && api.off) {
      if (hero) hero.visible = false;
      else
        for (const k in M) {
          for (let j = 0; j < cnt[k]; j++) M[k].setMatrixAt(j, off);
        }
      return;
    }
    const a = P[i];
    if (i ? real : hero) {
      const s = i ? real[i - 1] : hero;
      s.visible = true;
      if (i) {
        const d = Math.hypot(a.x - P[0].x, a.z - P[0].z);
        s.castShadow = d < 38;
        if (d > 45 && (tk + i) % 3) {
          s.position.set(a.x, a.y, a.z);
          s.rotation.y = a.h;
          return;
        }
      }
      return poseStudent(s, a, i);
    }
    const s = Math.sin(a.ph),
      c = Math.cos(a.ph),
      k = clamp(a.v / 1.4),
      R = clamp((a.v - 2) / 3),
      bk = a.bike;
    const amp = lerp(0.5, 0.95, R) * k,
      idle = Math.sin(U.time.value * 1.7 + i) * 0.012;
    const hy = 0.93 + (bk ? 0.14 : Math.abs(c) * 0.045 * k + R * Math.abs(s) * 0.05);
    root.compose(v.set(a.x, a.y, a.z), q.setFromEuler(e.set(0, a.h, 0)), new THREE.Vector3(a.s, a.s, a.s));
    J(A, root, 0, hy, bk ? -0.18 : 0, bk ? 0.42 : R * 0.26 + k * 0.04, s * 0.09 * k);
    M.hip.setMatrixAt(i, A);
    M.torso.setMatrixAt(i, A);
    M.pack.setMatrixAt(i, A);
    J(B, A, 0, 0, 0, bk ? -0.3 : -R * 0.16 + idle);
    M.neck.setMatrixAt(i, A);
    M.head.setMatrixAt(i, A);
    M.hair.setMatrixAt(i, A);
    for (const d of [0, 1]) {
      J(B, A, (d - 0.5) * 0.082, 0.722, 0.121, 0);
      M.eye.setMatrixAt(i * 2 + d, B);
    }
    for (const d of [0, 1]) {
      const g = d ? -1 : 1,
        sw = s * g,
        j = i * 2 + d;
      let hp = -sw * amp,
        kn = (Math.max(0, c * g) * 0.9 * (1 + R * 0.9) + 0.08) * k + 0.02;
      if (bk) {
        const w = a.ph + d * Math.PI;
        hp = -1.02 - Math.sin(w) * 0.34;
        kn = 1.25 + Math.cos(w) * 0.42;
      }
      J(B, root, g * 0.095, hy - 0.04, bk ? -0.18 : 0, hp);
      M.ul.setMatrixAt(j, B);
      J(C, B, 0, -0.42, 0, kn);
      M.ll.setMatrixAt(j, C);
      M.ft.setMatrixAt(j, C);
      let ar = sw * amp * 0.95,
        el = -0.18 - R * 1.15 - 0.2 * k,
        az = g * 0.1;
      if (bk) {
        ar = -1.25;
        el = -0.32;
        az = g * 0.06;
      }
      J(B, A, g * 0.215, 0.47, 0, ar - R * 0.1, 0, az);
      M.ua.setMatrixAt(j, B);
      J(C, B, 0, -0.27, 0, el);
      M.la.setMatrixAt(j, C);
      M.hand.setMatrixAt(j, C);
    }
  }
  const off = new THREE.Matrix4().makeScale(0, 0, 0);
  const hide = (i) => {
    if (i && real) return void (real[i - 1].visible = false);
    for (const k in M) for (let j = 0; j < cnt[k]; j++) M[k].setMatrixAt(i * cnt[k] + j, off);
  };
  const okc = (x, z) => {
      const c = clsAt(x, z);
      return (
        inMap(x, z, 30) &&
        (c == 1 || c == 2 || c == 4 || c == 3) &&
        !bAt(x, z) &&
        !solid(x, z) &&
        waterAt(x, z) < 0.1 &&
        Math.abs(heightAt(x, z)) < 4.2
      );
    },
    good = (x, z) => {
      const c = clsAt(x, z);
      return c == 2 || c == 1;
    };
  function respawn(a, p, far) {
    for (let t = 0; t < 40; t++) {
      const g = Math.random() * 6.28,
        d = far ? 45 + Math.random() * 75 : 8 + Math.random() * 100,
        x = p.x + Math.cos(g) * d,
        z = p.z + Math.sin(g) * d;
      if (okc(x, z) && good(x, z)) {
        a.x = x;
        a.z = z;
        a.y = heightAt(x, z);
        a.on = 1;
        a.h = Math.random() * 6.28;
        return;
      }
    }
    a.on = 0;
  }
  let first = 1;
  function update(dt, p, active) {
    tk++;
    for (let i = 1; i < N; i++) {
      const a = P[i];
      if (i >= active) {
        if (a.on !== -1) {
          a.on = -1;
          hide(i);
        }
        continue;
      }
      if (!a.on || a.on < 0 || Math.hypot(a.x - p.x, a.z - p.z) > 135) {
        respawn(a, p, !first);
        if (!a.on) {
          hide(i);
          continue;
        }
      }
      a.idle -= dt;
      if (a.idle < -14 - a.sp * 12 && Math.random() < dt * 0.12) a.idle = 2 + Math.random() * 5;
      a.t = a.idle > 0 ? 0 : a.sp;
      a.v = lerp(a.v, a.t, Math.min(1, dt * 4));
      const pr = (o, d) => {
        const x = a.x + Math.sin(a.h + o) * d,
          z = a.z + Math.cos(a.h + o) * d;
        return okc(x, z) ? (good(x, z) ? 1 : 0.35) : 0;
      };
      a.tk -= dt;
      if (a.tk < 0) {
        a.tk = 0.25;
        let b = -1,
          bo = 0;
        for (const o of [0, 0.35, -0.35, 0.8, -0.8, 1.4, -1.4, 2.4, -2.4, 3.1]) {
          const sc = pr(o, 1.2) * pr(o, 3) * pr(o, 5) * (1 - Math.abs(o) * 0.16) + Math.random() * 0.04;
          if (sc > b) {
            b = sc;
            bo = o;
          }
        }
        a.tn = bo + (Math.random() - 0.5) * 0.12;
      }
      const st = (a.tn || 0) * Math.min(1, dt * 2.4);
      a.h += st;
      a.tn -= st;
      const nx = a.x + Math.sin(a.h) * a.v * dt,
        nz = a.z + Math.cos(a.h) * a.v * dt,
        ny = heightAt(nx, nz);
      if (okc(nx, nz) && Math.abs(ny - a.y) < 0.6) {
        a.x = nx;
        a.z = nz;
        a.y = lerp(a.y, ny, 0.4);
      } else a.h += 1.2;
      a.ph += dt * a.v * 4.1;
      pose(i);
    }
    first = 0;
    pose(0);
    if (!real || !hero) for (const k in M) M[k].instanceMatrix.needsUpdate = true;
  }
  const swap = () => {
    if (real)
      for (let i = 1; i < N; i++)
        for (const k in M) for (let j = 0; j < cnt[k]; j++) M[k].setMatrixAt(i * cnt[k] + j, off);
    if (hero) for (const k in M) for (let j = 0; j < cnt[k]; j++) M[k].setMatrixAt(j, off);
    for (const k in M) M[k].instanceMatrix.needsUpdate = true;
    if (real && hero) box(false);
  };
  // bicycle
  const tube = (a, b, w = 0.018) => {
      const d = new THREE.Vector3().subVectors(b, a),
        g = new THREE.CylinderGeometry(w, w, d.length(), 6);
      g.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()),
      );
      g.translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
      return g;
    },
    V = (x, y, z) => new THREE.Vector3(x, y, z);
  const bike = new THREE.Group(),
    fr = new THREE.Mesh(
      mergeGeometries([
        tube(V(0, 0.34, -0.52), V(0, 0.3, 0)),
        tube(V(0, 0.3, 0), V(0, 0.78, 0.4)),
        tube(V(0, 0.3, 0), V(0, 0.86, -0.2)),
        tube(V(0, 0.34, -0.52), V(0, 0.8, -0.18)),
        tube(V(0, 0.8, -0.18), V(0, 0.8, 0.38)),
        tube(V(0, 0.34, 0.55), V(0, 1.02, 0.36)),
        tube(V(-0.27, 1.04, 0.3), V(0.27, 1.04, 0.3)),
        new THREE.SphereGeometry(0.1, 8, 6).scale(1, 0.4, 1.5).translate(0, 0.9, -0.21),
      ]),
      new THREE.MeshStandardMaterial({ color: 0x5b2a86, roughness: 0.35, metalness: 0.5 }),
    );
  const wg = mergeGeometries(
      [
        new THREE.TorusGeometry(0.32, 0.022, 6, 28).rotateY(Math.PI / 2),
        ...[0, 1, 2, 3, 4, 5].map((i) =>
          new THREE.BoxGeometry(0.006, 0.62, 0.006).rotateX((i * Math.PI) / 6),
        ),
      ].map((g) => (g.index ? g.toNonIndexed() : g)),
    ),
    wm = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.6 }),
    w1 = new THREE.Mesh(wg, wm),
    w2 = new THREE.Mesh(wg, wm);
  w1.position.set(0, 0.34, -0.52);
  w2.position.set(0, 0.34, 0.55);
  bike.add(fr, w1, w2);
  bike.traverse((o) => (o.castShadow = true));
  bike.visible = false;
  scene.add(bike);
  const api = {
    off: false,
    get hero() {
      return hero;
    },
    P,
    update,
    bike,
    w1,
    w2,
    pose,
    crowd(l) {
      real = l;
      l.forEach((m) => m.layers.set(1));
      swap();
    },
    player(s) {
      if (hero && hero != s) hero.visible = false;
      hero = s;
      swap();
    },
  };
  return api;
}
export function makeTraffic(scene) {
  const wh = [];
  for (const x of [-0.8, 0.8])
    for (const z of [-1.35, 1.35])
      wh.push(new THREE.CylinderGeometry(0.33, 0.33, 0.22, 12).rotateZ(Math.PI / 2).translate(x, 0.33, z));
  const body = mergeGeometries([
      new THREE.BoxGeometry(1.8, 0.62, 4.4, 2, 1, 4).translate(0, 0.72, 0),
      new THREE.BoxGeometry(1.5, 0.08, 1.9).translate(0, 1.5, -0.2),
    ]),
    p = body.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.9 && p.getY(i) < 1.2) p.setX(i, p.getX(i) * 0.93);
  const glass = new THREE.CylinderGeometry(1.02, 1.36, 0.52, 4, 1)
    .rotateY(Math.PI / 4)
    .scale(0.93, 1, 1.42)
    .translate(0, 1.25, -0.15);
  const L = new THREE.BoxGeometry(1.5, 0.12, 0.05);
  const N = 64,
    mk = (g, m) => {
      const q = new THREE.InstancedMesh(g, m, N);
      q.frustumCulled = false;
      q.castShadow = true;
      scene.add(q);
      return q;
    },
    hl = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8 }),
    tl = new THREE.MeshStandardMaterial({ color: 0x700000, emissive: 0xff1a10 });
  const ms = [
    mk(body, new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.35 })),
    mk(mergeGeometries(wh), new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.8 })),
    mk(glass, new THREE.MeshStandardMaterial({ color: 0x0b0f13, roughness: 0.05, metalness: 0.8 })),
    mk(L.clone().translate(0, 0.78, 2.2), hl),
    mk(L.clone().translate(0, 0.82, -2.2), tl),
  ];
  const r = rng(8),
    C = ['#eceef0', '#1c1d20', '#8d9196', '#3a4a66', '#7d1f1f', '#d9d4c6', '#2f5d50'],
    col = new THREE.Color(),
    cars = [];
  const K = {};
  for (const k of ['taihu', 'changxiang', 'kunlun', 'putuo', 'ringE', 'ringW']) K[k] = { c: curve(k), L: 0 };
  for (const k in K) K[k].L = K[k].c.getLength();
  for (let i = 0; i < N; i++) {
    const k =
        i < 30
          ? 'taihu'
          : i < 40
            ? 'changxiang'
            : i < 51
              ? 'kunlun'
              : i < 59
                ? 'putuo'
                : i < 62
                  ? 'ringE'
                  : 'ringW',
      d = r() < 0.5 ? 1 : -1,
      ln =
        k[0] == 'r'
          ? 2
          : { taihu: 7.6, changxiang: 4, kunlun: 4.5, putuo: 7.8 }[k] +
            ((r() * (k == 'putuo' ? 2 : 3)) | 0) * 3.3;
    cars.push({ k, d, o: ln, s: r() * K[k].L, v: (k[0] == 'r' ? 6 : 12) + r() * 5 });
    ms[0].setColorAt(i, col.set(C[(r() * 7) | 0]));
  }
  const mkTram = () => {
    const tram = [];
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(),
        b = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 2.9, i % 4 ? 7 : 7.6, 1, 1, 2),
          new THREE.MeshStandardMaterial({ color: 0xf0efec, roughness: 0.3 }),
        ),
        gl = new THREE.Mesh(
          new THREE.BoxGeometry(2.66, 1.15, i % 4 ? 6.2 : 7.7),
          new THREE.MeshStandardMaterial({
            color: 0x10151a,
            roughness: 0.06,
            metalness: 0.8,
            emissive: 0xffd9a0,
            emissiveIntensity: 0,
          }),
        ),
        s = new THREE.Mesh(
          new THREE.BoxGeometry(2.64, 0.35, i % 4 ? 7 : 7.6),
          new THREE.MeshStandardMaterial({ color: 0x7a2d8f, roughness: 0.4 }),
        );
      b.position.y = 1.95;
      gl.position.y = 2.35;
      s.position.y = 1.05;
      g.add(b, gl, s);
      g.traverse((o) => (o.castShadow = true));
      if (i % 4 == 0) {
        const e = i ? 1 : -1,
          nose = (r0, r1, h, y, c, m) => {
            const n = new THREE.Mesh(
              new THREE.CylinderGeometry(r1, r0, h, 20, 1),
              new THREE.MeshStandardMaterial({ color: c, roughness: m ? 0.06 : 0.3, metalness: m ? 0.8 : 0 }),
            );
            n.scale.z = 0.72;
            n.position.set(0, y, e * 3.72);
            g.add(n);
          };
        nose(1.3, 1.3, 1.05, 1.02, 0xf0efec);
        nose(1.31, 1.31, 0.3, 1.05, 0x7a2d8f);
        nose(1.29, 1.08, 1.45, 2.27, 0x10151a, 1);
        nose(1.08, 0.9, 0.4, 3.2, 0xf0efec);
        const h = new THREE.Mesh(
          new THREE.BoxGeometry(2, 0.16, 0.12),
          new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 0.8 }),
        );
        h.position.set(0, 1.42, e * 4.62);
        g.add(h);
      }
      {
        const p = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, 0.4, 4.4),
          new THREE.MeshStandardMaterial({ color: 0xb9bdc0, roughness: 0.5 }),
        );
        p.position.y = 3.6;
        g.add(p);
      }
      scene.add(g);
      tram.push(g);
    }
    return tram;
  };
  const tram = mkTram(),
    t5 = mkTram(),
    R5 = curve('tram5'),
    L5 = R5.getLength();
  let ts = 0,
    q5 = 0,
    ph = 0,
    sp5 = 0;
  // T5 shuttle: waits at the south side of the terminus, runs out along the road and comes back
  const shuttle = (dt) => {
    const home = SPOT.st - 14.8,
      far = 640;
    ph += dt;
    if (sp5 == 0) {
      if (ph > 14) {
        sp5 = q5 < 1 ? 1 : -1;
        ph = 0;
      }
    } else {
      const d = sp5 > 0 ? far - q5 : q5,
        v = Math.min(14, 1 + ph * 1.1, 0.5 + Math.sqrt(2 * 1 * Math.max(0, d)));
      q5 += sp5 * v * dt;
      if (d < 0.4) {
        q5 = sp5 > 0 ? far : 0;
        sp5 = 0;
        ph = 0;
      }
    }
    t5.forEach((g, i) => {
      const u = Math.min(0.999, Math.max(0, (home + q5 + i * 7.4) / L5));
      R5.getPointAt(u, p0);
      R5.getTangentAt(u, t0);
      g.position.set(p0.x - t0.z * 3.6, 0.2, p0.z + t0.x * 3.6);
      g.rotation.y = Math.atan2(t0.x, t0.z);
      g.children[1].material.emissiveIntensity = U.night.value * 0.9;
    });
  };
  const o = new THREE.Object3D(),
    p0 = new THREE.Vector3(),
    t0 = new THREE.Vector3();
  return {
    tram,
    update(dt) {
      const n = U.night.value;
      hl.emissiveIntensity = 0.2 + n * 9;
      tl.emissiveIntensity = 0.2 + n * 4;
      cars.forEach((c, i) => {
        const R = K[c.k];
        c.s = (c.s + c.v * c.d * dt + R.L) % R.L;
        const u = c.s / R.L;
        R.c.getPointAt(u, p0);
        R.c.getTangentAt(u, t0);
        const x = p0.x - t0.z * c.o * c.d,
          z = p0.z + t0.x * c.o * c.d;
        o.position.set(x, Math.max(0, heightAt(x, z)) + 0.05, z);
        o.rotation.set(0, Math.atan2(t0.x * c.d, t0.z * c.d), 0);
        o.updateMatrix();
        for (const m of ms) m.setMatrixAt(i, o.matrix);
      });
      for (const m of ms) m.instanceMatrix.needsUpdate = true;
      shuttle(dt);
      const R = K.taihu;
      ts = (ts + 13 * dt) % (R.L - 60);
      tram.forEach((g, i) => {
        const u = (ts + i * 7.4) / R.L;
        R.c.getPointAt(u, p0);
        R.c.getTangentAt(u, t0);
        g.position.set(p0.x - t0.z * 2.7, 0.1, p0.z + t0.x * 2.7);
        g.rotation.y = Math.atan2(t0.x, t0.z);
        g.children[1].material.emissiveIntensity = n * 0.9;
      });
    },
  };
}
