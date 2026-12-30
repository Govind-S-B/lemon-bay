import { knots } from '../../rendering/knots.js';
import { Scatter, Shape, ridge, TAU, blend, random, rgb, smooth, tint } from '../../rendering/meshes.js';
import { drawPlants } from '../grove.js';
import { flowerWind } from './flower-wind.js';

// Tint petals by colony while preserving the stem and pollen colours.
function petals(pal) {
  return pal.paint(
    `void main() {
      vec3 n=normalize(mix(vec3(0.,1.,0.),N*sign(N.y),.23+.31*U.y));
      vec3 lit=shade(C,n,.71);
      frag=vec4(mix(lit,C,.16+.10*U.y),.24+.35*U.y);
    }`,
    {},
    `#ifdef USE_INSTANCING
       C=mix(pigment,C,U.x);
       vec2 centre=(modelMatrix*(instanceMatrix[3]+.18*instanceMatrix[0])).xz;
       float flex=smoothstep(.055,.92,position.y/4096.);
       P+=nod(centre,time)*flex;
     #endif`,
    flowerWind,
  );
}

const daisy = 0,
  cup = 1,
  lupine = 2;
const green = rgb(0x547d2c),
  amber = rgb(0xe6881b),
  yellow = rgb(0xffdf63);
const throats = knots`.96 .73 .49, .87 .53 .41, .59 .49 .89`;
// Position, leaf width and petal width.
const profile = knots`
  0 .11 .13, .24 .84 .55, .55 1 .94, .79 .61 1, .935 .25 .72, 1 .035 .055
`;
const lean = (t) => t * (0.025 + 0.155 * t);

// Leaves, petals and hoods share a folded strip. Midrange keeps its outline.
function fold(s, y, a, length, width, rise, arch, kind, r, rim) {
  const ax = Math.cos(a),
    az = Math.sin(a),
    first = s.p.length / 3;
  const leaf = kind < 0,
    spike = kind === lupine;
  const roll = r(0.18);
  const base = leaf ? rgb(0x285629) : throats[kind];
  const lip = leaf ? rgb(0x89b73f) : [1.065, 1.048, 1.02];
  const midrib = leaf || spike ? 0.34 : kind === cup ? -0.26 : -0.17;
  const draw = ridge([-roll, midrib, roll], [0.949 - 0.068, 1.014, 0.949 + 0.068]);
  for (const [t, vein, petal] of profile) {
    const w = (leaf ? vein : petal) * width;
    const c = blend(base, lip, smooth(0, 0.91, t));
    const h = y + rise * t + arch * t * (1 - t) - (leaf || spike ? 0 : 0.31 * t * length * ax);
    const dye = leaf ? 0 : 1 - (spike ? 0.48 : 0.24) * smooth(0.69, 1, t);
    draw(s, t, lean(y) + length * t * ax, h, length * t * az, -az, ax, w, c, 1, 0, dye, leaf ? 0 : 1);
  }
  // Keep the blue shoulder for distant lupines and both rim points for wide cups.
  const root = first + 1, a0 = first + 6, a1 = first + 8;
  const left = first + 12, right = first + 14, tip = first + 16;
  s.medium.push(root, a1, a0, a0, a1, left, a1, right, left, left, right, tip);
  if (kind === cup) rim.push(left, right);
  else rim?.push(spike ? first + 11 : tip);
  return root;
}

function fan(s, centre, rim) {
  for (let i = 0; i < rim.length; i++) s.far.push(centre, rim[i], rim[(i + 1) % rim.length]);
}

function blossom(s, kind, r) {
  const flat = kind === daisy,
    y = flat ? 1 : 0.92,
    count = flat ? 8 : 5;
  const rim = [];
  let foot;
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count + r(0.073);
    foot = fold(
      s,
      y,
      a,
      r(0.216, 0.25),
      flat ? 0.069 : 0.144,
      flat ? r(-0.045, 0.055) : r(0.12, 0.177),
      flat ? 0.086 : -0.145,
      kind,
      r,
      rim,
    );
  }
  // Use the petal base at map scale so the pollen does not tint the whole flower.
  fan(s, foot, rim);

  const centre = s.point(lean(y), y + (flat ? 0.075 : 0.063), 0, yellow, 0, 1);
  const ring = centre + 1;
  for (let i = 0; i < 10; i++) {
    const a = (TAU * i) / 10,
      dx = Math.cos(a),
      dz = Math.sin(a);
    const pigment = rgb(i % 2 ? 0xffb324 : 0xffd04b);
    const k = s.point(lean(y) + dx * 0.05, y + (flat ? 0.059 : 0.05), dz * 0.05, pigment, 0, 1);
    s.point(lean(y) + dx * 0.076, y - 0.012, dz * 0.076, amber, 0, 1);
    const next = ring + 2 * ((i + 1) % 10);
    s.tri(centre, k, next);
    s.quad(k, k + 1, next + 1, next);
    if (!(i % 2)) s.medium.push(centre, k + 1, ring + ((2 * i + 4) % 20) + 1);
  }
}

function spire(s, r) {
  let lo = [];
  for (let j = 0; j < 6; j++) {
    const y = 0.53 + j * 0.083,
      w = 0.145 - 0.0036 * j * j;
    const hi = [];
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.42 * j) * TAU) / 4;
      fold(s, y, a, w * r(0.93, 1.09), w * 0.73, 0.066, 0.146, lupine, r, hi);
      fold(s, y, a, 1.03 * w, 0.52 * w, 0.018, -0.078, lupine, r, j ? null : lo);
    }
    // Link alternate tiers through the shoulders to preserve the blue.
    if (j % 2 && j < 5) continue;
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4,
        h = j ? (i + 3) % 4 : i;
      s.far.push(lo[i], lo[k], hi[h], hi[h], lo[k], hi[(h + 1) % 4]);
    }
    lo = hi;
  }
  const bud = s.point(lean(1), 1.047, 0, [1.06, 1.02, 1], 0.36, 1);
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    const k = s.point(lean(0.97) + 0.049 * Math.cos(a), 0.966, 0.049 * Math.sin(a), [0.92, 0.85, 1], 1, 1);
    const next = bud + 1 + ((i + 1) % 8);
    s.tri(bud, k, next);
    s.medium.push(bud, k, next);
  }
  fan(s, bud, lo);
}

function plant(kind) {
  const r = random(5143 + kind * 617),
    s = new Shape();
  s.far = [];
  s.medium = [];
  const top = kind === cup ? 0.92 : 1;
  for (let j = 0; j <= 4; j++) {
    const t = (top * j) / 4, width = 0.026 - 0.007 * t;
    const color = tint(green, 0.63 + 0.42 * t);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const k = s.point(lean(t) + Math.cos(a) * width, t, Math.sin(a) * width, color, 0, 0);
      if ((j === 2 || j === 4) && (i === 0 || i === 2)) {
        s.medium.push(k - 16, k - 12, k, k, k - 12, k + 4);
        if (j === 4) s.far.push(k - 32, k - 28, k, k, k - 28, k + 4);
      }
    }
    if (j) s.joinRow(8, true);
  }
  for (let j = 0; j < 4; j++) {
    const y = kind === lupine ? 0.23 + 0.09 * j : top * (0.35 + 0.14 * j);
    fold(s, y, j * 2.41, r(0.29, 0.42), 0.091, r(0.078, 0.143), 0.36, -1, r);
  }
  if (kind === lupine) {
    spire(s, r);
    // Bend the whorls with the stem.
    for (let i = 0; i < s.p.length; i += 3) {
      const tip = Math.max(0, s.p[i + 1] - 0.42);
      s.p[i] += 0.39 * tip * tip;
    }
  } else blossom(s, kind, r);
  return s.geometry();
}

const colors = [
  [daisy, rgb(0xfff9df), rgb(0xfffcf9)], // 0 cream
  [cup, rgb(0xffb629), rgb(0xffdf48)], // 1 butter
  [cup, rgb(0xe52a75), rgb(0xff83ac)], // 2 rose
  [cup, rgb(0xad59ee), rgb(0xf08ae5)], // 3 lavender
  [lupine, rgb(0x4578ff), rgb(0x9776f6)], // 4 blue
  [daisy, rgb(0x75b1ff), rgb(0xbfdfff)], // 5 sky
];

export function flowers(group, pal, land) {
  const scatter = new Scatter(group, petals(pal), 'Meadow • wildflowers');
  const models = [daisy, cup, lupine].map(plant);
  const heads = new Map(),
    pollen = [];

  // Space flower heads in the fixed camera projection, allowing stems to cross.
  function space(x, y, z, radius) {
    const u = 0.7071 * (x - z),
      v = 0.5304 * (x + z) - 0.661 * y;
    const key = Math.floor(u * 3) * 1024 + Math.floor(v * 3);
    for (let i = key - 1024; i <= key + 1024; i += 1024)
      for (let j = i - 1; j <= i + 1; j++)
        for (let p = heads.get(j); p; p = p.next)
          if ((u - p.u) ** 2 + (v - p.v) ** 2 < (p.radius + radius) ** 2) return false;
    heads.set(key, { u, v, radius, next: heads.get(key) });
    return true;
  }

  function bunch(r, x, z, color, strength) {
    const [kind, a, b] = colors[color];
    const spike = kind === lupine;
    const tone = blend(a, b, r());
    const n = Math.ceil(strength * (spike ? r(4, 10) : r(7, 17)));
    for (let i = 0; i < n; i++) {
      const d = Math.sqrt(r()) * (0.32 + 0.48 * strength),
        angle = r(0, TAU);
      const px = x + d * Math.cos(angle),
        pz = z + d * Math.sin(angle) * 0.81;
      const edge = Math.max(Math.abs(px), Math.abs(pz));
      if (edge < 23.5 || edge > 83.5) continue;
      const f = land.planting(px, pz);
      if (!f || f.growth < 0.23 || r() > f.growth * (1 - 0.65 * f.wood)) continue;
      const turn = r(0, TAU),
        w = r(0.35, 0.65) * (0.89 + 0.14 * strength);
      const lift = r();
      const h =
        f.height + (spike ? 0.27 + 0.39 * lift : 0.093 + 0.16 * lift - 0.058 * smooth(0.54, 0.18, lift));
      const y = land.ground(px, pz, f.wood) - 0.026;
      const head = spike ? 0.78 : 1;
      const dx = w * lean(head);
      const hx = px + dx * Math.cos(turn),
        hz = pz - dx * Math.sin(turn);
      if (!space(hx, y + h * head, hz, w * 0.195)) continue;
      if (kind === daisy && h > f.height + 0.115) pollen.push([hx, y + 1.075 * h, hz]);
      land.shade(px + 0.025, pz + 0.08, 0.64 * w, 0.31);
      scatter.put(models[kind], px, y, pz, w, h, w, turn, tint(tone, r(0.93, 1.045)));
    }
  }

  // Drifts taper at both ends. The last two columns index the main and accent colours.
  function drift(seed, x, z, dx, dz, spread, count, main, accent) {
    const r = random(seed),
      a = Math.atan2(dz, dx),
      sin = Math.sin(a),
      cos = Math.cos(a),
      phase = r(0, TAU);
    for (let i = 0; i < count; i++) {
      const t = i ? r(1) : 0;
      const width = 1 - 0.71 * t * t;
      const offset = spread * (0.74 * Math.sin(4.7 * t + phase) + width * r(1));
      const px = x + t * dx - offset * sin,
        pz = z + t * dz + offset * cos;
      bunch(r, px, pz, r() < 0.76 ? main : accent, width * r(0.52, 1.18));
    }
  }
  for (const patch of knots`
    871 3.4 32.6 10 -4.4 2.28 47 0 1, 319 3.8 33.3 4 .6 .78 18 2 0,
    746 1.5 31.4 2.6 -.65 .67 12 4 0, 971 -13 34 5 1.8 1.1 19 1 0,
    721 -18 28.5 3.2 -.72 .71 11 0 2, 498 11 41 6 -1.4 1.6 18 1 0,

    174 31.8 -4.2 3.85 .85 1.75 35 0 2, 234 34 -3.3 2.21 -.53 1.55 13 4 0,
    993 29 11 -1.65 5 .93 11 1 0, 819 31.2 10.7 2.15 1.9 1.44 16 1 0,
    665 41.8 -10.3 .9 -2.85 1.01 15 2 0, 354 22 -29 4 -2 1 16 0 4,
    713 -11 -29 6 .9 .95 21 1 0, 682 -3 44 4 -4.9 2.32 23 4 3,
    592 9.5 35.4 4 .27 2.2 25 2 3, 170 45 -7.3 3.7 -3.6 1.98 21 3 2,
    713 25 -33 1.9 2.3 1.23 12 4 0, 764 -28 14 3.1 -2 .94 8 2 0,
    636 38.6 .3 2.1 1.7 1.28 6 2 4
  `) drift(...patch);

  const r = random(11785),
    kinds = [0, 0, 1, 2, 4];
  for (let i = 0; i < 360; i++) {
    const x = r(81),
      z = r(81);
    const far = Math.max(Math.abs(x), Math.abs(z)) > 43;
    const main = kinds[Math.floor(r(0, kinds.length))];
    if (far && i % 4 === 0) drift(731 + i, x, z, r(1, 6), r(4), 1, 9, main, 0);
    else bunch(r, x, z, main, r(0.16, 0.61));
  }
  for (const patch of knots`
    293 4.63 -28.16 1.79 -.66 .56 8 5 0, 284 8.36 -28.31 1.28 .37 .54 6 0 5,
    1296 -15.92 49.34 1.36 -.47 .54 5 0 0
  `) drift(...patch);
  bunch(random(2731), -18.72, 50.34, 0, 0.76);
  // Cross the ridge, leaving a gap between the sunny slopes.
  for (const patch of knots`
    6232 -5.6 43.3 5.72 1.84 1.16 17 4 3, 1471 -8.3 40.1 5.7 3.4 1.36 13 0 1,
    1513 2.8 45.7 5.2 .9 1.42 17 0 5, 1534 9.9 47.8 2.3 -2.31 1.5 13 4 3,
    1569 15.6 39.2 5.3 -.85 1.75 14 0 1, 1610 23.1 35.7 3.1 -.89 1.7 8 2 0,
    1641 26.7 31.7 4.15 -2.73 1.55 17 0 1, 1653 30.72 31.92 2.89 -.92 1.69 12 4 5,
    1672 2.1 49.5 3.86 .45 1.3 14 0 1, 1710 19.1 31.2 2.71 -1.31 1.15 8 3 1,
    1576 10.56 51.93 3.85 -1.6 1.85 13 0 5, 1584 14.25 48.13 2.05 -1.37 1.37 6 3 4,
    2181 33.1 33.67 1.13 -2.16 1.26 11 0 2
  `) drift(...patch);
  const meshes = scatter.build();
  for (const mesh of meshes) mesh.geometry.boundingSphere.radius += 0.16;
  return { pollen, update: flowerDetail(meshes) };
}

// Retain just the meshes after the placement grid and soil have been sampled.
function flowerDetail(meshes) {
  return (zoom) => drawPlants(meshes, 0.73 * zoom + 1.7);
}
