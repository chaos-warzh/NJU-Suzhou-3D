// Photo mode: poses, zoom, taking and saving a picture.
import { $, makeOptions, onPick, setPressed } from './dom.js';
import { tr } from './i18n.js';

const POSES = [
  ['', 'Stand'],
  ['wave', 'Wave'],
  ['cheer', 'Cheer'],
  ['hips', 'Hands on hips'],
  ['think', 'Think'],
];

const browserDownload = {
  async save({ filename, data }) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(data);
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 9000);
  },
};

export function makePhotoMode({ state, input, player, picture, sound, trail, quests, settings, canvas }) {
  const { me } = player;
  let photo = null;
  let photoURL = null;

  // inside a Claude artifact the page may not start downloads itself
  let downloads = null;
  if (self.claude?.use)
    self.claude
      .use('downloads')
      .then((service) => (downloads = service))
      .catch(() => {});
  else downloads = browserDownload;

  function setPose(name) {
    me.pose = name;
    setPressed('po', name);
  }

  function show(on) {
    state.shooting = on;
    state.zoom = 1;
    $('zm2').value = 1;
    input.release();
    document.body.classList.toggle('photo', on);
    $('ph').hidden = !on;
  }

  function open() {
    if (state.mode == 'title' || quests.talking || state.shooting) return;
    if (state.mode == 'tour') player.setMode('walk');
    show(true);
    settings.close();
    trail.trail(null);
    trail.vis(false);
    $('po').hidden = $('fc').hidden = state.mode != 'walk';
    $('shut').focus({ preventScroll: true });
  }

  function close() {
    if (!state.shooting) return;
    show(false);
    setPose('');
    $('shot').hidden = true;
    trail.vis(true);
    canvas.focus();
  }

  function flash() {
    $('fl').classList.remove('go');
    void $('fl').offsetWidth; // restarts the animation
    $('fl').classList.add('go');
    sound.step(true);
  }

  function take() {
    let shot;
    try {
      shot = picture.takePhoto();
    } catch {
      return; // not enough graphics memory for the larger picture
    }
    flash();
    shot.toBlob(showResult, 'image/jpeg', 0.93);
  }

  function showResult(blob) {
    if (!blob || !state.shooting) return;
    photo = blob;
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = URL.createObjectURL(blob);
    $('si').src = photoURL;
    $('shot').hidden = false;
    $('sv').hidden = !downloads;
    $('sm').textContent = tr(downloads ? 'Photo taken.' : 'Right-click or long-press the photo to save it.');
  }

  async function saveToDisk() {
    try {
      await downloads.save({ filename: `campus-${Date.now()}.jpg`, data: photo });
      $('sm').textContent = tr('Photo saved.');
    } catch {
      $('sm').textContent = tr('Not saved. Right-click or long-press the photo to save it.');
    }
  }

  makeOptions('po', POSES);
  onPick('po', setPose);
  setPressed('po', '');
  $('pho').onclick = open;
  $('px').onclick = close;
  $('shut').onclick = take;
  $('sx').onclick = () => ($('shot').hidden = true);
  $('sv').onclick = saveToDisk;
  $('zm2').oninput = (event) => (state.zoom = +event.target.value);
  $('fc').onclick = () => {
    me.h = state.yaw;
    state.lastTurn = state.time;
  };

  return { open, close, take };
}
