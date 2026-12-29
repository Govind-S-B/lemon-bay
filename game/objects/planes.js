import { vec } from '../../scenery/core.js';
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
