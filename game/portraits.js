import * as T from 'three';
import { ids } from './economy.js';
import { faces, employeeFor } from './art.js';
import { copyFigure } from './actors/pose.js';

// Render the actual models with the same light and materials. Use one small
// multisampled target for two rows, then release the GPU allocation.
const side = 256;
const width = ids.length * side;
// Set the small startup dimensions before creating the WebGL context.
// The first game resize replaces them after all two passes.
export function portraitCanvas(rows = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = rows * side;
  return canvas;
}

export function portraits(renderer, scene, models, light, cast) {
  const row = new T.WebGLRenderTarget(width, side, { samples: 4 });
  row.resolveToCanvas = true;
  const canvas = portraitCanvas(2);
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
    const pixels = index ? side * faces.length : width;
    ink.drawImage(source, 0, 0, pixels, side, 0, index * side, pixels, side);
  }
  const hidden = [],
    saved = [],
    rigs = [];

  light.lawn.visible = false;
  light.material.uniforms.portrait.value = true;
  renderer.setClearColor(0, 0);
  renderer.autoClear = true;
  try {
    const poses = {
      press: 0.327,
      news: 0.58,
      pizza: 0.79,
      coffee: 0.55,
      market: 0.65,
      factory: 0.5,
      tower: 0.57,
      vault: 0,
    };
    const span = 3.231;
    for (const [i, id] of ids.entries()) {
      const { root, update } = models[id];
      saved.push({ root, position: root.position.clone(), scale: root.scale.clone(), visible: root.visible });
      const dx = (2 * i + 1 - ids.length) * span * Math.SQRT1_2;
      root.position.set(dx, 0, -dx);
      root.scale.setScalar(id === 'tower' ? 0.802 : id === 'factory' ? 0.903 : 0.964);
      if (id === 'tower') root.position.y = -0.37;
      if (id === 'factory') root.position.y = -0.132;
      if (id === 'coffee' || id === 'market' || id === 'pizza') root.position.y = 0.17;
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
    for (const [i, id] of faces.entries()) {
      const { root: actor, mesh } = copyFigure(cast[id].root);
      rigs.push(mesh.skeleton);
      actor.rotation.y = [0.264, -0.502, 0.211, -0.552][i];
      actor
        .getObjectByName('Look')
        .rotation.set(-0.263, [0.116, -0.017, 0.153, 0.12][i], [0.069, -0.071, -0.075, 0.044][i]);
      const scale = [1.8, 1.84, 1.82, 1.76][i];
      actor.position.set(
        (i - (ids.length - 1) / 2) * 1.173,
        1.54 - scale * [0.774, 0.804, 0.825, 0.775][i],
        0,
      );
      actor.scale.setScalar(scale);
      stage.add(actor);
    }
    capture(stage, 1, 1.173 * 0.5, 1.54, 0, 11.9, 38);

    // Keep this one URL live for the document, including back/forward cache.
    // A failed encoder can still read the detached sheet after game resize.
    return new Promise((resolve) => canvas.toBlob(resolve))
      .catch(() => null)
      .then((blob) => (blob ? URL.createObjectURL(blob) : canvas.toDataURL()));
  } finally {
    for (const skeleton of rigs) skeleton.dispose();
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

// Draw each hired look only when a panel asks for it. A close-up uses its
// own skeleton so opening Crew cannot rotate a head or disturb a handoff.
// Copy the small resolve directly from the canvas before the town draw.
export function crewCards(renderer, light, models, uniformFor) {
  const cards = new WeakMap();
  return (targets) => {
    if (!renderer) return;
    const source = renderer.domElement;
    const size = Math.min(152, source.width, source.height);
    let tile;
    for (const canvas of targets) {
      const worker = models[canvas.dataset.employee]?.employee;
      if (!worker) continue;
      // A portrait has the same lifetime as its shared costume.
      const key = uniformFor(worker.who.role, employeeFor(canvas.dataset.employee)).root;
      if (!cards.has(key)) {
        if (!tile) {
          tile = new T.WebGLRenderTarget(size, size, { samples: 4 });
          tile.resolveToCanvas = true;
        }
        const photo = document.createElement('canvas');
        photo.width = photo.height = size;
        const { root, mesh } = copyFigure(key);
        const stage = new T.Scene();
        stage.add(root);
        root.position.set(0, 0, 0);
        root.rotation.set(0, 0.247, 0);
        root.scale.setScalar(1);
        const { role, style, eyeY } = worker.who;
        const high =
          role === 'pizza' ||
          ((role === 'press' || role === 'tower') && ['knot', 'puffs', 'buns', 'quiff'].includes(style));
        const center = eyeY * 0.001 - (high ? 0.012 : 0.029);
        const radius = high ? 0.393 : 0.352;
        const camera = new T.OrthographicCamera(-radius, radius, radius, -radius, 0.1, 80);
        camera.position.set(0, center + 7, 26);
        camera.lookAt(0, center, 0);
        const alpha = renderer.getClearAlpha(),
          bg = renderer.getClearColor(new T.Color());
        const target = renderer.getRenderTarget(),
          clear = renderer.autoClear;
        const cardLight = light.material.uniforms.portrait;
        try {
          root.getObjectByName('Look').rotation.set(-0.186, -0.036, -0.047);
          renderer.setClearColor(0, 0);
          renderer.autoClear = true;
          cardLight.value = true;
          renderer.setRenderTarget(tile);
          renderer.render(stage, camera);
          renderer.setRenderTarget(null);
          photo.getContext('2d').drawImage(source, 0, source.height - size, size, size, 0, 0, size, size);
          cards.set(key, photo);
          renderer.canvasCleared = true;
        } finally {
          renderer.setRenderTarget(target);
          renderer.setClearColor(bg, alpha);
          renderer.autoClear = clear;
          cardLight.value = false;
          mesh.skeleton.dispose();
        }
      }
      canvas.getContext('2d').drawImage(cards.get(key), 0, 0, canvas.width, canvas.height);
    }
    tile?.dispose();
  };
}
