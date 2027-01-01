import { room } from './room.js';
import { strings } from './dash.js';

import { voices, hands } from './music.js';
export function flute(ctx, random, line, level, patterns, alt, play, plain, shiftKey) {
  line = line.map((n) => (n > 47 ? (plain ? 0 : n - 48) : n));
  const sin = Math.sin,
    min = Math.min;
  const samples = 62400;
  const buffer = ctx.createBuffer(1, samples, 12000),
    out = buffer.getChannelData(0);
  const note = strings(out, true);
  let position = 0,
    end = 0,
    wave,
    arch,
    fall,
    bend;
  let time = random() * 4e4,
    phase = 0,
    speed = 0,
    pressure = 0,
    air = 0,
    drift = 0;
  for (let j = 4; j < line.length; j += 2) {
    const pitch = line[j],
      previous = j > 4 && line[j - 2],
      next = line[j + 2],
      // Delay lead downbeats by 20 ms, keep the swung offbeats near the
      // shared grid, and take back any timing drift on the following note.
      rubato = ((end += line[j + 1] * 600) % 7200 ? 0 : 240) + ((90 * sin(time * 0.0002)) | 0),
      length = end + rubato - position,
      target = 0.23038 * 2 ** ((pitch + shiftKey - 21) / 12),
      touch = random(),
      attack = (1 + touch) * (previous ? 240 : 600),
      peak = level * (0.052 - 0.0022 * Math.abs(pitch - 18)),
      lift = previous ? 0.68 : 0;
    audit: if (pitch)
      ctx.tone?.(
        position,
        pitch + shiftKey + (play ? 36 : 48),
        length,
        play ? 'guitar' : 'flute',
        end - line[j + 1] * 600,
      );
    if (play) {
      if (pitch)
        note(
          position,
          36 + pitch + shiftKey,
          length + 3600,
          (length < 3600 ? 0.018 : 0.028) * level + 0.004 * touch,
        );
      position += length;
      continue;
    }
    for (let k = 0; k < length; k++, position++, time++) {
      // Control curves run at 500 Hz. Smooth pressure and bore speed at audio rate.
      if (!(k % 24)) {
        const q = k / length;
        // Slurs keep the air moving. Only a fresh breath gets the full
        // scoop and noise transient. Let vibrato grow into longer notes.
        fall = (1 - q) ** 5 * (previous ? 0.32 : 1);
        wave = sin(0.0027 * time) * min(1, k / 5000) * touch * touch;
        arch = 0.84 + 0.12 * sin(time * 0.0002) + 0.16 * touch;
        bend = 0.006 * wave - 0.012 * (fall + (next ? 0 : q ** 5));
      }
      const power = pitch
        ? peak *
          arch *
          min(1, k / attack + lift, next ? (length - k) / 940 + 0.63 : (1 - k / length) * 2.85) *
          (1 + 0.06 * wave)
        : 0;
      pressure += 0.004 * (power - pressure);
      air += 0.42 * (random() - 0.5 - air);
      drift += 0.008 * (air - drift);
      if (pitch) speed += (target - speed) * (previous ? 0.012 : 0.12);
      audit: if (!(k % 120))
        ctx.breath?.(
          position,
          pressure,
          wave,
          pitch && speed ? 1200 * Math.log2((speed * (1 + bend + 0.06 * drift)) / target) : 0,
          air,
        );
      phase += speed * (1 + bend + 0.06 * drift) + 0.01 * air;
      // A little turbulence modulates pitch and each partial differently.
      // The upper partials thin as the player moves into the higher register.
      // Breath noise follows the envelope too. Starting a fresh noise
      // impulse at a silent bar line produces a small click during solos.
      const brightness = pressure * 10 + drift * 5 + 0.16 * wave;
      out[position] =
        pressure *
        (sin(phase) +
          brightness *
            ((1 - 2.4 * speed) * sin(2 * phase + 44 * speed - 5) +
              0.3 * brightness * sin(3 * phase + 56 * speed)) +
          (0.24 + fall) * air);
    }
  }

  audit: ctx.lead?.(out);
  for (let bar = 0; bar < 2; bar++) {
    const grip = voices[line[bar + alt]],
      strokes = hands[patterns[bar]];
    if (!strokes) continue;
    for (let j = 0; j < strokes.length; j += 2) {
      const p = strokes[j + 1],
        tick = strokes[j],
        start = (48 * bar + tick) * 600 + p * 140 + ((120 * sin(time + j + bar)) | 0) + 120;
      audit: ctx.tone?.(
        start,
        grip[p] + 33 + shiftKey,
        min(p % 4 ? 9600 : 14400, samples - start),
        'backing',
        (bar * 48 + tick) * 600,
      );
      note(start, grip[p] + 33 + shiftKey, min(p % 4 ? 9600 : 14400, samples - start), p % 4 ? 0.014 : 0.02);
    }
  }
  // The delayed room response spills into the next cue on the same bus.
  room(out, 0.2, 0.2, 0.2, 640, 1517, 1920);
  for (let j = 0; j < 4400; j++) out[samples - 1 - j] *= j / 4400;
  return buffer;
}
