import { Shape } from '../../scenery/core.js';
import { tone, sq } from './sculpt.js';
import { piece } from './kit.js';
import { ROOF } from './timberline.js';

// Two pitched planes with a short tangent arc at the fold. Keep a wide
// quiet middle to each plane and put the turn of the light at the edges.
function roofProfile([left, low], [ridge, high], [right, eave], back, front) {
  const rise = (high - low) / (ridge - left);
  const fall = (high - eave) / (right - ridge);
  const shoulder = 0.329 * Math.min(ridge - left, right - ridge);
  const thickness = 0.174 * Math.hypot(1, 0.65 * Math.max(rise, fall));
  function height(x, z) {
    const u = x - ridge;
    const fold = Math.abs(u) < shoulder ? (shoulder + (u * u) / shoulder) / 2 : Math.abs(u);
    const run = u < 0 ? ridge - left : right - ridge;
    const crown = 0.061 * (1 - sq(u / run)) + 0.029 * (1 - sq((2 * z - back - front) / (front - back)));
    return high + thickness - 0.048 + crown + ((rise - fall) * u - (rise + fall) * fold) / 2;
  }
  return { height, thickness, shoulder };
}

// Walk the two faces of a continuous sheet, then roll the edge around
// their common perimeter. Each rib dies away before it reaches the roll.
export function foldedRoof(p, color, left, ridge, right, back, front, bays) {
  const { height, thickness, shoulder } = roofProfile(left, ridge, right, back, front);
  const roof = new Shape();
  const [peak] = ridge;
  const over = 0.104,
    radius = 0.253,
    edge = 0.058;
  const lo = left[0] - over,
    hi = right[0] + over;
  const a = lo + radius,
    b = hi - radius;
  const end = front + over - radius,
    start = back - over + radius;

  // A column is a line from one gable to the other. The end columns
  // turn the corners in plan so that the long eaves stay straight.
  const columns = [];
  for (let i = 5; i > 0; i--) columns.push([a, -Math.sin((i * Math.PI) / 10), Math.cos((i * Math.PI) / 10)]);
  for (const x of [a, (a + peak - shoulder) / 2]) columns.push([x, 0, 1]);
  for (let i = -4; i <= 4; i++) columns.push([peak + (shoulder * i) / 4, 0, 1]);
  for (const x of [(b + peak + shoulder) / 2, b]) columns.push([x, 0, 1]);
  for (let i = 1; i <= 5; i++) columns.push([b, Math.sin((i * Math.PI) / 10), Math.cos((i * Math.PI) / 10)]);

  // Distance along the roof, local camber and colour. Each shallow
  // channel crosses the peak without a join or an extra piece of trim.
  const rows = [[0, 0, 1]];
  for (let i = 0; i < bays; i++) {
    rows.push([(i + 0.5) / bays, 0.014, 1.016]);
    if (i + 1 < bays) {
      rows.push(
        [(i + 0.883) / bays, 0.003, 0.998],
        [(i + 1) / bays, -0.007, 0.838],
        [(i + 1.117) / bays, 0.003, 0.998],
      );
    }
  }
  rows.push([1, 0, 1]);
  function vertex(i, j, inset, depth, light) {
    const [base, dx, dz] = columns[i];
    const [t, lip, tint] = rows[j];
    const r = radius - inset;
    const x = base + dx * r;
    // Keep the seams parallel until the corners of the outermost bays.
    const taper = (1 - dz) * (1 - 2 * t) ** 5;
    const z = end - t * (end - start) + r * (1 - 2 * t - taper);
    const fade = Math.max(0, 1 - depth / edge) * (0.48 + 0.52 * dz);
    return roof.point(x, height(x, z) - depth + fade * lip, z, tone(light * (1 + fade * (tint - 1))));
  }

  const nx = columns.length - 1,
    nz = rows.length - 1;
  const border = [];
  for (let i = 0; i < nx; i++) border.push([i, 0]);
  for (let j = 0; j < nz; j++) border.push([nx, j]);
  for (let i = nx; i > 0; i--) border.push([i, nz]);
  for (let j = nz; j > 0; j--) border.push([0, j]);
  function face(top) {
    const surface = rows.map((_, j) =>
      columns.map((_, i) => vertex(i, j, edge, top ? 0 : thickness, top ? 1 : 0.68)),
    );
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const u = surface[j],
          v = surface[j + 1];
        if (top) roof.quad(u[i], u[i + 1], v[i + 1], v[i]);
        else roof.quad(u[i], v[i], v[i + 1], u[i + 1]);
      }
    return border.map(([i, j]) => surface[j][i]);
  }
  let last = face(true);
  function join(next) {
    for (let i = 0; i < last.length; i++) {
      const k = (i + 1) % last.length;
      roof.quad(last[i], next[i], next[k], last[k]);
    }
    last = next;
  }
  for (const [inset, depth, light] of [
    [edge * 0.29, edge * 0.29, 1],
    [0, edge, 0.89],
    [0, thickness - edge, 0.718],
    [edge * 0.29, thickness - edge * 0.29, 0.73],
  ])
    join(border.map(([i, j]) => vertex(i, j, inset, depth, light)));
  join(face(false));
  piece(p, roof.geometry(), color, 0, 0, 0, ROOF, 0);
  return { height, thickness };
}
