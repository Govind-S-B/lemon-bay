import { Scatter, clamp, mix, random, noise, smooth } from '../../rendering/meshes.js';

// The three moving layers use independent seeds, in drawing order.
// Keep this pass independent of scene nodes so the terrain worker can
// place every plant while the main thread assembles the workshops.
export function planting(land, buffers) {
  function layer(scatter, tall) {
    const field = new Scatter();
    scatter(land, field, tall);
    return field.collect(buffers);
  }
  return [layer(oats), layer(ribbons), layer(ribbons, true)];
}

// Along the warmer hillside, scalloped lanes of taller plants alternate
// with finer undergrowth. The fine coat can sample this same field to
// part below a crest and grow back to full height between the ribbons.
function drift(x, z, gold) {
  if (gold <= 0.28) return 0;
  const u = (x - z) * Math.SQRT1_2,
    v = (x + z) * Math.SQRT1_2;
  const fold = noise(0.149 * u - 3.27, 0.197 * v);
  const lane = v - 0.157 * u + 2.62 * fold + 1.39 * Math.sin(0.418 * u + 0.132 * v);
  const pocket = noise(0.207 * u + 2.28, 0.452 * lane);
  const feather = noise(0.682 * u + 0.32 * v, 0.96 * lane - 3.13);
  const wash = 0.647 * pocket + 0.212 * feather + 0.141 * fold;
  return smooth(0.28, 0.883, gold) * (0.098 + 0.902 * smooth(0.23, 0.698, wash));
}

// Keep both jitter draws, then bound the diagonal displacement by .788.
// Inside 23.5 cells even the strongest tuft has less than .06 growth.
// Allow for the full setback along the eastern tree line.
function outside(u, v) {
  const span = Math.abs(u);
  return (
    v - span < -39 * Math.SQRT2 - 0.788 ||
    v + u > 52 * Math.SQRT2 + 0.788 ||
    Math.abs(v) + span < 23.5 * Math.SQRT2 - 0.788
  );
}

function tile(u, v, size, stride = 128) {
  return Math.floor(u / size) * stride + Math.floor(v / size);
}

function sprout(land, x, z, r, minimum, rate = 1, edge = 23) {
  if (Math.max(Math.abs(x), Math.abs(z)) < edge) return;
  const soil = land.planting(x, z);
  if (soil && soil.growth >= minimum && r() <= soil.growth * rate) return soil;
}

function oats(land, tassels) {
  const r = random(77211),
    opening = random(2822);
  // Scale the chance of ripening with the sampled area.
  const step = 0.546;
  const area = (step / 0.318) ** 2;
  for (let i = -84; i < 84; i += step) sow(i);
  function sow(i) {
    for (let j = -84; j < 84; j += step) {
      const x = i + r(0.55) * step,
        z = j + r(0.55) * step;
      if (x < -39 || x > 52 || z < -39) continue;
      sprig(x, z);
    }
  }
  function sprig(x, z) {
    const soil = sprout(land, x, z, r, 0.065, 1, 23.5);
    if (!soil) return;
    const { height, gold, lean, wood } = soil;
    const u = (x - z) * Math.SQRT1_2,
      v = (x + z) * Math.SQRT1_2;
    const wave = v + 2.63 * noise(u * 0.126, v * 0.137) - 0.23 * u;
    const drift = noise(u * 0.278 + 7.1, wave * 0.871);
    // Preserve the seed stream but defer ground and fine detail until a spray takes.
    const scale = r(0.88, 1.08);
    const w = (height * 0.58 + 0.173) * r(0.92, 1.09);
    const twist = r(0.143);
    const patch = smooth(0.421, 0.81, drift * 0.61 + gold * 0.39);
    if (r() < area * (0.003 + 0.291 * patch * patch)) {
      const tint = r(0.904, 1);
      const spray = Math.floor(r(0, 3));
      if (opening() < 0.25 * smooth(0.55, 0.956, gold)) return;
      const tuft = noise(x * 1.572, z * 1.572);
      const band = smooth(0.21, 0.81, noise(u * 0.119 + 2.3, wave * 0.282 - 0.48));
      const angle = lean + 0.384 * (drift - 0.5) + 1.171 * (band - 0.5) + twist;
      const turn = 0.73 + 0.75 * (angle - 0.94) + 0.51 * (tuft - 0.5) + opening(0.43);
      const rise = opening(0.802, 1.137);
      // Keep the leaning heads clear of flowers and tree roots.
      const dx = 0.57 * w * Math.cos(turn + 0.15);
      const dz = -0.57 * w * Math.sin(turn + 0.15);
      if (land.contact(x + dx + 0.03, z + dz + 0.08) < 0.936 || land.contact(x, z) < 0.894) return;
      const seed = [mix(0.889, 1, gold) * tint, mix(0.914, 0.902, gold) * tint, mix(0.473, 0.593, gold) * tint];
      const vigor = 0.717 + 0.236 * drift + 0.162 * tuft + 0.18 * band;
      const y = land.ground(x, z, wood) - 0.014;
      const h = height * vigor * scale * (1 - 0.249 * wood);
      tassels.plant(spray, x, y, z, w, h * rise, turn, seed, tile(x, z, 14, 64));
    }
  }
}

// Short grass and tall plumes both follow diagonal rows. Jitter is
// applied on opposite sides of the row offset in the two seeded layouts.
function ribbons(land, field, tall = false) {
  const r = random(tall ? 13949 : 31316), select = tall && random(6278);
  const limit = (tall ? 83.6 : 83.7) * Math.SQRT2;
  const rows = tall ? 267 : 590, step = tall ? 0.492 : 0.357;
  const jitter = tall ? 0.297 : 0.189, bend = tall ? 1.576 : 0.31;
  const minimum = tall ? 0.07 : 0.06, rate = tall ? 1.39 : 1.17;
  for (let j = -rows; j <= rows; j++) {
    const d = j * (tall ? 0.443 : 0.201);
    row(d, (j * 0.618034) % 1, Math.floor((limit - Math.abs(d)) / step));
  }
  function row(d, offset, n) {
    for (let i = -n; i <= n; i++) {
      const u = (tall ? i + r(0.52) + offset : i + offset + r(0.59)) * step;
      const across = d + r(jitter);
      if (outside(u, across)) continue;
      const swirl = tall ? noise(0.316 * u, 0.271 * d) : noise(u * 0.52 + 8.32, d * 0.87);
      const roll = swirl - 0.5;
      const v = across + bend * roll;
      // outside() already excludes the other three borders.
      const x = (u + v) * Math.SQRT1_2, depth = (v - u) * Math.SQRT1_2;
      const z = tall ? depth : Math.min(83.99, depth);
      const soil = sprout(land, x, z, r, minimum, rate);
      if (!soil) continue;
      const patch = drift(x, z, soil.gold);
      if (tall) {
        if (patch >= 0.054 && select() <= 0.947 * patch) plume(soil, x, z, u, v, swirl, patch);
        continue;
      }
      const { height, tone, lean, wood } = soil;
      const w = (0.361 + 0.425 * height) * r(0.87, 1.21);
      const h = height * r(0.854, 1.18) * (1 + 0.406 * roll) * (1 - 0.35 * patch);
      const contact = 0.63 + 0.37 * land.contact(x, z);
      tone[0] = Math.min(1, tone[0] * contact);
      tone[1] *= contact;
      tone[2] *= contact;
      field.plant(0, x, land.ground(x, z, wood) - 0.021, z, w, h, lean, tone, tile(v, u, 10));
    }
  }
  function plume({ height, growth, tone, gold, lean, wood }, x, z, u, v, swirl, patch) {
    const band = noise(0.145 * u - 4.38, 0.291 * v + 0.1 * u + swirl);
    const shape = noise(0.586 * u + 2.78, 0.933 * v + 1.42 * band);
    const swell = smooth(0.193, 0.802, 0.52 * band + 0.48 * shape);
    const base = land.ground(x, z, wood);
    const slope = land.ground(x - 0.188, z - 0.763) - base;
    const color =
      r(0.974, 1.04) *
      (0.849 + 0.184 * swell) *
      (1 - 0.126 * Math.tanh(slope * 3.14) - 0.151 * smooth(0.101, 0.582, slope));
    const contact = Math.min(
      land.contact(x, z),
      land.contact(x + 0.38, z - 0.34),
      land.contact(x + 0.05, z - 0.35),
    );
    const h =
      height *
      (0.831 + 0.486 * swell + 0.223 * gold) *
      mix(0.637, 1, smooth(0.84, 0.99, contact)) *
      r(0.864, 1.14) *
      (0.81 + 0.31 * patch);
    const width = (0.584 + 0.46 * height + 0.198 * swell) * r(0.834, 1.176) * (0.6 + 0.4 * growth);
    const turn = 0.785 + 0.21 * (lean - 1.1) + 0.29 * (swirl - 0.5) + r(0.36);
    const tint = [
      clamp(tone[0] * color * (0.936 + 0.085 * gold)),
      clamp(tone[1] * color * (1 - 0.062 * gold)),
      clamp((tone[2] + 0.035 - 0.056 * gold) * color),
    ];
    field.plant(0, x, base - 0.027, z, width, h, turn, tint, tile(u, v, 8));
  }
}
