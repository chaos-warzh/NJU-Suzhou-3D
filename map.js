// Full-screen campus map and teleport points.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, W, H, OX, OZ, BLD, clsAt, heightAt, bAt, waterAt, clamp, solidFill } from './core.js';
import { tr, L } from './i18n.js';
import { leafGeo } from './places.js';
import { lapAt } from './quests.js';
const TRK = (([x, z], [a, b]) => [x + (x - a) * 0.17, z + (z - b) * 0.17])(lapAt(20), [310, 44]);
// names printed on the map besides the landmarks: plan x, plan y, Chinese, English, kind
const NAMES = [
  [819, 395, '天枢楼', 'Tianshu Building'],
  [815, 322, '文正楼', 'Wenzheng Building'],
  [195, 745, '科研综合体', 'Research Complex'],
  [172, 1064, '科研综合体', 'Research Complex'],
  [455, 1064, '科研综合体', 'Research Complex'],
  [1244, 1049, '学术交流中心', 'Academic Exchange Centre'],
  [1118, 695, '博士生宿舍', 'Doctoral Residences'],
  [271, 506, '西区运动场', 'West Sports Ground'],
  [501, 959, '第一食堂', 'First Canteen'],
  [382, 592, '第二食堂', 'Second Canteen'],
  [700, 1213, '太湖大道', 'Taihu Avenue', 1],
  [250, 182, '昆仑山路', 'Kunlunshan Road', 1],
  [38, 420, '长巷路', 'Changxiang Road', 1],
  [1190, 185, '普陀山路', 'Putuoshan Road', 1],
  [1022, 440, '九曲河', 'Jiuqu River', 2],
  [720, 668, '庄里山通道', 'Zhuangli Hill Passage', 1],
  [800, 860, '庄里山', 'Zhuangli Hill', 3],
];
export function makeMap({ scene, LM, SUM, free, saved, save, getPos, teleport, nav, onOpen, bell, found }) {
  const $ = (i) => document.getElementById(i);
  // ---- teleport places: landmark index, or a place of its own
  const own = [
    {
      zh: '西区西门',
      en: 'West Gate',
      t: 'The white stone gatehouse on Changxiang Road, at the western end of the campus axis.',
      tz: '长巷路上的白色石砌门楼，位于校园东西轴线的西端。',
      x: 86 - OX,
      z: 652 - OZ,
      r: 16,
      a: 1.57,
    },
    {
      zh: '庄里山顶',
      en: 'Zhuangli Hill Summit',
      t: 'The watchtower on the south peak, with a view over both zones.',
      tz: '南峰上的瞭望亭，可俯瞰东西两区。',
      x: SUM.x,
      z: SUM.z,
      r: 11,
      a: 0.8,
    },
    {
      zh: '仁园',
      en: 'Renyuan (East Zone Dormitory)',
      t: 'The student residence of the east zone: grey towers around paved courtyards, with activity rooms on the ground floor.',
      tz: '东区学生宿舍：灰色塔楼围合出铺装庭院，一层设有各类活动室。',
      x: 27,
      z: -399,
      r: 20,
      a: 2.4,
    },
    {
      zh: '东区运动场',
      en: 'East Sports Ground',
      t: 'A full-size football pitch inside the blue running track of the east zone.',
      tz: '蓝色跑道环绕的标准足球场，位于东区。',
      x: TRK[0],
      z: TRK[1],
      r: 10,
      a: 1.1,
    },
  ];
  const src = [0, 1, 2, 3, 6, 7, 13, 14, 15, 9, 10, 11, 16].map((i) => LM[i]).concat(own),
    on = new Set(saved.wp || []);
  const spot = (l) => {
    const cl = (x, z) =>
      free(x, z) &&
      clsAt(x, z) != 1 &&
      clsAt(x, z) != 7 &&
      clsAt(x, z) != 9 &&
      [0, 1, 2, 3, 4, 5, 6, 7].every((k) =>
        free(x + Math.cos(k * 0.785) * 1.7, z + Math.sin(k * 0.785) * 1.7),
      );
    for (let d = Math.min(l.r * 0.6, 14); d < l.r * 2.2; d += 1.5)
      for (let k = 0; k < 16; k++) {
        const a = (l.a || 0) + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.39,
          x = l.x + Math.sin(a) * d,
          z = l.z + Math.cos(a) * d;
        if (cl(x, z)) return [x, z];
      }
    return [l.x, l.z];
  };
  const WP = src.map((l, n) => {
    const [x, z] = spot(l);
    return { id: l.i !== undefined ? 'l' + l.i : 'o' + n, l, x, z, y: heightAt(x, z) };
  });
  for (const w of WP) ((w.on = on.has(w.id)), solidFill(w.x - 0.5, w.z - 0.5, w.x + 0.5, w.z + 0.5));
  // ---- the marker: brick post with a floating ginkgo leaf, a ring on the ground and a light shaft once active
  const N = WP.length,
    tint = (g, c) => {
      g = g.index ? g.toNonIndexed() : g;
      for (const k of Object.keys(g.attributes)) if (k != 'position' && k != 'normal') g.deleteAttribute(k);
      const q = new THREE.Color(c),
        a = [];
      for (let i = 0; i < g.attributes.position.count; i++) a.push(q.r, q.g, q.b);
      g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
      return g;
    };
  const post = mergeGeometries([
    tint(new THREE.CylinderGeometry(0.95, 1.05, 0.22, 8).translate(0, 0.11, 0), '#c9c5ba'),
    tint(new THREE.CylinderGeometry(0.62, 0.72, 0.2, 8).translate(0, 0.32, 0), '#a9a59b'),
    tint(new THREE.CylinderGeometry(0.2, 0.3, 1.35, 4).rotateY(0.785).translate(0, 1.08, 0), '#6b6661'),
    tint(new THREE.CylinderGeometry(0.42, 0.24, 0.16, 8).translate(0, 1.83, 0), '#c9c5ba'),
    tint(new THREE.TorusGeometry(0.5, 0.035, 6, 32).rotateX(Math.PI / 2).translate(0, 1.95, 0), '#3b3e42'),
  ]);
  const mk = (g, m, sh) => {
    const i = new THREE.InstancedMesh(g, m, N);
    i.frustumCulled = false;
    i.castShadow = !!sh;
    i.receiveShadow = !!sh;
    scene.add(i);
    return i;
  };
  const P = mk(post, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), 1),
    lf = mk(
      leafGeo(0.62),
      new THREE.MeshStandardMaterial({
        roughness: 0.35,
        metalness: 0.3,
        emissive: 0xffffff,
        emissiveIntensity: 0.0,
      }),
      1,
    );
  // the leaf glows through its instance colour
  lf.material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance=diffuseColor.rgb*step(.35,diffuseColor.r)*1.1;',
    );
  };
  const add = (c, o) =>
      new THREE.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: o,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: 2,
        fog: false,
      }),
    ring = mk(new THREE.RingGeometry(1.35, 1.6, 48).rotateX(-Math.PI / 2), add('#ffc861', 0.55)),
    sg = new THREE.CylinderGeometry(0.5, 0.62, 26, 20, 1, true).translate(0, 13, 0),
    sm = add('#ffd27a', 1);
  sm.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      'void main() {',
      'varying float vh;void main() {vh=position.y/26.;',
    );
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', 'varying float vh;void main() {')
      .replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a*=.15*pow(1.-vh,1.8);',
      );
  };
  const beam = mk(sg, sm),
    o = new THREE.Object3D(),
    c = new THREE.Color();
  for (const m of [ring, beam]) m.renderOrder = 6;
  const place = () =>
    WP.forEach((w, i) => {
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(1);
      o.position.set(w.x, w.y, w.z);
      o.updateMatrix();
      P.setMatrixAt(i, o.matrix);
      lf.setColorAt(i, c.set(w.on ? '#ffb52e' : '#5d6066'));
      o.scale.setScalar(w.on ? 1 : 0);
      o.position.y += 0.06;
      o.updateMatrix();
      ring.setMatrixAt(i, o.matrix);
      beam.setMatrixAt(i, o.matrix);
      for (const m of [P, ring, beam]) m.instanceMatrix.needsUpdate = true;
      lf.instanceColor.needsUpdate = true;
    });
  place();
  // ---- prompt when standing next to one
  const pr = $('prompt');
  let near = null;
  const act = () => {
    if (!near) return false;
    if (near.on) return (open(), true);
    near.on = true;
    on.add(near.id);
    saved.wp = [...on];
    save();
    place();
    bell();
    found({
      zh: near.l.zh,
      en: near.l.en,
      t:
        tr('Teleport point activated') +
        (L == 'zh' ? '。' : '. ') +
        tr('Open the map to travel here at any time.'),
      raw: 1,
    });
    near.pop = 1;
    label();
    return true;
  };
  pr.onclick = act;
  const label = () => {
    if (near) {
      $('pt').textContent = tr(near.on ? 'Open map' : 'Activate teleport point');
      $('pn').textContent = L == 'zh' ? near.l.zh : near.l.en;
    }
  };
  function update(dt, T, x, z, ok) {
    let b = null,
      bd = 5.2;
    WP.forEach((w, i) => {
      const d = Math.hypot(w.x - x, w.z - z);
      if (d < bd) {
        bd = d;
        b = w;
      }
      w.pop = Math.max(0, (w.pop || 0) - dt * 0.8);
      o.position.set(w.x, w.y + 2.62 + Math.sin(T * 1.6 + i) * 0.07 + w.pop * 0.8, w.z);
      o.rotation.set(0, T * (w.on ? 0.8 : 0.25) + i, 0);
      o.scale.setScalar(1 + w.pop * 0.7);
      o.updateMatrix();
      lf.setMatrixAt(i, o.matrix);
    });
    lf.instanceMatrix.needsUpdate = true;
    if (!ok) b = null;
    if (b != near) {
      near = b;
      pr.hidden = !b;
      label();
    }
  }
  // ---- map picture, drawn once when first opened
  let pic = null;
  const K = 2;
  function paint() {
    const cv = document.createElement('canvas');
    cv.width = W * K;
    cv.height = H * K;
    const g = cv.getContext('2d'),
      d = g.createImageData(W * K, H * K),
      C = [
        [214, 212, 190],
        [250, 247, 240],
        [233, 228, 216],
        [196, 211, 158],
        [178, 200, 142],
        [128, 160, 104],
        [166, 194, 130],
        [142, 196, 214],
        [216, 140, 122],
        [150, 190, 118],
        [205, 205, 212],
      ],
      sh = new Float32Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const a = x - OX,
          b = y - OZ;
        sh[y * W + x] = clamp(1 + (heightAt(a + 2, b + 2) - heightAt(a - 2, b - 2)) * 0.055, 0.72, 1.22);
      }
    for (let y = 0; y < H * K; y++)
      for (let x = 0; x < W * K; x++) {
        const k = clsAt((x + 0.5) / K - OX, (y + 0.5) / K - OZ),
          q = k == 8 ? (x > 870 * K ? [134, 152, 214] : [172, 160, 222]) : C[k] || C[0],
          s = k == 7 ? 1 : sh[(y >> 1) * W + (x >> 1)],
          o = (y * W * K + x) * 4;
        d.data[o] = q[0] * s;
        d.data[o + 1] = q[1] * s;
        d.data[o + 2] = q[2] * s;
        d.data[o + 3] = 255;
      }
    g.putImageData(d, 0, 0);
    g.scale(K, K);
    g.lineJoin = 'round';
    for (const s of [1, 0])
      for (const b of BLD) {
        if (b.h + b.b < 3) continue;
        g.save();
        if (s) g.translate(2.2, 2.6);
        g.beginPath();
        for (const r of [b.p, ...b.o]) {
          r.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q)));
          g.closePath();
        }
        if (s) {
          g.fillStyle = 'rgba(50,40,60,.3)';
          g.fill('evenodd');
        } else {
          g.fillStyle = ['dormw', 'garden', 'staff', 'phd', 'ph2', 'yong', 'ren', 'zhi'].includes(b.n)
            ? '#d6bfa4'
            : '#b3a6cb';
          g.fill('evenodd');
          g.strokeStyle = '#6a5788';
          g.lineWidth = 0.6;
          g.stroke();
        }
        g.restore();
      }
    return cv;
  }
  // ---- view
  const box = $('big'),
    cv = $('bigc'),
    lay = $('pins');
  let isOpen = false,
    vx = 0,
    vz = 0,
    k = 1,
    dirty = true,
    sel = null;
  const fit = () => Math.max(innerWidth / W, innerHeight / H) * 0.98;
  const places = [];
  for (const l of LM) places.push({ l, w: WP.find((w) => w.l == l), lm: 1 });
  for (const w of WP) if (w.l.i === undefined) places.push({ l: w.l, w });
  for (const n of NAMES)
    places.push({ l: { zh: n[2], en: n[3], x: n[0] - OX, z: n[1] - OZ }, kind: n[4] || 0, txt: 1 });
  for (const p of places) {
    const e = document.createElement(p.txt && p.kind ? 'div' : 'button');
    e.className = p.txt ? 'nm k' + p.kind : 'pin';
    e.innerHTML = (p.txt ? '' : '<i></i>') + '<span><b></b><small></small></span>';
    p.e = e;
    p.x = p.w ? p.w.x : p.l.x;
    p.z = p.w ? p.w.z : p.l.z;
    if (!p.kind)
      e.onclick = (ev) => {
        ev.stopPropagation();
        pick(p);
      };
    lay.append(e);
  }
  places.sort((a, b) => (b.w ? 2 : b.txt ? 0 : 1) - (a.w ? 2 : a.txt ? 0 : 1));
  const names = () => {
    for (const p of places) {
      const [b, s] = [p.e.querySelector('b'), p.e.querySelector('small')];
      b.textContent = L == 'zh' ? p.l.zh : p.l.en;
      s.textContent = L == 'zh' ? p.l.en : p.l.zh;
      p.e.setAttribute('aria-label', p.l.zh + ' ' + p.l.en);
      p.sz = null;
    }
    dirty = true;
    label();
    if (sel) pick(sel);
  };
  function state(done) {
    for (const p of places)
      if (!p.txt) {
        p.e.classList.toggle('wp', !!p.w);
        p.e.classList.toggle('on', !!p.w?.on);
        p.e.classList.toggle('ok', !!p.lm && done.has(p.l.i));
      }
    $('bn').textContent = tr('Teleport points {} / {}', WP.filter((w) => w.on).length, N);
  }
  function pick(p) {
    sel = p;
    const s = $('side');
    for (const q of places) q.e.classList.toggle('sel', q == p);
    dirty = true;
    if (!p) {
      s.hidden = true;
      return;
    }
    s.hidden = false;
    const zh = L == 'zh',
      pos = getPos();
    $('s1').textContent = zh ? p.l.zh : p.l.en;
    $('s2').textContent = zh ? p.l.en : p.l.zh;
    $('s3').textContent = (zh ? p.l.tz : p.l.t) || '';
    const st = [];
    if (p.lm) st.push(tr(done_().has(p.l.i) ? 'Landmark found' : 'Landmark not found yet'));
    if (p.w?.on) st.push(tr('Teleport point active'));
    st.push(tr('{} m away', Math.round(Math.hypot(p.x - pos.x, p.z - pos.z))));
    $('s4').textContent = st.join(' · ');
    $('s5').hidden = !p.w || p.w.on;
    $('s5').textContent = tr('Not activated yet. Go there and choose “Activate teleport point”.');
    const a = $('sgo'),
      t = $('str');
    a.hidden = !p.w?.on;
    a.textContent = tr('Teleport here');
    a.onclick = () => {
      close();
      teleport(p.w);
    };
    const now = nav.to() == p.l;
    if (now && nav.info()?.L) $('s4').textContent += ' · ' + tr('route {} m', Math.round(nav.info().L));
    t.textContent = tr(now ? 'Stop guidance' : 'Guide me here');
    t.onclick = () => {
      if (now) {
        nav.stop();
        pick(p);
      } else {
        close();
        nav.start(p);
      }
    };
  }
  let done_ = () => new Set();
  function draw() {
    if (!isOpen) return;
    requestAnimationFrame(draw);
    if (!dirty) return;
    dirty = false;
    const r = Math.min(2, devicePixelRatio || 1),
      w = innerWidth,
      h = innerHeight;
    if (cv.width != Math.round(w * r) || cv.height != Math.round(h * r)) {
      cv.width = Math.round(w * r);
      cv.height = Math.round(h * r);
    }
    const m = 70 / k;
    vx = clamp(vx, -OX - m, W - OX + m);
    vz = clamp(vz, -OZ - m, H - OZ + m);
    const g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#d6d4be';
    g.fillRect(0, 0, cv.width, cv.height);
    g.setTransform(r * k, 0, 0, r * k, r * (w / 2 - (vx + OX) * k), r * (h / 2 - (vz + OZ) * k));
    g.imageSmoothingQuality = 'high';
    g.drawImage(pic, 0, 0, W, H);
    const rt = nav.route();
    if (rt && rt.length > 1) {
      for (const [c, q] of [
        ['#3a1a55', 7],
        ['#ffc23d', 4],
      ]) {
        g.strokeStyle = c;
        g.lineWidth = q / k;
        g.lineCap = g.lineJoin = 'round';
        g.beginPath();
        rt.forEach((p, i) => (i ? g.lineTo(p[0] + OX, p[1] + OZ) : g.moveTo(p[0] + OX, p[1] + OZ)));
        g.stroke();
      }
    }
    const pos = getPos(),
      X = (x) => w / 2 + (x - vx) * k,
      Y = (z) => h / 2 + (z - vz) * k;
    g.setTransform(r, 0, 0, r, r * X(pos.x), r * Y(pos.z));
    g.rotate(-pos.yaw);
    g.fillStyle = 'rgba(226,85,59,.25)';
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, 46, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
    g.fill();
    g.fillStyle = '#e2553b';
    g.strokeStyle = '#fff';
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0, -15);
    g.lineTo(11, 12);
    g.lineTo(0, 6);
    g.lineTo(-11, 12);
    g.closePath();
    g.stroke();
    g.fill();
    // pins always show; a label shows when it does not collide with a more important one
    const put = [];
    for (const p of places)
      if (!p.txt) {
        const x = X(p.x),
          y = Y(p.z);
        put.push([x - 14, y - 14, x + 14, y + 14, p]);
      }
    for (const p of [...(sel ? [sel] : []), ...places.filter((p) => p != sel)]) {
      const x = X(p.x),
        y = Y(p.z),
        e = p.e,
        v = x > -120 && y > -60 && x < w + 120 && y < h + 60;
      e.style.display = v ? '' : 'none';
      if (!v) continue;
      e.style.transform = `translate(${x}px,${y}px)`;
      const s = e.lastElementChild;
      if (!p.sz) {
        s.style.display = '';
        p.sz = [s.offsetWidth || 90, s.offsetHeight || 32];
      }
      const [a, b] = p.sz,
        y0 = p.txt ? y - b / 2 : y + 15,
        R = [x - a / 2 - 3, y0, x + a / 2 + 3, y0 + b],
        hit =
          p != sel && put.some((q) => q[4] != p && R[0] < q[2] && R[2] > q[0] && R[1] < q[3] && R[3] > q[1]);
      s.style.display = hit ? 'none' : '';
      if (!hit) put.push([...R, p]);
    }
  }
  const zoom = (f, x = innerWidth / 2, y = innerHeight / 2) => {
    const n = clamp(k * f, Math.min(innerWidth / W, innerHeight / H) * 0.92, 7),
      wx = vx + (x - innerWidth / 2) / k,
      wz = vz + (y - innerHeight / 2) / k;
    vx = wx - (x - innerWidth / 2) / n;
    vz = wz - (y - innerHeight / 2) / n;
    k = n;
    dirty = true;
  };
  const pts = new Map();
  let moved = 0;
  cv.addEventListener('pointerdown', (e) => {
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    moved = 0;
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {}
  });
  cv.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const q = [...pts.values()].find((v) => v != p),
      dx = e.clientX - p[0],
      dy = e.clientY - p[1];
    moved += Math.abs(dx) + Math.abs(dy);
    if (q) {
      const a = Math.hypot(p[0] - q[0], p[1] - q[1]),
        b = Math.hypot(e.clientX - q[0], e.clientY - q[1]);
      zoom(b / Math.max(20, a), (e.clientX + q[0]) / 2, (e.clientY + q[1]) / 2);
      vx -= dx / 2 / k;
      vz -= dy / 2 / k;
    } else {
      vx -= dx / k;
      vz -= dy / k;
    }
    p[0] = e.clientX;
    p[1] = e.clientY;
    dirty = true;
  });
  for (const t of ['pointerup', 'pointercancel'])
    cv.addEventListener(t, (e) => {
      if (pts.delete(e.pointerId) && moved < 6 && t == 'pointerup') pick(null);
    });
  box.addEventListener(
    'wheel',
    (e) => {
      if (e.target.closest('#side')) return;
      e.preventDefault();
      zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 18 : 1), -200, 200) * 0.0016), e.clientX, e.clientY);
    },
    { passive: false },
  );
  addEventListener('resize', () => (dirty = true));
  $('zi').onclick = () => zoom(1.4);
  $('zo').onclick = () => zoom(1 / 1.4);
  $('zm').onclick = () => {
    const p = getPos();
    vx = p.x;
    vz = p.z;
    k = Math.max(k, 1.6);
    dirty = true;
  };
  $('bx').onclick = () => close();
  function open(done = done_()) {
    if (isOpen) return;
    pic ??= paint();
    isOpen = true;
    const p = getPos();
    vx = clamp(p.x, -OX, W - OX);
    vz = clamp(p.z, -OZ, H - OZ);
    k = Math.max(fit(), 1.15);
    box.hidden = false;
    pick(null);
    state(done);
    names();
    onOpen(true);
    dirty = true;
    requestAnimationFrame(draw);
    $('bx').focus({ preventScroll: true });
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    box.hidden = true;
    onOpen(false);
  }
  return {
    WP,
    open,
    close,
    toggle: () => (isOpen ? close() : open()),
    get isOpen() {
      return isOpen;
    },
    update,
    act,
    names,
    pick,
    places,
    refresh() {
      state(done_());
      dirty = true;
    },
    set done(f) {
      done_ = f;
    },
    view: () => ({ vx, vz, k }),
  };
}
