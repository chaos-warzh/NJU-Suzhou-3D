// Walking guidance: one cost field per destination, so the route is right from wherever the player happens to be.
import * as THREE from 'three';
import { W, H, OX, OZ, clsAt, heightAt, clamp } from './core.js';
const C = 2,
  NX = Math.ceil(W / C),
  NZ = Math.ceil(H / C),
  cx = (x) => clamp(Math.floor((x + OX) / C), 0, NX - 1),
  cz = (z) => clamp(Math.floor((z + OZ) / C), 0, NZ - 1),
  wx = (i) => i * C + C / 2 - OX,
  wz = (j) => j * C + C / 2 - OZ,
  INF = 1e9;
const DX = [1, -1, 0, 0, 1, 1, -1, -1],
  DZ = [0, 0, 1, -1, 1, -1, 1, -1],
  OPP = [1, 0, 3, 2, 7, 6, 5, 4];
export function makeNav(scene, free) {
  let cost = null,
    hgt,
    main,
    edge,
    job = null,
    busy = false;
  // the same test that moves the player, along a whole step
  const clear = (x, z, X, Z) => {
    const n = Math.ceil(Math.hypot(X - x, Z - z) / 0.42) || 1;
    let h = heightAt(x, z);
    for (let t = 1; t <= n; t++) {
      const a = x + ((X - x) * t) / n,
        b = z + ((Z - z) * t) / n;
      if (!free(a, b)) return false;
      const k = heightAt(a, b);
      if (Math.abs(k - h) > 0.8) return false;
      h = k;
    }
    return true;
  };
  // walkable grid: roads and paving are preferred, lawns cost more, the wooded hill most; cells next to a wall cost extra
  function* work() {
    const n = NX * NZ;
    hgt = new Float32Array(n);
    const c = new Uint8Array(n);
    for (let j = 0; j < NZ; j++) {
      for (let i = 0; i < NX; i++) {
        const x = wx(i),
          z = wz(j),
          o = j * NX + i;
        if (!free(x, z)) continue;
        hgt[o] = heightAt(x, z);
        const k = clsAt(x, z);
        c[o] = k == 1 || k == 2 ? 2 : k == 5 ? 5 : 3;
      }
      if (j % 4 == 0) yield;
    }
    // a step between two cells is allowed only if nothing stands in between, however thin (garden walls, fences)
    edge = new Uint8Array(n);
    for (let j = 0; j < NZ; j++) {
      for (let i = 0; i < NX; i++) {
        const o = j * NX + i;
        if (!c[o]) continue;
        for (let k = 0; k < 8; k++) {
          const a = i + DX[k],
            b = j + DZ[k];
          if ((k & 1 && k < 4) || k == 5 || k == 6) continue;
          if (a < 0 || b < 0 || a >= NX || b >= NZ) continue;
          const p = b * NX + a;
          if (!c[p] || Math.abs(hgt[p] - hgt[o]) > 2) continue;
          if (k > 3 && (!c[j * NX + a] || !c[b * NX + i])) continue;
          const ok = clear(wx(i), wz(j), wx(a), wz(b));
          if (ok) {
            edge[o] |= 1 << k;
            edge[p] |= 1 << OPP[k];
          }
        }
      }
      yield;
    }
    const e = c.slice();
    for (let j = 1; j < NZ - 1; j++)
      for (let i = 1; i < NX - 1; i++) {
        const o = j * NX + i;
        if (c[o] && (edge[o] & 15) != 15) e[o] = c[o] + 2;
      }
    yield;
    // the part of the campus that is connected to the start
    main = new Uint8Array(n);
    const q = [cz(243) * NX + cx(-255)];
    main[q[0]] = 1;
    for (let n = 1; q.length; n++) {
      if (n % 20000 == 0) yield;
      const o = q.pop();
      each(o, (p) => {
        if (!main[p]) {
          main[p] = 1;
          q.push(p);
        }
      });
    }
    cost = e;
  }
  // spread over many short slices, so the picture never stops; faster once somebody waits for a route
  function prepare() {
    if (cost || busy) return;
    busy = true;
    job ??= work();
    slice();
  }
  function slice() {
    const t = performance.now(),
      ms = dest ? 8 : 5;
    while (!cost && performance.now() - t < ms) job.next();
    if (!cost) return void setTimeout(slice, dest ? 8 : 24);
    busy = false;
    if (dest && !D) spread(dest);
  }
  function build() {
    if (cost) return;
    job ??= work();
    while (!cost) job.next();
  }
  function each(o, f) {
    const m = edge[o];
    for (let k = 0; k < 8; k++) if ((m >> k) & 1) f(o + DZ[k] * NX + DX[k], k > 3 ? 7 : 5);
  }
  let dest = null,
    D = null;
  // until the grid is ready there is no path, and the guide points straight at the destination
  function go(d) {
    dest = d;
    D = null;
    cost ? spread(d) : prepare();
  }
  function spread(d) {
    D = new Int32Array(NX * NZ).fill(INF);
    const cand = [];
    let m = 1e9;
    for (let j = cz(d.z - 70); j <= cz(d.z + 70); j++)
      for (let i = cx(d.x - 70); i <= cx(d.x + 70); i++) {
        const o = j * NX + i;
        if (!main[o]) continue;
        const r = Math.hypot(wx(i) - d.x, wz(j) - d.z);
        cand.push([r, o]);
        if (r < m) m = r;
      }
    const B = Array.from({ length: 64 }, () => []);
    let left = 0;
    for (const [r, o] of cand)
      if (r < m + 3) {
        D[o] = 0;
        B[0].push(o);
        left++;
      }
    for (let t = 0; left > 0; t++) {
      const b = B[t & 63];
      while (b.length) {
        const o = b.pop();
        left--;
        if (D[o] != t) continue;
        each(o, (p, w) => {
          const v = t + w * cost[p];
          if (v < D[p]) {
            D[p] = v;
            B[v & 63].push(p);
            left++;
          }
        });
      }
    }
  }
  // cells from a position down to the destination, softened, as world points
  function path(x, z) {
    if (!D) return null;
    let o = -1,
      b = INF;
    for (let j = cz(z) - 2; j <= cz(z) + 2; j++)
      for (let i = cx(x) - 2; i <= cx(x) + 2; i++) {
        if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
        const p = j * NX + i,
          v = D[p] + Math.hypot(wx(i) - x, wz(j) - z) * 12;
        if (D[p] < INF && v < b && clear(x, z, wx(i), wz(j))) {
          b = v;
          o = p;
        }
      }
    if (o < 0) return null;
    const P = [[x, z]];
    for (let n = 0; n < 4000 && D[o] > 0; n++) {
      let q = -1,
        m = D[o];
      each(o, (p) => {
        if (D[p] < m) {
          m = D[p];
          q = p;
        }
      });
      if (q < 0) break;
      o = q;
      P.push([wx(o % NX), wz((o / NX) | 0)]);
    }
    const Q = P.map((p, i) => {
      const r = Math.min(2, i, P.length - 1 - i);
      let a = 0,
        b = 0;
      for (let k = -r; k <= r; k++) {
        a += P[i + k][0];
        b += P[i + k][1];
      }
      const x = a / (2 * r + 1),
        z = b / (2 * r + 1);
      return [
        [0, 0],
        [0.7, 0],
        [-0.7, 0],
        [0, 0.7],
        [0, -0.7],
      ].every(([u, v]) => free(x + u, z + v))
        ? [x, z]
        : p;
    });
    return Q;
  }
  const length = (P) => {
    let s = 0;
    for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
    return s;
  };
  const simple = (P, e) => {
    if (P.length < 3) return P;
    let m = 0,
      k = 0;
    const [a, b] = [P[0], P[P.length - 1]],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz) || 1;
    for (let i = 1; i < P.length - 1; i++) {
      const d = Math.abs((P[i][0] - a[0]) * dz - (P[i][1] - a[1]) * dx) / l;
      if (d > m) {
        m = d;
        k = i;
      }
    }
    return m > e ? [...simple(P.slice(0, k + 1), e).slice(0, -1), ...simple(P.slice(k), e)] : [a, b];
  };
  // what to do next, seen from the direction the camera faces (yaw)
  function advise(P, yaw) {
    const L = length(P);
    let s = 0,
      q = P[P.length - 1];
    for (let i = 1; i < P.length; i++) {
      s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (i > 1 && !clear(P[0][0], P[0][1], P[i][0], P[i][1])) {
        q = P[i - 1];
        break;
      }
      if (s > 9) {
        q = P[i];
        break;
      }
    }
    const norm = (a) => ((((a + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI,
      rel = norm(Math.atan2(q[0] - P[0][0], -(q[1] - P[0][1])) + yaw); // + = to the right
    const T = simple(P, 3.2);
    let at = 0,
      turn = 0,
      td = 0;
    for (let i = 1; i < T.length - 1; i++) {
      at += Math.hypot(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]);
      const a = Math.atan2(T[i][0] - T[i - 1][0], -(T[i][1] - T[i - 1][1])),
        b = Math.atan2(T[i + 1][0] - T[i][0], -(T[i + 1][1] - T[i][1])),
        t = norm(b - a);
      if (at > 6 && Math.abs(t) > 0.6 && Math.hypot(T[i + 1][0] - T[i][0], T[i + 1][1] - T[i][1]) > 7) {
        turn = t;
        td = at;
        break;
      }
    }
    return { L, rel, turn, td };
  }
  // ---- glowing arrows on the ground
  const N = 30,
    sh = new THREE.Shape(
      [
        [-0.6, -0.95],
        [0, 0.05],
        [0.6, -0.95],
        [0.6, -0.1],
        [0, 0.95],
        [-0.6, -0.1],
      ].map((p) => new THREE.Vector2(...p)),
    ),
    g = new THREE.ShapeGeometry(sh);
  g.rotateX(-Math.PI / 2 + 0.2);
  const mk = (c, o, s) => {
      const m = new THREE.InstancedMesh(
        g,
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: 2 }),
        N,
      );
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = s;
      m.layers.set(1);
      scene.add(m);
      return m;
    },
    under = mk('#3a1a55', 0.75, 5),
    top = mk('#ffc23d', 1, 5.1),
    ob = new THREE.Object3D();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 0.9, 90, 16, 1, true).translate(0, 45, 0),
    new THREE.MeshBasicMaterial({
      color: '#ff7a4d',
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: 2,
    }),
  );
  beam.visible = false;
  beam.renderOrder = 6;
  beam.layers.set(1);
  scene.add(beam);
  function trail(P, T, L) {
    const on = !!P;
    under.visible = top.visible = on;
    if (!on) return;
    const gap = 3;
    let want = 3 + ((((L + T * 1.6 - 3) % gap) + gap) % gap),
      s = 0,
      n = 0;
    for (let i = 1; i < P.length && n < N; i++) {
      const a = P[i - 1],
        b = P[i],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (want <= s + l && n < N) {
        const u = (want - s) / (l || 1),
          x = a[0] + (b[0] - a[0]) * u,
          z = a[1] + (b[1] - a[1]) * u,
          c = P[Math.min(P.length - 1, i + 1)],
          e = P[Math.max(0, i - 2)],
          k = Math.min(1, (want - 3) / 2.5 + 0.25) * Math.min(1, (N * gap + 3 - want) / 12);
        ob.position.set(x, heightAt(x, z) + 0.34, z);
        ob.rotation.set(0, Math.atan2(-(c[0] - e[0]), -(c[1] - e[1])), 0);
        ob.scale.setScalar(Math.max(0.01, k * 1.22));
        ob.updateMatrix();
        under.setMatrixAt(n, ob.matrix);
        ob.position.y += 0.02;
        ob.scale.setScalar(Math.max(0.01, k));
        ob.updateMatrix();
        top.setMatrixAt(n++, ob.matrix);
        want += gap;
      }
      s += l;
    }
    ob.scale.setScalar(0);
    ob.updateMatrix();
    for (; n < N; n++) {
      under.setMatrixAt(n, ob.matrix);
      top.setMatrixAt(n, ob.matrix);
    }
    under.instanceMatrix.needsUpdate = top.instanceMatrix.needsUpdate = true;
  }
  return {
    build,
    prepare,
    get ready() {
      return !!cost;
    },
    go,
    path,
    length,
    advise,
    trail,
    get dest() {
      return dest;
    },
    end: () => D && dest,
    glow(k) {
      beam.material.opacity = 0.03 + 0.17 * k;
    },
    vis(v) {
      beam.visible = v && !!dest;
    },
    clear() {
      dest = D = null;
      trail(null);
      beam.visible = false;
    },
    light(x, z) {
      beam.visible = true;
      beam.position.set(x, heightAt(x, z), z);
    },
  };
}
