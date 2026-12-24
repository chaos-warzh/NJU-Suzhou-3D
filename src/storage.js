// The saved game: one plain object in the browser's local storage.
const KEY = 'njusz';

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export const saved = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // private window or blocked storage: the game works, it just forgets
  }
}
