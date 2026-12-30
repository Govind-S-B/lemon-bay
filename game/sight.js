import { smooth } from '../scenery/core.js';

// Project the static model down the fixed 45° / 48.6° line of sight.
// Keep a small convex outline of the actual eaves, in local coordinates,
// so that moving the shop never invalidates it. A full rectangular lot
// made adjacent huts disappear even when the path was plainly in view.
const slope = Math.SQRT1_2 / Math.tan((48.6 * Math.PI) / 180);
const outlines = new WeakMap();
function outline(root) {
  if (outlines.has(root)) return outlines.get(root);
  const edges = Array.from({ length: 24 }, (_, i) => ({
    x: Math.cos((i * Math.PI) / 12),
    z: Math.sin((i * Math.PI) / 12),
    limit: -Infinity,
  }));
  let height = 0,
    ridge = 0;
  for (const mesh of root.children) {
    if (!mesh.isMesh || !mesh.userData.site) continue;
    const pos = mesh.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k);
      if (y < 0.2) continue;
      ridge = Math.max(ridge, y);
      const x = (pos.getX(k) - slope * y) * root.scale.x;
      const z = (pos.getZ(k) - slope * y) * root.scale.z;
      // Project the far edge back onto the vertical line through the plot.
      // A notification here clears overhanging eaves as well as the ridge.
      height = Math.max(height, -(x + z) / (2 * slope));
      for (const edge of edges) edge.limit = Math.max(edge.limit, x * edge.x + z * edge.z);
    }
  }
  // Find the centre of the upper storey in screen space. A canopy,
  // chimney or long millrace can put it to one side of the plot centre.
  let left = Infinity,
    right = -Infinity;
  for (const mesh of root.children) {
    if (!mesh.isMesh || !mesh.userData.site) continue;
    const pos = mesh.geometry.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      if (pos.getY(k) < ridge * 0.72) continue;
      const u = (pos.getX(k) - pos.getZ(k)) * root.scale.x * 0.5;
      left = Math.min(left, u);
      right = Math.max(right, u);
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
  const profile = { edges, height, anchor: { offset, top } };
  outlines.set(root, profile);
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
    parts.length = effects.length = 0;
    root.traverseVisible((o) => {
      if (!o.isMesh && !o.isPoints && !o.isSprite) return;
      if (o.material === light.material) parts.push(o);
      else effects.push(o);
    });
    try {
      for (const o of effects) o.visible = false;
      for (const o of parts) o.material = light.cover;
      renderer.render(root, camera);
      light.veil.uniforms.opacity.value = opacity;
      for (const o of parts) o.material = light.veil;
      renderer.render(root, camera);
    } finally {
      for (const o of parts) o.material = light.material;
      for (const o of effects) o.visible = true;
    }
  }
  return (renderer, camera, focus) => {
    for (const { root } of faded) root.userData.seeThrough = false;
    faded.length = 0;
    if (focus?.visible) {
      const close = smooth(4.7, 2.3, camera.top);
      const plots = Object.values(models).map(({ root }) => ({ root, width: root.scale.x * 1.964 }));
      plots.push({ root: lot, width: 0.836 });
      for (const plot of plots) {
        if (!plot.root.visible || plot.root === focus.home) continue;
        const opacity = roofOpacity(plot.root, focus, plot.width);
        plot.opacity = 1 - close * (1 - opacity);
        if (plot.opacity >= 0.999) continue;
        plot.root.userData.seeThrough = plot.opacity < 0.48;
        faded.push(plot);
        plot.root.visible = false;
      }
    }
    try {
      // Following a walker can temporarily hide the whole workshop.
      if (faded.length) scene.drawn = null;
      renderer.render(scene, camera);
      for (const plot of faded) paintRoof(renderer, camera, plot);
    } finally {
      for (const plot of faded) plot.root.visible = true;
    }
  };
}
