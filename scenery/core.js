import * as T from 'three';

export const TAU = 2 * Math.PI;
export const rad = (a) => (a * Math.PI) / 180;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export function smooth(a, b, v) {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
}
export const mix = (a, b, t) => a + (b - a) * t;
export const rgb = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
export const tint = (c, f) => c.map((x) => x * f);
export const blend = (a, b, f) => a.map((x, i) => mix(x, b[i], f));
export const vec = (x, y, z) => new T.Vector3(x, y, z);
export function random(seed) {
  return (a = 0, b = 1) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return mix(a, b, seed / 4294967296);
  };
}
export function hash(x, z) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = smooth(0, 1, x - i),
    v = smooth(0, 1, z - j);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

// Indexed mesh builder. UVs can also hold surface-specific coordinates.
export class Shape {
  p = [];
  c = [];
  uv = [];
  index = [];
  point(x, y, z, color = [1, 1, 1], u = 0, v = 0) {
    this.p.push(x, y, z);
    this.c.push(...color);
    this.uv.push(u, v);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) {
    this.index.push(a, b, c);
  }
  quad(a, b, c, d) {
    this.index.push(a, b, d, b, c, d);
  }
  geometry(flat = false) {
    let g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.index);
    if (flat) g = g.toNonIndexed();
    g.computeVertexNormals();
    return g;
  }
  add(parent, material, name, flat = false) {
    if (!this.index.length) return;
    const m = new T.Mesh(this.geometry(flat), material);
    m.name = name;
    parent.add(m);
    return m;
  }
}

// Repeat modeled assets without duplicating their vertex buffers. Partition by
// location so inspection only draws detail near the camera.
export class Scatter {
  constructor(group, material, name) {
    this.group = group;
    this.material = material;
    this.name = name;
    this.batches = new Map();
  }
  put(g, x, y, z, sx, sy, sz, angle, color = [1, 1, 1], chunk = '') {
    if (!this.batches.has(g)) this.batches.set(g, new Map());
    const batches = this.batches.get(g);
    if (!batches.has(chunk)) batches.set(chunk, []);
    batches.get(chunk).push([x, y, z, sx, sy, sz, angle, color]);
  }
  removeWhere(covered) {
    for (const tiles of this.batches.values()) {
      for (const [key, items] of tiles) {
        const kept = items.filter(([x, y, z, scale]) => !covered(x, y, z, scale));
        if (kept.length) tiles.set(key, kept);
        else tiles.delete(key);
      }
    }
  }
  build() {
    const meshes = [];
    const obj = new T.Object3D(),
      col = new T.Color();
    for (const [g, batches] of this.batches)
      for (const items of batches.values()) {
        const m = new T.InstancedMesh(g, this.material, items.length);
        m.name = this.name;
        items.forEach(([x, y, z, sx, sy, sz, angle, color], i) => {
          obj.position.set(x, y, z);
          obj.scale.set(sx, sy, sz);
          obj.rotation.y = angle;
          obj.updateMatrix();
          m.setMatrixAt(i, obj.matrix);
          m.setColorAt(i, col.setRGB(...color));
        });
        m.computeBoundingSphere();
        this.group.add(m);
        meshes.push(m);
      }
    this.batches.clear();
    return meshes;
  }
}

// A bounding sphere for an entire forest tile is very loose on a steep
// hillside. Compact each repeated tree mesh into a visible prefix once per
// camera move. Keep the original transforms intact for the next view.
export function visibleInstances(meshes) {
  const transform = new T.Matrix4();
  const groups = meshes.map((mesh) => {
    const { geometry, instanceMatrix, instanceColor } = mesh;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const bounds = Array.from({ length: mesh.count }, (_, i) => {
      mesh.getMatrixAt(i, transform);
      return geometry.boundingSphere.clone().applyMatrix4(transform);
    });
    mesh.frustumCulled = false;
    instanceMatrix.setUsage(T.DynamicDrawUsage);
    instanceColor.setUsage(T.DynamicDrawUsage);
    return { mesh, bounds, matrices: instanceMatrix.array.slice(), colors: instanceColor.array.slice() };
  });
  return (frustum) => {
    for (const { mesh, bounds, matrices, colors } of groups) {
      const { instanceMatrix, instanceColor } = mesh;
      let count = 0;
      for (let i = 0; i < bounds.length; i++) {
        if (!frustum.intersectsSphere(bounds[i])) continue;
        for (let j = 0; j < 16; j++) instanceMatrix.array[16 * count + j] = matrices[16 * i + j];
        for (let j = 0; j < 3; j++) instanceColor.array[3 * count + j] = colors[3 * i + j];
        count++;
      }
      mesh.count = count;
      mesh.visible = count > 0;
      if (count) {
        instanceMatrix.needsUpdate = true;
        instanceColor.needsUpdate = true;
      }
    }
  };
}

export function cylinder(s, a, b, r0, r1, c, n = 7) {
  const axis = b.clone().sub(a).normalize();
  const side = vec(0, 0, 1);
  if (Math.abs(axis.z) > 0.94) side.set(1, 0, 0);
  side.cross(axis).normalize();
  const up = axis.clone().cross(side);
  const start = s.p.length / 3;
  for (let i = 0; i < n; i++) {
    const t = (TAU * i) / n,
      v = side.clone().multiplyScalar(Math.cos(t)).addScaledVector(up, Math.sin(t));
    for (const [p, r] of [
      [a, r0],
      [b, r1],
    ])
      s.point(p.x + v.x * r, p.y + v.y * r, p.z + v.z * r, c);
    const j = start + i * 2,
      k = start + ((i + 1) % n) * 2;
    s.quad(j, k, k + 1, j + 1);
    if (i > 0 && i < n - 1) {
      s.tri(start, j + 2, j);
      s.tri(start + 1, j + 1, j + 3);
    }
  }
}
