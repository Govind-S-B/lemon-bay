// The distant silhouette reuses the full model's normals, colours and UVs.
// Join fewer sections of the same whorl. Repeated pole indices close a cap.
export function rings(s, sides, rows, vertex) {
  const index = (s.far ??= []);
  for (let i = 0; i < sides; i++) {
    const k = (i + 1) % sides;
    for (let j = 1; j < rows; j++) {
      const a = vertex(i, j - 1),
        b = vertex(k, j - 1);
      const c = vertex(k, j),
        d = vertex(i, j);
      if (a !== b) index.push(a, b, d);
      if (c !== d) index.push(b, c, d);
    }
  }
}

// Keep the detailed range active for the overhead and directional light bakes.
export function woodlandMesh(s, flat = false) {
  const g = s.geometry(flat);
  if (s.far?.length) {
    const near = g.index ? s.index : Array.from({ length: g.attributes.position.count }, (_, i) => i);
    g.setIndex(near.concat(s.far));
    g.userData.near = near.length;
    g.setDrawRange(0, near.length);
  }
  return g;
}
