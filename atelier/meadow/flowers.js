import { Frustum, Matrix4 } from 'three';
import {
  Scatter,
  Shape,
  TAU,
  blend,
  random,
  rgb,
  smooth,
  tint,
  visibleInstances,
} from '../../scenery/core.js';
import { drawPlantDetail, plantGeometry } from '../../scenery/plants.js';
import { flowerWind } from './flower-wind.js';

const bend = `
  vec2 centre=(modelMatrix*(instanceMatrix[3]+.18*instanceMatrix[0])).xz;
  float flex=smoothstep(.055,.92,position.y/4096.);
  P+=nod(centre,time)*flex;`;

// Petal tint belongs to a whole colony, while the stems and pollen keep
// their own pigments. Borrow the soft upward lighting of the grass fans.
function petals(pal, waving) {
  const material = pal.paint(
    `void main() {
      vec3 n=normalize(mix(vec3(0.,1.,0.),N*sign(N.y),.23+.31*U.y));
      vec3 lit=shade(C,n,.71);
      gl_FragColor=vec4(mix(lit,C,.16+.10*U.y),.24+.35*U.y);
    }`,
    {},
    `#ifdef USE_INSTANCING
       C=mix(pigment,C,U.x);
       ${waving ? bend : ''}
     #endif`,
  );
  if (waving) material.vertexShader = flowerWind + material.vertexShader;
  return material;
}

const daisy = 0,
  cup = 1,
  lupine = 2;
const green = rgb(0x547d2c),
  amber = rgb(0xe6881b),
  yellow = rgb(0xffdf63);
const throats = [
  [0.96, 0.73, 0.49],
  [0.87, 0.53, 0.41],
  [0.59, 0.49, 0.89],
];
const lean = (t) => t * (0.025 + 0.155 * t);

// Curved lanceolate leaves, flat rays, cups and the hoods of pea flowers
// use the same folded strip. The middle distance keeps just its outline.
function fold(s, y, a, length, width, rise, arch, kind, r) {
  const ax = Math.cos(a),
    az = Math.sin(a),
    first = s.p.length / 3;
  const leaf = kind < 0,
    spike = kind === lupine;
  const roll = r(-0.18, 0.18);
  const base = leaf ? rgb(0x285629) : throats[kind];
  const lip = leaf ? rgb(0x89b73f) : [1.065, 1.048, 1.02];
  const midrib = leaf || spike ? 0.34 : kind === cup ? -0.26 : -0.17;
  const profile = leaf ? [0.11, 0.84, 1, 0.61, 0.25, 0.035] : [0.13, 0.55, 0.94, 1, 0.72, 0.055];
  for (const [j, t] of [0, 0.24, 0.55, 0.79, 0.935, 1].entries()) {
    const w = profile[j] * width;
    const c = blend(base, lip, smooth(0, 0.91, t));
    const h = y + rise * t + arch * t * (1 - t) - (leaf || spike ? 0 : 0.31 * t * length * ax);
    const dye = leaf ? 0 : 1 - (spike ? 0.48 : 0.24) * smooth(0.69, 1, t);
    for (let side = -1; side <= 1; side++) {
      const ridge = side === 0 ? midrib : roll * side;
      const k = s.point(
        lean(y) + length * t * ax - w * side * az,
        h + w * ridge,
        length * t * az + w * side * ax,
        tint(c, side ? 0.949 + 0.068 * side : 1.014),
        dye,
        leaf ? 0 : 1,
      );
      if (j && side > -1) s.quad(k - 4, k - 3, k, k - 1);
    }
  }
  const root = first + 1,
    a0 = first + 6,
    a1 = first + 8;
  const left = first + 12,
    right = first + 14,
    tip = first + 16;
  s.medium.push(root, a1, a0, a0, a1, left, a1, right, left, left, right, tip);
  return { root, left, right, tip, shoulder: first + 11 };
}

function blossom(s, kind, r) {
  const flat = kind === daisy,
    y = flat ? 1 : 0.92,
    count = flat ? 8 : 5;
  const rim = [];
  let foot;
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count + r(-0.073, 0.073);
    const petal = fold(
      s,
      y,
      a,
      r(0.216, 0.25),
      flat ? 0.069 : 0.144,
      flat ? r(-0.045, 0.055) : r(0.12, 0.177),
      flat ? 0.086 : -0.145,
      kind,
      r,
    );
    foot = petal.root;
    if (flat) rim.push(petal.tip);
    else rim.push(petal.left, petal.right);
  }
  // At map scale use the petal's own warm base so the pollen doesn't
  // turn the entire flower yellow. Two rim points preserve each wide cup.
  for (let i = 0; i < rim.length; i++) s.far.push(foot, rim[i], rim[(i + 1) % rim.length]);

  // A cushion of saffron pollen sits inside the cup.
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
      const hood = fold(s, y, a, w * r(0.93, 1.09), w * 0.73, 0.066, 0.146, lupine, r);
      const lip = fold(s, y, a, 1.03 * w, 0.52 * w, 0.018, -0.078, lupine, r);
      hi.push(hood.shoulder);
      if (j === 0) lo.push(lip.shoulder);
    }
    // Link alternate tiers at the blue shoulders. Using just the pale
    // tips here bleaches the entire spire when it is only a few pixels.
    if (j % 2 && j < 5) continue;
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4,
        h = j ? (i + 3) % 4 : i;
      s.far.push(lo[i], lo[k], hi[h], hi[h], lo[k], hi[(h + 1) % 4]);
    }
    lo = hi;
  }
  // Close the last whorl with a pale bud over the stem.
  const bud = s.point(lean(1), 1.047, 0, [1.06, 1.02, 1], 0.36, 1);
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    const k = s.point(lean(0.97) + 0.049 * Math.cos(a), 0.966, 0.049 * Math.sin(a), [0.92, 0.85, 1], 1, 1);
    const next = bud + 1 + ((i + 1) % 8);
    s.tri(bud, k, next);
    s.medium.push(bud, k, next);
  }
  for (let i = 0; i < 4; i++) s.far.push(bud, lo[i], lo[(i + 1) % 4]);
}

function plant(kind) {
  const r = random(5143 + kind * 617),
    s = new Shape();
  s.far = [];
  s.medium = [];
  const top = kind === cup ? 0.92 : 1;
  for (let j = 0; j <= 4; j++) {
    const t = (top * j) / 4,
      width = 0.026 - 0.007 * t;
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const k = s.point(
        lean(t) + Math.cos(a) * width,
        t,
        Math.sin(a) * width,
        tint(green, 0.63 + 0.42 * t),
        0,
        0,
      );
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
    const y = kind === lupine ? 0.23 + 0.09 * j : top * (0.35 + 0.14 * j);
    fold(s, y, j * 2.41, r(0.29, 0.42), 0.091, r(0.078, 0.143), 0.36, -1, r);
  }
  if (kind === lupine) {
    spire(s, r);
    // Bend the whorls and stem together. Rotation and scale give
    // each spike a different silhouette against the grass.
    for (let i = 0; i < s.p.length; i += 3) {
      const tip = Math.max(0, s.p[i + 1] - 0.42);
      s.p[i] += 0.39 * tip * tip;
    }
  } else blossom(s, kind, r);
  return plantGeometry(s);
}

const cream = [daisy, 0xfff9df, 0xfffcf9],
  butter = [cup, 0xffb629, 0xffdf48];
const rose = [cup, 0xe52a75, 0xff83ac],
  lavender = [cup, 0xad59ee, 0xf08ae5];
const blue = [lupine, 0x4578ff, 0x9776f6];
const sky = [daisy, 0x75b1ff, 0xbfdfff];

export function flowers(group, pal, land, waving = false) {
  const scatter = new Scatter(group, petals(pal, waving), 'Meadow • wildflowers');
  const models = [daisy, cup, lupine].map(plant);
  const heads = new Map(),
    pollen = [];

  // Keep nearby heads distinct in the locked game camera. Their stems
  // may cross, but a foreground plant should not blot out the whole bed.
  function space(x, y, z, radius) {
    const u = 0.7071 * (x - z),
      v = 0.5304 * (x + z) - 0.661 * y;
    const key = Math.floor(u * 3) * 1024 + Math.floor(v * 3);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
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
      const d = Math.sqrt(r()) * (0.32 + 0.48 * strength),
        angle = r(0, TAU);
      const px = x + d * Math.cos(angle),
        pz = z + d * Math.sin(angle) * 0.81;
      const edge = Math.max(Math.abs(px), Math.abs(pz));
      if (edge < 23.5 || edge > 83.5) continue;
      const f = land.field(px, pz);
      if (f.growth < 0.23 || r() > f.growth * (1 - 0.65 * f.wood)) continue;
      const turn = r(0, TAU),
        w = r(0.35, 0.65) * (0.89 + 0.14 * strength);
      const lift = r();
      const h =
        f.height + (spike ? 0.27 + 0.39 * lift : 0.093 + 0.16 * lift - 0.058 * smooth(0.54, 0.18, lift));
      const y = land.ground(px, pz) - 0.026;
      const dx = w * lean(spike ? 0.78 : 1);
      const hx = px + dx * Math.cos(turn),
        hz = pz - dx * Math.sin(turn);
      if (!space(hx, y + h * (spike ? 0.78 : 1), hz, w * 0.195)) continue;
      if (kind === daisy && h > f.height + 0.115) pollen.push([hx, y + 1.075 * h, hz]);
      land.shade(px + 0.025, pz + 0.08, 0.64 * w, 0.31);
      scatter.put(models[kind], px, y, pz, w, h, w, turn, tint(tone, r(0.93, 1.045)));
    }
  }

  // Broken ribbons follow the shoulders of the hills. Each has a dominant
  // species, a smaller companion colony and deliberately sparse ends.
  function drift(seed, x, z, dx, dz, spread, count, main, accent) {
    const r = random(seed),
      a = Math.atan2(dz, dx),
      phase = r(0, TAU);
    for (let i = 0; i < count; i++) {
      const t = i ? r(-1, 1) : 0;
      const width = 1 - 0.71 * t * t;
      const offset = spread * (0.74 * Math.sin(4.7 * t + phase) + width * r(-1, 1));
      const px = x + t * dx - offset * Math.sin(a),
        pz = z + t * dz + offset * Math.cos(a);
      bunch(r, px, pz, r() < 0.76 ? main : accent, width * r(0.52, 1.18));
    }
  }
  drift(871, 3.4, 32.6, 10, -4.4, 2.28, 47, cream, butter);
  drift(319, 3.8, 33.3, 4, 0.6, 0.78, 18, rose, cream);
  drift(746, 1.5, 31.4, 2.6, -0.65, 0.67, 12, blue, cream);
  drift(971, -13, 34, 5, 1.8, 1.1, 19, butter, cream);
  drift(721, -18, 28.5, 3.2, -0.72, 0.71, 11, cream, rose);
  drift(498, 11, 41, 6, -1.4, 1.6, 18, butter, cream);

  // Cross the east slope with daisies and blue spires. The buttercups
  // sit lower and the rose cups climb toward the trees across the fold.
  drift(174, 31.8, -4.2, 3.85, 0.85, 1.75, 35, cream, rose);
  drift(234, 34, -3.3, 2.21, -0.53, 1.55, 13, blue, cream);
  drift(993, 29, 11, -1.65, 5, 0.93, 11, butter, cream);
  drift(819, 31.2, 10.7, 2.15, 1.9, 1.44, 16, butter, cream);
  drift(665, 41.8, -10.3, 0.9, -2.85, 1.01, 15, rose, cream);
  drift(354, 22, -29, 4, -2, 1, 16, cream, blue);
  drift(713, -11, -29, 6, 0.9, 0.95, 21, butter, cream);
  drift(682, -3, 44, 4, -4.9, 2.32, 23, blue, lavender);
  drift(592, 9.5, 35.4, 4, 0.27, 2.2, 25, rose, lavender);
  drift(170, 45, -7.3, 3.7, -3.6, 1.98, 21, lavender, rose);
  drift(713, 25, -33, 1.9, 2.3, 1.23, 12, blue, cream);
  drift(764, -28, 14, 3.1, -2, 0.94, 8, rose, cream);
  drift(636, 38.6, 0.3, 2.1, 1.7, 1.28, 6, rose, blue);

  const r = random(11785),
    kinds = [cream, cream, butter, rose, blue];
  for (let i = 0; i < 360; i++) {
    const x = r(-81, 81),
      z = r(-81, 81);
    const far = Math.max(Math.abs(x), Math.abs(z)) > 43;
    const main = kinds[Math.floor(r(0, kinds.length))];
    if (far && i % 4 === 0) drift(731 + i, x, z, r(1, 6), r(-4, 4), 1, 9, main, cream);
    else bunch(r, x, z, main, r(0.16, 0.61));
  }
  // A little pale blue in the cooler soil beside the water. Keep the
  // tallest stems back so the open pebbly spots read clearly.
  drift(293, 4.63, -28.16, 1.79, -0.66, 0.56, 8, sky, cream);
  drift(284, 8.36, -28.31, 1.28, 0.37, 0.54, 6, cream, sky);
  drift(1296, -15.92, 49.34, 1.36, -0.47, 0.54, 5, cream, cream);
  bunch(random(2731), -18.72, 50.34, cream, 0.76);
  if (land.woods) {
    // Let daisies and lupines spill over the ridge and into the shade.
    // Leave some uninterrupted grass between the two sunny slopes.
    drift(6232, -5.6, 43.3, 5.72, 1.84, 1.16, 17, blue, lavender);
    drift(1471, -8.3, 40.1, 5.7, 3.4, 1.36, 13, cream, butter);
    drift(1513, 2.8, 45.7, 5.2, 0.9, 1.42, 17, cream, sky);
    drift(1534, 9.9, 47.8, 2.3, -2.31, 1.5, 13, blue, lavender);
    drift(1569, 15.6, 39.2, 5.3, -0.85, 1.75, 14, cream, butter);
    drift(1610, 23.1, 35.7, 3.1, -0.89, 1.7, 8, rose, cream);
    drift(1641, 26.7, 31.7, 4.15, -2.73, 1.55, 17, cream, butter);
    drift(1653, 30.72, 31.92, 2.89, -0.92, 1.69, 12, blue, sky);
    drift(1672, 2.1, 49.5, 3.86, 0.45, 1.3, 14, cream, butter);
    drift(1710, 19.1, 31.2, 2.71, -1.31, 1.15, 8, lavender, butter);
    drift(1576, 10.56, 51.93, 3.85, -1.6, 1.85, 13, cream, sky);
    drift(1584, 14.25, 48.13, 2.05, -1.37, 1.37, 6, lavender, blue);
    drift(2181, 33.1, 33.67, 1.13, -2.16, 1.26, 11, cream, rose);
  }
  const meshes = scatter.build();
  if (waving) for (const mesh of meshes) mesh.geometry.boundingSphere.radius += 0.16;
  const update = (zoom) => drawPlantDetail(meshes, 0.73 * zoom + (waving ? 1.7 : 0));
  if (!waving) return { pollen, update, cull: visibleInstances(meshes) };
  if (land.woods) return { pollen, update, cull() {} };

  // The moving meadow renders once per viewport strip, independently
  // of the cache. Use the current strip's frustum before each draw.
  const frame = new Frustum(),
    view = new Matrix4();
  for (const mesh of meshes) {
    const select = visibleInstances([mesh]);
    mesh.onBeforeRender = (renderer, scene, camera) => {
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      select(renderer.clipBand(frame.setFromProjectionMatrix(view)));
      // Keep the callback active even if this strip had zero instances.
      mesh.visible = true;
    };
  }
  return { pollen, update, cull() {} };
}
