import * as T from 'three';
import { ids, shops } from './economy.js';
import { group, batch } from './objects/kit.js';
import { parcel, lemon } from './objects/produce.js';

// Render the actual models with the same light and materials. Use one small
// multisampled target for three rows, then release the GPU allocation.
const side = 256;
const width = ids.length * side;
// Set the small startup dimensions before creating the WebGL context.
// The first game resize replaces them after all three passes.
export function portraitCanvas(rows = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = rows * side;
  return canvas;
}

export function portraits(renderer, scene, models, light, cast) {
  const row = new T.WebGLRenderTarget(width, side, { samples: 4 });
  row.resolveToCanvas = true;
  const canvas = portraitCanvas(3);
  const ink = canvas.getContext('2d');
  const source = renderer.domElement;
  const alpha = renderer.getClearAlpha(),
    bg = renderer.getClearColor(new T.Color());
  const target = renderer.getRenderTarget(),
    clear = renderer.autoClear;
  function capture(stage, index, radius, high, x, y, z) {
    const w = radius * ids.length;
    const lens = new T.OrthographicCamera(-w, w, radius, -radius, 0.1, 150);
    lens.position.set(x, high + y, z);
    lens.lookAt(0, high, 0);
    light.shadows(renderer, stage, true);
    renderer.setRenderTarget(row);
    renderer.render(stage, lens);
    renderer.setRenderTarget(null);
    const pixels = index ? side * shops.length : width;
    ink.drawImage(source, 0, 0, pixels, side, 0, index * side, pixels, side);
  }
  const hidden = [],
    saved = [],
    rigs = [];
  const goods = new T.Scene();
  light.lawn.visible = false;
  light.material.uniforms.portrait.value = true;
  renderer.setClearColor(0, 0);
  renderer.autoClear = true;
  try {
    const poses = { press: 0.327, mine: 0.235, drill: 0.164, vault: 0, works: 0.79 };
    const span = 3.231;
    for (const [i, id] of ids.entries()) {
      const { root, update } = models[id];
      saved.push({ root, position: root.position.clone(), scale: root.scale.clone(), visible: root.visible });
      const dx = (2 * i + 1 - ids.length) * span * Math.SQRT1_2;
      root.position.set(dx, 0, -dx);
      root.scale.setScalar(id === 'press' ? 0.971 : 0.964);
      root.visible = true;
      update(1.5, { phase: poses[id], stock: 0.87, level: 1, portrait: true });
      root.traverse((o) => {
        if (o.userData.decor && o.visible) {
          o.visible = false;
          hidden.push(o);
        }
      });
    }
    capture(scene, 0, span, 1.283, 31, 35.1, 31);

    // Clone the rig with its own bone palette. A plain Object3D clone
    // shares the source skeleton and would move the walker when posed.
    const stage = new T.Scene();
    for (const [i, id] of shops.entries()) {
      const source = cast[id].root;
      const actor = source.clone();
      const map = new Map();
      function link(a, b) {
        map.set(a, b);
        a.children.forEach((child, j) => link(child, b.children[j]));
      }
      link(source, actor);
      source.traverse((node) => {
        if (!node.isSkinnedMesh) return;
        const rig = map.get(node),
          original = node.skeleton;
        rig.skeleton = new T.Skeleton(
          original.bones.map((b) => map.get(b)),
          original.boneInverses,
        );
        rigs.push(rig.skeleton);
      });
      actor.visible = true;
      actor.getObjectByName('Delivery').visible = false;
      actor.getObjectByName('Footfall').visible = false;
      actor.rotation.y = [0.264, -0.502, 0.211, -0.552][i];
      actor
        .getObjectByName('Look')
        .rotation.set(-0.263, [0.116, -0.017, 0.153, 0.12][i], [0.069, -0.071, -0.075, 0.044][i]);
      const scale = [1.8, 1.84, 1.82, 1.76][i];
      actor.position.set((i - 2) * 1.173, 1.54 - scale * [0.774, 0.804, 0.825, 0.775][i], 0);
      actor.scale.setScalar(scale);
      stage.add(actor);
    }
    // Coin and crest use independent vector art. Leave both last cells empty.
    capture(stage, 1, 1.173 * 0.5, 1.54, 0, 11.9, 38);

    const size = [2.721, 2.396, 2.604, 2.274];
    for (const [i, id] of shops.entries()) {
      const p = group(goods, (i - 2) * 1.888, 0, 0, [0.176, 0.301, -0.105, 0.113][i]);
      p.rotation.z = [-0.119, 0.075, 0.104, -0.087][i];
      p.scale.setScalar(size[i]);
      parcel(p, id);
      p.position.y = [0.041, 0.079, 0.103, 0.192][i];
    }
    // Keep the original goods bounds and shadow grid for consistent shading.
    const fruit = lemon(goods, 2 * 1.888, 0.753, 0, 1.315);
    fruit.rotation.z = -0.33;
    batch(goods, light.material);
    capture(goods, 2, 0.944, 0.792, 0, 15.9, 39);
    // Keep this one URL live for the document, including back/forward cache.
    // A failed encoder can still read the detached sheet after game resize.
    return new Promise((resolve) => canvas.toBlob(resolve))
      .catch(() => null)
      .then((blob) => (blob ? URL.createObjectURL(blob) : canvas.toDataURL()));
  } finally {
    for (const skeleton of rigs) skeleton.dispose();
    goods.traverse((o) => o.geometry?.dispose());
    renderer.setRenderTarget(target);
    renderer.setClearColor(bg, alpha);
    renderer.autoClear = clear;
    row.dispose();
    light.material.uniforms.portrait.value = false;
    light.lawn.visible = true;
    for (const o of hidden) o.visible = true;
    for (const { root, position, scale, visible } of saved) {
      root.position.copy(position);
      root.scale.copy(scale);
      root.visible = visible;
    }
  }
}
