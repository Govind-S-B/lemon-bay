import { chords } from './music.js';
import { whistle } from './whistle.js';

// Citrus Dash, half-time bass. One 24-second loop, three turns through D G Bm A.
export function dash(ctx) {
  const S = Math.sin,
    N = 288000,
    rushBuffer = ctx.createBuffer(1, N, 12000),
    y = rushBuffer.getChannelData(0);
  const note = strings(y);
  for (let beat = 0; beat < 48; beat++) {
    const t = beat * 6000,
      bar = beat >> 2,
      up = beat % 2;
    if (!up)
      note(t + 108, [38, 45, 43, 38, 35, 35, 33, 40][(beat / 2) % 8], 11040, beat % 4 ? 0.031 : 0.037, 4);
    // Frame drum, brushed offbeat and alternate finger taps.
    note(t, 40, 3300, up ? 0.013 : 0.021, 12, 0.37);
    note(t + 3300, 78, 800, 0.003, 52);
    if (up) note(t + 2000, 54, 2000, 0.01, 27, 0.33);
    // Shorten the offbeat strum, letting the middle section ring longer.
    const chord = chords[beat];
    for (let k = 0; k < chord.length; k++) {
      const p = chord[k],
        start = t + 3465 + 180 * k;
      const length = (up ? 2200 : k ? 4000 : 5600) + (bar == 5 || bar == 6 ? 960 : 0);
      for (const j of [-1, 1])
        note(
          start + 21 * j,
          p + 0.032 * j,
          length,
          (up ? 0.011 : 0.014) * (1 - 0.11 * k) * (j < 0 ? 1.2 : 0.8),
          5,
        );
    }
  }
  let phase = 0,
    f = 0,
    v = 0,
    p;
  for (let i = 0; i < N; i++) {
    const a = (i / 600) | 0;
    if (i % 600 == 0) p = 0.23038 * 2 ** (whistle[a] / 12 + 1);
    f += (p - f) * (v < 0.002 ? 0.09 : 0.023);
    v += (whistle[a + 480] * 0.004 - v) * 0.006;
    phase += f * (1 + 0.005 * S(i * 0.003));
    const s = v * (S(phase) + 0.056 * S(phase * 2));
    y[i] += s;
    y[(i + 1613) % N] += 0.22 * s;
  }
  return rushBuffer;
}

export function strings(y) {
  const S = Math.sin,
    E = Math.exp,
    N = y.length;
  // Pairs of strings and the drum share a damped fundamental and two
  // faster-decaying modes. The drum head has non-harmonic resonances.
  const memo = {};
  let seed = 37;
  return function note(t, p, length, gain, loss, drum = 0) {
    const speed = 0.23038 * 2 ** ((p - 69) / 12);
    // Cache repeated arcade articulations. The village player reuses one
    // workspace across pitches and gives every stroke a new finger transient.
    const solo = loss == 3,
      samples = (memo[solo ? 0 : p + loss * 100] ||= []);
    const period = 6.2832 / speed,
      n = period | 0,
      r = period - n;
    let noise = 0;
    for (let i = solo ? 0 : samples.length; i < (loss == 5 ? 6560 : length); i++) {
      const x = i * speed;
      if (!solo || i < n) noise += 0.24 * ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5 - noise);
      // On the village strings (loss 3), let the fingertip and
      // high-frequency components die away before the body of the note.
      // Linear interpolation retains the fractional part of a period.
      if (solo) {
        const pulse = (samples[i] =
          i < n
            ? S(x) + 0.6 * S(2 * x + noise) + 0.19 * S(5 * x) + 90 * gain * noise
            : samples[i - n] * (1 - r) + (samples[i - n - 1] || 0) * r);
        y[t + i] += (gain *= 0.99986) * Math.min(1, i / 32, (length - i) / 960) * pulse;
      } else {
        const d = E((-loss * i) / 12000);
        samples[i] =
          d *
          Math.min(1, i / (p < 50 ? 185 : 48)) *
          (p == 78
            ? 6 * noise
            : S(x) +
              d * (0.46 * S((2 - drum) * x) + 0.23 * S((3 - 2 * drum) * x) + noise * (drum ? 2.7 : 0.39)));
      }
    }
    if (!solo)
      for (let i = 0; i < length; i++) y[(t + i) % N] += gain * samples[i] * Math.min(1, (length - i) / 420);
  };
}
