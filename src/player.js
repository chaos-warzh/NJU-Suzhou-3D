// The player on foot, on the bike, with the drone and on the tour, and the camera that follows.
import * as THREE from 'three';
import { H, OX, OZ, W, bAt, clamp, clsAt, damping, heightAt, lerp, wrapAngle } from './core.js';
import { $ } from './dom.js';
import { LANDMARKS } from './landmarks.js';

const WALK_DISTANCE = 5.2;
const BIKE_DISTANCE = 6.6;
const TOUR_SECONDS = 13;

export function makePlayer({ state, input, camera, people, collision, sound, showLandmark }) {
  const me = people.P[0];
  const { free, trunk, findFree } = collision;
  const drone = { position: new THREE.Vector3(), velocity: new THREE.Vector3(), roll: 0 };
  const look = { yaw: state.yaw, pitch: state.pitch }; // smoothed
  const pivot = new THREE.Vector3();
  const v = new THREE.Vector3();
  let distance = WALK_DISTANCE;
  let wantedDistance = WALK_DISTANCE;
  let reach = 5; // the distance that walls allow
  let snap = true; // jump to the new place instead of gliding there
  let tourTime = 0;
  let footstep = 0;
  let talk = null;

  function placeAt(x, z) {
    me.x = x;
    me.z = z;
    me.y = heightAt(x, z);
  }

  function lookAlong(yaw, pitch = state.pitch) {
    state.yaw = yaw;
    state.pitch = pitch;
  }

  // ---- modes
  function setMode(mode) {
    const before = state.mode;
    if (mode == before) return;
    if (mode == 'fly') launchDrone();
    const onFoot = mode == 'walk' || mode == 'bike';
    if (onFoot && (before == 'fly' || before == 'tour')) landNear(camera.position);
    state.mode = mode;
    me.bike = mode == 'bike' ? 1 : 0;
    people.bike.visible = !!me.bike;
    tourTime = 0;
    if (onFoot) {
      state.pitch = clamp(state.pitch, -0.6, 1.4);
      wantedDistance = mode == 'bike' ? BIKE_DISTANCE : WALK_DISTANCE;
      snap = true;
    }
    for (const button of document.querySelectorAll('[data-m]'))
      button.setAttribute('aria-pressed', button.dataset.m == mode);
    $('ud').style.visibility = mode == 'fly' ? 'visible' : 'hidden';
  }

  function launchDrone() {
    drone.position.copy(camera.position);
    if (drone.position.y < me.y + 9) drone.position.y += 9;
    drone.velocity.set(0, 0, 0);
    camera.getWorldDirection(v);
    lookAlong(Math.atan2(-v.x, -v.z), clamp(-Math.asin(v.y), -1.4, 1.4));
    Object.assign(look, { yaw: state.yaw, pitch: state.pitch });
  }

  function landNear({ x, z }) {
    const place = findFree(clamp(x, -OX + 20, W - OX - 20), clamp(z, -OZ + 20, H - OZ - 20), {
      radius: 90,
      step: 3,
    });
    if (place) placeAt(...place);
  }

  // ---- landmarks and teleport points
  function goToLandmark(landmark) {
    if (!state.onFoot) setMode('walk');
    const away = (landmark.r - 4) * 1.5;
    const place = findFree(
      landmark.x + Math.sin(landmark.a) * away,
      landmark.z + Math.cos(landmark.a) * away,
      { radius: 60, step: 2 },
    );
    if (place) {
      placeAt(...place);
      state.yaw = Math.atan2(me.x - landmark.x, me.z - landmark.z);
      me.h = state.yaw + Math.PI;
    }
    snap = true;
  }

  /** Beside a teleport point, looking at the place it belongs to. */
  function goToPoint(point) {
    setMode('walk');
    const facing = Math.atan2(point.l.x - point.x, point.l.z - point.z);
    placeAt(...(freeBeside(point, facing + Math.PI) ?? [point.x + 1.5, point.z]));
    me.vy = me.air = me.v = 0;
    me.h = facing;
    lookAlong(facing + Math.PI, 0.14);
    snap = true;
  }

  function freeBeside(point, direction) {
    for (let r = 1.9; r < 9; r += 0.8)
      for (let k = 0; k < 16; k++) {
        const angle = direction + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.39;
        const x = point.x + Math.sin(angle) * r;
        const z = point.z + Math.cos(angle) * r;
        if (free(x, z) && Math.abs(heightAt(x, z) - point.y) < 1.2) return [x, z];
      }
    return null;
  }

  // ---- conversations: the camera swings to the side of the two speakers
  function startTalk(npc) {
    me.v = 0;
    if (state.mode == 'bike') setMode('walk');
    if (!npc) return;
    me.h = Math.atan2(npc.x - me.x, npc.z - me.z);
    const behind = Math.atan2(me.x - npc.x, me.z - npc.z);
    const side = wrapAngle(state.yaw - behind) < 0 ? -1 : 1;
    talk = { yaw: behind + side * 0.62, distanceBefore: wantedDistance };
  }

  function endTalk() {
    if (talk) wantedDistance = talk.distanceBefore;
    talk = null;
  }

  function turnToSpeaker(dt) {
    if (!talk || input.dragging) return;
    const k = damping(3, dt);
    state.yaw += wrapAngle(talk.yaw - state.yaw) * k;
    state.pitch = lerp(state.pitch, 0.1, k);
    wantedDistance = lerp(wantedDistance, 3.6, k);
  }

  // ---- on foot and on the bike
  function move(dt, direction) {
    const bike = state.mode == 'bike';
    const speed = bike ? (direction.fast ? 11 : 7.2) : direction.fast ? 6 : 2;
    me.v = lerp(me.v, direction.length * speed, Math.min(1, dt * (bike ? 1.8 : 8)));
    if (direction.length > 0.05) {
      const sin = Math.sin(state.yaw);
      const cos = Math.cos(state.yaw);
      const heading = Math.atan2(
        -sin * direction.y + cos * direction.x,
        -cos * direction.y - sin * direction.x,
      );
      me.h += wrapAngle(heading - me.h) * Math.min(1, dt * (bike ? 3.4 : 10));
    }
    advance(Math.sin(me.h) * me.v * dt, Math.cos(me.h) * me.v * dt);
    jumpAndFall(dt, bike);
    me.ph += dt * (bike ? me.v * 1.1 : me.v * lerp(4.1, 2.35, clamp((me.v - 2) / 3)));
    if (bike) rideBike(dt);
    else hearSteps();
  }

  /** Small steps, sliding along walls. */
  function advance(dx, dz) {
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.3) || 1;
    const canStand = (x, z) => free(x, z) && heightAt(x, z) - me.y < 0.75;
    for (let i = 0; i < steps; i++) {
      const x = me.x + dx / steps;
      const z = me.z + dz / steps;
      if (canStand(x, z)) {
        me.x = x;
        me.z = z;
      } else if (canStand(x, me.z)) me.x = x;
      else if (canStand(me.x, z)) me.z = z;
      else {
        me.v *= 0.6;
        break;
      }
    }
  }

  function jumpAndFall(dt, bike) {
    const ground = heightAt(me.x, me.z);
    if (input.held.up && !me.air && !bike) {
      me.vy = 4.6;
      me.air = 1;
    }
    if (!me.air && ground >= me.y - 0.5) {
      me.y = lerp(me.y, ground, Math.min(1, dt * 16));
      return;
    }
    me.air = 1;
    me.vy -= 12 * dt;
    me.y += me.vy * dt;
    if (me.y <= ground) {
      me.y = ground;
      me.air = 0;
      me.vy = 0;
    }
  }

  function hearSteps() {
    if (me.v <= 0.4 || me.air) return;
    const count = Math.floor(me.ph / Math.PI);
    if (count == footstep) return;
    footstep = count;
    const surface = clsAt(me.x, me.z);
    sound.step(surface == 1 || surface == 2);
  }

  function rideBike(dt) {
    people.bike.position.set(me.x, me.y, me.z);
    people.bike.rotation.set(0, me.h, 0);
    for (const wheel of [people.w1, people.w2]) wheel.rotation.x += (me.v * dt) / 0.34;
  }

  // Orbit camera: only the pivot is damped, the orbit itself is exact, so the view never swims while turning.
  function follow(dt) {
    const bike = state.mode == 'bike';
    const k = (rate) => damping(rate, dt);
    const eyes = me.y + (bike ? 1.7 : 1.55);
    if (snap) {
      pivot.set(me.x, eyes, me.z);
      Object.assign(look, { yaw: state.yaw, pitch: state.pitch });
      distance = wantedDistance;
    }
    pivot.x = lerp(pivot.x, me.x, k(22));
    pivot.z = lerp(pivot.z, me.z, k(22));
    pivot.y = lerp(pivot.y, eyes, k(me.air ? 14 : 9));
    distance = lerp(distance, wantedDistance, k(9));
    if (me.v > 1 && state.time - state.lastTurn > 1.6 && !input.dragging) {
      // drift back behind the player
      const angle = wrapAngle(me.h + Math.PI - state.yaw);
      if (Math.abs(angle) < 2.3) state.yaw += angle * k(bike ? 1.1 : 0.55);
    }

    // look over the right shoulder
    const shoulder = 0.38 * clamp(distance / 4);
    const from = v.set(
      pivot.x + Math.cos(look.yaw) * shoulder,
      pivot.y,
      pivot.z - Math.sin(look.yaw) * shoulder,
    );
    const cos = Math.cos(look.pitch);
    const back = { x: Math.sin(look.yaw) * cos, y: Math.sin(look.pitch), z: Math.cos(look.yaw) * cos };
    const allowed = clearDistance(from, back);
    reach = snap ? allowed : lerp(reach, allowed, allowed < reach ? k(26) : k(4.5));
    camera.position.set(from.x + back.x * reach, from.y + back.y * reach, from.z + back.z * reach);
    const lowest = Math.max(heightAt(camera.position.x, camera.position.z) + 0.35, -0.6);
    if (camera.position.y < lowest) camera.position.y = lowest;
    camera.rotation.set(-look.pitch, look.yaw, 0, 'YXZ');
    snap = false;
  }

  /** How far the camera can go back before it hits a building or a tree. */
  function clearDistance(from, back) {
    const blocked = (k) => {
      const x = from.x + back.x * k;
      const y = from.y + back.y * k;
      const z = from.z + back.z * k;
      return bAt(x, z) > Math.max(y, heightAt(x, z) + 0.5) - 0.2 || (k > 0.9 && trunk(x, z, 0.55));
    };
    for (let k = 0.3; k <= distance + 0.3; k += 0.2) {
      if (!blocked(k)) continue;
      let near = k - 0.2;
      let far = k;
      for (let i = 0; i < 4; i++) {
        const middle = (near + far) / 2;
        if (blocked(middle)) far = middle;
        else near = middle;
      }
      return Math.max(0.7, near - 0.3);
    }
    return distance;
  }

  // ---- drone
  function fly(dt, direction) {
    me.v = 0;
    const { position, velocity } = drone;
    const { yaw, pitch } = state;
    const climb = (input.held.up ? 1 : 0) - (input.held.down ? 1 : 0);
    v.set(
      -Math.sin(yaw) * Math.cos(pitch) * direction.y + Math.cos(yaw) * direction.x,
      -Math.sin(pitch) * direction.y + climb,
      -Math.cos(yaw) * Math.cos(pitch) * direction.y - Math.sin(yaw) * direction.x,
    ).multiplyScalar(input.held.fast ? 75 : 24);
    velocity.lerp(v, Math.min(1, dt * 2.2));
    position.addScaledVector(velocity, dt);
    position.x = clamp(position.x, -1300, 1300);
    position.z = clamp(position.z, -1200, 1200);
    const lowest = Math.max(heightAt(position.x, position.z), bAt(position.x, position.z), -0.4) + 1.6;
    position.y = clamp(position.y, lowest, 420);
    camera.position.copy(position);
    const lean = -clamp((direction.x * 0.06 * velocity.length()) / 24, -0.1, 0.1);
    drone.roll = lerp(drone.roll, lean, damping(4, dt));
    camera.rotation.set(-look.pitch, look.yaw, drone.roll, 'YXZ');
    const ahead = Math.min(90, position.y);
    const x = position.x - Math.sin(yaw) * ahead;
    const z = position.z - Math.cos(yaw) * ahead;
    return { x, y: heightAt(x, z), z, fov: 62 };
  }

  // ---- tour: a slow turn around one landmark after the other
  function tour(dt) {
    me.v = 0;
    tourTime += dt;
    const i = ((tourTime / TOUR_SECONDS) | 0) % LANDMARKS.length;
    const time = tourTime % TOUR_SECONDS;
    const landmark = LANDMARKS[i];
    const angle = landmark.a + time * 0.05 - 0.25;
    const x = landmark.x + Math.sin(angle) * landmark.d;
    const z = landmark.z + Math.cos(angle) * landmark.d;
    camera.position.set(x, heightAt(x, z) * 0.6 + landmark.h * 0.75 + 14, z);
    camera.lookAt(landmark.x, landmark.h * 0.4, landmark.z);
    if (state.target != i || time < dt * 2) {
      state.target = i;
      showLandmark(landmark);
    }
    state.yaw = Math.atan2(x - landmark.x, z - landmark.z);
    return { x: landmark.x, y: 0, z: landmark.z, fov: 50 };
  }

  return {
    me,
    drone,
    setMode,
    toggleMode: (mode) => setMode(state.mode == mode ? 'walk' : mode),
    placeAt(x, z) {
      placeAt(x, z);
      snap = true;
    },
    goToLandmark,
    goToPoint,
    startTalk,
    endTalk,
    /** Enters the campus: looks the given way without gliding there. */
    face(yaw, pitch) {
      lookAlong(yaw, pitch);
      snap = true;
    },
    zoom(factor) {
      wantedDistance = clamp(wantedDistance * factor, 1.8, 20);
    },
    /** Where the player is on the map, in whatever mode. */
    get position() {
      const { x, z } = state.onFoot ? me : state.mode == 'fly' ? drone.position : camera.position;
      return { x, z, yaw: state.yaw };
    },
    /** Extra wind from moving, for the sound. */
    get airflow() {
      return state.mode == 'fly' ? 0.25 : me.v * 0.02;
    },
    /** Damps the view towards where the player wants to look; before update, in every mode. */
    turnView(dt) {
      turnToSpeaker(dt);
      input.glide(dt);
      const k = damping(45, dt);
      look.yaw += (state.yaw - look.yaw) * k;
      look.pitch += (state.pitch - look.pitch) * k;
    },
    /** Moves player and camera; returns the point of interest and the field of view. */
    update(dt, direction) {
      if (state.mode == 'fly') return fly(dt, direction);
      if (state.mode == 'tour') return tour(dt);
      const { x, y, z } = me;
      move(dt, direction);
      follow(dt);
      return { x, y, z, fov: 58 + clamp((me.v - 3) / 8) * 9 };
    },
  };
}
