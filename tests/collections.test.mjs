import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { catalog, ids } from '../game/economy.js';

const three = new URL('../vendor/three.module.js', import.meta.url).href;
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === 'three') return { url: three, shortCircuit: true };
    return next(name, context);
  },
});
const T = await import('three');
const { collections, letters, selected, trades } = await import('../atelier/sets.js');
const { village } = await import('../game/town.js');
const { batch } = await import('../game/objects/kit.js');
const { skylight } = await import('../game/skylight.js');
const { roofHeight } = await import('../game/sight.js');
hooks.deregister();

test('the five letters in the gallery reproduce the models installed in the game', () => {
  assert.deepEqual(trades, ids);
  assert.equal(selected.length, trades.length);
  for (const [i, id] of trades.entries()) {
    const variants = collections.map((row) => row.buildings[id]);
    assert.equal(new Set(variants).size, letters.length, id);
    assert.equal(variants[letters.indexOf(selected[i])], village[id]);
  }
});

// Reuse one light atlas, as the interactive comparison does when swapping
// every style in place. Characters must keep the addresses after the plots.
const light = skylight();
const material = new T.MeshBasicMaterial();
const position = new T.Vector3();
for (const { name, buildings } of collections) {
  test(name + ' workshops animate, fit their plots and keep light and roof labels in bounds', () => {
    for (const [i, id] of trades.entries()) {
      const root = new T.Group();
      const update = buildings[id](root);
      batch(root, material);
      light.remember(root, false, id);
      const staticPart = root.children.find((o) => o.geometry?.attributes.rest);
      assert.ok(staticPart, id);
      staticPart.userData.site = id;
      const { rest } = staticPart.geometry.attributes;
      assert.equal(rest.getW(0), i + 1);
      root.scale.setScalar(catalog[id].size / 4);
      const height = roofHeight(root);
      assert.ok(Number.isFinite(height) && height > 1, id);
      const { position: vertices } = staticPart.geometry.attributes;
      let radius = 0,
        top = 0;
      const slope = Math.tan((48.6 * Math.PI) / 180) * Math.SQRT1_2;
      for (let j = 0; j < rest.count; j++) {
        radius = Math.max(radius, position.fromBufferAttribute(rest, j).length());
        const { x, y, z } = position.fromBufferAttribute(vertices, j);
        top = Math.max(top, (y - (x + z) * slope) * root.scale.x);
      }
      assert.ok(radius < 0.5, id + ' overflows light atlas');
      assert.ok(Math.abs(height - top) < 0.001, id + ' labels should clear the roof');
      root.scale.setScalar(1);
      const start = new Map();
      let moves = false,
        extent = 0;
      // Exercise the shop portrait first, then empty and full storage, then
      // an ordinary cycle. The same meshes are used in all three places.
      for (let frame = -1; frame <= 16; frame++) {
        const f = frame < 0 ? 0.79 : frame / 16;
        update(f * (catalog[id].cycle || 12), { portrait: frame < 0, level: 1, stock: f, phase: f });
        root.updateMatrixWorld(true);
        root.traverseVisible((o) => {
          if (!o.isMesh || o.userData.decor || o.parent.userData.decor) return;
          const g = o.geometry;
          assert.ok(o.matrixWorld.elements.every(Number.isFinite), id);
          if (!start.has(o)) {
            assert.ok(g.index?.count && g.attributes.position.count, id);
            for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), id);
            assert.ok(
              g.index.array.every((v) => v < g.attributes.position.count),
              id,
            );
            start.set(o, o.matrixWorld.clone());
          } else if (!start.get(o).equals(o.matrixWorld)) {
            moves = true;
          }
          if (o === staticPart && frame >= 0) return;
          const pos = g.attributes.position;
          for (let j = 0; j < pos.count; j++) {
            position.fromBufferAttribute(pos, j).applyMatrix4(o.matrixWorld);
            extent = Math.max(extent, Math.abs(position.x), Math.abs(position.z));
          }
        });
      }
      assert.ok(moves, id + ' has no active parts');
      assert.ok(extent <= 2.001, id + ' crosses a plot edge at ' + extent);
    }
  });
}

test('switching styles keeps the same sky slot for the plot and the same pose for a walker', () => {
  const sky = skylight();
  function make(character, key) {
    const group = new T.Group();
    const mesh = new T.Mesh(new T.BoxGeometry(0.4, 0.4, 0.4), material);
    mesh.layers.enable(1);
    group.add(mesh);
    sky.remember(group, character, key);
    return mesh;
  }
  const shop = make(false, 'press');
  const walker = make(true, 'pip');
  const bind = walker.geometry.attributes.rest;
  walker.position.set(5, 2, 1);
  for (let j = 0; j < 16; j++) {
    const next = make(false, 'press');
    assert.equal(next.geometry.attributes.rest.getW(0), shop.geometry.attributes.rest.getW(0));
    assert.equal(walker.geometry.attributes.rest, bind);
    assert.equal(bind.getW(0), 2);
  }
});
