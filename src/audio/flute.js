// One player per uninterrupted walk. The caller reuses the seven performance
// values across buffer boundaries, including those in the middle of a slur.
// 12 kHz mono, 600 samples per tick, 120 samples of direct overlap and
// 4,800 samples of room decay. The last note is released by a written rest.
export function flute(ctx, line, level, random, player = []) {
  const sin = Math.sin,
    min = Math.min;
  let samples = 4800;
  for (let j = 1; j < line.length; j += 2) samples += line[j] * 600;
  const buffer = ctx.createBuffer(1, samples, 12000),
    out = buffer.getChannelData(0);
  let position = 0,
    shift = 0,
    wave,
    arch,
    fall,
    bend;
  let [time = random() * 4e4, phase = 0, speed = 0, pressure = 0, air = 0, drift = 0, held] = player;
  for (let j = 0; j < line.length; j += 2) {
    // Displace internal note boundaries by up to 30 ms. Give the time
    // back on the last event so each cue still lands exactly on its clock.
    const pitch = line[j],
      last = j + 2 == line.length,
      rubato = last ? 0 : (360 * sin(time * 0.0002)) | 0,
      length = line[j + 1] * 600 + rubato - shift,
      previous = line[j - 2] ?? held,
      next = line[j + 2] ?? 1,
      target = 0.23038 * 2 ** ((pitch - 9) / 12),
      touch = random(),
      attack = previous ? 260 + touch * 440 : 630 + 1350 * touch,
      peak = level * (0.04 + 0.002 * pitch) * (pitch > 9 ? 1 - 0.045 * (pitch - 9) : 1) * (next ? 1 : 0.86),
      lift = previous ? (Math.abs(pitch - previous) > 3 ? 0.52 : 0.84) : 0;
    shift = rubato;
    for (let k = 0; k < length + (last ? 120 : 0); k++, position++, time++) {
      // Control curves run at 500 Hz. Smooth pressure and bore speed at audio rate.
      if (!(k % 24)) {
        const q = k / length;
        fall = (1 - q) ** 5;
        wave = sin(0.0028 * time + 1.7 * sin(0.00066 * time)) * min(1, k / 6600) * (0.08 + touch * touch);
        arch = 0.87 + 0.1 * sin(time * 0.00014) + 0.11 * sin(time * 0.00023 + 1);
        bend = 0.006 * (wave + touch - 0.5) - 0.02 * fall * (previous ? 0.3 : 1) - 0.015 * (next ? 0 : q ** 5);
      }
      const power = pitch
        ? peak *
          arch *
          min(1, k / attack + lift, next ? (length - k) / 480 + 0.73 : (1 - k / length) * 2.2) *
          (1 - 0.09 * fall + 0.08 * wave)
        : 0;
      pressure += 0.007 * (power - pressure);
      air += 0.42 * (random() - 0.5 - air);
      drift += 0.008 * (air - drift);
      if (pitch) speed += (target - speed) * (previous ? 0.0045 : 0.12);
      phase += speed * (1 + bend + 0.06 * drift) + 0.009 * air;
      // A little turbulence modulates pitch and each partial differently.
      // The upper partials thin as the player moves into the higher register.
      const brightness = 0.15 + pressure * 15 + drift * 7 + 0.32 * wave;
      out[position] =
        pressure *
        min(1, position / 120, (samples - 4680 - position) / 120) *
        ((1 + 1.3 * drift) * sin(phase) +
          brightness *
            ((1.05 - 2.55 * speed) * sin(2 * phase + 44 * speed - 5) +
              (0.24 + drift * 2) * brightness * sin(3 * phase + 56 * speed) +
              (0.28 - 0.86 * speed) * sin(4 * phase) +
              0.04 * sin(5 * phase + 2)) +
          (0.2 + (previous ? 0.18 : 1.5) * fall + 0.12 * (next ? 0 : k / length)) * air);
      // A trace of intake on a longer breath, never between slurred notes.
      if (!pitch && length > 2550)
        out[position] += 0.004 * touch * touch * air * sin(3.14 * min(1, k / length)) ** 2;
      // Snapshot before the overlap. The next buffer continues at this phase.
      if (position == samples - 4801) player.splice(0, 7, time + 1, phase, speed, pressure, air, drift, pitch);
    }
  }
  // The delayed room response spills into the next cue on the same bus.
  for (let j = 669; j < samples; j++)
    out[j] += 0.21 * out[j - 669] - 0.23 * (out[j - 1546] || 0) + 0.23 * (out[j - 1912] || 0);
  for (let j = 0; j < 4400; j++) out[samples - 1 - j] *= j / 4400;
  return buffer;
}
