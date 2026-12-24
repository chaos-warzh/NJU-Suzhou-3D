// Synthesised wind, water, rain, birds, steps and bell. Silent until switched on.
import { waterAt } from './core.js';

export function makeSound() {
  let audio = null;
  let on = false;
  let nextChirp = 0;

  function create() {
    const context = new (window.AudioContext || window.webkitAudioContext)();
    const noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const samples = noise.getChannelData(0);
    let level = 0;
    for (let i = 0; i < samples.length; i++) {
      level = level * 0.97 + (Math.random() * 2 - 1) * 0.03;
      samples[i] = level * 9;
    }
    const output = context.createGain();
    output.gain.value = 0.5;
    output.connect(context.destination);

    /** Endless filtered noise; returns its volume control. */
    const loop = (frequency, type) => {
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      const volume = context.createGain();
      volume.gain.value = 0;
      source.connect(filter).connect(volume).connect(output);
      source.start(0, Math.random() * 2);
      return volume.gain;
    };
    return {
      context,
      noise,
      output,
      wind: loop(420, 'lowpass'),
      rain: loop(2600, 'highpass'),
      water: loop(900, 'bandpass'),
    };
  }

  function chirp() {
    const { context, output } = audio;
    const oscillator = context.createOscillator();
    const volume = context.createGain();
    const start = context.currentTime;
    const pitch = 2400 + Math.random() * 2200;
    oscillator.frequency.setValueAtTime(pitch, start);
    const notes = (2 + Math.random() * 4) | 0;
    volume.gain.setValueAtTime(0, start);
    for (let i = 0; i < notes; i++) {
      const at = start + i * 0.12;
      volume.gain.linearRampToValueAtTime(0.035, at + 0.02);
      oscillator.frequency.linearRampToValueAtTime(pitch * (1.25 - Math.random() * 0.4), at + 0.06);
      volume.gain.linearRampToValueAtTime(0, at + 0.09);
    }
    oscillator.connect(volume).connect(output);
    oscillator.start(start);
    oscillator.stop(start + notes * 0.12 + 0.1);
  }

  function step(onHardGround) {
    if (!on) return;
    const { context, noise, output } = audio;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = onHardGround ? 1500 : 700;
    const volume = context.createGain();
    const start = context.currentTime;
    volume.gain.setValueAtTime(onHardGround ? 0.28 : 0.5, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.1);
    source.connect(filter).connect(volume).connect(output);
    source.start(start, Math.random() * 2, 0.12);
  }

  function bell() {
    if (!on) return;
    const { context, output } = audio;
    [660, 990, 1320].forEach((frequency, i) => {
      const oscillator = context.createOscillator();
      const volume = context.createGain();
      const start = context.currentTime + i * 0.1;
      oscillator.frequency.value = frequency;
      volume.gain.setValueAtTime(0.12, start);
      volume.gain.exponentialRampToValueAtTime(0.001, start + 1.2);
      oscillator.connect(volume).connect(output);
      oscillator.start(start);
      oscillator.stop(start + 1.3);
    });
  }

  function toggle() {
    audio ??= create();
    on = !on;
    if (on) audio.context.resume();
    else audio.context.suspend();
    return on;
  }

  /** Ambient sound around the listener. airflow: extra wind from moving. */
  function update(dt, { time, listener, airflow, raining, night }) {
    if (!on) return;
    audio.wind.value = 0.16 + Math.sin(time * 0.3) * 0.06 + airflow;
    audio.rain.value = raining ? 0.34 : 0;
    let water = 0;
    for (let i = 0; i < 8; i++)
      water = Math.max(
        water,
        waterAt(listener.x + Math.cos(i * 0.8) * 14, listener.z + Math.sin(i * 0.8) * 14),
      );
    audio.water.value = water * 0.12;
    nextChirp -= dt;
    if (nextChirp < 0) {
      nextChirp = 1 + Math.random() * 4;
      if (night < 0.4 && !raining) chirp();
    }
  }

  return { toggle, step, bell, update };
}
