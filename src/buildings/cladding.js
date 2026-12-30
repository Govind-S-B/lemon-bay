import { Shape, TAU, mix, soften } from '../rendering/meshes.js';
import { shade, stitch, rings } from './sculpt.js';
import { foldedRoof } from './roof.js';
import { slab, ware } from './plaster.js';
import { drum, rod, piece, box, group, joint, STONE, lathe, relief, ball } from '../rendering/geometry.js';
import { ash, pine, dusk, sun, LIT, FOLDED, WOODGRAIN, WHITEWASH } from './timberline.js';

// Workshop models share the timber palette for pine, iron and bark,
// and the plaster palette for ink.
export { knots } from '../rendering/knots.js';
export { TAU, vec, random, smooth, mix, clamp } from '../rendering/meshes.js';
export {
  both, group, joint, ball, box, beam, rod, band, drum, lathe, pipe, ring,
  STONE, GOLD, LEAF, CANVAS, WOOD, TEXTILE, oak,
} from '../rendering/geometry.js';
export { milk, teal, ink, cedar, slab, ware, step } from './plaster.js';
export { rings, shade, surface, sweep, bead } from './sculpt.js';
export {
  roofColors, ash, iron, zinc, pine, spruce, bark, shell, dusk, sun,
  WOODGRAIN, FOLDED, LIT, WHITEWASH, FLUME,
} from './timberline.js';

// A common bay width sets the rhythm of the hall, shed and bakehouse.
export const boardWidth = 0.177;

function board(finish, bevel = 0.011) {
  return function plank(p, color, x, y, z, w, h, d, edge = bevel) {
    return box(p, color, x, y, z, w, h, d, edge, finish);
  };
}
export const plank = board(WOODGRAIN), plate = board(FOLDED, 0.005), lining = board(LIT);

// Repeat a fitting around the face of a wheel, dial or slice.
export function spokes(p, count, draw) {
  for (let i = 0; i < count; i++) {
    const arm = group(p);
    arm.rotation.z = (i * TAU) / count;
    draw(arm, i);
  }
}

// Evenly spaced rods join two circles on the same vertical axis.
export function struts(p, color, count, r0, y0, r1, y1, base, end, finish, sides) {
  for (let i = 0; i < count; i++) {
    const a = (i * TAU) / count, x = Math.sin(a), z = Math.cos(a);
    rod(p, color, [r0 * x, y0, r0 * z], [r1 * x, y1, r1 * z], base, finish, sides, end);
  }
}

// Turn a centred profile around the local upright.
export function vessel(p, color, finish, sides, profile) {
  return lathe(p, color, 0, 0, 0, profile, finish, sides);
}

// A front-facing disc for clock faces, crests and coins.
export function disc(parent, c, z, r, d, finish = 0, sides = 14, edge = 0.032) {
  drum(parent, c, 0, 0, z, r, d, r, finish, sides, edge).rotation.x = TAU / 4;
}

export function scaled(parent, size, x, y, z, turn) {
  const node = group(parent, x, y, z, turn);
  node.scale.setScalar(size);
  return node;
}

// A basket and its rims follow the same bend at each corner.
export function wicker(shape, segments) {
  const weave = { shape, segments, steps: 1 };
  return (p, color, rows) => rings(p, color, rows, WOODGRAIN, weave);
}

export function motif(p, color, z, d, bevel, finish, outline) {
  return relief(p, color, 0, 0, z, outline, d, bevel, finish);
}

// A single faceted shell is enough for grain, crumbs and tiny leaves.
export function fleck(p, color, x, y, z, w, h, d, finish = WHITEWASH) {
  return ball(p, color, x, y, z, w, h, d, finish, 0);
}

// A centred layer of a vertical stack.
export function tier(p, c, y, rb, h, rt, finish, n, edge) {
  drum(p, c, 0, y, 0, rb, h, rt, finish, n, edge);
}

export function part(parent, name, ...pose) {
  const node = joint(parent, ...pose);
  node.name = name;
  return node;
}

export function hidden(parent, name = '', ...pose) {
  const node = part(parent, name, ...pose);
  node.visible = false;
  return node;
}

// Hand-held props and the coach share this order of rotations.
export function carry(node, point, yaw = point.yaw) {
  node.position.copy(point);
  node.rotation.set(point.tilt ?? point.pitch, yaw, point.bank ?? 0, 'YXZ');
}

// Express an offset from a moving grip or spout in its parent's frame.
// Handle scale before this step if the object can shrink.
export function fromPart(node, offset) {
  return offset.applyQuaternion(node.quaternion).add(node.position);
}

// A falling part travels horizontally at a steady pace while its drop accelerates.
export function fall(p, to, t, drop = t * t) {
  p.set(mix(p.x, to.x, t), mix(p.y, to.y, drop), mix(p.z, to.z, t));
}

export function jet(node, amount, drop = 1) {
  node.visible = amount > 0.01;
  node.scale.set(amount, drop, amount);
}

// Inset the joints a little, with wider boards between openings.
// Across a board the two recessed seams stay at a fixed light level.
const boardProfile = [
  [0, -0.004, 0], [0.079, 0, 1], [0.5, 0.003, 1.016], [0.921, 0, 1], [1, -0.004, 0],
];
const levels = [1, 0.965, 1.022, 0.98, 1.016, 0.99];

// The wide cheeks of a corner take most of the turn. Shallow joints
// leave the centre of each board in one light, even at village scale.
// Each face takes openings [from, to, sill, head] in local units, from
// bottom to top. In a gable, head can vary along the cut for an arch.
// Gables give [peak height, left eave, ridge x, right eave].
// Omit the last two for a centred ridge with equal eaves.
export function workshop(p, wood, roof, {
  right, left = -right, front, back = -front,
  floor, radius, gable,
  bays = 4, entry, east = [], west = [],
}) {
  const { height, thickness } = foldedRoof(p, roof, left, right, back, front, bays, gable);
  const wall = new Shape(240 * bays); // Initial timber capacity, including the lips around openings.

  // Turn the foot under the body and let reflected light reach the heel.
  function column(join, x, z, nx, nz, tint, low, high) {
    const y = typeof low === 'function' ? low(x) : low;
    const foot = y === floor;
    function point(at, inset, light) {
      return shade(wall, x - nx * inset, at, z - nz * inset, light * tint);
    }
    const first = point(y, foot ? 0.081 : 0, foot ? 0.76 : 0.96);
    if (foot) {
      point(floor + 0.034, 0.024, 0.88);
      point(floor + 0.111, 0, 0.97);
    }
    if (high === undefined) {
      // Run the timber just into the soffit, even along the recessed seams.
      const top = height(x, z) - thickness + 0.043;
      point(Math.max(y + 0.018, top - 0.15), 0, 0.965);
      point(top, 0.015, 0.76);
    } else point(high, 0, 1);
    if (join) stitch(wall, wall.p.length / 3 - first, 1, false, true);
  }

  let count = 0;
  function run(from, to, nx, nz, edge, cuts) {
    const along = nz || -nx;
    const stops = [...new Set([from, to, ...cuts.flatMap(([a, b]) => [a, b])])].sort((a, b) => (a - b) * along);
    for (let j = 1; j < stops.length; j++) {
      const a = stops[j - 1],
        b = stops[j];
      const holes = cuts.filter(([l, r]) => l < (a + b) / 2 && r > (a + b) / 2);
      const n = Math.max(1, Math.round(Math.abs(b - a) / 0.295));
      const step = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const light = levels[count++ % levels.length];
        function course(low, high) {
          for (const [t, out, gain] of boardProfile) {
            const u = a + (i + t) * step;
            const tint = gain ? light * gain : 0.84;
            column(t > 0, nz ? u : edge + nx * out, nx ? u : edge + nz * out, nx, nz, tint, low, high);
          }
        }
        let start = floor;
        for (const [, , bottom, head] of holes) {
          if (start !== bottom) course(start, bottom);
          start = head;
        }
        course(start);
      }
    }
  }
  const x0 = left + radius, x1 = right - radius;
  const z0 = back + radius, z1 = front - radius;
  run(x0, x1, 0, 1, front, entry);
  run(z1, z0, 1, 0, right, east);
  run(x1, x0, 0, -1, back, []);
  run(z0, z1, -1, 0, left, west);
  for (const [cx, cz, turn] of [[x1, z1, 0], [x1, z0, 1], [x0, z0, 2], [x0, z1, 3]]) {
    const segments = 8;
    for (let i = 0; i <= segments; i++) {
      const a = ((turn + i / segments) * TAU) / 4;
      const nx = Math.sin(a),
        nz = Math.cos(a);
      const seam = i === 0 || i === segments;
      const r = radius - (seam ? 0.004 : 0);
      column(i > 0, cx + r * nx, cz + r * nz, nx, nz, seam ? 0.84 : 1, floor);
    }
  }
  piece(p, wall.geometry(), wood, 0, 0, 0, WOODGRAIN);
  return height;
}

// Section through the rounded lip of a cut-out. Width and height refer
// to the carpenter's opening. A small return covers its square corners.
export function reveal(p, c, x, y, z, w, h, r, depth, finish = WOODGRAIN) {
  const lip = Math.min(0.061, 0.089 * h);
  const outside = Math.max(lip, 0.31 * r);
  const row = (at, d, value) => [at, w + 2 * d, h + 2 * d, r + d, value];
  ware(p, c, x, y, z, [
    row(-0.032, outside, 0.79),
    row(0.014, outside, 0.96),
    row(0.037, outside - 0.014, 1.055),
    row(0.044, 0, 1.056),
    row(0.033, -lip * 0.62, 0.987),
    row(0.007, -lip * 0.78, 0.91),
    row(-depth, -lip * 0.78, 0.74),
  ], finish).rotation.x = TAU / 4;
}

// Set the glass a little behind the rim. A sliver of dark wood between
// it and the light makes the opening readable from across the village.
export function slot(p, x, y, z, length, h, angle) {
  const light = group(p, x, y, z, angle);
  reveal(light, 0x4e3935, 0, 0, 0, length, h, h * 0.291, 0.056, FOLDED);
  plank(light, dusk, 0, 0, -0.138, length, h, 0.054, 0.017);
  panel(light, sun, 0, 0, -0.049, length - 0.094, h - 0.07, 0.028, h * 0.21, LIT);
  panel(light, ash, 0.166 * length, 0, -0.007, 0.048, h - 0.02, 0.062, 0.019, FOLDED);
}

export function panel(p, c, x, y, z, w, h, d, r, finish = WOODGRAIN) {
  const board = slab(p, c, x, y, z - d / 2, w, d, h, r, finish, 0.025);
  board.rotation.x = TAU / 4;
  board.userData.axis = w > h ? 0 : 2;
}

// Recessed boards take one light level per strip.
export function litBoards(p, colors, y, z, w, h, d, edge = 0.004) {
  for (let i = 0; i < colors.length; i++) lining(p, colors[i], 0, y(i), z, w, h, d, edge);
}

// All trade windows have a real opening in the boards. The sill extends
// through the reveal, with a warm recess and a strip of light at the lip.
export function counter(p, front, [left, right, sill, head], trim) {
  const depth = 0.39;
  const q = group(p, (left + right) / 2, sill, front);
  const w = right - left,
    h = head - sill;
  reveal(q, trim, 0, h / 2, 0, w, h, 0.153, depth);
  plank(q, dusk, 0, h / 2, -depth - 0.054, w, h, 0.116, 0.016);
  const colors = [0xad6234, 0xe9984b, 0xffc473, 0xffcf8a, 0xfbbb63, 0xd88c41];
  const height = h / colors.length;
  litBoards(q, colors, (i) => height * (i + 0.5), -depth, w - 0.068, height - 0.005, 0.036, 0.006);
  slab(q, pine, 0, 0.009, 0, w + 0.207, 0.097, depth * 2.2, 0.118, WOODGRAIN, 0.023);
  return group(q, 0, 0.106);
}

// Rough-cut flags are bedded independently. A few subtle planes in the
// edge catch the same light as the surrounding worn stones.
export function flagstone(p, c, h, corners) {
  // Ease each corner by a fraction of the two adjacent edges.
  function tangent([ax, az], [bx, bz]) {
    const x = bx - ax, z = bz - az;
    const t = Math.min(0.39, 0.119 / Math.hypot(x, z));
    return [x * t, z * t];
  }
  const rim = [];
  let [ax, az] = tangent(corners[0], corners.at(-1));
  let cx = 0, cz = 0;
  for (let i = 0; i < corners.length; i++) {
    const point = corners[i];
    const [bx, bz] = tangent(point, corners[i + 1] || corners[0]);
    for (const t of [0, 1 / 3, 2 / 3, 1]) {
      const x = point[0] + ax * (1 - t) ** 2 + bx * t * t;
      const z = point[1] + az * (1 - t) ** 2 + bz * t * t;
      rim.push(x, z);
      cx += x;
      cz += z;
    }
    ax = -bx;
    az = -bz;
  }
  const n = rim.length / 2;
  cx /= n;
  cz /= n;
  const field = new Shape(4 * n + 1);
  function course(y, cut, value) {
    for (let k = 0; k < n; k++) {
      const x = rim[2 * k],
        z = rim[2 * k + 1];
      const dx = cx - x,
        dz = cz - z;
      const r = cut / Math.hypot(dx, dz);
      const m = shade(field, x + r * dx, y, z + r * dz, value);
      const next = k === n - 1 ? m + 1 - n : m + 1;
      if (m >= n) field.quad(m - n, m, next, next - n);
    }
  }
  course(-0.022, 0.009, 0.72);
  course(h - 0.041, 0, 0.92);
  course(h - 0.012, 0.012, 0.981);
  course(h, 0.046, 1);
  const top = shade(field, cx, h + 0.004, cz);
  for (let k = 0; k < n; k++) field.tri(top, 3 * n + ((k + 1) % n), 3 * n + k);

  // Each face keeps its own lighting plane. Let a small amount of the adjacent
  // normals through at the edges, like the ground edge of a carved toy.
  const indexed = field.geometry();
  const { normal: vertex, ...attributes } = indexed.attributes;
  indexed.attributes = attributes;
  const g = indexed.toNonIndexed();
  g.computeVertexNormals();
  soften(g, 0.566, (edge, i) => edge.fromBufferAttribute(vertex, indexed.index.array[i]));
  piece(p, g, c, 0, 0, 0, STONE);
}
