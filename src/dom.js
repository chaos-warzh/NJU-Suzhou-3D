// Small helpers for the page.
import { tr } from './i18n.js';

export const $ = (id) => document.getElementById(id);

/** Marks the button with the given data-k as the chosen one in its group. */
export function setPressed(groupId, key) {
  for (const button of $(groupId).children) button.setAttribute('aria-pressed', button.dataset.k == key);
}

/** Fills a group with one button per [key, English label]. */
export function makeOptions(groupId, options) {
  $(groupId).innerHTML = options
    .map(([key, label]) => `<button data-k="${key}" data-i="${label}">${tr(label)}</button>`)
    .join('');
}

/** Calls back with the key of the clicked button. */
export function onPick(groupId, pick) {
  $(groupId).onclick = (event) => {
    const key = event.target.dataset.k;
    if (key !== undefined) pick(key);
  };
}
