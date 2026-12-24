// The mirror on the lakes costs a second rendering, so it only runs while some water is really in view.
import * as THREE from 'three';
import { H, OX, OZ, W, bAt, clamp, heightAt, waterAt } from './core.js';

const CHECKS_PER_FRAME = 160;

function waterPoints() {
  const points = [];
  for (let x = -OX + 10; x < W - OX; x += 20)
    for (let z = -OZ + 10; z < H - OZ; z += 20) if (waterAt(x, z) > 0.45) points.push([x, z]);
  return points;
}

export function makeMirror(water, camera) {
  const points = waterPoints();
  const frustum = new THREE.Frustum();
  const matrix = new THREE.Matrix4();
  const area = new THREE.Sphere(new THREE.Vector3(), 14);
  let next = 0;
  let seen = null;
  let lastSeen = -9;
  let strength = 0;

  function inView([x, z]) {
    const p = camera.position;
    if (Math.hypot(x - p.x, z - p.z) > 600) return false;
    area.center.set(x, -1, z);
    if (!frustum.intersectsSphere(area)) return false;
    // nothing high stands between the camera and the water
    for (let k = 1; k < 14; k++) {
      const t = k / 14;
      const px = p.x + (x - p.x) * t;
      const pz = p.z + (z - p.z) * t;
      const py = p.y + (-1 - p.y) * t;
      if (Math.max(bAt(px, pz), heightAt(px, pz)) > py + 1.6) return false;
    }
    return true;
  }

  function look(time) {
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    if (!seen || !inView(seen)) {
      seen = null;
      for (let i = 0; i < CHECKS_PER_FRAME && points.length && !seen; i++) {
        next = (next + 1) % points.length;
        if (inView(points[next])) seen = points[next];
      }
    }
    if (seen) lastSeen = time;
  }

  return {
    update(dt, time, enabled) {
      if (enabled) look(time);
      const on = enabled && time - lastSeen < 0.8;
      strength = clamp(strength + (on ? 1 : -1) * dt * 4);
      water.on = strength > 0;
      water.material.uniforms.refl.value = strength;
    },
  };
}
