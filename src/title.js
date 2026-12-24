// Title screen. A first visit goes through character and language; later visits start at once.
import * as THREE from 'three';
import { damping, heightAt, lerp } from './core.js';
import { $, setPressed } from './dom.js';
import { L, tr } from './i18n.js';
import { gateAt } from './quests.js';
import { save, saved } from './storage.js';
import { loadPlayer, poseStudent } from './student.js';

const MORNING = 9.3;
const START_SCREEN = 0;
const CHARACTER = 1;
const LANGUAGE = 2;

export function makeTitle({ scene, camera, state, people, environment, startYaw, fixedHour, onStart }) {
  const go = $('go');
  const hour = environment.hour;
  let screen = START_SCREEN;
  let closeness = 0; // 0: wide shot of the gate, 1: at the two students
  let chosen = saved.who || 'male';

  // ---- the two characters
  const actors = {};
  for (const who of ['male', 'female'])
    actors[who] = { x: 0, z: 0, y: 0, h: 0, v: 0, ph: 0, spin: 0, step: 0 };
  const bodies = {};
  const loading = {};
  function load(who) {
    loading[who] ??= loadPlayer(scene, who)
      .then((body) => {
        body.visible = false;
        bodies[who] = body;
        return body;
      })
      .catch((error) => {
        delete loading[who]; // so that the next try loads again
        throw error;
      });
    return loading[who];
  }
  const loadBoth = () => Promise.all([load('male'), load('female')]);

  function choose(who) {
    chosen = who;
    for (const button of document.querySelectorAll('[data-w]'))
      button.setAttribute('aria-pressed', button.dataset.w == who);
    Object.assign(actors[who], { chosenAt: state.time, spin: 0 });
  }

  /** Lets the player walk around as the given character. */
  async function wear(who) {
    chosen = saved.who = who;
    save();
    setPressed('wh', who);
    try {
      const body = await load(who);
      if (state.mode != 'title' && chosen == who) people.player(body);
    } catch {
      // the simple figure stays until the model can be loaded
    }
  }

  // ---- screens
  function hideStartScreen() {
    $('title').style.opacity = 0;
    $('title').style.pointerEvents = 'none';
  }

  function setReady() {
    go.disabled = false;
    go.textContent = tr('Enter campus');
  }

  async function showCharacters() {
    go.disabled = true;
    go.textContent = tr('Waking the students…');
    try {
      await loadBoth();
    } catch {
      return setReady();
    }
    setReady();
    environment.setHour(fixedHour ? environment.hour : MORNING);
    hideStartScreen();
    $('title').inert = true;
    choose(chosen);
    showScreen(CHARACTER);
    document.querySelector(`[data-w=${chosen}]`).focus({ preventScroll: true });
  }

  function showLanguages() {
    showScreen(LANGUAGE);
    document.querySelector(`#lg [data-l=${L}]`).focus({ preventScroll: true });
  }

  function showScreen(next) {
    screen = next;
    $('ch').hidden = next != CHARACTER;
    $('lg').hidden = next != LANGUAGE;
  }

  function start() {
    if (state.mode != 'title') return;
    saved.on = 1;
    save();
    for (const body of Object.values(bodies)) body.visible = false;
    if (environment.hour != hour) environment.setHour(hour);
    hideStartScreen();
    $('ch').hidden = $('lg').hidden = true;
    setTimeout(() => ($('title').hidden = true), 800);
    onStart();
    wear(chosen);
  }

  go.onclick = () => (saved.on ? start() : showCharacters());
  $('chg').onclick = $('lbk').onclick = showCharacters;
  $('cok').onclick = showLanguages;
  $('lok').onclick = start;

  // a click chooses a character, dragging turns it around
  for (const button of document.querySelectorAll('[data-w]')) {
    const who = button.dataset.w;
    let lastX = null;
    let moved = 0;
    button.onclick = () => {
      if (moved < 6) choose(who);
    };
    button.onpointerdown = (event) => {
      lastX = event.clientX;
      moved = 0;
      button.setPointerCapture(event.pointerId);
    };
    button.onpointermove = (event) => {
      if (lastX === null) return;
      const dx = event.clientX - lastX;
      lastX = event.clientX;
      moved += Math.abs(dx);
      actors[who].spin += dx * 0.011;
    };
    button.onpointerup = button.onpointercancel = () => (lastX = null);
  }

  // ---- camera: wide shot of the gate, moving in on the two students when a character is being chosen
  const from = [new THREE.Vector3(), new THREE.Vector3()];
  const to = [new THREE.Vector3(), new THREE.Vector3()];
  const target = new THREE.Vector3();
  const atGate = (vector, ahead, side, height) => {
    const [x, z] = gateAt(ahead, side);
    return vector.set(x, height, z);
  };

  function pose(who, side, narrow, dt) {
    const body = bodies[who];
    if (!body) return;
    const actor = actors[who];
    const isChosen = chosen == who;
    const across = side * (narrow ? 0.62 : 0.95);
    const [groundX, groundZ] = gateAt(11, across);
    actor.step = lerp(actor.step, isChosen ? 1 : 0, damping(5, dt));
    [actor.x, actor.z] = gateAt(11 + actor.step * 0.45, across);
    actor.y = heightAt(groundX, groundZ);
    actor.h = startYaw + actor.spin;
    const justChosen = state.time - (actor.chosenAt ?? state.time) < 2.6;
    actor.pose = isChosen ? (justChosen ? 'wave' : 'hips') : '';
    body.visible = closeness > 0.02;
    poseStudent(body, actor, who == 'male' ? 1 : 2);
  }

  /** Moves the camera; returns the point of interest and the field of view. */
  function update(dt) {
    closeness = lerp(closeness, screen == START_SCREEN ? 0 : 1, damping(3, dt));
    const k = closeness * closeness * (3 - 2 * closeness);
    const narrow = camera.aspect < 0.8;
    const halfAngle = Math.tan(30 * 0.00873);
    const halfWidth = narrow ? 1.45 : 2.1;
    const halfHeight = narrow ? 1.8 : 1.5;
    const distance = Math.max(halfWidth / (halfAngle * camera.aspect), halfHeight / halfAngle);
    const sway = Math.sin(state.time * 0.12);
    atGate(from[0], 33 + sway, -3 + sway * 1.4, 3.6);
    atGate(from[1], 11 + distance, 0, 1.25);
    atGate(to[0], 0, 0, 5.4);
    atGate(to[1], 11, 0, 0.74 - (narrow ? 0.05 : 0));
    camera.position.copy(from[0]).lerp(from[1], k);
    camera.lookAt(target.copy(to[0]).lerp(to[1], k));
    pose('male', 1, narrow, dt);
    pose('female', -1, narrow, dt);
    const [x, z] = gateAt(11, 0);
    return { x, y: 0, z, fov: 30 + (1 - k) * 16 };
  }

  return {
    update,
    start,
    wear,
    setReady,
    loadChosen: () => load(chosen),
    loadBoth,
    get chosen() {
      return chosen;
    },
    get closeness() {
      return closeness;
    },
  };
}
