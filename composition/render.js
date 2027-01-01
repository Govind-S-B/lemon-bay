import { flute } from '../src/audio/flute.js';
import { scoreGain } from '../src/audio/levels.js';
import { random } from './sessions.js';

export const rate = 12000,
  stride = 57600;
export const rms = (values) => Math.sqrt(values.reduce((sum, n) => sum + n * n, 0) / values.length);
export const db = (power) => 20 * Math.log10(Math.max(1e-8, power));

// Use the game instrument, with exactly the same timing, excitation, synthesis,
// room and overlap. A per-window noise seed isolates arrangement changes.
export function renderPhrase(args, seed, measure = false) {
  const notes = [],
    curves = [];
  let lead, mix;
  const ctx = {
    createBuffer(_, size) {
      mix = new Float32Array(size);
      return { getChannelData: () => mix };
    },
  };
  if (measure)
    Object.assign(ctx, {
      tone(at, midi, length, player, grid) {
        notes.push({ at: at / rate, midi, length: length / rate, player, offset: (at - grid) / 12 });
      },
      breath(at, pressure, wave, cents) {
        curves.push({ at: at / rate, pressure, wave, cents });
      },
      lead(data) {
        lead = data.slice();
      },
    });
  flute(ctx, random(seed), ...args);
  return { mix, notes, curves, lead };
}

export function renderTrack(passages, seed = 32805, { entrance = true } = {}) {
  const out = new Float32Array(passages.length * stride + 4800);
  let busiest = 0;
  for (const [i, { args }] of passages.entries()) {
    const start = performance.now();
    const { mix } = renderPhrase(args, seed + i);
    busiest = Math.max(busiest, performance.now() - start);
    for (let j = 0; j < mix.length; j++) out[i * stride + j] += mix[j] * scoreGain;
  }
  // The new-game entry curve is the only fade in uninterrupted playback.
  // Measure from the scheduled entrance. The .27 s before that is reserved
  // for the first interaction and does not belong to the notated duration.
  if (entrance) for (let i = 0; i < out.length; i++) out[i] *= 1 - Math.exp(-i / (0.35 * rate));
  return { out, busiest, level: db(rms(out.subarray(0, -4800))) };
}

// Hann-windowed narrowband spectrum in dBFS. The default 80 ms window
// resolves the fundamental and harmonics without averaging whole phrases.
export function spectrum(samples, at) {
  const from = Math.max(0, Math.min(samples.length - 960, Math.floor(at * rate) - 480));
  const values = [];
  for (let k = 0; k <= 320; k++) {
    const freq = (2 * Math.PI * k) / 960,
      coeff = 2 * Math.cos(freq);
    let a = 0,
      b = 0;
    for (let j = 0; j < 960; j++) {
      const v = samples[from + j] * (0.5 - 0.5 * Math.cos((2 * Math.PI * j) / 959)) + coeff * a - b;
      b = a;
      a = v;
    }
    values.push(db(Math.sqrt(Math.max(0, a * a + b * b - coeff * a * b)) / 240));
  }
  return values;
}
