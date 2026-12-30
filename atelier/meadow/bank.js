import { TAU, blend, rgb, tint, random } from '../../scenery/core.js';
import { graniteTone } from '../../scenery/stone.js';

export function bank(land, rock) {
  const banks = [];
  function free(x, z, radius) {
    return banks.every(([u, v, r]) => (x - u) ** 2 + (z - v) ** 2 >= (radius + r) ** 2);
  }

  // A shelf of overlapping, worn blocks. Let a scatter of smaller chips
  // continue out past the waterline, where the deep ones disappear.
  const cut = random(27117);
  function shelf(t, w, step) {
    const origin = land.rim(t);
    function place(x, z, size, height) {
      const h = size * height;
      const y = land.ground(x, z) - 0.22 * h;
      if (y + h < land.level - 0.32) return;
      const color = tint(graniteTone(cut(0.25, 0.92)), cut(0.91, 1.08));
      rock.put(cut, x, y, z, size, h, size * cut(0.69, 0.94), cut(0, TAU), color);
      land.shade(x, z, size * 1.56, 0.61);
      if (size > 0.18) banks.push([x, z, size * 0.89]);
    }
    for (const [along, across, radius, height] of [
      [0, 0.41, 1, 1.29],
      [-1.1, 0.04, 0.64, 0.79],
      [0.85, -0.38, 0.54, 1.05],
      [1.35, 0.21, 0.58, 0.91],
      [-1.5, 0.74, 0.4, 0.78],
      [0.13, -0.71, 0.38, 1.15],
    ]) {
      place(...land.rim(t + along * w * step, across * w), radius * w, height);
    }
    for (let i = 0; i < 38; i++) {
      const a = cut(0, TAU),
        d = w * cut(0.86, 2.735);
      const x = origin[0] + d * Math.cos(a),
        z = origin[1] + d * Math.sin(a);
      if (free(x, z, 0)) place(x, z, w * cut(0.047, 0.214), cut(0.54, 1.29));
    }
  }
  if (land.first) shelf(0.17, 0.88, -0.0095);
  shelf(0.406, 0.64, 0.0135);
  shelf(0.855, 0.77, -0.015);

  // Low, water-worn stones gather in the lee of the headlands. Set the
  // flatter ones just below the water so the lake tints their upper faces.
  const drift = random(32974);
  for (const [t, across, width, height, count] of [
    [0.076, -0.18, 0.28, 0.22, 12],
    [0.177, -0.66, 0.36, 0.29, 10],
    [0.222, 0.07, 0.16, 0.14, 7],
    [0.308, -0.24, 0.43, 0.29, 12],
    [0.344, 0.03, 0.22, 0.21, 8],
    [0.419, -0.47, 0.49, 0.38, 14],
    [0.462, -0.16, 0.33, 0.21, 11],
    [0.487, -0.33, 0.434, 0.3, 14],
    [0.502, 0.14, 0.243, 0.17, 7],
    [0.561, -0.08, 0.185, 0.16, 8],
    [0.58, -0.09, 0.58, 0.61, 21],
    [0.586, -0.69, 0.47, 0.396, 11],
    [0.605, -0.47, 0.27, 0.242, 8],
    [0.694, -0.077, 0.21, 0.214, 9],
    [0.764, -0.03, 0.183, 0.13, 6],
    [0.841, -0.62, 0.31, 0.32, 14],
    [0.919, -0.39, 0.26, 0.21, 7],
  ]) {
    for (let i = 0; i <= count; i++) {
      const f = i === 0 ? 1 : drift(0.09, 0.68) * (i < count * 0.31 ? 1 : 0.48);
      const w = width * f,
        d = w * drift(0.55, 0.92),
        h = height * f * drift(0.78, 1.18);
      const along = i ? drift(-1, 1) * (0.011 + width * 0.026) * (1.04 - f) : 0;
      const offset = i ? across * 0.5 + drift(-0.64, 0.43) * (0.73 + width) : across;
      const [x, z] = land.rim(t + along, offset);
      if (!free(x, z, w * 0.59)) continue;
      const y = land.ground(x, z) - h * 0.21;
      if (y + h < land.level - 0.34) continue;
      const c = blend(rgb(0x686979), rgb(0xddc39e), drift(0.08, 0.91));
      rock.put(drift, x, y, z, w, h, d, drift(0, TAU), tint(c, offset < 0 ? 0.86 : 0.97));
      land.shade(x, z, w * 1.52, 0.47);
      banks.push([x, z, w * 0.68]);
    }
  }
}
