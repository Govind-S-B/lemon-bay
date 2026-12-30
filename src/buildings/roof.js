import { Shape } from '../rendering/meshes.js';
import { stitch, shade } from './sculpt.js';
import { piece } from '../rendering/geometry.js';
import { ROOF } from './timberline.js';

// Two pitched planes with a short tangent arc at the fold. Keep a wide
// quiet middle to each plane and put the turn of the light at the edges.
export function foldedRoof(p, color, left, right, back, front, bays, [high, low, ridge = 0, eave = low]) {
  const west = ridge - left, east = right - ridge;
  const rise = (high - low) / west, fall = (high - eave) / east;
  const shoulder = 0.329 * Math.min(west, east);
  const thickness = 0.174 * Math.hypot(1, 0.65 * Math.max(rise, fall));
  function height(x, z) {
    const u = x - ridge, d = Math.abs(u);
    const fold = d < shoulder ? (shoulder + (u * u) / shoulder) / 2 : d;
    const run = u < 0 ? west : east;
    const crown = 0.061 * (1 - (u / run) ** 2) + 0.029 * (1 - ((2 * z - back - front) / (front - back)) ** 2);
    return high + thickness - 0.048 + crown + ((rise - fall) * u - (rise + fall) * fold) / 2;
  }

  // Walk the two faces of a continuous sheet, then roll the edge around
  // their common perimeter. Each rib dies away before it reaches the roll.
  const over = 0.104, radius = 0.253, edge = 0.058;
  const a = left - over + radius,
    b = right + over - radius;
  const end = front + over - radius,
    start = back - over + radius;

  // A column is a line from one gable to the other. The end columns
  // turn the corners in plan so that the long eaves stay straight.
  const columns = [
    [a, 0, 1],
    [(a + ridge - shoulder) / 2, 0, 1],
  ];
  for (let i = -4; i <= 4; i++) columns.push([ridge + (shoulder * i) / 4, 0, 1]);
  columns.push([(b + ridge + shoulder) / 2, 0, 1], [b, 0, 1]);
  for (let i = 1; i <= 5; i++) {
    const t = (i * Math.PI) / 10, dx = Math.sin(t), dz = Math.cos(t);
    columns.unshift([a, -dx, dz]);
    columns.push([b, dx, dz]);
  }

  // Distance along the roof, local camber and colour. Each shallow
  // channel crosses the ridge without a join or an extra piece of trim.
  const rows = [];
  function row(t, lip, tint) {
    const u = 1 - 2 * t;
    // Keep the seams parallel until the corners of the outermost bays.
    rows.push([end - t * (end - start), u, u ** 5, lip, tint]);
  }
  row(0, 0, 1);
  for (let i = 0; i < bays; i++) {
    row((i + 0.5) / bays, 0.014, 1.016);
    if (i + 1 < bays) {
      row((i + 0.883) / bays, 0.003, 0.998);
      row((i + 1) / bays, -0.007, 0.838);
      row((i + 1.117) / bays, 0.003, 0.998);
    }
  }
  row(1, 0, 1);
  function vertex(k, inset, depth, light) {
    const [base, dx, dz] = columns[k % width];
    const [z0, u, taper, lip, tint] = rows[Math.floor(k / width)];
    const r = radius - inset;
    const x = base + dx * r;
    const z = z0 + r * (u - (1 - dz) * taper);
    const fade = Math.max(0, 1 - depth / edge) * (0.48 + 0.52 * dz);
    return shade(roof, x, height(x, z) - depth + fade * lip, z, light * (1 + fade * (tint - 1)));
  }

  const width = columns.length, size = rows.length * width;
  const half = [];
  for (let i = 0; i < width - 1; i++) half.push(i);
  for (let i = width - 1; i < size - 1; i += width) half.push(i);
  const rim = half.concat(half.map(i => size - 1 - i));
  const roof = new Shape(2 * size + 4 * rim.length);
  function face(top) {
    const offset = roof.p.length / 3;
    for (let k = 0; k < size; k++) vertex(k, edge, top ? 0 : thickness, top ? 1 : 0.68);
    stitch(roof, width, rows.length - 1, false, !top);
    return rim.map(k => offset + k);
  }
  let last = face(true);
  function join(next) {
    for (let i = 0; i < last.length; i++) {
      const k = (i + 1) % last.length;
      roof.quad(last[i], next[i], next[k], last[k]);
    }
    last = next;
  }
  const roll = edge * 0.29;
  for (const [inset, depth, light] of [
    [roll, roll, 1],
    [0, edge, 0.89],
    [0, thickness - edge, 0.718],
    [roll, thickness - roll, 0.73],
  ])
    join(rim.map(k => vertex(k, inset, depth, light)));
  join(face(false));
  piece(p, roof.geometry(), color, 0, 0, 0, ROOF, 0);
  return { height, thickness };
}
