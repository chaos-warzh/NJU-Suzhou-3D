// Labels on the landmarks, finding them, the information card and the texts around the minimap.
import * as THREE from 'three';
import { clamp, clsAt, heightAt } from './core.js';
import { $ } from './dom.js';
import { L, mainName, otherName, tr } from './i18n.js';
import { LANDMARKS, SUMMIT } from './landmarks.js';
import { makeMinimap } from './minimap.js';
import { save, saved } from './storage.js';

const CARD_SECONDS = 11;
const REFRESH_SECONDS = 0.06;
const HILL = { zh: '庄里山', en: 'Zhuangli Hill' };
const EAST = { zh: '东区', en: 'East zone' };
const WEST = { zh: '西区', en: 'West zone' };

const distanceTo = (place, { x, z }) => Math.hypot(place.x - x, place.z - z);

export function makeHud({ state, camera, player, sound }) {
  const found = new Set(saved.done || []);
  const drawMinimap = makeMinimap(state);
  const v = new THREE.Vector3();
  let summitFound = !!saved.sum;
  let cardTime = 0;
  let nextRefresh = 0;
  // set by connect(), because these modules need the HUD themselves
  let quests, guidance, map, zones;

  $('marks').innerHTML = LANDMARKS.map(
    () => '<div class="mk"><b></b><span class="s"></span><br><span class="d"></span></div>',
  ).join('');
  const labels = [...$('marks').children].map((element, i) => {
    element.classList.toggle('ok', found.has(i));
    return {
      element,
      name: element.querySelector('b'),
      second: element.querySelector('.s'),
      distance: element.querySelector('.d'),
    };
  });

  function showCard(place) {
    $('c1').textContent = mainName(place);
    $('c2').textContent = otherName(place);
    $('c3').textContent = L == 'zh' && !place.raw ? place.tz : place.t;
    $('card').classList.add('on');
    cardTime = CARD_SECONDS;
  }

  function hideCard() {
    $('card').classList.remove('on');
  }

  /** Index of the closest landmark that is still to be found, or -1. */
  function nearestMissing() {
    let nearest = -1;
    let shortest = Infinity;
    for (const l of LANDMARKS) {
      const distance = distanceTo(l, player.me);
      if (!found.has(l.i) && distance < shortest) {
        shortest = distance;
        nearest = l.i;
      }
    }
    return nearest;
  }

  /** Moves the target on to the next landmark that is still to be found. */
  function nextTarget() {
    let i = state.target;
    do i = (i + 1) % LANDMARKS.length;
    while (found.has(i) && found.size < LANDMARKS.length && i != state.target);
    state.target = i;
    return LANDMARKS[i];
  }

  // ---- labels in the world
  /** The strip at the upper left that the quest box and the card need. */
  function cornerBox() {
    if ($('card').classList.contains('on')) return { width: 450, height: 360 };
    return { width: 400, height: quests.active ? 165 : 130 };
  }

  function updateLabels(position) {
    const target = quests.active ? -1 : state.target;
    const goal = guidance.to();
    const range = state.mode == 'fly' ? 700 : 230;
    const fade = state.mode == 'fly' ? 700 : 260;
    const corner = cornerBox();
    const placed = [];
    // the target first, then the closest ones, so that these win when labels would overlap
    const order = [...LANDMARKS].sort(
      (a, b) =>
        (b.i == state.target) - (a.i == state.target) || distanceTo(a, position) - distanceTo(b, position),
    );
    for (const l of order) {
      const { element, distance: distanceText } = labels[l.i];
      const distance = distanceTo(l, position);
      const isTarget = l.i == target;
      v.set(l.x, l.h + 5, l.z).project(camera);
      const x = (v.x * 0.5 + 0.5) * innerWidth;
      const y = (-v.y * 0.5 + 0.5) * innerHeight;
      const onScreen = v.z < 1 && Math.abs(v.x) < 1 && v.y < 0.95 && v.y > -0.8;
      const inCorner = x < corner.width && y < corner.height;
      const overlaps =
        (goal && Math.abs(x - innerWidth / 2) < 270 && y < 150) ||
        placed.some(([a, b]) => Math.abs(a - x) < 150 && Math.abs(b - y) < 58);
      const visible =
        onScreen &&
        !inCorner &&
        (isTarget || (!overlaps && distance < range)) &&
        state.mode != 'tour' &&
        goal != l;
      element.style.display = visible ? '' : 'none';
      if (!visible) continue;
      placed.push([x, y]);
      element.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
      element.style.opacity = isTarget ? 1 : clamp(1.25 - distance / fade, 0.35, 1);
      element.classList.toggle('near', isTarget);
      distanceText.textContent = isTarget ? tr('{} m', Math.round(distance)) : '';
    }
  }

  // ---- finding places
  function findLandmarks(position) {
    for (const l of LANDMARKS) {
      if (found.has(l.i) || distanceTo(l, position) >= l.r) continue;
      if (!state.onFoot && !(state.mode == 'fly' && position.y < l.h + 25)) continue;
      found.add(l.i);
      saved.done = [...found];
      save();
      labels[l.i].element.classList.add('ok');
      showCard(l);
      sound.bell();
      // a guided walk to another landmark goes on
      const goal = guidance.to();
      const next = nearestMissing();
      if (next >= 0 && (goal?.i === undefined || goal.i == l.i)) state.target = next;
    }
    if (!summitFound && state.mode != 'fly' && distanceTo(SUMMIT, position) < 14) {
      summitFound = true;
      saved.sum = 1;
      save();
      showCard(SUMMIT);
      sound.bell();
    }
  }

  // ---- texts
  function showProgress(position) {
    const target = LANDMARKS[state.target];
    const away = (place) => Math.round(distanceTo(place, position));
    $('op').style.width = (found.size / LANDMARKS.length) * 100 + '%';
    if (found.size < LANDMARKS.length) {
      $('on').textContent = tr('Find: {}', mainName(target));
      $('od').textContent =
        tr('{} of {} landmarks found', found.size, LANDMARKS.length) +
        (guidance.to() ? '' : ' · ' + tr('{} m away', away(target)));
    } else if (summitFound) {
      $('on').textContent = tr('Campus complete');
      $('od').textContent = tr('All landmarks and the summit');
    } else {
      $('on').textContent = tr('Climb Zhuangli Hill');
      $('od').textContent = tr('Summit {} m away', away(SUMMIT));
    }
  }

  function zoneAt({ x, z }) {
    let zone = x > 150 || (z < -250 && x > -70) ? EAST : WEST;
    let shortest = 95;
    for (const place of zones) {
      const distance = distanceTo(place, { x, z });
      if (distance < shortest) {
        shortest = distance;
        zone = place;
      }
    }
    return zone;
  }

  function showZone(position) {
    const height = heightAt(position.x, position.z);
    const onHill = clsAt(position.x, position.z) == 5 || height > 8;
    const zone = onHill ? HILL : zoneAt(position);
    const comma = L == 'zh' ? '，' : ', ';
    $('zz').textContent = mainName(zone);
    $('ze').textContent = otherName(zone) + (onHill ? comma + tr('{} m up', Math.round(height)) : '');
  }

  function update(dt) {
    const { x, z } = state.mode == 'tour' ? LANDMARKS[state.target] : player.position;
    const position = { x, z, y: player.drone.position.y };
    updateLabels(position);
    findLandmarks(position);
    if (cardTime > 0 && (cardTime -= dt) <= 0) hideCard();
    nextRefresh -= dt;
    if (nextRefresh > 0) return;
    nextRefresh = REFRESH_SECONDS;
    drawMinimap(player.position, {
      target: quests.active ? null : state.target,
      found,
      route: guidance.route(),
      teleportPoints: map.WP,
    });
    showProgress(position);
    showZone(position);
  }

  return {
    found,
    showCard,
    nearestMissing,
    nextTarget,
    update,
    connect(modules) {
      ({ quests, guidance, map } = modules);
      const ownPlaces = map.WP.map((point) => point.l).filter(
        (place) => place.i === undefined && place.en != 'Zhuangli Hill Summit',
      );
      zones = [...LANDMARKS, ...ownPlaces];
    },
    /** Shows the new language or place at once. */
    refresh() {
      nextRefresh = 0;
    },
    translate() {
      LANDMARKS.forEach((l, i) => {
        labels[i].name.textContent = mainName(l);
        labels[i].second.textContent = otherName(l);
      });
      hideCard();
      nextRefresh = 0;
    },
  };
}
