// Three starting quests, done one after another, with their people and props.
import * as THREE from 'three';
import { OX, OZ, SPOT, heightAt, solidFill, clamp, clsAt } from './core.js';
import { L } from './i18n.js';
import { loadNPC, poseStudent } from './student.js';
const $ = (i) => document.getElementById(i),
  P = (p) => (L == 'zh' ? p[0] : p[1]),
  W = 1340 / 700;
const ME = ['我', 'Me'],
  CO = ['辅导员', 'Counselor'],
  RM = ['室友', 'Roommate'],
  BG = ['玩桌游的同学', 'Board game friend'];
// ---- one lap of the blue east track, on the middle lanes, counter-clockwise from the start line
const TK = { x: 1010 - OX, z: 654 - OZ, a: 0.49, r: 40.2, h: 42 };
export const lapAt = (s) => {
  const { r, h, a } = TK,
    A = 2 * h,
    B = Math.PI * r,
    T = 2 * A + 2 * B;
  s = ((s % T) + T) % T;
  let u, v;
  if (s < A) {
    u = r;
    v = -h + s;
  } else if (s < A + B) {
    const t = (s - A) / r;
    u = Math.cos(t) * r;
    v = h + Math.sin(t) * r;
  } else if (s < 2 * A + B) {
    u = -r;
    v = h - (s - A - B);
  } else {
    const t = (s - 2 * A - B) / r;
    u = -Math.cos(t) * r;
    v = -h - Math.sin(t) * r;
  }
  return [TK.x + u * Math.cos(a) - v * Math.sin(a), TK.z - (u * Math.sin(a) + v * Math.cos(a))];
};
export const LAP = 4 * TK.h + 2 * Math.PI * TK.r;
const gate = (a, c) => {
  const { x, z, an } = SPOT.gate;
  return [x + Math.cos(an) * a - Math.sin(an) * c, z + Math.sin(an) * a + Math.cos(an) * c];
};
export const SPAWN = gate(17, 0),
  gateAt = gate;
export function makeQuests({ scene, free, me, saved, save, guide, nv, bell, hero, onTalk }) {
  // a clear place near the wanted one
  const near = (x, z, k = 1.2) => {
    for (let r = 0; r < 14; r += 0.7)
      for (let i = 0; i < 14; i++) {
        const a = i * 0.449,
          X = x + Math.cos(a) * r,
          Z = z + Math.sin(a) * r;
        if (
          [0, 1, 2, 3, 4, 5, 6, 7].every((j) =>
            free(X + Math.cos(j * 0.785) * k, Z + Math.sin(j * 0.785) * k),
          ) &&
          free(X, Z) &&
          clsAt(X, Z) == 2
        )
          return [X, Z];
      }
    return [x, z];
  };
  // against the wall that lies in the given direction
  const wall = (x, z, dx, dz) => {
    for (let i = 0; i < 120 && free(x + dx * 0.6, z + dz * 0.6); i++) {
      x += dx * 0.2;
      z += dz * 0.2;
    }
    return [x, z];
  };
  const pr = wall(...near(211, -98), -0.913, 0.409),
    sh = near(166, -249),
    tb = near(20, -413, 2.6),
    rm = near(31, -388),
    co = near(484, 299, 0.8),
    st = lapAt(12),
    B = {};
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o }),
    box = (g, w, h, d, x, y, z, m) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.castShadow = b.receiveShadow = true;
      g.add(b);
      return b;
    };
  const cyl = (g, r, R, h, x, y, z, m, n = 28) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r, R, h, n), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    g.add(b);
    return b;
  };
  const label = (g, w, h, x, y, z, bg, fg, a, b) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = Math.round((512 * h) / w);
    const t = c.getContext('2d');
    t.fillStyle = bg;
    t.fillRect(0, 0, 512, c.height);
    t.fillStyle = fg;
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.font = `700 ${c.height * (b ? 0.46 : 0.6)}px "Noto Sans SC","Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif`;
    t.fillText(a, 256, c.height * (b ? 0.36 : 0.53), 480);
    if (b) {
      t.font = `600 ${c.height * 0.24}px Barlow,sans-serif`;
      t.fillText(b, 256, c.height * 0.78, 480);
    }
    const x_ = new THREE.CanvasTexture(c);
    x_.colorSpace = THREE.SRGBColorSpace;
    x_.anisotropy = 8;
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({
        map: x_,
        emissiveMap: x_,
        emissive: 0xffffff,
        emissiveIntensity: 0.3,
        roughness: 0.6,
      }),
    );
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const grp = ([x, z], ry = 0) => {
      const g = new THREE.Group();
      g.position.set(x, heightAt(x, z), z);
      g.rotation.y = ry;
      scene.add(g);
      return g;
    },
    white = M('#e9e7e1'),
    dark = M('#2b2d33'),
    steel = M('#9aa0a6', { metalness: 0.6, roughness: 0.4 }),
    wood = M('#a9794a');
  // self-service printer against the Nanyong wall
  {
    const g = grp(pr, Math.atan2(0.913, -0.409));
    box(g, 0.95, 1.05, 0.62, 0, 0.525, -0.1, white);
    box(g, 0.85, 0.3, 0.55, 0, 1.2, -0.12, dark);
    box(g, 0.62, 0.04, 0.34, 0, 0.86, 0.3, white);
    box(g, 0.3, 0.015, 0.21, 0, 0.89, 0.34, M('#ffffff'));
    const s = box(g, 0.46, 0.3, 0.04, 0, 1.5, -0.02, dark);
    s.rotation.x = -0.35;
    label(g, 0.42, 0.26, 0, 1.505, 0.004, '#d7ecff', '#1d3557', '请扫码打印', 'Scan to print').rotation.x =
      -0.35;
    box(g, 0.06, 1.1, 0.06, -0.44, 1.9, -0.3, steel);
    box(g, 0.06, 1.1, 0.06, 0.44, 1.9, -0.3, steel);
    label(g, 1.5, 0.52, 0, 2.45, -0.24, '#4b2170', '#fff', '自助打印', 'Self-service printing');
    box(g, 1.56, 0.58, 0.06, 0, 2.45, -0.28, dark);
    solidFill(pr[0] - 0.5, pr[1] - 0.5, pr[0] + 0.5, pr[1] + 0.5);
  }
  // takeaway rack by the East Gate, facing the road
  const bagM = M('#e8b23a'),
    bagW = M('#efe9dc'),
    bag = () => {
      const g = new THREE.Group();
      box(g, 0.3, 0.3, 0.18, 0, -0.2, 0, bagM);
      box(g, 0.302, 0.09, 0.182, 0, -0.2, 0, bagW);
      for (const s of [-1, 1]) box(g, 0.02, 0.1, 0.02, s * 0.07, 0, 0, bagW);
      box(g, 0.16, 0.02, 0.02, 0, 0.05, 0, bagW);
      return g;
    };
  let rackBag;
  {
    const an = Math.atan2(SPOT.gate.x - sh[0], SPOT.gate.z - sh[1]),
      g = grp(sh, an);
    for (const x of [-1.15, 1.15])
      for (const z of [-0.25, 0.25]) box(g, 0.05, 1.75, 0.05, x, 0.875, z, steel);
    for (const y of [0.3, 0.85, 1.4]) box(g, 2.35, 0.04, 0.55, 0, y, 0, white);
    [
      [-0.8, 0.34],
      [-0.2, 0.34],
      [0.75, 0.34],
      [-0.75, 0.89],
      [0.1, 0.89],
      [-0.5, 1.44],
      [0.7, 1.44],
    ].forEach(([x, y], i) => {
      const b = bag();
      b.position.set(x, y + 0.35, 0);
      b.rotation.y = ((i % 3) - 1) * 0.2;
      if (i % 2) b.children[0].material = [M('#7ab8d8'), M('#d9563f'), M('#cfae84')][i % 3];
      g.add(b);
    });
    rackBag = bag();
    rackBag.position.set(0.68, 1.24, 0.05);
    g.add(rackBag);
    label(g, 2.3, 0.5, 0, 2.02, 0.03, '#f2c230', '#2a1440', '外卖取餐架', 'Takeout pickup');
    box(g, 2.36, 0.56, 0.05, 0, 2.02, 0, dark);
    for (const x of [-1.15, 1.15]) box(g, 0.05, 0.6, 0.05, x, 2, 0, steel);
    solidFill(sh[0] - 0.9, sh[1] - 0.9, sh[0] + 0.9, sh[1] + 0.9);
  }
  // board game table in the Renyuan courtyard
  let tbBag;
  {
    const g = grp(tb);
    cyl(g, 0.82, 0.82, 0.05, 0, 0.74, 0, wood);
    cyl(g, 0.06, 0.06, 0.72, 0, 0.37, 0, dark);
    cyl(g, 0.38, 0.42, 0.04, 0, 0.02, 0, dark);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      cyl(g, 0.2, 0.2, 0.05, Math.sin(a) * 1.12, 0.44, Math.cos(a) * 1.12, wood, 20);
      cyl(g, 0.03, 0.03, 0.42, Math.sin(a) * 1.12, 0.21, Math.cos(a) * 1.12, dark, 8);
      cyl(g, 0.17, 0.17, 0.03, Math.sin(a) * 1.12, 0.015, Math.cos(a) * 1.12, dark, 16);
    }
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const q = c.getContext('2d');
    q.fillStyle = '#e9dfc4';
    q.fillRect(0, 0, 256, 256);
    const C = ['#c8553d', '#3f7cac', '#e0a23a', '#5b8c5a', '#7b4a9b'];
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 5; x++) {
        const X = 32 + x * 46 + (y % 2) * 20,
          Y = 36 + y * 42;
        q.fillStyle = C[(x * 3 + y * 2) % 5];
        q.beginPath();
        for (let k = 0; k < 6; k++) q.lineTo(X + Math.sin(k * 1.047) * 23, Y + Math.cos(k * 1.047) * 23);
        q.fill();
        q.strokeStyle = '#4a3a28';
        q.lineWidth = 2;
        q.stroke();
      }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.015, 0.72),
      new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }),
    );
    b.position.y = 0.775;
    b.rotation.y = 0.4;
    b.receiveShadow = true;
    g.add(b);
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4,
        r = 0.07 + i * 0.018;
      cyl(g, 0.012, 0.022, 0.05, Math.sin(a) * r, 0.808, Math.cos(a) * r, M(C[i % 4]), 10);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.4;
      for (let k = -1; k < 2; k++) {
        const d = box(
          g,
          0.07,
          0.003,
          0.1,
          Math.sin(a + k * 0.13) * 0.62,
          0.77,
          Math.cos(a + k * 0.13) * 0.62,
          M(['#f4efe4', '#e2c8c0', '#c9d8e2'][k + 1]),
        );
        d.rotation.y = a + k * 0.2;
      }
    }
    tbBag = bag();
    tbBag.position.set(0.42, 1.12, -0.34);
    tbBag.visible = false;
    g.add(tbBag);
    solidFill(tb[0] - 1.2, tb[1] - 1.2, tb[0] + 1.2, tb[1] + 1.2);
  }
  // floating mark over whatever the quest needs next
  const mark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.2).scale(1, 1.5, 1),
    new THREE.MeshBasicMaterial({ color: '#ffc23d' }),
  );
  mark.visible = false;
  scene.add(mark);
  // things in the player's hand
  const held = {
    bag: bag(),
    doc: (() => {
      const g = new THREE.Group();
      const p = box(g, 0.21, 0.297, 0.008, 0, -0.08, 0.05, M('#fbfaf6'));
      for (let i = 0; i < 7; i++) box(g, 0.15, 0.006, 0.002, 0, 0.02 - i * 0.03, 0.056, M('#8a8a92'));
      p.castShadow = true;
      return g;
    })(),
    phone: (() => {
      const g = new THREE.Group();
      box(g, 0.075, 0.155, 0.012, 0, 0.02, 0.05, dark);
      box(g, 0.066, 0.14, 0.002, 0, 0.02, 0.057, new THREE.MeshBasicMaterial({ color: '#8fd3ff' }));
      return g;
    })(),
  };
  for (const k in held) {
    held[k].visible = false;
    scene.add(held[k]);
  }
  // ---- people
  const N = [
    { who: 0, top: '#27385c', pant: '#22252d', tee: '#f0efea', bare: 1, x: co[0], z: co[1], h: 0, zh: 1 },
    { who: 1, top: '#c0564a', pant: '#2f3d57', tee: '#ece8df', bare: 1, x: rm[0], z: rm[1], h: Math.PI },
    ...['#4a5d45', '#c08a3e', '#5b2a86', '#a9b8c9'].map((c, i) => {
      const a = (i * Math.PI) / 2 + 0.4;
      return {
        who: (i + 1) % 2,
        top: c,
        pant: '#2f3d57',
        tee: '#ece8df',
        bare: 1,
        x: tb[0] + Math.sin(a) * 1.12,
        z: tb[1] + Math.cos(a) * 1.12,
        h: a + Math.PI,
        sit: 1,
      };
    }),
  ];
  N[0].who = 1;
  N[1].who = 0;
  for (const n of N) {
    n.y = heightAt(n.x, n.z);
    n.v = 0;
    n.ph = 0;
    if (!n.sit) solidFill(n.x - 0.4, n.z - 0.4, n.x + 0.4, n.z + 0.4);
  }
  const npc = async () => {
    const b = await loadNPC(scene, N);
    N.forEach((n, i) => (n.s = b[i]));
  };
  const face = (n, x, z, k) => {
    let d = ((((Math.atan2(x - n.x, z - n.z) - n.h + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI;
    n.h += d * k;
  };
  // ---- the quests
  const at = (p, zh, en) => ({ x: p[0], z: p[1], zh, en }),
    Q = [
      {
        t: ['打印材料，找辅导员签字', 'Get the documents signed'],
        s: [
          {
            at: at(pr, '南雍楼自助打印机', 'Printer at Nanyong Building'),
            d: ['去南雍楼打印材料', 'Go to Nanyong Building and print the documents'],
            a: ['打印材料', 'Print the documents'],
            b: ['正在打印…', 'Printing…'],
            give: 'doc',
            say: [
              [
                ME,
                '打印好了，一共三页。辅导员在科创大厦，去找她签字吧。',
                'Three pages, all printed. The counselor is at the Science and Innovation Building. Time to get her signature.',
              ],
            ],
          },
          {
            at: at(co, '科创大厦 · 辅导员', 'Counselor, Science and Innovation Building'),
            d: ['去科创大厦找辅导员签字', 'Find the counselor at the Science and Innovation Building'],
            a: ['请辅导员签字', 'Ask the counselor to sign'],
            n: 0,
            take: 1,
            say: [
              [ME, '老师好！这份材料需要您签个字。', 'Hello! Could you please sign these documents for me?'],
              [
                CO,
                '我看看……三页都齐了，信息也没填错。',
                'Let me see… all three pages are here, and everything is filled in correctly.',
              ],
              [
                CO,
                '签好了，拿去交吧。今天天气不错，别老待在实验室里。',
                'All signed. And it is a lovely day, so do not spend all of it in the lab.',
              ],
              [ME, '谢谢老师！', 'Thank you!'],
            ],
          },
        ],
      },
      {
        t: ['给仁园玩桌游的同学带外卖', 'Takeout for the board game table'],
        s: [
          {
            at: at(sh, '东门外卖取餐架', 'Takeout rack at the East Gate'),
            d: ['去东门取外卖', 'Go to the East Gate and pick up the takeout'],
            a: ['取外卖', 'Pick up the takeout'],
            give: 'bag',
            on: () => (rackBag.visible = false),
            say: [
              [
                ME,
                '手机尾号对上了，就是这一份。趁热送到仁园去。',
                'The phone number on the label matches. This is the one. Off to Renyuan while it is hot.',
              ],
            ],
          },
          {
            at: at(tb, '仁园庭院 · 桌游桌', 'Board game table, Renyuan'),
            d: ['把外卖送到仁园（东区宿舍）', 'Take it to Renyuan, the East Zone dormitory'],
            a: ['把外卖交给同学', 'Hand over the takeout'],
            n: 3,
            take: 1,
            on: () => (tbBag.visible = true),
            say: [
              [
                BG,
                '救星来了！这一局打了两个小时，谁都不肯先走。',
                'You are a lifesaver! We are two hours into this game and nobody wants to leave the table.',
              ],
              [ME, '外卖放这儿了，小心别洒在牌上。', 'I will put it here. Mind the cards.'],
              [BG, '下一局给你留个位置！', 'We will save you a seat for the next round!'],
            ],
          },
        ],
      },
      {
        t: ['替室友完成跑步', 'A run for your roommate'],
        s: [
          {
            at: at(rm, '仁园 · 室友', 'Roommate, Renyuan'),
            d: ['去仁园找室友拿手机', 'Get your roommate’s phone at Renyuan'],
            a: ['和室友交谈', 'Talk to your roommate'],
            n: 1,
            give: 'phone',
            say: [
              [
                RM,
                '帮个忙！今天的跑步还差一圈，可我脚崴了。',
                'Please help! I am one lap short on my running today, and I have twisted my ankle.',
              ],
              [ME, '行吧，手机给我。就这一次啊。', 'Fine, hand me the phone. Just this once.'],
              [
                RM,
                '东区运动场，沿跑道跑一整圈就行。回来请你喝奶茶！',
                'East Sports Ground, one full lap of the track. Bubble tea is on me!',
              ],
            ],
          },
          {
            at: at(st, '东区运动场 · 起跑线', 'Start line, East Sports Ground'),
            d: ['去东区运动场', 'Go to the East Sports Ground'],
            a: ['开始跑步', 'Start the run'],
            say: [
              [
                ME,
                '跑步软件打开了。沿着蓝色跑道逆时针跑一圈，走！',
                'The running app is on. One counter-clockwise lap of the blue track. Go!',
              ],
            ],
          },
          {
            run: 1,
            at: at(st, '东区运动场', 'East Sports Ground'),
            d: ['沿蓝色跑道跑完一圈', 'Run one lap of the blue track'],
            take: 1,
            say: [
              [
                ME,
                '呼……跑完了！室友这杯奶茶可跑不掉了。',
                'Phew… done! My roommate owes me that bubble tea.',
              ],
            ],
          },
        ],
      },
    ];
  let q = saved.quest?.[0] ?? 0,
    s = saved.quest?.[1] ?? 0,
    on = false,
    talk = null,
    busy = 0,
    prompt = false,
    paused = false,
    wait = 0,
    run = null,
    ban = 0,
    who = null;
  const Z = () => (on && q < Q.length ? Q[q] : null),
    step = () => Z()?.s[s],
    keep = () => {
      saved.quest = [q, s];
      save();
    };
  // hand items and props follow from how far the quests have got, also after reloading
  const carry = () => {
    const a = Z();
    who = null;
    if (a) {
      for (let i = 0; i < s; i++) {
        if (a.s[i].give) who = a.s[i].give;
        if (a.s[i].take) who = null;
      }
    }
    rackBag.visible = !(q > 1 || (q == 1 && s > 0));
    tbBag.visible = q > 1;
  };
  const banner = (a, b, t = 4.5) => {
    $('b1').textContent = P(a);
    $('b2').textContent = P(b);
    $('ban').classList.add('on');
    ban = t;
  };
  const lead = () => {
    const n = step();
    paused = false;
    if (n && !n.run) guide.start({ l: n.at, x: n.at.x, z: n.at.z, w: 1, q: 1 });
  };
  function text() {
    const a = Z();
    $('qst').hidden = !a;
    $('obj').hidden = !!a;
    document.body.classList.toggle('qu', !!a);
    if (a) {
      $('q1').textContent = L == 'zh' ? `任务 ${q + 1} / ${Q.length}` : `Quest ${q + 1} of ${Q.length}`;
      $('q2').textContent = P(a.t);
      $('q3').textContent = P(step().d);
      $('q4').textContent = paused && !run ? P(['点击继续导航', 'Click to guide me there']) : '';
      $('q5').innerHTML = a.s.map((_, i) => `<i class="${i < s ? 'd' : i == s ? 'c' : ''}"></i>`).join('');
    }
    if (step()?.a) {
      $('qp1').textContent = P(step().a);
      $('qp2').textContent = P([step().at.zh, step().at.en]);
    }
    if (talk) line();
  }
  function line() {
    const [w, z, e] = talk.l[talk.i];
    $('d1').textContent = P(w);
    $('d2').textContent = P([z, e]);
    $('d3').textContent = P(['点击或按 G 继续', 'Click or press G to continue']);
  }
  const speak = (l, n, end) => {
    talk = { l, i: 0, n, end };
    $('dlg').hidden = false;
    document.body.classList.add('talk');
    onTalk(true, n === undefined ? null : N[n]);
    line();
  };
  function next() {
    if (!talk) return;
    if (++talk.i < talk.l.length) return line();
    const e = talk.end;
    talk = null;
    $('dlg').hidden = true;
    document.body.classList.remove('talk');
    onTalk(false);
    e && e();
  }
  function finish() {
    const a = Q[q],
      n = a.s[s];
    n.on?.();
    s++;
    if (s < a.s.length) {
      keep();
      carry();
      if (a.s[s].run) go();
      else lead();
      text();
      return;
    }
    guide.stop();
    bell();
    banner(['任务完成', 'Quest complete'], a.t);
    q++;
    s = 0;
    keep();
    who = null;
    carry();
    wait = 4.6;
    text();
    if (q >= Q.length) $('qst').hidden = true;
  }
  // ---- the run
  function go() {
    run = { s: 12, t: 0, m: 12 };
    guide.stop();
  }
  const drop = () => {
    for (const k in held) held[k].visible = false;
  };
  function act() {
    if (talk) {
      next();
      return true;
    }
    if (busy > 0 || !prompt) return !!busy;
    const n = step();
    prompt = false;
    $('qp').hidden = true;
    guide.stop();
    const d = () => speak(n.say, n.n, finish);
    if (n.b) {
      busy = 2.6;
      $('bsy').hidden = false;
      $('by').textContent = P(n.b);
      busyEnd = d;
    } else {
      if (n.n === undefined && n.give) who = n.give;
      d();
    }
    return true;
  }
  let busyEnd = null;
  $('qp').onclick = act;
  $('dlg').onclick = next;
  $('qst').onclick = () => {
    if (run) return;
    lead();
    text();
  };
  const vv = new THREE.Vector3();
  function update(dt, T, foot, mode) {
    for (let i = 0; i < N.length; i++) {
      const n = N[i];
      if (!n.s) continue;
      const d = Math.hypot(n.x - me.x, n.z - me.z);
      n.s.visible = d < 130;
      if (d > 130) continue;
      if (!n.sit) d < 9 ? face(n, me.x, me.z, Math.min(1, dt * 4)) : 0;
      n.pose = n.sit ? 'sit' : talk && talk.n == i ? 'chat' : d < 16 && d > 4 && step()?.n == i ? 'wave' : '';
      poseStudent(n.s, n, i + 3);
    }
    if (ban > 0 && (ban -= dt) <= 0) $('ban').classList.remove('on');
    if (wait > 0 && !talk && (wait -= dt) <= 0) {
      if (q < Q.length) {
        banner(['新任务', 'New quest'], Q[q].t);
        bell();
        lead();
        text();
      } else {
        banner(
          ['三个任务全部完成', 'All three quests complete'],
          ['自由探索校园吧', 'The campus is yours to explore'],
          6,
        );
        text();
      }
    }
    if (busy > 0) {
      busy -= dt;
      $('bp').style.width = clamp(1 - busy / 2.6) * 100 + '%';
      if (busy <= 0) {
        $('bsy').hidden = true;
        busy = 0;
        who = step().give || who;
        busyEnd();
      }
    }
    // the thing being carried hangs from the right hand
    const h = hero();
    for (const k in held) {
      const g = held[k],
        v = k == who && !!h && h.visible;
      g.visible = v;
      if (v) {
        h.userData.B[11].getWorldPosition(vv);
        g.position.copy(vv);
        g.rotation.y = me.h;
      }
    }
    const n = wait > 0 ? null : step();
    if (!n) {
      mark.visible = false;
      if (prompt) {
        prompt = false;
        $('qp').hidden = true;
      }
      return;
    }
    const D = Math.hypot(n.at.x - me.x, n.at.z - me.z);
    if (run) {
      // progress counts only on foot and only along the lane, so the infield is no short cut
      $('nav').hidden = mode == 'tour';
      if (foot && !talk) {
        let b = 1e9,
          bs = run.s;
        for (let k = -6; k <= 16; k += 0.5) {
          const p = lapAt(run.s + k),
            e = Math.hypot(p[0] - me.x, p[1] - me.z);
          if (e < b) {
            b = e;
            bs = run.s + k;
          }
        }
        const ok = mode == 'walk' && b < 8;
        if (ok) run.s = Math.max(run.m, bs);
        run.m = Math.max(run.m, run.s);
        if (run.s > 13) run.t += dt;
        run.off = b >= 8;
        const p = lapAt(run.s + 9),
          [a, c] = [p[0] - me.x, p[1] - me.z],
          yaw = run.yaw,
          rel = ((((Math.atan2(a, -c) + yaw + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI,
          left = Math.max(0, LAP + 12 - run.s),
          mm = Math.floor(run.t / 60) + ':' + String(Math.floor(run.t % 60)).padStart(2, '0');
        $('nav').classList.remove('end');
        $('nx2').hidden = true;
        $('nar').style.transform = `rotate(${rel * 57.3}deg)`;
        $('n1').textContent = P(
          mode == 'bike'
            ? ['请下车，用跑的', 'Get off the bike and run']
            : run.off
              ? ['回到蓝色跑道', 'Return to the blue track']
              : ['沿跑道前进', 'Follow the track'],
        );
        $('n2').textContent = P([`还剩 ${Math.round(left)} 米`, `${Math.round(left)} m to go`]);
        $('n3').textContent = P([`用时 ${mm}`, `Time ${mm}`]);
        const R = [[me.x, me.z]];
        for (let k = 4; k <= Math.min(90, left); k += 3) R.push(lapAt(run.s + k));
        nv.trail(
          R.length > 1 && !run.off ? R : R.concat(run.off ? [lapAt(run.s)] : []).slice(0, run.off ? 2 : 99),
          T,
          left,
        );
        if (left < 2.5) {
          n.say = [
            [
              ME,
              `呼……跑完了！${Math.round(LAP)} 米，用时 ${mm}。室友这杯奶茶可跑不掉了。`,
              `Phew… done! ${Math.round(LAP)} m in ${mm}. My roommate owes me that bubble tea.`,
            ],
          ];
          run = null;
          $('nx2').hidden = false;
          $('nav').hidden = true;
          nv.trail(null);
          speak(n.say, undefined, finish);
        }
      }
      mark.visible = false;
      return;
    }
    const y =
      heightAt(n.at.x, n.at.z) +
      (n.n === 3 ? 2.1 : n.n !== undefined ? 2.15 : n.give == 'doc' || n.give == 'bag' ? 2.95 : 2);
    mark.visible = !talk && !document.body.classList.contains('photo');
    mark.position.set(n.at.x, y + Math.sin(T * 2.4) * 0.08, n.at.z);
    mark.rotation.y = T * 1.6;
    const c = foot && !talk && !busy && D < 4.4;
    if (c != prompt) {
      prompt = c;
      $('qp').hidden = !c;
      text();
    }
    // walked away again without doing it: guide back
    if (!paused && !talk && !busy && !guide.to() && D > 11) lead();
  }
  return {
    update,
    act,
    text,
    npc,
    lapAt,
    Q,
    pick: () => {},
    start() {
      on = true;
      carry();
      if (q < Q.length && Q[q].s[s].run) s--;
      if (q < Q.length) wait = 1.4;
      text();
    },
    pause() {
      paused = true;
      text();
    },
    reset() {
      if (talk) return;
      run = null;
      $('nx2').hidden = false;
      guide.stop();
      nv.trail(null);
      $('nav').hidden = true;
      q = s = 0;
      keep();
      carry();
      wait = 0.6;
      text();
    },
    get active() {
      return !!Z();
    },
    get talking() {
      return !!talk || busy > 0;
    },
    get prompt() {
      return prompt || !!talk || busy > 0;
    },
    get run() {
      return run;
    },
    set runYaw(v) {
      if (run) run.yaw = v;
    },
    get at() {
      return step()?.at;
    },
    state: () => [q, s],
    busyTalk: () => talk,
  };
}
