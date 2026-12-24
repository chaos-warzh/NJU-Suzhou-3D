// Builds the campus, connects the modules and runs the game loop.
import * as THREE from 'three';
import { SPOT, U, clamp, heightAt, lerp, loadRasters, noiseTex, photoTextures } from './core.js';
import { farLand, makeSky } from './sky.js';
import { makeRoads, makeTerrain, makeWater } from './terrain.js';
import { makeBuildings } from './buildings.js';
import { makeGrass, makeLamps, makeTrees, makeWeather } from './nature.js';
import { makePeople, makeTraffic } from './people.js';
import { loadStudents } from './student.js';
import { SPAWN, makeQuests } from './quests.js';
import { makeMap } from './map.js';
import { makeNav } from './nav.js';
import { L, setLang, tr } from './i18n.js';
import { LANDMARKS, SUMMIT } from './landmarks.js';
import { $ } from './dom.js';
import { save, saved } from './storage.js';
import { makeState } from './state.js';
import { makeCollision } from './collision.js';
import { makeSound } from './sound.js';
import { makeEnvironment } from './environment.js';
import { makePicture } from './picture.js';
import { makeMirror } from './mirror.js';
import { makeInput } from './input.js';
import { listenToKeys } from './shortcuts.js';
import { makePlayer } from './player.js';
import { makeTitle } from './title.js';
import { makeGuidance } from './guidance.js';
import { makeHud } from './hud.js';
import { makePhotoMode } from './photo.js';
import { makeSettingButtons, makeSettings } from './settings.js';

const LONGEST_STEP = 0.05;
const FRAMES_PER_MEASUREMENT = 40;
const START_YAW = Math.atan2(Math.cos(SPOT.gate.an), Math.sin(SPOT.gate.an));

// Options in the address: q quality, t hour, s season, w weather. hold=1 leaves the game loop to the tests.
const option = (name) => new URLSearchParams(location.search).get(name);
const manualLoop = !!option('hold');

const touch = matchMedia('(pointer:coarse)').matches;
if (touch) document.body.classList.add('touch');
setLang(saved.lang ?? (/^zh/i.test(navigator.language || '') ? 'zh' : 'en'));

/** Shows what is being loaded, and lets the page draw it before the work begins. */
const step = (label, work) =>
  new Promise((resolve) => {
    $('go').textContent = tr(label);
    setTimeout(() => resolve(work?.()), 16);
  });

function makeRenderer() {
  // one invalid pixel would be smeared over the screen by the bloom pass, so every material drops them
  THREE.ShaderChunk.opaque_fragment +=
    '\nif(!(abs(gl_FragColor.r)+abs(gl_FragColor.g)+abs(gl_FragColor.b)<1.e4))gl_FragColor=vec4(.05,.06,.07,1.);';
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance', antialias: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  renderer.domElement.tabIndex = 0;
  $('c').append(renderer.domElement);
  return renderer;
}

async function buildWorld(scene, renderer) {
  const world = {};
  await step('Unrolling the campus plan…', loadRasters);
  noiseTex();
  world.loadPhotos = photoTextures();
  world.sky = makeSky(scene, renderer);
  await step('Raising Zhuangli Hill…', () => {
    world.lamps = makeLamps(scene);
    world.ground = makeTerrain(scene);
    farLand(scene);
  });
  await step('Filling the lakes and rivers…', () => {
    world.water = makeWater(scene);
    makeRoads(scene);
  });
  await step('Laying brick…', () => makeBuildings(scene));
  await step('Planting the hill…', () => {
    world.trees = makeTrees(scene);
    world.grass = makeGrass(scene, 26000, 80000);
    world.particles = makeWeather(scene);
  });
  await step('Waking the students…', () => {
    world.people = makePeople(scene, 70);
    world.traffic = makeTraffic(scene);
  });
  return world;
}

/** Shadows and the lake mirror are drawn with the light tree models. */
function useLightTrees({ sky, trees, water }) {
  water.pre = () => trees.lite();
  // the renderer has already listed what the main view needs when it reaches the shadow pass
  const { shadow } = sky.sun;
  const updateMatrices = shadow.updateMatrices.bind(shadow);
  shadow.updateMatrices = (...args) => {
    trees.lite();
    updateMatrices(...args);
  };
}

async function main() {
  const renderer = makeRenderer();
  const canvas = renderer.domElement;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.25, 14000);
  camera.layers.enable(1);
  const world = await buildWorld(scene, renderer);
  const { sky, trees, grass, water, people, traffic, ground, particles } = world;
  useLightTrees(world);

  // ---- modules
  makeSettingButtons();
  const state = makeState({ yaw: START_YAW, pitch: 0.16 });
  const environment = makeEnvironment(
    { scene, ...world },
    {
      hour: +(option('t') ?? saved.hour ?? 14.6),
      season: option('s') ?? saved.pickS ?? 'winter',
      weather: option('w') ?? 'clear',
    },
  );
  const picture = makePicture(
    { renderer, scene, camera, sky, grass },
    {
      level: +(option('q') || (saved.q ?? (touch ? 0 : 1))),
      automatic: saved.q === undefined && !option('q'),
    },
  );
  const mirror = makeMirror(water, camera);
  const sound = makeSound();
  const collision = makeCollision(trees.list);
  const input = makeInput(canvas, state);
  const player = makePlayer({
    state,
    input,
    camera,
    people,
    collision,
    sound,
    showLandmark: (landmark) => hud.showCard(landmark),
  });
  const { me } = player;
  Object.assign(me, { vy: 0, air: 0, h: START_YAW + Math.PI });
  player.placeAt(...SPAWN);
  people.off = true;

  const hud = makeHud({ state, camera, player, sound });
  const nav = makeNav(scene, collision.free);
  const guidance = makeGuidance({ state, nav, player, camera, canvas, sound });
  let teleporting = false;
  const map = makeMap({
    scene,
    LM: LANDMARKS,
    SUM: SUMMIT,
    free: collision.free,
    saved,
    save,
    getPos: () => player.position,
    nav: guidance,
    bell: sound.bell,
    found: hud.showCard,
    teleport,
    onOpen(open) {
      input.release();
      document.body.classList.toggle('mapon', open);
      if (!open) {
        restartClock();
        canvas.focus();
      }
    },
  });
  map.done = () => hud.found;
  const quests = makeQuests({
    scene,
    free: collision.free,
    me,
    saved,
    save,
    guide: guidance,
    nv: nav,
    bell: sound.bell,
    hero: () => people.hero,
    onTalk(talking, npc) {
      input.release();
      if (talking) player.startTalk(npc);
      else {
        player.endTalk();
        canvas.focus();
      }
    },
  });
  guidance.quests = quests;
  hud.connect({ quests, guidance, map });
  const title = makeTitle({
    scene,
    camera,
    state,
    people,
    environment,
    startYaw: START_YAW,
    fixedHour: !!option('t'),
    onStart: enterCampus,
  });
  const settings = makeSettings({
    environment,
    picture,
    input,
    title,
    onRestartQuests() {
      quests.reset();
      canvas.focus();
    },
  });
  const photo = makePhotoMode({
    state,
    input,
    player,
    picture,
    sound,
    trail: nav,
    quests,
    settings,
    canvas,
  });

  // ---- actions that involve several modules
  function enterCampus() {
    people.off = false;
    $('hud').classList.add('on');
    state.mode = 'entering';
    player.setMode('walk');
    player.face(START_YAW, 0.1);
    state.target = Math.max(0, hud.nearestMissing());
    quests.start();
    canvas.focus();
  }

  function teleport(point) {
    if (teleporting) return;
    teleporting = true;
    $('fade').classList.add('on');
    setTimeout(() => {
      player.goToPoint(point);
      hud.refresh();
      sound.bell();
      setTimeout(() => {
        $('fade').classList.remove('on');
        teleporting = false;
      }, 260);
    }, 380);
  }

  const nextLandmark = () => player.goToLandmark(hud.nextTarget());

  function setLanguage(language) {
    setLang(language);
    saved.lang = language;
    save();
    for (const button of document.querySelectorAll('[data-l]'))
      button.setAttribute('aria-pressed', button.dataset.l == language);
    if (document.body.dataset.ready && !$('go').disabled) $('go').textContent = tr('Enter campus');
    quests.text();
    map.names();
    hud.translate();
  }

  // ---- buttons, keys and mouse
  for (const button of document.querySelectorAll('[data-m]'))
    button.onclick = () => {
      player.setMode(button.dataset.m);
      canvas.focus();
    };
  for (const button of document.querySelectorAll('[data-l]'))
    button.onclick = () => setLanguage(button.dataset.l);
  $('nx').onclick = nextLandmark;
  $('snd').onclick = () => $('snd').setAttribute('aria-pressed', sound.toggle());
  $('map').onclick = $('mp').onclick = () => map.toggle();
  $('map').onkeydown = (event) => {
    if (event.key != 'Enter') return;
    event.preventDefault();
    map.toggle();
  };
  canvas.addEventListener('pointerdown', () => {
    canvas.focus();
    if (state.mode == 'tour') player.setMode('walk');
  });
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      player.zoom(Math.exp(clamp(event.deltaY * (event.deltaMode ? 18 : 1), -160, 160) * 0.0013));
    },
    { passive: false },
  );
  listenToKeys({ state, input, player, photo, quests, map, settings, nextLandmark });
  setLanguage(L);

  // ---- one step of the game
  function tick(dt) {
    state.time += dt;
    U.time.value = state.time;
    environment.update(dt);
    const view = moveCamera(dt);
    updateWorld(dt, view);
    updateInterface(dt);
  }

  function moveCamera(dt) {
    const direction = input.direction();
    if (quests.talking || (state.shooting && state.mode != 'fly')) {
      Object.assign(direction, { x: 0, y: 0, length: 0 });
      input.held.up = false;
    }
    player.turnView(dt);
    const view = state.mode == 'title' ? title.update(dt) : player.update(dt, direction);
    const fov = state.shooting ? view.fov / state.zoom : view.fov;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = lerp(camera.fov, fov, state.mode == 'title' ? 1 : Math.min(1, dt * 4));
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    return view;
  }

  /** High up, a farther near plane keeps distant surfaces from flickering. */
  function adjustNearPlane(altitude) {
    const near = state.onFoot || state.mode == 'title' ? 0.25 : clamp((altitude - 8) * 0.03, 0.25, 5);
    if (Math.abs(near - camera.near) <= camera.near * 0.12 && (near != 0.25 || camera.near == 0.25)) return;
    camera.near = near;
    camera.updateProjectionMatrix();
  }

  const focus = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  function updateWorld(dt, view) {
    const { quality } = picture;
    const { onFoot, mode, time } = state;
    const inTitle = mode == 'title';
    const altitude = camera.position.y - heightAt(camera.position.x, camera.position.z);
    adjustNearPlane(altitude);
    ahead.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));

    // sharp shadows where the player looks
    let radius = clamp(altitude * 2.6 + 90, 130, 430);
    if (onFoot) radius = quality.shadowRadius;
    if (inTitle) radius = lerp(quality.shadowRadius * 1.3, 16, title.closeness);
    focus.set(view.x, view.y, view.z);
    if (onFoot) focus.addScaledVector(ahead, radius * 0.55);
    sky.update(time, camera, focus, radius);

    focus.set(view.x, view.y, view.z);
    const showPeople = !inTitle && !(mode == 'fly' && altitude > 140);
    people.update(dt, focus, showPeople ? quality.people : 0);
    traffic.update(dt);
    trees.update(camera.position, quality.treeRadius * (picture.economy ? 0.5 : 1));
    const grassAhead = inTitle || mode == 'tour' ? 0 : 0.62;
    grass.cp.value.copy(camera.position).addScaledVector(ahead, grass.R.value * grassAhead);
    grass.cn.value.copy(camera.position).addScaledVector(ahead, grass.Rn.value * grassAhead);
    grass.show(quality.grass[0] > 0 && altitude < 40);
    mirror.update(dt, time, quality.mirror && !picture.economy);
    alternateShadowsAndMirror();
    environment.apply(time, camera);
    picture.grade(environment.overcast);
    sound.update(dt, {
      time,
      listener: camera.position,
      airflow: player.airflow,
      raining: environment.raining(),
      night: U.night.value,
    });
  }

  /** At the higher levels, shadows and mirror are renewed in turn, each in every second frame. */
  let shadowTurn = false;
  function alternateShadowsAndMirror() {
    const { shadowMap } = renderer;
    shadowTurn = !shadowTurn;
    const alternate = picture.level > 1 && !manualLoop;
    shadowMap.autoUpdate = !alternate;
    water.skip = alternate && shadowTurn;
    if (alternate) shadowMap.needsUpdate = shadowTurn || !sky.sun.shadow.map;
  }

  function updateInterface(dt) {
    const canAct = state.onFoot && !map.isOpen && !teleporting && !state.shooting;
    const inTitle = state.mode == 'title';
    if (!inTitle) {
      if (quests.run) quests.runYaw = state.yaw;
      quests.update(dt, state.time, canAct, state.mode);
    }
    guidance.update(dt);
    map.update(dt, state.time, me.x, me.z, canAct && !quests.prompt);
    if (!inTitle) hud.update(dt);
  }

  // ---- game loop
  let lastFrame = performance.now();
  let frameTimes = [];
  function restartClock() {
    lastFrame = performance.now();
    frameTimes = [];
  }

  function frame(now) {
    requestAnimationFrame(frame);
    // the first frame after restartClock can carry an older time; time must not run backwards
    const elapsed = Math.max(0, now - lastFrame) / 1000;
    lastFrame = now;
    if (document.hidden || map.isOpen) return;
    tick(Math.min(elapsed, LONGEST_STEP));
    picture.render();
    if (elapsed < 0.5) measure(elapsed);
  }

  function measure(elapsed) {
    frameTimes.push(elapsed);
    if (frameTimes.length < FRAMES_PER_MEASUREMENT) return;
    const typical = frameTimes.sort((a, b) => a - b)[24];
    const fps = 1 / typical;
    frameTimes = [];
    if (state.mode != 'title') picture.govern(fps);
    $('fps').textContent = tr('{} fps, {}% resolution', Math.round(fps), Math.round(picture.scale * 100));
  }

  // for the tests and the browser console
  window.__game = {
    LM: LANDMARKS,
    renderer,
    scene,
    camera,
    water,
    picture,
    me,
    state,
    player,
    map,
    nav,
    guidance,
    quests,
    photo,
    environment,
    tick,
    start: title.start,
    setLanguage,
  };

  // ---- first picture
  tick(0.016);
  await step('Preparing graphics…', prepareGraphics);
  if (!manualLoop) {
    picture.composer.render();
    restartClock();
    requestAnimationFrame(frame);
  }

  /** Compiles all materials now, also the ones that are hidden at first. */
  async function prepareGraphics() {
    const hidden = [particles.mesh, ...grass.meshes].filter((mesh) => !mesh.visible);
    for (const mesh of hidden) mesh.visible = true;
    renderer.setRenderTarget(picture.composer.renderTarget1);
    const compiled = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    await compiled;
    for (const mesh of hidden) mesh.visible = false;
  }

  // ---- heavier assets arrive after the campus is already playable
  async function loadDetails() {
    await world.loadPhotos();
    people.crowd(await loadStudents(scene, 69));
    if (state.mode == 'title') await title.loadChosen();
    await quests.npc();
  }
  if (!saved.on) title.loadBoth().catch(() => {}); // tried again when the player asks for it
  loadDetails()
    .catch((error) => console.warn(error))
    .then(() => {
      if (!manualLoop) {
        ground.warm(renderer, scene, camera, picture.composer.renderTarget1);
        setTimeout(nav.prepare, 400);
      }
      document.body.dataset.rich = '1';
    });

  title.setReady();
  $('chg').hidden = $('tl').hidden = !saved.on;
  document.body.dataset.ready = '1';
}

main().catch((error) => {
  console.error(error);
  $('go').textContent = tr('This device could not start WebGL 2');
  $('go').disabled = true;
});
