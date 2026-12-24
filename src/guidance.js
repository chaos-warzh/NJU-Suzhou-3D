// Guidance to a place chosen on the map or needed by a quest: instructions, arrows and the marker on the goal.
import * as THREE from 'three';
import { clamp, heightAt, wrapAngle } from './core.js';
import { $ } from './dom.js';
import { mainName, otherName, tr } from './i18n.js';

const DEGREES = 57.3;
const ARRIVAL_SECONDS = 4.5;
const METRES_PER_MINUTE = 110;

function instruction({ rel, turn, td, far }, onFoot) {
  const angle = Math.abs(rel);
  if (!onFoot) return tr('Fly this way');
  if (angle > 2.2) return tr('Turn around');
  if (angle > 0.55) return tr(rel < 0 ? 'Head left' : 'Head right');
  if (far) return tr('No walking route from here. Follow the arrow.');
  if (!turn) return tr('Straight to your destination');
  if (td < 11) return tr(turn < 0 ? 'Turn left now' : 'Turn right now');
  if (td < 90) return tr(turn < 0 ? 'In {} m, turn left' : 'In {} m, turn right', Math.round(td / 5) * 5);
  return tr('Go straight ahead');
}

/** Shows the coming turn in the arrow shortly before it is reached. */
function arrowAngle({ rel, turn, td }, onRoute) {
  const turnIsClose = onRoute && turn && Math.abs(rel) < 0.7 && td < 25;
  return turnIsClose ? rel + turn * clamp((25 - td) / 16) : rel;
}

// nav: routes and arrows on the ground. quests is set later, because quests need the guidance themselves.
export function makeGuidance({ state, nav, player, camera, canvas, sound }) {
  const panel = $('nav');
  const marker = $('wpt');
  const v = new THREE.Vector3();
  let goal = null; // {l: place, x, z, r: arrival radius, q: belongs to a quest}
  let route = null;
  let info = null; // {L: metres left, rel: direction, turn, td: metres to the turn, far: no route}
  let nextLook = 0;
  let arrivalShown = 0;

  const guidance = {
    quests: null,
    to: () => goal?.l,
    route: () => route,
    info: () => info,
    start(place) {
      const { quests } = guidance;
      if (quests.run) return;
      if (!place.q && quests.active) quests.pause();
      goal = { l: place.l, x: place.x, z: place.z, r: place.w ? 0 : place.l.r || 0, q: place.q };
      if (place.l.i !== undefined) state.target = place.l.i;
      nav.go(goal);
      nav.light(place.x, place.z);
      nextLook = 0;
      arrivalShown = 0;
      panel.hidden = false;
      panel.classList.remove('end');
      document.body.classList.add('gd');
    },
    stop() {
      goal = route = info = null;
      nav.clear();
      panel.hidden = marker.hidden = true;
      document.body.classList.remove('gd');
    },
    update,
  };

  $('nx2').onclick = () => {
    const forQuest = goal?.q;
    guidance.stop();
    if (forQuest) guidance.quests.pause();
    canvas.focus();
  };

  function findWay({ x, z }) {
    const { onFoot } = state;
    route = onFoot ? nav.path(x, z) : null;
    if (route && route.length > 1) info = nav.advise(route, state.yaw);
    else
      info = {
        L: Math.hypot(goal.x - x, goal.z - z),
        rel: wrapAngle(Math.atan2(goal.x - x, -(goal.z - z)) + state.yaw),
        turn: 0,
        far: onFoot && !route && nav.ready,
      };
  }

  function showInstruction() {
    const onRoute = state.onFoot && !!route;
    const metres = Math.round(info.L);
    $('n1').textContent = instruction(info, state.onFoot);
    $('n2').textContent = mainName(goal.l);
    $('n3').textContent = onRoute
      ? tr('{} m · about {} min on foot', metres, Math.max(1, Math.round(info.L / METRES_PER_MINUTE)))
      : tr('{} m', metres);
    $('nar').style.transform = `rotate(${arrowAngle(info, onRoute) * DEGREES}deg)`;
  }

  function hasArrived(distance) {
    const onRoute = state.onFoot && !!route;
    if (goal.q) return state.onFoot && (distance < 4 || (onRoute && info.L < 2.2 && distance < 7));
    return distance < 6 || distance < goal.r || (onRoute && info.L < 6);
  }

  function arrive() {
    const { l: place, q: forQuest } = goal;
    guidance.stop();
    if (forQuest) return;
    arrivalShown = ARRIVAL_SECONDS;
    panel.hidden = false;
    panel.classList.add('end');
    $('n1').textContent = tr('You have arrived');
    $('n2').textContent = mainName(place);
    $('n3').textContent = otherName(place);
    sound.bell();
  }

  /** The marker sits on the goal and is held at the edge of the screen when the goal is out of view. */
  function placeMarker() {
    const w = innerWidth;
    const h = innerHeight;
    v.set(goal.x, heightAt(goal.x, goal.z) + 3.2, goal.z).project(camera);
    const behind = v.z > 1;
    let x = behind ? -v.x : v.x;
    let y = behind ? -v.y : v.y;
    const side = 1 - 110 / w;
    const top = 1 - 250 / h;
    const bottom = 1 - 330 / h;
    const outside = behind || Math.abs(x) > side || y > top || y < -bottom;
    if (outside) {
      const shrink = Math.max(Math.abs(x) / side, y > 0 ? y / top : -y / bottom, 1e-3);
      x /= shrink;
      y /= shrink;
      if (behind && Math.abs(y) < 0.02) y = -0.02;
    }
    marker.hidden = false;
    marker.style.transform = `translate(${(x * 0.5 + 0.5) * w}px,${(-y * 0.5 + 0.5) * h}px)`;
    marker.classList.toggle('out', outside);
    marker.firstElementChild.style.transform = outside ? `rotate(${Math.atan2(x * w, y * h)}rad)` : '';
    $('wd').textContent = tr('{} m', Math.round(info.L));
  }

  function update(dt) {
    if (state.shooting) {
      nav.trail(null);
      marker.hidden = true;
      return;
    }
    if (arrivalShown > 0 && (arrivalShown -= dt) <= 0 && !goal) panel.hidden = true;
    if (!goal) return;
    if (state.mode == 'tour') {
      nav.trail(null);
      panel.hidden = marker.hidden = true;
      return;
    }
    panel.hidden = false;
    const position = player.position;
    const distance = Math.hypot(goal.x - position.x, goal.z - position.z);
    nextLook -= dt;
    if (nextLook <= 0) {
      nextLook = 0.2;
      findWay(position);
      showInstruction();
      if (hasArrived(distance)) return arrive();
    }
    nav.trail(route, state.time, info.L);
    nav.glow(clamp((distance - 5) / 25));
    placeMarker();
  }

  return guidance;
}
