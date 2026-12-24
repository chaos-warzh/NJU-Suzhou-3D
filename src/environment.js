// Season, weather and time of day, and everything in the world that follows them.
import { U, clamp, lerp } from './core.js';
import { S } from './sky.js';
import { SEASON } from './nature.js';
import { makeBirds } from './birds.js';
import { $, setPressed } from './dom.js';

const OVERCAST = { clear: 0, cloud: 0.6, rain: 0.95 };

/** Moves a value towards its goal, with separate limits for falling and rising. */
const approach = (uniform, goal, fall, rise) => (uniform.value += clamp(goal - uniform.value, -fall, rise));

export function makeEnvironment({ scene, sky, trees, grass, particles, water, lamps, ground }, initial) {
  const birds = makeBirds(scene);
  let { hour, season, weather } = initial;
  let overcast = OVERCAST[weather] ?? 0;

  const falling = () => weather == 'rain';
  const raining = () => falling() && season != 'winter';

  function showParticles() {
    const leaves = SEASON[season].drop;
    if (raining()) particles.set(1, 4600, '#c8d4e0');
    else if (falling()) particles.set(2, 5200, '#ffffff');
    else if (leaves) particles.set(0, 320, leaves);
    else particles.set(0, 0, '#fff');
  }

  function setSeason(name) {
    season = name;
    const look = SEASON[name];
    trees.season(look);
    U.grassA.value.set(look.ga);
    U.grassB.value.set(look.gb);
    grass.fl.value = name == 'spring' ? 1 : 0;
    setPressed('se', name);
    showParticles();
  }

  function setWeather(name) {
    weather = name;
    setPressed('we', name);
    showParticles();
  }

  function setHour(value) {
    hour = value;
    sky.set(hour, overcast);
    const minutes = Math.round(hour * 60) % 1440;
    const pad = (n) => String(n).padStart(2, '0');
    $('tt').textContent = `${pad((minutes / 60) | 0)}:${pad(minutes % 60)}`;
  }

  /** Clouds, puddles and snow come and go slowly. */
  function update(dt) {
    const goal = OVERCAST[weather] ?? 0;
    if (Math.abs(overcast - goal) > 0.004) {
      overcast += clamp(goal - overcast, -dt * 0.35, dt * 0.35);
      sky.set(hour, overcast);
    }
    approach(U.wet, raining() ? 1 : 0, dt * 0.12, dt * 0.3);
    approach(U.snow, SEASON[season].snow * (falling() ? 1 : 0.75), dt * 0.5, dt * 0.3);
  }

  /** Passes light and weather on to the ground, water, lamps and birds. */
  function apply(time, camera) {
    const night = U.night.value;
    ground.wet(U.wet.value > 0.01);
    particles.u.cp.value.copy(camera.position);
    particles.u.li.value = lerp(0.95, 0.16, night);
    lamps.update();
    const u = water.material.uniforms;
    u.time.value = time * 0.55;
    u.sunDirection.value.copy(U.sun.value);
    u.sunColor.value.copy(S.sun).multiplyScalar(clamp(S.pow / 4));
    u.sky.value.copy(S.hor).lerp(S.zen, 0.72).multiplyScalar(0.62);
    u.dim.value = lerp(1, 0.08, night);
    birds.update(time, night < 0.5 && !falling());
  }

  setSeason(season);
  setWeather(weather);
  U.snow.value = SEASON[season].snow * 0.75;
  setHour(hour);

  return {
    setSeason,
    setWeather,
    setHour,
    update,
    apply,
    raining,
    get hour() {
      return hour;
    },
    get overcast() {
      return overcast;
    },
  };
}
