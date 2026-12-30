import {
  Shape,
  Scatter,
  random,
  rgb,
  blend,
  tint,
  TAU,
  noise,
  smooth,
  visibleInstances,
} from '../../scenery/core.js';
import { tuft, fern, plantGeometry, drawPlantDetail } from '../../scenery/plants.js';

// The shelter under a tree supports wider leaves and shorter grass. Repeat
// that progression in miniature where the grass meets the stones.
export function fringe(model, pal, land, stems, sod) {
  const r = random(1813);
  const clumps = new Scatter(model, pal.plants, 'Forest edge • small ferns and broad leaves');
  const forms = Array.from({ length: 7 }, (_, i) => {
    const s = new Shape();
    s.far = [];
    if (i < 3) fern(s, r, 0, 0, 0, 1);
    else tuft(s, r, 0, 0, 0, 1, blend(rgb(0x52932d), rgb(0xb4c837), r(0.21, 0.83)));
    return plantGeometry(s);
  });
  function leaf(x, z, h, frond = false) {
    if (land.shore(x, z) < 0.02 || land.path(x, z) < 1.47 || Math.max(Math.abs(x), Math.abs(z)) < 24.84)
      return;
    const g = forms[Math.floor(frond ? r(0, 3) : r(3, 7))];
    clumps.put(
      g,
      x,
      land.ground(x, z) - 0.037,
      z,
      h,
      h * r(0.84, 1.15),
      h,
      r(0, TAU),
      tint([1, 1, 1], r(0.878, 1.113)),
    );
    land.shade(x, z, 0.89 * h, 0.35);
    land.exclude(x, z, h * 0.4);
  }
  function patch(x, z, w) {
    const a = r(0.03, TAU);
    for (let j = 0; j < 4; j++) {
      const t = a + j * 1.68,
        f = j === 0 ? 0 : r(0.44, 0.91) * w;
      leaf(x + f * Math.cos(t), z + f * Math.sin(t), w * (j ? r(0.26, 0.61) : 1), j === 0 && r() < 0.54);
    }
  }
  for (const { x, z, w } of stems) {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge > 64 || ((land.woods ? edge > 45 : x < -44) && r() < 0.82)) continue;
    const start = r(0.24, 1.61);
    for (let i = 0; i < 3; i++) {
      const a = start + i * 2.12,
        d = w * r(0.66, 1.42);
      patch(x + d * Math.cos(a), z + d * Math.sin(a), w * r(0.32, 0.68));
    }
  }
  // The grass overhangs calm banks except for a few worn pebbly gaps.
  const cut = rgb(0x669535),
    sun = rgb(0xb9cd45);
  for (let i = 0; land.rim && i < 920; i++) {
    const t = i / 920;
    const spread = noise(t * 55, 7);
    const base = 0.04 + 0.44 * smooth(0.42, 0.81, noise(2, t * 23));
    for (let j = 0; j < 10; j++) {
      const off = base + 0.127 * j + r(-0.042, 0.042);
      if (r() > 0.43 + spread * 0.69 || off > 1.5) continue;
      const [x, z] = land.rim(t + r(-0.00074, 0.00074), off);
      if (land.shore(x, z) < -0.014) continue;
      const light = noise(x * 0.96, z * 0.96);
      const size = (0.078 + 0.159 * light) * r(0.86, 1.19);
      sod.put(r, x, land.ground(x, z) - 0.008, z, size, blend(cut, sun, light * 0.85), r(0.51, 2.1));
      if (j === 0 && r() < 0.061) leaf(x, z, 0.21 + 0.179 * light);
    }
  }
  // The low verge near the woodland road changes from turf to tiny
  // broken shoulders instead of cutting the pull-off out of the hillside.
  for (let i = 0; i < 4500; i++) {
    const x = r(-40, -25),
      z = r(-17.5, 7.4);
    const track = land.path(x, z);
    if (track < 1.15 || track > 4.25) continue;
    const tufting = noise(x * 1.21, z * 1.25);
    if (tufting < r(0.07, 0.63)) continue;
    sod.put(r, x, land.ground(x, z), z, r(0.092, 0.217), blend(cut, sun, tufting * 0.71), r(1.2, 3.7));
  }
  for (const [x, z, f] of [
    [-30.8, 4.1, 0.45],
    [-32.7, 2.6, 0.61],
    [-30.9, -12.3, 0.45],
    [-31.9, -9.6, 0.46],
    [-29.3, -7.3, 0.232],
  ])
    patch(x, z, f);
  const meshes = clumps.build();
  const cull = visibleInstances(meshes);
  return {
    cull,
    update(zoom) {
      drawPlantDetail(meshes, zoom);
    },
  };
}
