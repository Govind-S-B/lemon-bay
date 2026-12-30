import { pitch } from './settings.js';
import { smooth, noise } from './noise.js';
import { BufferAttribute, BufferGeometry } from '../../vendor/three.module.js';

// Match pack()'s Float32 rounding without staging full-size attributes.
export const fixed = (v, scale) => Math.floor(Math.fround(v) * scale + 0.5);

export function foliage(count) {
  const pos = new Int16Array(3 * count), nrm = new Int8Array(3 * count);
  const color = new Uint8Array(count), uv = new Int16Array(2 * count);
  let i = 0;
  function put(p, n, tint, u, v) {
    pos[3 * i] = fixed(p.x, 4096);
    pos[3 * i + 1] = fixed(p.y, 4096);
    pos[3 * i + 2] = fixed(p.z, 4096);
    nrm[3 * i] = fixed(n.x, 127);
    nrm[3 * i + 1] = fixed(n.y, 127);
    nrm[3 * i + 2] = fixed(n.z, 127);
    color[i] = fixed(tint, 204);
    uv[2 * i] = fixed(u, 1024);
    uv[2 * i + 1] = fixed(v, 1024);
    return i++;
  }
  function finish() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.computeBoundingSphere();
    g.boundingSphere.center.multiplyScalar(1 / 4096);
    g.boundingSphere.radius /= 4096;
    g.setAttribute('color', new BufferAttribute(color, 1));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setAttribute('normal', new BufferAttribute(nrm, 3, true));
    return g;
  }
  return { put, finish };
}

export function rings(s, sides, rows, vertex) {
  const index = (s.far ??= []);
  ringFaces(sides, rows, vertex, (a, b, c) => index.push(a, b, c));
}

// Repeated pole indices close the caps without degenerate triangles.
export function ringFaces(sides, rows, vertex, emit) {
  for (let i = 0; i < sides; i++) {
    const k = (i + 1) % sides;
    for (let j = 1; j < rows; j++) {
      const a = vertex(i, j - 1),
        b = vertex(k, j - 1);
      const c = vertex(k, j),
        d = vertex(i, j);
      if (a !== b) emit(a, b, d);
      if (c !== d) emit(b, c, d);
    }
  }
}

export function drawDetail(g, zoom, distance = 13.25) {
  const { near, medium } = g.userData;
  if (!near) return;
  if (zoom >= (medium ? 11.5 : distance)) g.setDrawRange(near + medium, g.index.count - near - medium);
  else if (medium && zoom >= 7.5) g.setDrawRange(near, medium);
  else g.setDrawRange(0, near);
}

export function drawPlants(meshes, zoom) {
  for (const m of meshes) drawDetail(m.geometry, zoom);
}

// Bound any trunk rotation in the fixed camera. Separate axes let tall firs cull sooner.
export function crownSpan(mesh, blades) {
  const g = mesh.geometry;
  const { center: c } = g.boundingSphere;
  const up = Math.cos(pitch), across = Math.sin(pitch);
  let halfWidth = 0, low = Infinity, high = -Infinity;
  function fit(x, y, z) {
    const dx = x - c.x, dz = z - c.z;
    const width = Math.sqrt(dx * dx + dz * dz);
    halfWidth = Math.max(halfWidth, width);
    low = Math.min(low, up * y - across * width);
    high = Math.max(high, up * y + across * width);
  }
  // Both ends of the shader's inward motion bound the entire tuck.
  for (const element of [g, blades]) {
    if (!element) continue;
    const { position, normal, uv } = element.attributes;
    const p = position.array, n = normal.array;
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i] / 4096, y = p[i + 1] / 4096, z = p[i + 2] / 4096;
      fit(x, y, z);
      if (blades && element !== blades) continue;
      const v = uv.array[2 * (i / 3) + 1];
      if (!blades && (v < 1536 || v > 3584)) continue;
      const t = (blades ? 0.19 : 0.21) / 127;
      fit(x - t * n[i], y - t * n[i + 1], z - t * n[i + 2]);
    }
  }
  mesh.userData.span = [halfWidth, (high - low) * 0.5, (low + high) * 0.5 / up];
}

// Colour before instanceSheet packs the roots. Leaves inherit their crown tint.
export function tintCanopy(crowns, fir = false) {
  for (const mesh of crowns) {
    const { rootPos, hue } = mesh.userData.instances;
    for (let i = 0; i < hue.count; i++) {
      const x = rootPos.getX(i) / 2048,
        z = rootPos.getZ(i) / 2048;
      const d = Math.max(Math.abs(x), Math.abs(z));
      const flank = smooth(30, 58, d);
      const mass = noise(0.061 * x + 4.41, 0.059 * z + 1.37) - 0.52;
      const gap = noise(0.11 * x + 2, 0.086 * z - 6.4) - 0.5;
      const deep = 0.114 * flank + 0.022 - 0.171 * mass - 0.035 * gap;
      const r = hue.getX(i), g = hue.getY(i), b = hue.getZ(i);
      if (fir) hue.setXYZ(i, r * (1 - 1.39 * deep), g * (1 - 0.72 * deep), b * (1 + 0.23 * deep));
      else hue.setXYZ(i, 0.648 + (r - 0.648) * 0.81 - 1.36 * deep, 0.742 + (g - 0.742) * 0.81 - deep, b);
    }
  }
}
