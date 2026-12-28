import { Shape, vec } from '../../scenery/core.js';
import { piece } from './kit.js';

// Each face keeps its own lighting plane. Let a small amount of the adjacent
// normals through at the edges, like the ground edge of a carved toy.
export function dressed(p, c, shape, softness, finish) {
  const g = shape.geometry().toNonIndexed();
  const vertex = g.attributes.normal.clone();
  g.computeVertexNormals();
  const n = g.attributes.normal,
    plane = vec(),
    edge = vec();
  for (let i = 0; i < n.count; i++) {
    plane.fromBufferAttribute(n, i);
    edge.fromBufferAttribute(vertex, i);
    plane.lerp(edge, softness).normalize();
    n.setXYZ(i, plane.x, plane.y, plane.z);
  }
  return piece(p, g, c, 0, 0, 0, finish);
}

// Horizontal slices, ordered foot to crown. Half widths allow the sides
// to taper independently of the front. Offsets put weight on one side.
export function hew(p, c, sections, cut = 0.34, soft = 0.12, finish = 0) {
  const g = new Shape();
  for (const [j, [y, w, d, dx = 0, dz = 0, tone = 1, clip = cut, roll = 0, pitch = 0]] of sections.entries()) {
    const a = 1 - clip;
    for (const [x, z] of [
      [-a, 1],
      [a, 1],
      [1, a],
      [1, -a],
      [a, -1],
      [-a, -1],
      [-1, -a],
      [-1, a],
    ]) {
      const i = g.point(x * w + dx, y + roll * x + pitch * z, z * d + dz, [tone, tone, tone]);
      const next = i % 8 === 7 ? i - 7 : i + 1;
      if (j) g.quad(i - 8, next - 8, next, i);
    }
  }
  const top = (sections.length - 1) * 8;
  for (let k = 1; k < 7; k++) {
    g.tri(0, k + 1, k);
    g.tri(top, top + k, top + k + 1);
  }
  return dressed(p, c, g, soft, finish);
}

// A folded plane for a forelock, collar, leaf or raised motif. The
// perimeter can twist in depth. The high point is deliberately off centre.
export function fold(p, c, edge, ridge, depth = 0.026, finish = 0) {
  const g = new Shape(),
    len = edge.length;
  const facing = edge.reduce((d, [x, y], k) => d + x * edge[(k + 1) % len][1] - y * edge[(k + 1) % len][0], 0);
  const border = facing > 0 ? edge : [...edge].reverse();
  for (const [x, y, z] of border) g.point(x, y, z);
  for (const [x, y, z] of border) g.point(x, y, z - depth, [0.83, 0.83, 0.86]);
  const tip = g.point(...ridge);
  for (let i = 0; i < len; i++) {
    const j = (i + 1) % len;
    g.tri(i, j, tip);
    g.quad(i, len + i, len + j, j);
    if (i > 0 && j) g.tri(len, len + j, len + i);
  }
  return dressed(p, c, g, 0.084, finish);
}
