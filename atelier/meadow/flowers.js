import { Scatter, Shape, TAU, blend, random, rgb, smooth, tint, visibleInstances } from '../../scenery/core.js';
import { drawPlantDetail, plantGeometry } from '../../scenery/plants.js';

// Petal tint belongs to a whole colony, while the stems and pollen keep
// their own pigments. Borrow the soft upward lighting of the grass fans.
function petals(pal) {
  return pal.paint(
    `void main() {
      vec3 n=normalize(mix(vec3(0.,1.,0.),N*sign(N.y),.23+.31*U.y));
      vec3 lit=shade(C,n,.71);
      gl_FragColor=vec4(mix(lit,C,.16+.10*U.y),.24+.35*U.y);
    }`,
    {},
    `#ifdef USE_INSTANCING
       C=mix(pigment,C,U.x);
     #endif`,
  );
}

const daisy = 0, cup = 1, lupine = 2;
const green = rgb(0x547d2c), amber = rgb(0xe6881b), yellow = rgb(0xffdf63);
const throats = [[.96, .73, .49], [.87, .53, .41], [.59, .49, .89]];
const lean = (t) => t * (.025 + .155 * t);

// Curved lanceolate leaves, flat rays, cups and the hoods of pea flowers
// use the same folded strip. The middle distance keeps just its outline.
function fold(s, y, a, length, width, rise, arch, kind, r) {
  const ax = Math.cos(a), az = Math.sin(a), first = s.p.length / 3;
  const leaf = kind < 0, spike = kind === lupine;
  const roll = r(-.18, .18);
  const base = leaf ? rgb(0x285629) : throats[kind];
  const lip = leaf ? rgb(0x89b73f) : [1.065, 1.048, 1.02];
  const midrib = leaf || spike ? .34 : kind === cup ? -.26 : -.17;
  const profile = leaf ? [.11, .84, 1, .61, .25, .035] : [.13, .55, .94, 1, .72, .055];
  for (const [j, t] of [0, .24, .55, .79, .935, 1].entries()) {
    const w = profile[j] * width;
    const c = blend(base, lip, smooth(0, .91, t));
    const h = y + rise * t + arch * t * (1 - t) - (leaf || spike ? 0 : .31 * t * length * ax);
    const dye = leaf ? 0 : 1 - (spike ? .48 : .24) * smooth(.69, 1, t);
    for (let side = -1; side <= 1; side++) {
      const ridge = side === 0 ? midrib : roll * side;
      const k = s.point(
        lean(y) + length * t * ax - w * side * az, h + w * ridge, length * t * az + w * side * ax,
        tint(c, side ? .949 + .068 * side : 1.014), dye, leaf ? 0 : 1,
      );
      if (j && side > -1) s.quad(k - 4, k - 3, k, k - 1);
    }
  }
  const root = first + 1, a0 = first + 6, a1 = first + 8;
  const left = first + 12, right = first + 14, tip = first + 16;
  s.medium.push(root, a1, a0, a0, a1, left, a1, right, left, left, right, tip);
  return { root, left, right, tip, shoulder: first + 11 };
}

function blossom(s, kind, r) {
  const flat = kind === daisy, y = flat ? 1 : .92, count = flat ? 8 : 5;
  const rim = [];
  let foot;
  for (let i = 0; i < count; i++) {
    const a = TAU * i / count + r(-.073, .073);
    const petal = fold(s, y, a, r(.216, .25), flat ? .069 : .144, flat ? r(-.045, .055) : r(.12, .177),
      flat ? .086 : -.145, kind, r);
    foot = petal.root;
    if (flat) rim.push(petal.tip);
    else rim.push(petal.left, petal.right);
  }
  // At map scale use the petal's own warm base so the pollen doesn't
  // turn the entire flower yellow. Two rim points preserve each wide cup.
  for (let i = 0; i < rim.length; i++) s.far.push(foot, rim[i], rim[(i + 1) % rim.length]);

  // A cushion of saffron pollen sits inside the cup.
  const centre = s.point(lean(y), y + (flat ? .075 : .063), 0, yellow, 0, 1);
  const ring = centre + 1;
  for (let i = 0; i < 10; i++) {
    const a = TAU * i / 10, dx = Math.cos(a), dz = Math.sin(a);
    const pigment = rgb(i % 2 ? 0xffb324 : 0xffd04b);
    const k = s.point(lean(y) + dx * .05, y + (flat ? .059 : .05), dz * .05, pigment, 0, 1);
    s.point(lean(y) + dx * .076, y - .012, dz * .076, amber, 0, 1);
    const next = ring + 2 * ((i + 1) % 10);
    s.tri(centre, k, next);
    s.quad(k, k + 1, next + 1, next);
    if (!(i % 2)) s.medium.push(centre, k + 1, ring + (2 * i + 4) % 20 + 1);
  }
}

function spire(s, r) {
  let lo = [];
  for (let j = 0; j < 6; j++) {
    const y = .53 + j * .083, w = .145 - .0036 * j * j;
    const hi = [];
    for (let i = 0; i < 4; i++) {
      const a = (i + .42 * j) * TAU / 4;
      const hood = fold(s, y, a, w * r(.93, 1.09), w * .73, .066, .146, lupine, r);
      const lip = fold(s, y, a, 1.03 * w, .52 * w, .018, -.078, lupine, r);
      hi.push(hood.shoulder);
      if (j === 0) lo.push(lip.shoulder);
    }
    // Link alternate tiers at the blue shoulders. Using just the pale
    // tips here bleaches the entire spire when it is only a few pixels.
    if (j % 2 && j < 5) continue;
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4, h = j ? (i + 3) % 4 : i;
      s.far.push(lo[i], lo[k], hi[h], hi[h], lo[k], hi[(h + 1) % 4]);
    }
    lo = hi;
  }
  // Close the last whorl with a pale bud over the stem.
  const bud = s.point(lean(1), 1.047, 0, [1.06, 1.02, 1], .36, 1);
  for (let i = 0; i < 8; i++) {
    const a = TAU * i / 8;
    const k = s.point(lean(.97) + .049 * Math.cos(a), .966, .049 * Math.sin(a), [.92, .85, 1], 1, 1);
    const next = bud + 1 + (i + 1) % 8;
    s.tri(bud, k, next);
    s.medium.push(bud, k, next);
  }
  for (let i = 0; i < 4; i++) s.far.push(bud, lo[i], lo[(i + 1) % 4]);
}

function plant(kind) {
  const r = random(5143 + kind * 617), s = new Shape();
  s.far = [];
  s.medium = [];
  const top = kind === cup ? .92 : 1;
  for (let j = 0; j <= 4; j++) {
    const t = top * j / 4, width = .026 - .007 * t;
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      const k = s.point(lean(t) + Math.cos(a) * width, t, Math.sin(a) * width, tint(green, .63 + .42 * t), 0, 0);
      if (!j) continue;
      const next = j * 8 + ((i + 1) % 8);
      s.quad(k - 8, next - 8, next, k);
      if (i < 4 && !(i % 2) && !(j % 2)) {
        s.medium.push(k - 16, k - 12, k, k, k - 12, k + 4);
        if (j === 4) s.far.push(k - 32, k - 28, k, k, k - 28, k + 4);
      }
    }
  }
  // The higher leaf pair reaches past the grass. The darker folds sit
  // just below the petals and lead the eye back down to the thin stem.
  for (let j = 0; j < 4; j++) {
    const y = kind === lupine ? .23 + .09*j : top*(.35 + .14*j);
    fold(s, y, j*2.41, r(.29, .42), .091, r(.078, .143), .36, -1, r);
  }
  if (kind === lupine) {
    spire(s, r);
    // Bend the whorls and stem together. Rotation and scale give
    // each spike a different silhouette against the grass.
    for (let i = 0; i < s.p.length; i += 3) {
      const tip = Math.max(0, s.p[i + 1] - .42);
      s.p[i] += .39 * tip * tip;
    }
  } else blossom(s, kind, r);
  return plantGeometry(s);
}

const cream = [daisy, 0xfff9df, 0xfffcf9], butter = [cup, 0xffb629, 0xffdf48];
const rose = [cup, 0xe52a75, 0xff83ac], lavender = [cup, 0xad59ee, 0xf08ae5];
const blue = [lupine, 0x4578ff, 0x9776f6];

export function flowers(late, pal, land) {
  const scatter = new Scatter(late, petals(pal), 'Meadow • wildflowers');
  const models = [daisy, cup, lupine].map(plant);
  const heads = new Map(), pollen = [];

  // Keep nearby heads distinct in the locked game camera. Their stems
  // may cross, but a foreground plant should not blot out the whole bed.
  function space(x, y, z, radius) {
    const u = .7071 * (x - z), v = .5304 * (x + z) - .661 * y;
    const key = Math.floor(u * 3) * 1024 + Math.floor(v * 3);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const p of heads.get(key + 1024 * i + j) ?? []) {
        if ((u - p.u) ** 2 + (v - p.v) ** 2 < (p.radius + radius) ** 2) return false;
      }
    }
    if (!heads.has(key)) heads.set(key, []);
    heads.get(key).push({ u, v, radius });
    return true;
  }

  function bunch(r, x, z, [kind, a, b], strength) {
    const spike = kind === lupine;
    const tone = blend(rgb(a), rgb(b), r());
    const n = Math.ceil(strength * (spike ? r(4, 10) : r(7, 17)));
    for (let i = 0; i < n; i++) {
      const d = Math.sqrt(r()) * (.32 + .48 * strength), angle = r(0, TAU);
      const px = x + d * Math.cos(angle), pz = z + d * Math.sin(angle) * .81;
      const edge = Math.max(Math.abs(px), Math.abs(pz));
      if (edge < 23.5 || edge > 83.5) continue;
      const f = land.field(px, pz);
      if (f.growth < .23 || r() > f.growth * (1 - .65 * f.wood)) continue;
      const turn = r(0, TAU), w = r(.35, .65) * (.89 + .14 * strength);
      const lift = r();
      const h = f.height + (spike ? .27 + .39*lift : .093 + .16*lift - .058*smooth(.54, .18, lift));
      const y = land.ground(px, pz) - .026;
      const dx = w * lean(spike ? .78 : 1);
      const hx = px + dx * Math.cos(turn), hz = pz - dx * Math.sin(turn);
      if (!space(hx, y + h * (spike ? .78 : 1), hz, w * .195)) continue;
      if (kind === daisy && h > f.height + .115) pollen.push([hx, y + 1.075*h, hz]);
      land.shade(px + .025, pz + .08, .64*w, .31);
      scatter.put(models[kind], px, y, pz, w, h, w, turn, tint(tone, r(.93, 1.045)));
    }
  }

  // Broken ribbons follow the shoulders of the hills. Each has a dominant
  // species, a smaller companion colony and deliberately sparse ends.
  function drift(seed, x, z, dx, dz, spread, count, main, accent) {
    const r = random(seed), a = Math.atan2(dz, dx), phase = r(0, TAU);
    for (let i = 0; i < count; i++) {
      const t = i ? r(-1, 1) : 0;
      const width = 1 - .71 * t * t;
      const offset = spread * (.74 * Math.sin(4.7 * t + phase) + width * r(-1, 1));
      const px = x + t * dx - offset * Math.sin(a), pz = z + t * dz + offset * Math.cos(a);
      bunch(r, px, pz, r() < .76 ? main : accent, width * r(.52, 1.18));
    }
  }
  drift(871, 3.4, 32.6, 10, -4.4, 2.28, 47, cream, butter);
  drift(319, 3.8, 33.3, 4, .6, .78, 18, rose, cream);
  drift(746, 1.5, 31.4, 2.6, -.65, .67, 12, blue, cream);
  drift(971, -13, 34, 5, 1.8, 1.1, 19, butter, cream);
  drift(721, -18, 28.5, 3.2, -.72, .71, 11, cream, rose);
  drift(498, 11, 41, 6, -1.4, 1.6, 18, butter, cream);

  // Cross the east slope with daisies and blue spires. The buttercups
  // sit lower and the rose cups climb toward the trees across the fold.
  drift(174, 31.8, -4.2, 3.85, .85, 1.75, 35, cream, rose);
  drift(234, 34, -3.3, 2.21, -.53, 1.55, 13, blue, cream);
  drift(993, 29, 11, -1.65, 5, .93, 11, butter, cream);
  drift(819, 31.2, 10.7, 2.15, 1.9, 1.44, 16, butter, cream);
  drift(665, 41.8, -10.3, .9, -2.85, 1.01, 15, rose, cream);
  drift(354, 22, -29, 4, -2, 1, 16, cream, blue);
  drift(713, -11, -29, 6, .9, .95, 21, butter, cream);
  drift(682, -3, 44, 4, -4.9, 2.32, 23, blue, lavender);
  drift(592, 9.5, 35.4, 4, .27, 2.2, 25, rose, lavender);
  drift(170, 45, -7.3, 3.7, -3.6, 1.98, 21, lavender, rose);
  drift(713, 25, -33, 1.9, 2.3, 1.23, 12, blue, cream);
  drift(764, -28, 14, 3.1, -2, .94, 8, rose, cream);
  drift(636, 38.6, .3, 2.1, 1.7, 1.28, 6, rose, blue);

  const r = random(11785), kinds = [cream, cream, butter, rose, blue];
  for (let i = 0; i < 360; i++) {
    const x = r(-81, 81), z = r(-81, 81);
    const far = Math.max(Math.abs(x), Math.abs(z)) > 43;
    const main = kinds[Math.floor(r(0, kinds.length))];
    if (far && i % 4 === 0) drift(731 + i, x, z, r(1, 6), r(-4, 4), 1, 9, main, cream);
    else bunch(r, x, z, main, r(.16, .61));
  }
  const meshes = scatter.build();
  // Keep the folds visible in the medium field view. The long spikes
  // remain readable a little farther out than the short verge leaves.
  return { pollen, cull: visibleInstances(meshes), update: (zoom) => drawPlantDetail(meshes, .73*zoom) };
}
