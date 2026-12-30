import { mix, noise, smooth } from '../core.js';
import { coachRoad } from '../road.js';
import { settings } from '../settings.js';
import { downs, glaze } from './downs.js';
import { woodland as cover } from './woods.js';

export const down = Math.sin(48.6 * Math.PI / 180) * Math.SQRT1_2;

// Put the grass and its underlying soil on the same pair of ridges.
// Each catches light on one side and dips into greener shade on the other.
function folds(u, v) {
  const east = u > 0;
  const k = east ? u - 31 : u + 22;
  const cross = east ? (u - 36) / 13.3 : (u + 27) / 19.8;
  if (Math.abs(cross) >= 1.25 || v < 8 || v > 47) return [0, 0];
  const bend = east ? 25.76 - 0.125 * k - 0.019 * k * k : 23.67 + 0.163 * k + 0.013 * k * k;
  const s = v - bend + 1.38 * (noise(u * 0.18, v * 0.194) - 0.5) + 0.49 * Math.sin(u * 0.7);
  const lee = smooth(1, 0, cross * cross + (s / (east ? 2.65 : 1.96)) ** 2);
  const crest = smooth(1, 0, (cross + 0.23) ** 2 + ((s + 2.5) / 3.31) ** 2);
  const shoulder = smooth(1, 0, (cross - 0.13) ** 2 + ((s - 3.1) / 4.83) ** 2);
  const scale = east ? 1 : 0.63;
  return [scale * (crest + 0.82 * shoulder), scale * lee];
}

export function landscape() {
  const road = coachRoad(settings.trail),
    { grade: ramp, trailZ } = road;
  function path(x, z) {
    if (x > -24 || Math.abs(z - road.center) > 20) return 10;
    const track = Math.abs(z - trailZ(x)) + 0.86 * Math.max(0, x + 29.4);
    return Math.min(track, road.distance(x, z));
  }
  function ground(x, z) {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    if (edge <= 24.6) return 0;
    const grove = cover(x, z);
    let y =
      (downs(x, z) + 3.35 * grove * noise(x * 0.051, z * 0.049)) *
      smooth(24.6, 34.9 + 3.6 * noise(0.16 * x, 0.16 * z), edge);
    if (x < -24 && Math.abs(z - road.center) < 20) {
      const approach = smooth(5.3, 1.66, Math.abs(z - trailZ(x)));
      const hollow = Math.hypot(Math.max(0, Math.abs(z - road.center) - 8.05), Math.max(0, -x - 29.96));
      const cut = Math.max(smooth(7.66, 1.47, hollow), approach * smooth(-24, -30, x));
      y = mix(y, ramp(x), cut);
    }
    return y;
  }

  // Contact shading and footprint rejection share the same quarter-cell grid.
  const side = 673,
    shadow = new Uint8Array(side * side),
    blocked = new Uint8Array(side * side);
  function dab(a, x, z, r, strength) {
    x = 4 * (x + 84);
    z = 4 * (z + 84);
    r *= 4;
    const inv = 1 / (r * r);
    for (let j = Math.max(0, Math.ceil(z - r)); j <= Math.min(side - 1, z + r); j++)
      for (let i = Math.max(0, Math.ceil(x - r)); i <= Math.min(side - 1, x + r); i++) {
        const t = 1 - ((i - x) ** 2 + (j - z) ** 2) * inv;
        if (t > 0) a[j * side + i] = Math.max(a[j * side + i], Math.min(255, 255 * strength * t * t));
      }
  }
  const shade = (x, z, r, s) => dab(shadow, x, z, r, s);
  const exclude = (x, z, r) => dab(blocked, x, z, r * 1.47 + 0.13, 3.2);
  const cell = (x, z) => Math.round((x + 84) * 4) + side * Math.round((z + 84) * 4);
  // Planting samples vastly outnumber the visible tufts. Where the canopy
  // reduces growth to zero the seed loops can skip the soil colour entirely.
  function planting(x, z) {
    const wood = cover(x, z);
    return wood >= 0.83 ? null : field(x, z, path(x, z), wood);
  }
  function field(x, z, track = path(x, z), wood = cover(x, z)) {
    const edge = Math.max(Math.abs(x), Math.abs(z));
    const u = (x - z) * Math.SQRT1_2,
      v = (x + z) * down;
    const drift = 2.22 * Math.sin(u * 0.152 + v * 0.07) + 3.65 * (noise(x * 0.088, z * 0.088) - 0.5);
    const coarse = noise(0.053 * u - 4.21, 0.119 * (v + drift));
    const ripple = noise(0.149 * u + 1.47, 0.324 * (v + drift) - 2.42);
    const roll = 0.5 + 0.5 * Math.sin((v + drift) * 0.709 - 0.135 * u + coarse * 3.2 + 2.02 * ripple);
    const tuft = noise(u * 0.52 - 2.4, (v + 0.21 * drift) * 0.78);
    const step = smooth(23.46, 27.19, edge + 0.98 * (tuft - 0.5));
    const clear =
      step *
      smooth(1.04, 2.16, track) *
      (1 - 0.89 * road.meadow(x, z)) *
      (1 - smooth(0.15, 0.83, wood));
    const growth = clear * (1 - (blocked[cell(x, z)] || 0) / 255);
    // Large patches of seed-bearing grass bend around the green hollows.
    // Clusters continue across the slopes rather than tracing the square.
    const arm = (u + 22) / 20,
      lift = (v - 24 + arm * 3.5 - 4.8 * arm * arm + drift * 0.46) / 5.9;
    const straw = smooth(1, 0, arm * arm + lift * lift);
    // In Glade, a second stand of oats catches the light below the
    // village. Its ends turn down into the greener fold between hills.
    const bend = (u + 4.4) / 14.8,
      lip = (v - 32.7 - bend * (2.1 - 5.6 * bend) + drift * 0.73) / 5.9;
    const swath = smooth(1, 0, bend * bend + lip * lip);
    const flank = (u - 33) / 13.1,
      run = (v - 22.8 - 3.81 * flank + drift * 0.53) / 8.8;
    const harvest = smooth(1, 0, flank * flank + run * run);
    const hollow = smooth(1, 0, ((u - 41) / 10.5) ** 2 + ((v - 15.1 + 0.52 * drift) / 5.9) ** 2);
    const [crest, lee] = folds(u, v);
    const summer =
      0.385 * noise(0.064 * x + 3.1, 0.058 * z) +
      0.395 * coarse +
      0.132 * roll +
      0.088 * ripple +
      0.31 * straw +
      0.218 * swath +
      0.107 * harvest -
      0.23 * hollow +
      0.172 * crest -
      0.312 * lee;
    const gold =
      smooth(0.333, 0.782, summer + 0.117 * (tuft - 0.5)) *
      (1 - smooth(0.013, 0.39, wood)) *
      smooth(23.8, 29.7, edge) *
      smooth(1.1, 3.5, track);
    const h = 0.2 + 0.148 * roll + 0.201 * tuft + 0.104 * gold + 0.114 * ripple + 0.154 * crest - 0.062 * lee;
    const height = mix(0.12, h, smooth(0, 0.63, growth));
    const lean =
      1.083 +
      0.38 * Math.cos(0.147 * u + 0.13 * v + coarse * 2.8) +
      0.65 * (coarse - 0.5) +
      0.85 * (tuft - 0.5) +
      0.78 * (ripple - 0.5);
    const light =
      (1 +
        0.083 * (roll - 0.5) +
        0.115 * (tuft - 0.5) +
        0.162 * (coarse - 0.5) +
        0.071 * (ripple - 0.5) +
        0.037 * crest -
        0.147 * lee) *
      (1 - ((0.4 * (shadow[cell(x, z)] || 0)) / 255) * growth) *
      glaze(x, z);
    const tone = [
      (0.497 + 0.389 * gold - 0.179 * wood - 0.041 * hollow) * light,
      (0.667 + 0.055 * gold - 0.187 * wood) * light,
      (0.231 + 0.054 * gold - 0.048 * wood + 0.037 * hollow) * light,
    ];
    return { height, gold, growth, wood, tone, lean };
  }
  return {
    road,
    trailZ,
    ramp,
    path,
    ground,
    shade,
    exclude,
    planting,
    field,
    contact: (x, z) => 1 - (shadow[cell(x, z)] || 0) / 255,
  };
}
