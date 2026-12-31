// A single air column. All channels (pitch, breath, harmonic balance) move
// continuously even across ornaments. Each row ends in a written breath.
export function flute(ctx, line, level, random) {
  const S = Math.sin,
    min = Math.min;
  let n = 0;
  for (let j = 1; j < line.length; j += 2) n += line[j] * 600;
  const buffer = ctx.createBuffer(1, n, 12000),
    out = buffer.getChannelData(0);
  let phase = 0,
    speed = 0,
    air = 0,
    drift = 0,
    pos = 0,
    amp = 0,
    color = 0;
  const offset = random() * 6;
  for (let j = 0; j < line.length; j += 2) {
    const pitch = line[j],
      length = line[j + 1] * 600,
      prev = line[j - 2],
      next = line[j + 2];
    const target = 0.23038346 * 2 ** ((pitch - 9) / 12);
    const lean = random() - 0.5;
    const peak = level * (0.049 + 0.0035 * pitch + 0.008 * S(pos * 0.00044 + offset) + 0.022 * lean);
    const bright = level < 1 ? 0.2 : pitch > 10 ? 0.24 : pitch == 9 || length < 5400 ? 0.56 : 0.38;
    const attack = !prev ? 1200 : Math.abs(pitch - prev) > 3 ? 480 : 240;
    const release = !next ? min(length * 0.63, 4350) : Math.abs(pitch - next) > 3 ? 350 : 210;
    for (let k = 0; k < length; k++, pos++) {
      const q = k / length,
        end = length - k,
        spin = pos * 0.00296 + 0.91 * S(0.00069 * pos + offset) + offset;
      const wave = S(spin),
        swell = S(3.14 * q),
        up = (1 - q) * (1 - q);
      const breath = pitch
        ? peak *
          min(1, (k + (prev ? 155 : 0)) / attack, (end + (next ? 131 : 0)) / release) *
          (0.69 + 0.36 * swell + 0.072 * S(spin + 1) + 0.09 * S(0.00084 * pos + offset))
        : 0;
      amp += 0.008 * (breath - amp);
      color += 0.004 * (bright - color);
      air += 0.38 * (random() - 0.5 - air);
      drift += 0.009 * (air - drift);
      if (pitch) speed += (target - speed) * (!prev ? 0.08 : 0.008);
      phase +=
        speed *
          (1 +
            (pitch == 11 ? -0.007 : 0) +
            0.014 * lean +
            0.0074 * wave * min(1, k / 2360) +
            0.003 * S(pos * 0.0007) -
            (!prev ? 0.027 : 0.012) * up * up -
            (!next ? 0.017 : 0) * q * q * q * q * q) +
        0.014 * air;
      out[pos] =
        amp *
        ((1 + 1.9 * drift) * S(phase) +
          (0.21 + 7 * amp + 0.44 * air + drift * 5) *
            (color * S(2 * phase) + (0.28 + 0.085 * wave) * S(3 * phase + 1.3) + 0.1 * S(4 * phase + 2)) +
          0.18 * air);
    }
  }
  for (let j = 967; j < n; j++)
    out[j] += 0.16 * out[j - 967] + 0.12 * (out[j - 1473] || 0) - 0.14 * (out[j - 2147] || 0);
  for (let j = 0; j < 720; j++) out[n - 1 - j] *= j / 720;
  return buffer;
}
