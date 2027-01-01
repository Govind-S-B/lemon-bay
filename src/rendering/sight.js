import { smooth } from './meshes.js';

// Project the static model down the fixed 45° / 48.6° line of sight.
// Keep a small convex outline of the actual eaves, in local coordinates,
// so that moving the shop never invalidates it. A full rectangular lot
// made adjacent huts disappear even when the path was plainly in view.
const slope = Math.SQRT1_2 / Math.tan((48.6 * Math.PI) / 180);
const outlines = new WeakMap();
function outline(root) {
  // Every copy of a workshop shares its one static, pickable roof mesh.
  // Cache by the vertex array so rebuilding the pick data cannot leave stale bounds.
  const key =
    root.children.find((m) => m.isMesh && m.userData.site)?.geometry.attributes.position.array ?? root;
  const old = outlines.get(key);
  if (old && old.scale === root.scale.x && old.scale === root.scale.z) return old;
  const edges = Array.from({ length: 24 }, (_, i) => ({
    x: Math.cos((i * Math.PI) / 12),
    z: Math.sin((i * Math.PI) / 12),
    limit: -Infinity,
  }));
  const points = [];
  for (const m of root.children)
    if (m.isMesh && m.userData.site) points.push(m.geometry.attributes.position.array);
  let ridge = 0, height = 0, left = Infinity, right = -Infinity;
  // Get the ridge first. Only the upper storey centres the roof marker.
  for (const p of points)
    for (let i = 1; i < p.length; i += 3)
      if (p[i] >= 0.2) ridge = Math.max(ridge, p[i]);

  for (const p of points) {
    for (let k = 0; k < p.length; k += 3) {
      const y = p[k + 1];
      if (y >= ridge * 0.72) {
        const u = (p[k] - p[k + 2]) * root.scale.x * 0.5;
        left = Math.min(left, u);
        right = Math.max(right, u);
      }
      if (y < 0.2) continue;
      const x = (p[k] - slope * y) * root.scale.x;
      const z = (p[k + 2] - slope * y) * root.scale.z;
      // Project the far edge back onto the vertical through the plot.
      height = Math.max(height, -(x + z) / (2 * slope));
      for (let i = 0; i < edges.length; i++) {
        const e = edges[i], limit = x * e.x + z * e.z;
        if (limit >= e.limit) e.limit = Math.max(e.limit, limit);
      }
    }
  }
  const offset = (left + right) * 0.5;
  // Intersect that vertical with the roof silhouette. Keep the highest
  // point for camera fitting, even when it lies well away from the marker.
  let top = height;
  for (const e of edges) {
    const rise = -(e.x + e.z) * slope;
    if (rise > 0.0001) top = Math.min(top, (e.limit - (e.x - e.z) * offset) / rise);
  }
  const profile = { edges, height, scale: root.scale.x, anchor: { offset, top } };
  outlines.set(key, profile);
  return profile;
}

export function roofAnchor(root) {
  return outline(root).anchor;
}

export function roofHeight(root) {
  return outline(root).height;
}

export function roofOpacity(root, focus, half) {
  const dx = focus.position.x - root.position.x,
    dz = focus.position.z - root.position.z;
  // The two cashier steps are part of the hall footprint. A courier
  // standing on them is in front of the coin window, even close up.
  if (root.userData?.vault && dz > 1.53) return 1;
  // An actor on either near side is in front of the building.
  let gap = Math.max(dx, dz) - half + 0.093;
  if (gap >= 0.33 || Math.min(dx, dz) < -6) return 1;
  for (const e of outline(root).edges) {
    const height = (e.x + e.z < 0 ? 0.225 : 0.981) * focus.scale.x;
    const shift = (height + focus.position.y - root.position.y) * slope;
    gap = Math.max(gap, (dx - shift) * e.x + (dz - shift) * e.z - e.limit);
  }
  return 0.091 + 0.909 * smooth(0.054, 0.33, gap);
}

export function villageView(scene, models, lot, light) {
  const faded = [],
    parts = [],
    effects = [];
  function paintRoof(renderer, camera, { root, opacity }) {
    root.visible = true;
    root.traverseVisible((o) => {
      if (!o.isMesh) return;
      if (o.material === light.material) parts.push(o);
      else effects.push(o);
    });
    try {
      for (const o of effects) o.visible = false;
      for (const o of parts) o.material = light.cover;
      renderer.render(root, camera);
      light.veil.uniforms.roofAlpha.value = opacity;
      for (const o of parts) o.material = light.veil;
      renderer.render(root, camera);
    } finally {
      for (const o of parts) o.material = light.material;
      for (const o of effects) o.visible = true;
      parts.length = effects.length = 0;
    }
  }
  function clearFades() {
    if (!faded.length) return;
    for (const { root } of faded) root.userData.seeThrough = false;
    faded.length = 0;
  }
  function fadeRoofs(camera, focus) {
    clearFades();
    if (focus?.visible && camera.top < 4.7) {
      const close = smooth(4.7, 2.3, camera.top);
      function fade(root, width) {
        if (!root.visible || root === focus.home) return;
        const opacity = 1 - close * (1 - roofOpacity(root, focus, width));
        if (opacity >= 0.999) return;
        root.userData.seeThrough = opacity < 0.48;
        faded.push({ root, opacity });
      }
      for (const id in models) {
        const root = models[id].root;
        fade(root, root.scale.x * 1.964);
      }
      fade(lot, 0.836);
    }
    return faded;
  }
  function drawFollowing(renderer, camera, roofs) {
    try {
      // Following a walker can temporarily hide the whole workshop.
      if (roofs.length) {
        scene.drawn = null;
        for (const { root } of roofs) root.visible = false;
      }
      renderer.render(scene, camera);
      for (const plot of roofs) paintRoof(renderer, camera, plot);
    } finally {
      for (const plot of roofs) plot.root.visible = true;
    }
  }
  return { drawFollowing, clearFades, fadeRoofs };
}
