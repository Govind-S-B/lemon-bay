import assert from 'node:assert/strict';
import { streets } from '../game/routes.js';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { catalog, ids, newCompany, shops, obstruction } from '../game/economy.js';

const three = new URL('../vendor/three.module.js', import.meta.url).href;
const hooks = registerHooks({
  resolve(name, context, next) {
    if (name === 'three') return { url: three, shortCircuit: true };
    return next(name, context);
  },
});
const T = await import('three');
const { collections, letters, selected, trades, checkpoint, buildingsFor, galleryCompany } = await import(
  '../atelier/sets.js'
);
const { village, workshopState } = await import('../game/town.js');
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

test('AEBCC remains playable in the original order alongside Sketchbook and custom mixes', () => {
  assert.equal(checkpoint, 'AEBCC');
  assert.equal(selected, 'FFFFF');
  const original = buildingsFor(checkpoint);
  const mixed = buildingsFor('AEFCF');
  for (const lineup of [original, mixed]) {
    assert.deepEqual(Object.keys(lineup), Object.keys(village), 'plot seeds and light slots stay fixed');
  }
  const from = (name) => collections.find((row) => row.name === name).buildings;
  assert.equal(original.press, from('Courtyard').press);
  assert.equal(original.mine, from('Terraces').mine);
  assert.equal(original.drill, from('Clay').drill);
  assert.equal(original.works, from('Harbor').works);
  assert.equal(original.vault, from('Harbor').vault);
  assert.deepEqual(mixed, { ...original, drill: village.drill, vault: village.vault });
  assert.deepEqual(buildingsFor(selected), village);
  for (const invalid of [undefined, null, '', 'DEFGH', 'AE/?C', 'AEBC', 'AEBCCC', 'aebcc']) {
    assert.equal(buildingsFor(invalid), village);
  }
});

test('the forest comparison has buildable plots and routes without changing the starting village', () => {
  const original = newCompany(0);
  const preview = galleryCompany();
  const { routes } = streets(preview);
  for (const id of ids) assert.equal(obstruction(preview, id, preview.sites[id].plot), '', id);
  for (const id of shops) {
    assert.ok(preview.sites[id].manager, id);
    assert.ok(routes[id]?.length > 0, id);
  }
  preview.sites.vault.plot[0]++;
  assert.deepEqual(newCompany(0), original);
  assert.notDeepEqual(galleryCompany().sites.vault.plot, preview.sites.vault.plot);
});

test('the oak door follows visible visitors at the current entrance, even after moving Town Hall', () => {
  const company = newCompany(0);
  const hall = new T.Group();
  const update = village.vault(hall);
  const door = hall.getObjectByName('Sliding oak door');
  const root = new T.Group();
  const cast = { visitor: { root } };
  const [x, z] = company.sites.vault.plot;
  root.position.set(x + 2.26, 0, z - 0.17);
  const before = structuredClone(company);
  const open = workshopState(company, 'vault', cast);
  assert.equal(open.arrival, 1);
  assert.equal(workshopState(company, 'press', cast).arrival, 0);
  assert.equal(workshopState(company, 'vault').arrival, 0);
  update(1, open);
  const position = door.position.x;
  root.visible = false;
  const hidden = workshopState(company, 'vault', cast);
  assert.equal(hidden.arrival, 0);
  update(2, hidden);
  assert.ok(door.position.x > position + 0.25);
  assert.deepEqual(company, before);
  root.visible = true;
  company.sites.vault.plot = [x + 6, z];
  assert.equal(workshopState(company, 'vault', cast).arrival, 0);
  root.position.x += 6;
  assert.equal(workshopState(company, 'vault', cast).arrival, 1);
});

test('the town bell responds to a deposit, ignores portraits and spending, then settles', () => {
  const hall = new T.Group();
  const update = village.vault(hall);
  const bell = hall.getObjectByName('Town bell');
  const tilt = (t, stock, portrait = false) => {
    update(t, { stock, portrait });
    return Math.abs(bell.rotation.z);
  };
  tilt(0, 0.32);
  tilt(0.1, 0.99, true);
  assert.ok(tilt(0.3, 0.32) < 0.03);
  tilt(1, 0.12);
  assert.ok(tilt(1.2, 0.12) < 0.03);
  tilt(2, 0.32);
  assert.ok(tilt(2.2, 0.32) > 0.1);
  assert.ok(tilt(6, 0.32) < 0.03);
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
