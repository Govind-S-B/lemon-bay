import * as T from '../../vendor/three.module.js';
import { offscreen, restorePass } from './meshes.js';
import { ids } from '../mechanics/economy.js';
import { person } from '../characters/person.js';
import { columns } from '../interface/art.js';
import { copyFigure } from '../characters/pose.js';

// Render the actual models with the same light and materials. Use one small
// multisampled target for two rows, then release the GPU allocation.
const side = 256;
const width = ids.length * side;
// Set the small startup dimensions before creating the WebGL context.
// The first game resize replaces them after both passes.
export function portraitCanvas(rows = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = rows === 1 ? width : columns * side;
  canvas.height = rows * side;
  return canvas;
}

function portraitPass(renderer, light, size, atlas = false) {
  const count = atlas ? ids.length : 1;
  const tile = new T.WebGLRenderTarget(size * count, size, { samples: 4 });
  tile.resolveToCanvas = true;
  const previous = offscreen(renderer);
  const mode = light.material.uniforms.portrait;
  mode.value = true;
  // A full roster has only two crop sizes.
  const lenses = Object.create(null);
  function draw(stage, radius, high, x, y, z) {
    const w = radius * count;
    const lens = lenses[radius] ??= new T.OrthographicCamera(-w, w, radius, -radius, 0.1, atlas ? 150 : 80);
    lens.position.set(x, high + y, z);
    lens.lookAt(0, high, 0);
    if (atlas) light.shadows(renderer, stage, true);
    renderer.setRenderTarget(tile);
    renderer.render(stage, lens);
    renderer.setRenderTarget(null);
  }
  function finish() {
    restorePass(renderer, previous);
    mode.value = false;
    tile.dispose();
  }
  return { draw, finish };
}

export function portraits(renderer, scene, models, light) {
  const canvas = portraitCanvas(2);
  const ink = canvas.getContext('2d');
  const copy = (x, w, left, top) => ink.drawImage(renderer.domElement, x, 0, w, side, left, top, w, side);
  const hidden = [], saved = [], rigs = [];
  const row = portraitPass(renderer, light, side, true);
  light.lawn.visible = false;
  try {
    const poses = {
      press: [0.327],
      news: [0.58],
      pizza: [0.79, 0.17],
      coffee: [0.55, 0.17],
      market: [0.65, 0.17],
      factory: [0.5, -0.132, 0.903],
      tower: [0.57, -0.37, 0.802],
      vault: [0],
    };
    const span = 3.231;
    for (const [i, id] of ids.entries()) {
      const { root, update } = models[id];
      saved.push({ root, position: root.position.clone(), scale: root.scale.clone(), visible: root.visible });
      const dx = (2 * i + 1 - ids.length) * span * Math.SQRT1_2;
      const [phase, y = 0, scale = 0.964] = poses[id];
      root.position.set(dx, y, -dx);
      root.scale.setScalar(scale);
      root.visible = true;
      update(1.5, { phase, stock: 0.87, level: 1, portrait: true });
      root.traverse((o) => {
        if (o.userData.decor && o.visible) {
          o.visible = false;
          hidden.push(o);
        }
      });
    }
    // Only these two portraits appear on the Crew button. The models
    // participate in the initial lighting bake, then release their rigs.
    const stage = new T.Scene();
    function headshot(id, i, yaw, turn, tilt, scale, height) {
      const { root } = person(stage, id, light.material);
      rigs.push(root);
      root.getObjectByName('Footfall').visible = false;
      light.remember(root, true);
      root.rotation.y = yaw;
      root.getObjectByName('Look').rotation.set(-0.263, turn, tilt);
      root.position.set((i - (ids.length - 1) / 2) * 1.173, 1.54 - scale * height, 0);
      root.scale.setScalar(scale);
    }
    headshot('mine', 1, -0.502, -0.017, -0.071, 1.84, 0.804);
    headshot('drill', 2, 0.211, 0.153, -0.075, 1.82, 0.825);
    // Fill two equal rows. The two Crew portraits share the last
    // row with the remaining buildings instead of leaving six empty cells.
    const first = canvas.width, rest = width - first;
    row.draw(scene, span, 1.283, 31, 35.1, 31);
    copy(0, first, 0, 0);
    copy(first, rest, 0, side);
    row.draw(stage, 1.173 * 0.5, 1.54, 0, 11.9, 38);
    copy(side, 2 * side, rest, side);

    // Keep this one URL live for the document, including back/forward cache.
    // A failed encoder can still read the detached sheet after game resize.
    return new Promise((resolve) => canvas.toBlob(resolve))
      .catch(() => null)
      .then((blob) => (blob ? URL.createObjectURL(blob) : canvas.toDataURL()));
  } finally {
    for (const root of rigs) {
      const mesh = root.children.find((c) => c.isSkinnedMesh);
      mesh.geometry.dispose();
      mesh.skeleton.dispose();
    }
    row.finish();
    light.lawn.visible = true;
    for (const o of hidden) o.visible = true;
    for (const { root, position, scale, visible } of saved) {
      root.position.copy(position);
      root.scale.copy(scale);
      root.visible = visible;
    }
  }
}

// Draw each hired look only when a panel asks for it. A close-up uses its
// own skeleton so opening Crew cannot rotate a head or disturb a handoff.
// Copy the small resolve directly from the canvas before the town draw.
export function crewCards(renderer, light, models) {
  const cards = new WeakMap();
  return (targets, roster) => {
    if (!renderer) return;
    const source = renderer.domElement;
    const size = Math.min(152, source.width, source.height);
    const poses = new Map();
    let tile;
    // Buffer one rail width to either side of Crew. Read both edges
    // before moving any canvases, even on a wide desktop.
    const many = targets.length > 12;
    const rail = many && roster && targets[0].closest('.rail')?.getBoundingClientRect();
    function edge(first) {
      let a = 0, b = targets.length;
      const limit = first ? rail.left - rail.width : rail.right + rail.width;
      while (a < b) {
        const i = (a + b) >> 1, x = targets[i].getBoundingClientRect().left;
        if (first ? x < limit : x <= limit) a = i + 1;
        else b = i;
      }
      return a;
    }
    const start = rail ? edge(true) : 0, end = rail ? edge(false) : targets.length;
    const span = many && !roster && innerHeight;
    const top = span && Array.from(targets, row => row.getBoundingClientRect().top);
    const near = i => top ? top[i] >= -span && top[i] <= 2 * span : i >= start && i < end;
    if (many) targets.forEach((row, i) => {
      if (!near(i)) row.firstChild?.remove();
    });
    function portrait(row, i) {
      // The scroll and resize handlers request a fresh window. Wait until
      // a card approaches it before building a pose or resolving its image.
      if (row.firstChild || !near(i)) return;
      const worker = models[row.dataset.employee]?.employee;
      if (!worker) return;
      // A portrait has the same lifetime as its shared costume.
      const { root: key, mesh: body } = worker.uniform;
      if (!cards.has(key)) {
        tile ??= portraitPass(renderer, light, size);
        const photo = document.createElement('canvas');
        photo.width = photo.height = size;
        photo.className = 'sprite person';
        // All uniforms cut to one body fit the same still pose.
        if (!poses.has(key.rest)) {
          const { root, mesh } = copyFigure(key);
          const stage = new T.Scene();
          stage.add(root);
          root.rotation.y = 0.247;
          root.getObjectByName('Look').rotation.set(-0.186, -0.036, -0.047);
          poses.set(key.rest, { stage, mesh });
        }
        const { stage, mesh } = poses.get(key.rest);
        mesh.geometry = body.geometry;
        mesh.reach = body.reach;
        const { role, style, eyeY } = worker.who;
        const high =
          role === 'pizza' ||
          ((role === 'press' || role === 'tower') && ['knot', 'puffs', 'buns', 'quiff'].includes(style));
        const center = eyeY * 0.001 - (high ? 0.012 : 0.029);
        tile.draw(stage, high ? 0.393 : 0.352, center, 0, 7, 26);
        photo.getContext('2d').drawImage(source, 0, source.height - size, size, size, 0, 0, size, size);
        cards.set(key, photo);
      }
      // A profile can recur on very large rosters. Copy only when
      // two visible employees actually need the same canvas.
      const face = cards.get(key);
      if (face.parentNode) {
        const copy = face.cloneNode();
        copy.getContext('2d').drawImage(face, 0, 0);
        row.append(copy);
      } else row.append(face);
    }
    try {
      targets.forEach(portrait);
    } finally {
      if (tile) {
        renderer.canvasCleared = true;
        tile.finish();
        for (const { mesh } of poses.values()) mesh.skeleton.dispose();
      }
    }
  };
}
