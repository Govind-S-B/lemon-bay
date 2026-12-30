import {
  Shape,
  Scatter,
  random,
  rgb,
  blend,
  tint,
  TAU,
  noise,
  visibleInstances,
} from '../core.js';
import { tuft, fern, plantGeometry, drawPlantDetail } from '../plants.js';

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
    if (land.path(x, z) < 1.47 || Math.max(Math.abs(x), Math.abs(z)) < 24.84)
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
    if (edge > 64 || (edge > 45 && r() < 0.82)) continue;
    const start = r(0.24, 1.61);
    for (let i = 0; i < 3; i++) {
      const a = start + i * 2.12,
        d = w * r(0.66, 1.42);
      patch(x + d * Math.cos(a), z + d * Math.sin(a), w * r(0.32, 0.68));
    }
  }
  const cut = rgb(0x669535),
    sun = rgb(0xb9cd45);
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
