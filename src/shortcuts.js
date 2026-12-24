// What each key does. Movement keys are kept by input.js.
import { $ } from './dom.js';
import { isMovementKey } from './input.js';

export function listenToKeys({ state, input, player, photo, quests, map, settings, nextLandmark }) {
  const commands = {
    KeyE: () => player.toggleMode('bike'),
    KeyF: () => player.toggleMode('fly'),
    KeyT: () => player.toggleMode('tour'),
    KeyN: nextLandmark,
    KeyO: () => settings.toggle(),
    KeyP: () => photo.open(),
  };

  // Browser shortcuts are not game keys. Ctrl is also "down" for the drone, so there it may be held with the
  // movement keys.
  const isBrowserShortcut = (event) =>
    event.metaKey || event.altKey || (event.ctrlKey && !(state.mode == 'fly' && isMovementKey(event.code)));

  /** Photo mode takes every key, except the ones that move the drone. */
  function photoKey(event) {
    if (event.code == 'Escape' || event.code == 'KeyP') {
      event.preventDefault();
      photo.close();
    } else if (event.code == 'Enter' && event.target.tagName != 'BUTTON') photo.take();
    else return !(state.mode == 'fly' && isMovementKey(event.code));
    return true;
  }

  function talkKey(event) {
    if (event.repeat || !['KeyG', 'Space', 'Enter'].includes(event.code)) return;
    event.preventDefault();
    quests.act();
  }

  function mapKey(event) {
    if (event.repeat || !['KeyM', 'Escape'].includes(event.code)) return;
    event.preventDefault();
    map.toggle();
  }

  function gameKey(event) {
    const { code } = event;
    if (code == 'KeyG' && !event.repeat) {
      if (quests.prompt) quests.act();
      else map.act();
    } else if (code == 'KeyJ' && !event.repeat && !$('qst').hidden) $('qst').click();
    else if (isMovementKey(code)) {
      if (code == 'Space' && event.target.tagName == 'BUTTON') return;
      input.press(code);
      event.preventDefault();
    } else if (!event.repeat) commands[code]?.();
  }

  addEventListener('keydown', (event) => {
    // macOS sends no keyup for a key released while Cmd is held, so pressing Cmd lets go of every key
    if (event.key == 'Meta') input.releaseKeys();
    if (isBrowserShortcut(event)) return;
    if (event.target.tagName == 'INPUT' && event.code.startsWith('Arrow')) return;
    if (state.mode == 'title') {
      if (event.code == 'Enter' && !$('go').disabled && event.target == document.body) $('go').click();
      return;
    }
    if (state.shooting && photoKey(event)) return;
    if (quests.talking) talkKey(event);
    else if (event.code == 'KeyM' || map.isOpen) mapKey(event);
    else gameKey(event);
  });
}
