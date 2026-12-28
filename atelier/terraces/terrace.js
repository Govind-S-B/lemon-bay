import { group, piece, rod, WOOD, STONE, LEAF } from '../../game/objects/kit.js';
import { surface, sweep, rings, tone, bead } from '../../game/objects/sculpt.js';
import { Shape, mix, random } from '../../scenery/core.js';

// Limewash, the dark of an open room, cut cedar and three local clays.
export const lime = 0xffeacb,
  plaster = 0xf9dfb4,
  night = 0x382938,
  wood = 0x995339,
  honey = 0xcd7d43,
  terracotta = 0xc44832,
  brick = 0xad4836,
  spruce = 0x28746e,
  blue = 0x2b7292,
  pale = 0xf9e6bd,
  red = 0xcf3d31;

// Each course is laid out around four eased corners. The walls stay planar
// between them. In particular, a tall window has the same corner arc as a
// squat one of the same width. Courses can taper, lean, or end in a gable.
function perimeter(w, d, r, m) {
  const points = [];
  for (let k = 0; k < 4; k++) {
    const sx = k < 2 ? 1 : -1,
      sz = k === 0 || k === 3 ? 1 : -1;
    for (let i = 0; i <= m; i++) {
      const a = ((k + i / m) * Math.PI) / 2;
      points.push([sx * (w / 2 - r) + r * Math.sin(a), sz * (d / 2 - r) + r * Math.cos(a)]);
    }
  }
  return points;
}

export function courses(parent, color, rows, finish = 0, { bend, corners = 3, subdivisions = 1 } = {}) {
  const points = rows.map(([h, w, d, radius, value = 1, dx = 0, dz = 0], j) => {
    const p = perimeter(w, d, Math.min(w / 2.01, d / 2.01, radius), corners);
    const loop = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length];
      const steps = (i + 1) % (corners + 1) ? 1 : subdivisions;
      for (let k = 0; k < steps; k++) {
        const x = mix(a[0], b[0], k / steps) + dx,
          z = mix(a[1], b[1], k / steps) + dz;
        loop.push([x, h + (bend ? bend(x, z, j) : 0), z, tone(value)]);
      }
    }
    return loop;
  });
  const n = points[0].length;
  return surface(
    parent,
    color,
    n,
    rows.length - 1,
    (u, v) => points[Math.round(v * (rows.length - 1))][Math.round(u * n)],
    finish,
    true,
  );
}

// A small flat chamfer along the edges and a broad radius in plan.
export function slab(parent, color, x, y, z, w, h, d, r = 0.08, e = 0.027, finish = 0) {
  const k = Math.min(w * 0.22, h * 0.4, d * 0.22, e),
    R = Math.max(k * 1.075, r);
  const top = h / 2,
    a = w - 2 * k,
    b = d - 2 * k;
  const mesh = courses(
    parent,
    color,
    [
      [-top, 0.002, 0.002, 0.001],
      [-top, a, b, R - k],
      [-top + k, w, d, R],
      [top - k, w, d, R],
      [top, a, b, R - k],
      [top, 0.002, 0.002, 0.001],
    ],
    finish,
  );
  mesh.position.set(x, y, z);
  return mesh;
}

export function panel(p, color, x, y, z, w, h, d, r, finish = 0) {
  const b = slab(p, color, x, y, z, w, d, h, r, Math.min(0.015, d * 0.26), finish);
  b.rotation.x = Math.PI / 2;
  return b;
}

// Roof height is evaluated in one coordinate system for the shells,
// rafters and tiles. A slight sag between gables bends every course.
function roofLine(w, d, eave, height, ridge, sweep) {
  return (x, z) => {
    const t = Math.abs((x - ridge) / (((x < ridge ? -1 : 1) * w) / 2 - ridge));
    return eave + height * (1 - t) * (1 - sweep * t) + 0.044 * (((z * 2) / d) ** 2 - 1);
  };
}

export function cottage(
  parent,
  {
    width: w,
    depth: d,
    eave,
    rise,
    ridge = 0,
    curve = 0.17,
    overhang: e = 0.2,
    tiles,
    wall = lime,
    sill = 0xb7967b,
    pitch = 0.47,
  },
) {
  const width = w + 2 * e,
    depth = d + 2 * e;
  const line = roofLine(width, depth, eave, rise, ridge, curve);
  const r = Math.min(0.357, w * 0.178, d * 0.178);
  courses(
    parent,
    wall,
    [
      [0.16, w + 0.091, d + 0.074, r, 0.84],
      [0.34, w + 0.045, d + 0.024, r, 0.976],
      [eave - 0.17, w - 0.048, d - 0.037, r, 1.018],
      [-0.022, w - 0.019, d - 0.034, r * 0.97, 0.9],
    ],
    0,
    { subdivisions: 13, bend: (x, z, j) => (j === 3 ? line(x, z) : 0) },
  );
  slab(parent, sill, 0, 0.125, 0, w + 0.105, 0.255, d + 0.105, r + 0.019, 0.045, STONE);
  roof(parent, width, depth, line, tiles, ridge, pitch);
}

// A pantile has a convex roll, a shallow pan and a cut lip. The shadow
// at the overlap is carried on its underside, not drawn across the roof.
export function roof(parent, w, d, line, color, ridge = 0, pitch = 0.47, half = false) {
  const rand = random(Math.round(w * 777));
  const columns = Math.max(3, Math.round(d / pitch)),
    gutter = d / columns;
  const geom = new Shape();
  const cross = [
    [-0.514, 0.011, 0.772],
    [-0.457, 0.109, 0.957],
    [-0.35, 0.186, 1.027],
    [-0.203, 0.178, 1.032],
    [-0.073, 0.094, 0.98],
    [0.064, 0.023, 0.92],
    [0.264, 0.001, 0.957],
    [0.465, 0.025, 0.946],
    [0.513, 0.071, 0.86],
  ];
  for (const side of half ? [1] : [-1, 1]) {
    const run = side * w * 0.5 - ridge;
    const rows = Math.max(
      1,
      Math.round(Math.hypot(run, line(ridge, 0) - line(w * 0.5 * side, 0)) / (pitch * 1.41)),
    );
    const xAt = (t) => ridge + run * t;
    surface(
      parent,
      wood,
      3,
      8,
      (u, v) => {
        const x = xAt(v * 0.981),
          z = (u - 0.5) * side * d * 0.97;
        return [x, line(x, z) - 0.107, z, tone(0.78)];
      },
      WOOD,
      false,
      true,
    );
    // End grain on both gables and a dark soffit below the eaves.
    for (const end of [-1, 1]) {
      surface(
        parent,
        wood,
        4,
        8,
        (u, v) => {
          const x = xAt(v * 0.975),
            z = end * d * 0.485;
          const [y, inset, light] = [
            [-0.12, 0.035, 0.7],
            [-0.108, 0.008, 0.92],
            [-0.091, 0, 1.03],
            [0.011, 0, 1.03],
            [0.016, 0.014, 0.8],
          ][Math.round(u * 4)];
          return [x, line(x, z) + y, z - end * inset, tone(light)];
        },
        WOOD,
        false,
        side * end > 0,
      );
    }
    surface(
      parent,
      0x693827,
      2,
      8,
      (u, v) => {
        const x = xAt(v * 0.98),
          z = side * d * 0.485 * (2 * u - 1);
        return [x, line(x, z) - 0.007, z];
      },
      0,
    );
    surface(
      parent,
      0x77392a,
      3,
      1,
      (u, v) => {
        const x = xAt(0.98),
          z = side * d * 0.485 * (2 * u - 1);
        return [x, line(x, z) + 0.015 - 0.135 * v, z];
      },
      WOOD,
    );
    for (let j = 0; j < rows; j++) {
      for (let k = 0; k < columns; k++) {
        const z0 = (k + 0.5) * gutter - d / 2,
          tone0 = rand(0.943, 1.039);
        const start = (j ? j - 0.115 : -0.015) / rows,
          tail = (j + rand(0.976, 1.038)) / rows;
        const drop = rand(0.005, 0.021);
        const section = [
          [start, 0.019, 0.73],
          [mix(start, tail, 0.5), 0.051, 0.991],
          [tail - 0.026 / rows, 0.087, 1.048],
          [tail, 0.066, 1.035],
          [tail, 0.012, 0.735],
          [tail - 0.033 / rows, -0.004, 0.53],
        ];
        for (let i = 0; i < section.length; i++) {
          const [f, lift, shade] = section[i];
          for (let m = 0; m < cross.length; m++) {
            const [offset, convex, lum] = cross[side > 0 ? m : cross.length - m - 1];
            const z = z0 + offset * gutter,
              x = xAt(f - (0.057 * (2 * offset) ** 4) / rows);
            const y = line(x, z) + lift + convex * gutter * (i >= 1 && i <= 3 ? 1 : 0.32) + drop;
            const index = geom.point(x, y, z, tone(tone0 * shade * lum));
            if (i && m) geom.quad(index - cross.length - 1, index - cross.length, index, index - 1);
          }
        }
      }
    }
  }
  piece(parent, geom.geometry(), color, 0, 0, 0);
  if (!half) {
    const segments = Math.max(2, Math.round(d / 0.71));
    for (let i = 0; i < segments; i++) {
      const a = d * (i / segments - 0.5),
        b = a + d / segments;
      const p = (t) => line(ridge, t);
      sweep(
        parent,
        color,
        [
          [ridge, p(a) + 0.029, a - 0.026, 0.103, 0.084, 0.78],
          [ridge, p(a) + 0.04, a - 0.003, 0.133, 0.121, 0.994],
          [ridge, p(b) + 0.042, b, 0.146, 0.135, 1.09],
          [ridge, p(b) + 0.044, b + 0.038, 0.13, 0.11, 1.08],
          [ridge, p(b) + 0.037, b + 0.039, 0.001, 0.001, 0.822],
        ],
        0,
        { normal: [0, 1, 0], sides: 10, steps: 1, shape: 0.76 },
      );
    }
  }
}

export function slit(parent, x, y, z, w, h, color = night) {
  panel(parent, 0xce9967, x, y, z, w + 0.105, h + 0.096, 0.077, 0.54 * w);
  panel(parent, color, x, y, z + 0.04, w, h, 0.061, 0.445 * w);
}

export function door(parent, x, z, color = spruce, w = 0.73, h = 1.36) {
  const p = group(parent, x, 0.161, z);
  panel(p, wood, 0, h / 2, 0.008, w + 0.139, h + 0.1, 0.131, w * 0.36, WOOD);
  panel(p, night, 0, h / 2 - 0.042, 0.075, w + 0.04, h + 0.094, 0.053, w * 0.33);
  panel(p, color, 0, h / 2 - 0.054, 0.107, w - 0.035, h + 0.036, 0.05, w * 0.31);
  panel(p, night, 0, h * 0.671, 0.134, 0.626 * w, h * 0.33, 0.038, w * 0.146);
  panel(p, 0x7b4c2e, 0.037, h * 0.501, 0.162, 0.658 * w, 0.088, 0.035, 0.021, WOOD).rotation.z = 0.421;
  bead(p, 0xffb141, w * 0.314, 0.38 * h, 0.163, 0.056, 0.059, 0.058, 0);
  slab(p, 0xd7ba95, 0, -0.067, 0.165, w + 0.267, 0.187, 0.522, 0.127, 0.03, STONE);
}

// Leaves bend along their midribs. Flat outer fans frame the smaller
// upright pair at the centre, like the leaf clusters on the tree crowns.
export function sprig(parent, x, y, z, size, seed = 1) {
  const p = group(parent, x, y, z, seed);
  p.scale.setScalar(size);
  const rand = random(997 * seed + 104);
  for (let i = 0; i < 9; i++) {
    const ang = i * 2.399,
      a = Math.sin(ang),
      b = Math.cos(ang),
      len = rand(0.408, 0.658);
    const lift = i < 5 ? rand(0.116, 0.316) : rand(0.41, 0.734);
    const reach = len * (i < 5 ? 1 : 0.59);
    const tint = i < 5 ? (i % 2 ? 0x4b8836 : 0x438043) : i % 2 ? 0x84b93b : 0x749f2c;
    sweep(
      p,
      tint,
      [
        [0, 0, 0, 0.049, 0.034, 0.62],
        [a * reach * 0.47, lift * 0.79 + 0.052, b * reach * 0.47, 0.154, 0.055, 0.889],
        [a * reach * 0.81, lift + 0.053, b * reach * 0.81, 0.146, 0.051, 1.028],
        [a * reach, lift - 0.038, b * reach, 0.043, 0.026, 1.084],
        [a * reach * 1.04, lift - 0.085, b * reach * 1.04, 0.002, 0.001, 1.067],
      ],
      LEAF,
      { sides: 6, steps: 2, normal: [0, 1, 0] },
    );
  }
  return p;
}

export function pot(parent, x, y, z, size, color = terracotta, blossom) {
  const p = group(parent, x, y, z);
  p.scale.setScalar(size);
  rings(
    p,
    color,
    [
      [0, 0.208, 0.208],
      [0.039, 0.236, 0.236],
      [0.214, 0.294, 0.294],
      [0.379, 0.274, 0.274],
      [0.403, 0.306, 0.306],
      [0.466, 0.305, 0.305],
      [0.482, 0.266, 0.266],
      [0.407, 0.214, 0.214],
    ],
    0,
    { segments: 11, steps: 1, shape: 0.92 },
  );
  bead(p, 0x523422, 0, 0.411, 0, 0.24, 0.043, 0.237, 0);
  sprig(p, 0, 0.426, 0, 0.861);
  if (blossom) {
    for (let j = 0; j < 3; j++) {
      const a = j * 2.399,
        b = [0.986, 1.192, 0.882][j],
        dx = Math.sin(a) * 0.216,
        dz = Math.cos(a) * 0.237;
      rod(p, 0x659430, [0, 0.425, 0], [dx, b, dz], 0.021, LEAF, 0.017, 5);
      const head = group(p, dx, b, dz, a);
      head.rotation.x = 0.546;
      for (let k = 0; k < 5; k++) {
        const flower = group(head, 0, 0, 0, k * Math.PI * 0.4);
        bead(flower, blossom, 0, 0.017, 0.086, 0.073, 0.039, 0.086, 0, 6).rotation.x = -0.245;
      }
      bead(head, 0xffc72b, 0, 0.056, 0, 0.068, 0.041, 0.066, 0, 6);
    }
  }
  return p;
}
