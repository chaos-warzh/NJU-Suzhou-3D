// A flock circling over the campus by day.
import * as THREE from 'three';

const COUNT = 26;
const WINGS = [0, 0, 0.25, -0.7, 0.12, 0, 0, 0, -0.2, 0, 0, 0.25, 0, 0, -0.2, 0.7, 0.12, 0];

export function makeBirds(scene) {
  const flock = new THREE.InstancedMesh(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(WINGS, 3)),
    new THREE.MeshBasicMaterial({ color: 0x26242a, side: THREE.DoubleSide }),
    COUNT,
  );
  flock.frustumCulled = false;
  scene.add(flock);
  const bird = new THREE.Object3D();

  return {
    update(time, visible) {
      for (let i = 0; i < COUNT; i++) {
        const angle = time * 0.16 + i * 0.24 + (i % 3);
        const radius = 90 + ((i * 37) % 60);
        bird.position.set(
          -120 + Math.cos(angle) * radius * 1.5,
          46 + ((i * 13) % 24) + Math.sin(time + i) * 2,
          170 + Math.sin(angle) * radius,
        );
        bird.rotation.set(0, -angle, 0);
        bird.scale.set(1.3, 1 + Math.sin(time * 7 + i * 2) * 5, 1.3);
        bird.updateMatrix();
        flock.setMatrixAt(i, bird.matrix);
      }
      flock.instanceMatrix.needsUpdate = true;
      flock.visible = visible;
    },
  };
}
