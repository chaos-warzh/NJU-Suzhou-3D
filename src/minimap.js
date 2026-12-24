// The round map in the corner.
import { H, OX, OZ, W, bAt, clsAt } from './core.js';
import { $ } from './dom.js';
import { LANDMARKS } from './landmarks.js';

const HALF = 190;
const INK = '#2a1440';
const PAPER = '#f6f1e8';
const BUILDING = [74, 42, 104, 255];
// one colour per ground class of the campus plan
const GROUND = [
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

/** The whole campus, one pixel per metre. */
function paintCampus() {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  const image = g.createImageData(W, H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const x = i + 0.5 - OX;
      const z = j + 0.5 - OZ;
      const colour = bAt(x, z) ? BUILDING : [...(GROUND[clsAt(x, z)] || GROUND[0]), 255];
      image.data.set(colour, (j * W + i) * 4);
    }
  g.putImageData(image, 0, 0);
  return canvas;
}

export function makeMinimap(state) {
  const campus = paintCampus();
  const g = $('map').getContext('2d');

  function square(size, colour) {
    g.fillStyle = colour;
    g.fillRect(-size / 2, -size / 2, size, size);
  }

  function drawLandmark(landmark, { x: px, z: pz, yaw }, scale, isTarget, isFound) {
    let x = landmark.x - px;
    let y = landmark.z - pz;
    const distance = Math.hypot(x, y);
    const edge = 170 / scale;
    if (distance > edge) {
      if (!isTarget) return;
      x *= edge / distance;
      y *= edge / distance;
    }
    const size = (isTarget ? 15 : 10) / scale;
    g.save();
    g.translate(x, y);
    g.rotate(-yaw + Math.PI / 4);
    square(size * 1.4, PAPER);
    square(size, isFound ? '#5b2a86' : '#e2553b');
    g.restore();
  }

  function drawRoute(route, { x: px, z: pz }, scale) {
    for (const [colour, width] of [
      [INK, 11],
      ['#ffc23d', 6.5],
    ]) {
      g.strokeStyle = colour;
      g.lineWidth = width / scale;
      g.lineJoin = g.lineCap = 'round';
      g.beginPath();
      for (const [x, z] of route) g.lineTo(x - px, z - pz);
      g.stroke();
    }
  }

  function drawTeleportPoint(point, { x: px, z: pz }, scale) {
    const x = point.x - px;
    const y = point.z - pz;
    if (Math.hypot(x, y) > 176 / scale) return;
    g.beginPath();
    g.arc(x, y, 9 / scale, 0, 7);
    g.fillStyle = point.on ? '#ffb52e' : '#8d8f96';
    g.fill();
    g.lineWidth = 3 / scale;
    g.strokeStyle = INK;
    g.stroke();
  }

  function drawPlayerAndNorth(yaw) {
    g.fillStyle = PAPER;
    g.strokeStyle = INK;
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
    g.translate(HALF, HALF);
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

  /** target: index of the landmark to point at, or null */
  return function draw(position, { target, found, route, teleportPoints }) {
    const scale = state.mode == 'fly' ? 0.62 : 1.05;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save();
    g.beginPath();
    g.arc(HALF, HALF, HALF, 0, 7);
    g.clip();
    g.fillStyle = '#92967e';
    g.fillRect(0, 0, HALF * 2, HALF * 2);
    g.translate(HALF, HALF);
    g.rotate(position.yaw);
    g.scale(scale, scale);
    g.drawImage(campus, -position.x - OX, -position.z - OZ);
    for (const l of LANDMARKS) drawLandmark(l, position, scale, l.i === target, found.has(l.i));
    if (route && route.length > 1) drawRoute(route, position, scale);
    for (const point of teleportPoints) drawTeleportPoint(point, position, scale);
    g.restore();
    drawPlayerAndNorth(position.yaw);
  };
}
