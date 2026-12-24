// The settings panel.
import { $, makeOptions, onPick, setPressed } from './dom.js';
import { save, saved } from './storage.js';

const SEASONS = [
  ['spring', 'Spring'],
  ['summer', 'Summer'],
  ['autumn', 'Autumn'],
  ['winter', 'Winter'],
];
const WEATHER = [
  ['clear', 'Clear'],
  ['cloud', 'Cloudy'],
  ['rain', 'Rain / snow'],
];
const LEVELS = [
  [0, 'Low'],
  [1, 'Med'],
  [2, 'High'],
  [3, 'Ultra'],
];
const CHARACTERS = [
  ['male', 'Male student'],
  ['female', 'Female student'],
];

/** The buttons must exist before the modules below mark the current choice. */
export function makeSettingButtons() {
  makeOptions('se', SEASONS);
  makeOptions('we', WEATHER);
  makeOptions('qu', LEVELS);
  makeOptions('wh', CHARACTERS);
}

export function makeSettings({ environment, picture, input, title, onRestartQuests }) {
  function show(on) {
    $('set').hidden = !on;
    $('st').setAttribute('aria-pressed', on);
    document.body.classList.toggle('set', on);
  }
  const toggle = () => show($('set').hidden);
  $('st').onclick = toggle;

  function remember(key, value) {
    saved[key] = value;
    save();
  }
  onPick('se', (season) => {
    environment.setSeason(season);
    remember('pickS', season);
  });
  onPick('we', environment.setWeather);
  onPick('qu', (level) => {
    remember('q', +level);
    picture.chooseLevel(+level);
  });
  onPick('wh', title.wear);
  setPressed('wh', title.chosen);

  $('tod').value = environment.hour;
  $('tod').oninput = (event) => {
    environment.setHour(+event.target.value);
    remember('hour', environment.hour);
  };

  $('sens').value = input.sensitivity;
  $('sens').oninput = (event) => (input.sensitivity = +event.target.value);

  const showInverted = () => $('inv').setAttribute('aria-pressed', input.inverted);
  $('inv').onclick = () => {
    input.toggleInverted();
    showInverted();
  };
  showInverted();

  $('rq').onclick = () => {
    onRestartQuests();
    show(false);
  };

  return { toggle, close: () => show(false) };
}
