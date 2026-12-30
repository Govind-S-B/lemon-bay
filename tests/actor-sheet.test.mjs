import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';
import { newCompany } from '../atelier/simulation.js';

const hooks = mapThree();
const T = await import('three');
const { buildTown } = await import('../atelier/workshops.js');
const { WebGLRenderer } = await import('../engine.js');
hooks.deregister();

test('resident ranges read the exact CPU topology from one GL buffer until the last disposal', () => {
  let stream,
    uploads = 0,
    drops = 0,
    batch = [];
  const gl = mockGL({
    getParameter: () => 4096,
    getProgramParameter: (p, key) => key === 'LINK_STATUS',
    bufferData(target, data) {
      assert.equal(target, 'ELEMENT_ARRAY_BUFFER');
      assert.ok(data instanceof Uint16Array);
      uploads++;
      stream = data;
    },
    drawElementsInstanced(primitive, count, type, offset, instances) {
      assert.equal(primitive, 'TRIANGLES');
      assert.equal(type, 'UNSIGNED_SHORT');
      assert.equal(instances, 1);
      assert.equal(count % 3, 0);
      assert.ok(!drops && count > 0 && offset >= 0 && offset + 2 * count <= stream.byteLength);
      batch.push(stream.subarray(offset / 2, offset / 2 + count));
    },
    deleteBuffer() {
      drops++;
    },
  });
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl, { height: 1080 }) });
  renderer.info.autoReset = false;
  const town = buildTown({});
  town.update(0, newCompany(0));
  const actors = Object.values(town.residents).map(({ root }) =>
    root.getObjectByProperty('isSkinnedMesh', true),
  );
  const original = actors.map((o) => o.geometry.index.array);
  const camera = new T.OrthographicCamera(-40, 40, 40, -40, 0.1, 100);
  // The portrait stage draws four independent skeletons before seal().
  // Their geometries and layouts belong to the corresponding villagers.
  const cards = actors.slice(0, 4).map((o) => {
    const copy = o.clone();
    assert.equal(copy.geometry, o.geometry);
    copy.skeleton = new T.Skeleton(
      o.skeleton.bones.map((b) => copy.getObjectByName(b.name)),
      o.skeleton.boneInverses,
    );
    return copy;
  });
  const close = new T.OrthographicCamera(-4, 4, 1, -1, 0.1, 100);
  renderer.render(town.scene, close, cards);
  for (const o of cards) o.skeleton.dispose();
  assert.equal(uploads, 1);
  assert.equal(drops, 0);
  renderer.seal(town.scene);
  assert.equal(actors.filter((o) => o.geometry.index.array).length, 0);
  renderer.info.reset();
  let calls = 0;
  function check(i, top, shadow = false) {
    const actor = actors[i];
    batch = [];
    camera.top = top;
    camera.bottom = -top;
    town.scene.overrideMaterial = shadow ? new T.ShaderMaterial() : null;
    renderer.render(town.scene, camera, [actor]);
    const g = actor.geometry;
    const { start, count } = g.drawRange;
    assert.equal(g.index.array, null);
    if (shadow || top > 4) assert.equal(batch.length, 1);
    else assert.ok(batch.length <= 2);
    let cursor = start;
    for (const a of batch) {
      assert.deepEqual(a, original[i].subarray(cursor, cursor + a.length));
      cursor += a.length;
    }
    assert.equal(cursor, start + count);
    calls += batch.length;
  }
  for (let i = actors.length - 1; i >= 0; i--) {
    check(i, 30, true);
    for (const top of [1.28, 9, 30]) check(i, top);
  }
  assert.equal(uploads, 1);
  assert.equal(renderer.info.render.calls, calls);
  const before = original.reduce((sum, a) => sum + a.byteLength, 0);
  assert.ok(before - stream.byteLength >= 450_000);
  for (let i = 0; i < actors.length; i++) {
    check(i, 1.28);
    actors[i].geometry.dispose();
    assert.equal(drops, Number(i + 1 === actors.length));
  }
});
