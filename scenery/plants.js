import * as T from 'three';
import {
  Shape,
  Scatter,
  rgb,
  tint,
  blend,
  noise,
  random,
  TAU,
  smooth,
  vec,
  cylinder,
  visibleInstances,
} from './core.js';

// Short fan leaves, dune sedges and the broad plants between rocks all share
// this arch. The rolled edges turn back into the light as the blade unfurls.
function blade(s, x, y, z, angle, h, spread, width, curl, tone, compact) {
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  const profile = compact ? turfProfile : leafProfile;
  for (let j = 0; j < profile.length; j++) {
    const [t, w, light] = profile[j];
    const reach = h * spread * (0.38 * t + 0.64 * t * t);
    const lift = h * (t * 1.38 - curl * t * t);
    const l = w * h * width;
    for (let side = -1; side <= 1; side++) {
      const ridge = side === 0 ? l * 0.33 : -l * 0.13 * side;
      const c = tint(tone, light * (side === 0 ? 1.045 : 0.96 + side * 0.047));
      const k = s.point(x + dx * reach + dz * side * l, y + lift + ridge, z + dz * reach - dx * side * l, c);
      if (j && side > -1) s.quad(k - 4, k - 3, k, k - 1);
    }
  }
}
const turfProfile = [
  [0, 0.59, 0.69],
  [0.46, 1, 0.895],
  [0.822, 0.685, 0.998],
  [1, 0.11, 1.067],
];
const leafProfile = [
  [0, 0.15, 0.4],
  [0.26, 0.68, 0.64],
  [0.5, 1, 0.81],
  [0.75, 0.85, 0.97],
  [0.91, 0.46, 1.04],
  [1, 0.035, 1],
];

// Four main leaves and their shorter, spreading basal leaves. Keep the
// four pairs of random draws stable for the original shoreline placements.
export function tuft(s, r, x, y, z, h, c) {
  const phase = r(0, TAU);
  for (let i = 0; i < 4; i++) {
    const a = phase + i * 2.4,
      len = h * r(0.76, 1.2);
    const tone = tint(c, r(0.88, 1.11));
    const open = 0.5 + 0.5 * Math.cos(i * 2.1 + phase);
    blade(s, x, y, z, a, len, 0.32 + 0.64 * open, 0.16 + 0.052 * open, 0.32 + 0.56 * open, tone, false);
    blade(s, x, y, z, a + 0.88, len * 0.78, 0.99, 0.218, 0.96, tint(tone, 0.94), false);
  }
}

// Each woodland fern has a bent stem with shorter alternating pairs near
// its tip. Span and bearing are independent of the surrounding tuft scatter.
export function fern(s, r, x, y, z, span, bearing = 0) {
  const habit = r(0.79, 1.11);
  for (let i = 0; i < 7; i++) {
    const a = bearing + i * 2.4 + r(-0.22, 0.22);
    const dx = Math.cos(a),
      dz = Math.sin(a);
    const spread = r(0.69, 1.03) * (i === 6 ? 0.34 : 1);
    const length = span * r(0.89, 1.15);
    const tone = blend(rgb(0x42851b), rgb(0x90c834), r(0.12, 0.87));
    const incline = (1.92 - spread * 0.69) * habit;
    const curve = (t) => {
      const d = length * spread * t * (0.63 + 0.37 * t);
      const h = length * t * (incline - spread * t * 0.922);
      return vec(x + d * dx, y + h, z + d * dz);
    };
    const nodes = 9;
    for (let j = 0; j <= nodes; j++) {
      const t = j / nodes;
      const p = curve(t);
      const w = span * (0.021 - 0.017 * t);
      const k = s.point(p.x + dz * w, p.y, p.z - dx * w, tint(tone, 0.73 + 0.29 * t));
      s.point(p.x - dz * w, p.y, p.z + dx * w, tint(tone, 0.84 + 0.34 * t));
      if (j) s.quad(k - 2, k - 1, k + 1, k);
      if (j < 2) continue;
      for (const side of [-1, 1]) {
        const base = curve(t - 0.056 + side * 0.024);
        const blade = length * (0.056 + 0.201 * Math.sin(2.84 * t + 0.47));
        const angle = a + side * (1.26 - 0.69 * t);
        const vx = Math.cos(angle),
          vz = Math.sin(angle);
        const c = tint(tone, (0.76 + 0.38 * t) * r(0.97, 1.071));
        for (let h = 0; h <= 3; h++) {
          const u = h / 3;
          const width = blade * [0.041, 0.277, 0.195, 0.015][h];
          const height = base.y + blade * u * (0.68 + 0.28 * side - 0.652 * u - 0.25 * t);
          for (let edge = -1; edge <= 1; edge++) {
            const q = s.point(
              base.x + vx * u * blade + vz * width * edge,
              height + width * (edge === 0 ? 0.593 : -edge * 0.133),
              base.z + vz * u * blade - vx * width * edge,
              tint(c, 0.775 + 0.27 * u + (edge === 0 ? 0.127 : 0)),
            );
            if (h && edge > -1) s.quad(q - 4, q - 3, q, q - 1);
          }
        }
      }
    }
  }
}

const pollen = rgb(0xf0a033);
export function bloom(s, r, x, y, z, h, c) {
  const a = r(0, TAU);
  const origin = vec(x, y - 0.012, z);
  const head = vec(x + Math.cos(a) * h * 0.22, y + h, z + Math.sin(a) * h * 0.22);
  cylinder(s, origin, head, h * 0.053, h * 0.031, rgb(0x79932a), 5);
  const size = h * r(0.29, 0.395);
  for (let i = 0; i < 5; i++) {
    const turn = a + (TAU * i) / 5,
      dx = Math.cos(turn),
      dz = Math.sin(turn);
    const length = size * r(0.9, 1.08);
    const tip = tint(c, r(0.94, 1.04));
    for (let j = 0; j < 6; j++) {
      const t = [0, 0.33, 0.59, 0.8, 0.94, 1][j],
        width = [0.11, 0.35, 0.42, 0.36, 0.22, 0.022][j];
      const lift = size * (t * (0.34 + 0.23 * Math.sin(turn)) - 0.15 * t * t);
      for (let side = -1; side <= 1; side++) {
        const col = blend(pollen, tip, smooth(0.13, 0.78, t));
        const k = s.point(
          head.x + length * t * dx - side * size * width * dz,
          head.y + lift + size * width * (side === 0 ? 0.19 : -0.06),
          head.z + length * t * dz + side * size * width * dx,
          tint(col, side === 0 ? 1 : 0.93),
        );
        if (j && side > -1) s.quad(k - 4, k - 3, k, k - 1);
      }
    }
  }
  const center = s.point(head.x, head.y + size * 0.37, head.z, rgb(0xffda57));
  for (let i = 0; i <= 8; i++) {
    const angle = (i * TAU) / 8;
    const k = s.point(
      head.x + Math.cos(angle) * size * 0.38,
      head.y + size * 0.1,
      head.z + Math.sin(angle) * size * 0.38,
      pollen,
    );
    if (i) s.tri(center, k, k - 1);
  }
}

// A shallow, upward light field holds a clump together. Only a little of the
// individual blade normal comes through. The roots carry their own occlusion.
const plantLight = `
  void main(){
    vec3 n=normalize(N);
    n*=sign(n.y);
    n=normalize(mix(vec3(0.,1.,0.),n,.22));
    vec3 lit=shade(C,n,.72);
    vec3 leaf=mix(lit,C,.18);
    gl_FragColor=vec4(leaf,.254+.24*smoothstep(.73,.92,C.r));
  }
`;
export function plantMaterial(pal) {
  return pal.paint(plantLight);
}

// One small mesh per habit, instanced only near the visible area. The
// surface beneath has the same painted strokes for the wider camera.
export function sod(group, pal) {
  const tufts = Array.from({ length: 4 }, (_, i) => {
    const r = random(6641 + i * 407),
      s = new Shape();
    const count = 5 + (i % 2);
    for (let j = 0; j < count; j++) {
      const spread = r(0.37, 1.088),
        a = (j % 2 ? -1 : 1) * r(0.094, 1.06) + 0.18 * Math.cos(2.4 * j);
      const offset = r(0.02, 0.23);
      const c = blend([0.897, 0.95, 0.89], [1.081, 1.04, 1.084], r());
      blade(
        s,
        Math.cos(a) * offset,
        0,
        Math.sin(a) * offset,
        a,
        r(0.76, 1.12),
        spread,
        r(0.177, 0.283),
        0.264 + spread * 0.628,
        c,
        true,
      );
    }
    return s.geometry();
  });
  const turf = pal.paint(
    plantLight,
    { growth: { value: 1 } },
    `
    #ifdef USE_INSTANCING
      P.y=instanceMatrix[3].y+(P.y-instanceMatrix[3].y)*growth;
    #endif
  `,
  );
  turf.vertexShader = 'uniform float growth;\n' + turf.vertexShader;
  const patches = new T.Group();
  patches.name = 'Sod • individual fans';
  const batches = new Scatter(patches, turf, 'Sod • leafy grass');
  const put = (r, x, y, z, size, color, lean) => {
    const g = tufts[Math.floor(r(0, tufts.length))];
    const dim = size * r(0.86, 1.12);
    const chunk = Math.floor(x / 6) + ',' + Math.floor(z / 6);
    batches.put(
      g,
      x,
      y - 0.016,
      z,
      dim,
      size * r(0.84, 1.16),
      dim,
      lean === undefined ? r(0, TAU) : lean + r(-0.47, 0.47),
      color,
      chunk,
    );
  };
  const build = () => {
    batches.build();
    group.add(patches);
    return (zoom) => {
      const f = smooth(16, 7.6, zoom);
      patches.visible = f > 0.035;
      turf.uniforms.growth.value = f;
    };
  };
  return { put, build, trim: (covered) => batches.removeWhere(covered) };
}

export function meadow(group, pal, land, grass, options) {
  const r = random(options.seed);
  const edge = random(options.seed + 455);
  // Repeat low fans under the canopy and let a few wash onto the sand.
  const edgeTypes = Array.from({ length: 4 }, () => {
    const clump = new Shape();
    tuft(clump, edge, 0, 0, 0, 1, [1, 1, 1]);
    return clump.geometry();
  });
  const fringe = new Scatter(group, pal.plants, 'Verge • woodland margins');
  const green = rgb(0x79a435),
    sun = rgb(0xa5c33f);
  const step = 0.104 / Math.sqrt(options.density);
  // Lay a continuous nap with an irregular, feathered margin on both sides.
  for (let side = 0; side < 4; side++) {
    const flowers = new Shape();
    const position = (d, t) => (side < 2 ? [t, side === 0 ? d : -d] : [side === 2 ? d : -d, t]);
    for (let i = -25.18; i <= 25.18; i += step) {
      const inner = 21.99 + (noise(i * 2.3, side) - 0.5) * 0.16;
      const outer = 25.01 + (noise(i * 1.7, side + 5) - 0.5) * 0.25;
      for (let j = 21.85; j < 25.27; j += step) {
        const along = i + r(-0.6, 0.6) * step,
          d = j + r(-0.56, 0.56) * step;
        if (side >= 2 && Math.abs(along) > 22.03) continue;
        const margin = Math.min(d - inner, outer - d);
        const falloff = smooth(-0.145, 0.16, margin);
        if (r() > 0.024 + falloff * 0.99) continue;
        const [x, z] = position(d, along);
        const tufting = noise(x * 2.34, z * 2.34);
        const height = options.height * (0.112 + 0.097 * tufting) * r(0.86, 1.2) * (0.61 + 0.39 * falloff);
        const tone = blend(green, sun, noise(x * 0.93, z * 0.93));
        const value = r(0.945, 1.048) * (1.02 - 0.072 * smooth(22, 25, d));
        // Neighbouring fans bend together. Break up the direction on
        // the smaller clumps beside the path and the forest.
        const lean = 2.34 + 2.96 * (noise(x * 0.79 + 13.1, z * 0.79 - 2.3) - 0.5) + 1.125 * (tufting - 0.5);
        grass.put(r, x, land.ground(x, z), z, height, tint(tone, value), lean);
      }
    }
    for (let i = 0; i < (side === 0 ? 92 : 68); i++) {
      const along = edge(-25, 25);
      const start =
        side === 0 ? 25.03 : 25.45 + noise(along * 0.74, side) * 0.95 + (side === 3 ? edge(0, 2.8) : 0);
      const radius = edge(0.26, 0.72);
      const leaves = side === 0 ? edge(4, 10) : edge(4, 12);
      for (let j = 0; j < leaves; j++) {
        const d = start + edge(-0.43, 0.61) * radius;
        const [x, z] = position(d, along + edge(-radius, radius));
        if (side === 3 && land.path(x, z) < 0.79) continue;
        const y = land.ground(x, z);
        const h = edge(0.57, 1.23) * (side === 0 ? edge(0.066, 0.121) : edge(0.13, 0.32));
        const color = blend(rgb(0x709133), rgb(0xa9bd40), edge());
        const g = edgeTypes[Math.floor(edge(0, edgeTypes.length))];
        fringe.put(g, x, y - 0.012, z, h, h, h, edge(0, TAU), color);
      }
    }
    for (let i = 0; i < 11; i++) {
      const along = r(-23.5, 23.5),
        across = r(22.2, 24.76),
        count = Math.floor(r(2, 5));
      const c = r() < 0.81 ? rgb(0xffd755) : rgb(0xffecaa);
      for (let j = 0; j < count; j++) {
        const [x, z] = position(across + r(-0.19, 0.19), along + r(-0.4, 0.4));
        const y = land.ground(x, z),
          height = r(0.147, 0.224) * options.height;
        tuft(flowers, r, x, y, z, height * 0.92, rgb(0x88ae37));
        bloom(flowers, r, x, y, z, height, c);
      }
    }
    flowers.add(group, pal.plants, 'Meadow • buttercups and folded leaves');
  }
  const flowers = new Shape();
  for (let i = 0; i < 192; i++) {
    const x = r(-33, -25.18),
      z = r(-18, 23);
    if (land.path(x, z) < 0.82) continue;
    const c = r() < 0.74 ? rgb(0xffd44f) : rgb(0xffefb8);
    const flowering = r() < 0.21;
    for (let j = 0; j < 4; j++) {
      const px = x + r(-0.22, 0.22),
        pz = z + r(-0.23, 0.23),
        y = land.ground(px, pz);
      tuft(flowers, r, px, y - 0.015, pz, r(0.091, 0.175), rgb(0x93b532));
      if (flowering && j < 2) bloom(flowers, r, px, y, pz, r(0.115, 0.182), c);
    }
  }
  flowers.add(group, pal.plants, 'Meadow • buttercups and folded leaves');
  return visibleInstances(fringe.build());
}
