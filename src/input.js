// Movement keys, joystick and dragging the view.
import { clamp, lerp } from './core.js';
import { $ } from './dom.js';
import { save, saved } from './storage.js';

const KEYS = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  ShiftLeft: 'fast',
  ShiftRight: 'fast',
  Space: 'up',
  KeyC: 'down',
  ControlLeft: 'down',
};

export const isMovementKey = (code) => code in KEYS;

export function makeInput(canvas, state) {
  const held = {};
  const joystick = { x: 0, y: 0 };
  let sensitivity = saved.sens ?? 1;
  let inverted = saved.inv ? -1 : 1;

  // ---- keys
  const press = (code) => (held[KEYS[code]] = true);
  const releaseKeys = () => {
    for (const action in held) held[action] = false;
  };
  addEventListener('keyup', (event) => {
    if (isMovementKey(event.code)) held[KEYS[event.code]] = false;
  });
  addEventListener('blur', releaseKeys);
  for (const [id, action] of [
    ['up', 'up'],
    ['dn', 'down'],
  ]) {
    $(id).onpointerdown = () => (held[action] = true);
    $(id).onpointerup = $(id).onpointerleave = () => (held[action] = false);
  }

  // ---- joystick
  const stick = $('joy');
  const knob = stick.firstElementChild;
  stick.onpointerdown = stick.onpointermove = (event) => {
    if (event.type == 'pointerdown') stick.setPointerCapture(event.pointerId);
    else if (!stick.hasPointerCapture(event.pointerId)) return;
    const box = stick.getBoundingClientRect();
    let x = (event.clientX - box.left - 62) / 46;
    let y = (event.clientY - box.top - 62) / 46;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    Object.assign(joystick, { x, y });
    knob.style.transform = `translate(${x * 38}px,${y * 38}px)`;
  };
  stick.onpointerup = stick.onpointercancel = () => {
    joystick.x = joystick.y = 0;
    knob.style.transform = '';
  };

  // ---- Hold a mouse button (or a finger) and drag to turn the view. Moving the cursor alone never changes it.
  let drag = null;
  const spin = { x: 0, y: 0 };
  const canTurn = () => state.mode != 'title' && state.mode != 'tour';

  function turn(x, y) {
    state.yaw -= x * sensitivity;
    state.pitch = clamp(state.pitch + y * sensitivity * inverted, state.mode == 'fly' ? -1.45 : -0.6, 1.4);
    state.lastTurn = state.time;
  }

  canvas.style.cursor = 'grab';
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointerdown', (event) => {
    if (state.mode == 'title' || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
    spin.x = spin.y = 0;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {
      // the pointer is already gone
    }
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId || !canTurn()) return;
    const speed = event.pointerType == 'mouse' ? 0.0052 : 0.0065;
    const dx = (event.clientX - drag.x) * speed;
    const dy = (event.clientY - drag.y) * speed;
    const now = performance.now();
    const elapsed = Math.max(4, now - drag.time);
    turn(dx, dy);
    spin.x = lerp(spin.x, (dx / elapsed) * 1000, 0.5);
    spin.y = lerp(spin.y, (dy / elapsed) * 1000, 0.5);
    Object.assign(drag, { x: event.clientX, y: event.clientY, time: now });
  });
  const endDrag = (event) => {
    if (drag?.id !== event.pointerId) return;
    if (performance.now() - drag.time > 70) spin.x = spin.y = 0;
    drag = null;
    canvas.style.cursor = 'grab';
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(type, endDrag);

  return {
    held,
    press,
    releaseKeys,
    get dragging() {
      return !!drag;
    },
    /** Lets go of everything, for example when a conversation starts. */
    release() {
      releaseKeys();
      joystick.x = joystick.y = 0;
      spin.x = spin.y = 0;
      drag = null;
    },
    /** Wanted direction: x to the right, y forward, at most 1 long. */
    direction() {
      let x = (held.right ? 1 : 0) - (held.left ? 1 : 0) + joystick.x;
      let y = (held.forward ? 1 : 0) - (held.back ? 1 : 0) - joystick.y;
      let length = Math.hypot(x, y);
      if (length > 1) {
        x /= length;
        y /= length;
        length = 1;
      }
      return { x, y, length, fast: !!held.fast || (length > 0.97 && !!(joystick.x || joystick.y)) };
    },
    /** The view keeps turning for a moment after a drag. */
    glide(dt) {
      if (drag || !canTurn() || Math.abs(spin.x) + Math.abs(spin.y) <= 0.02) return;
      turn(spin.x * dt, spin.y * dt);
      const rest = Math.exp(-dt * 7);
      spin.x *= rest;
      spin.y *= rest;
    },
    get sensitivity() {
      return sensitivity;
    },
    set sensitivity(value) {
      sensitivity = saved.sens = value;
      save();
    },
    get inverted() {
      return inverted < 0;
    },
    toggleInverted() {
      inverted *= -1;
      saved.inv = inverted < 0 ? 1 : 0;
      save();
    },
  };
}
