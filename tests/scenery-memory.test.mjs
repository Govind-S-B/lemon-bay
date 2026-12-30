import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { Shape, Scatter, instanceSheet, visibleInstances } = await import('../scenery/core.js');
const { landscape, terrain } = await import('../scenery/ground.js');
const { settings } = await import('../scenery/settings.js');
hooks.deregister();

test('shared upload staging keeps both instance formats and independent visible prefixes', () => {
  const scene = new T.Group();
  const s = new Shape();
  s.point(-0.2, 0, 0);
  s.point(0.2, 0, 0);
  s.point(0, 0.4, 0);
  s.tri(0, 1, 2);
  const g = s.geometry();
  const builder = new Scatter(scene, new T.ShaderMaterial(), 'field', true);
  for (const x of [0, 6, -5]) builder.put(g, x, -0.25, 0, 0.25, 0.35, 0.25, -2.6, [0.3, 0.4, 0.5], 'packed');
  for (const x of [6, -5, 0, -14]) builder.put(g, x, 0.5, 0, 2.3, 1, 1.6, 2.3, [1.1, 0.25, 0.5], 'wide');
  const meshes = builder.build();
  const originals = meshes.map((m) => ({ ...m.userData.instances }));
  const cull = visibleInstances(meshes);
  const child = new T.Mesh(g, meshes[0].material);
  child.userData.instances = meshes[0].userData.instances;
  meshes[0].add(child);
  const sent = new Map();
  const tex = instanceSheet(scene, (a, n) => sent.set(a, [...a.array.subarray(0, n)]));
  const data = tex.image.data;
  const floats = new Float32Array(data.buffer);
  const [compact, wide] = meshes.map((m) => m.userData.instances.slot);
  assert.equal(child.userData.instances.slot, compact);
  assert.equal(compact.array.buffer, wide.array.buffer);
  assert.equal(wide.array.buffer.byteLength, 8);
  assert.equal(compact.sheetStart, 1);
  assert.equal(wide.sheetStart, -4);
  for (let i = 0; i < compact.count; i++) {
    const k = 4 * i;
    const a = originals[0];
    assert.deepEqual(
      [(data[k] << 16) >> 16, (data[k + 1] << 16) >> 16, data[k] >> 16, data[k + 1] >> 16],
      [...a.rootPos.array.subarray(k, k + 4)],
    );
    assert.deepEqual(
      [(data[k + 2] << 16) >> 16, data[k + 2] >> 16],
      [...a.turn.array.subarray(2 * i, 2 * i + 2)],
    );
    assert.deepEqual(
      [0, 8, 16].map((b) => (data[k + 3] >> b) & 255),
      [...a.hue.array.subarray(k, k + 3)],
    );
  }
  for (let i = 0; i < wide.count; i++) {
    const k = 12 + 12 * i;
    const a = originals[1];
    assert.deepEqual(floats.subarray(k, k + 4), a.rootPos.array.subarray(4 * i, 4 * i + 4));
    assert.deepEqual(floats.subarray(k + 4, k + 7), a.turn.array.subarray(3 * i, 3 * i + 3));
    assert.deepEqual(floats.subarray(k + 8, k + 11), a.hue.array.subarray(3 * i, 3 * i + 3));
  }
  const camera = new T.OrthographicCamera(-1.2, 1.2, 2, -2, 0.1, 50);
  for (const [x, a, b] of [
    [0, 0, 2],
    [6, 1, 0],
    [-5, 2, 1],
    [30, null, null],
    [6, 1, 0],
  ]) {
    camera.position.set(x, 0, 10);
    camera.updateMatrixWorld();
    const f = new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    cull(f);
    for (const [mesh, slot, id] of [
      [meshes[0], compact, a],
      [meshes[1], wide, b],
    ]) {
      assert.equal(mesh.visible, id !== null);
      if (id !== null) assert.deepEqual(sent.get(slot), [id]);
    }
    const before = [compact.version, wide.version];
    cull(f);
    assert.deepEqual([compact.version, wide.version], before);
    // A neighbouring viewport band can miss both meshes completely.
    // Returning to this band should reuse its already uploaded lists.
    camera.position.x = 100;
    camera.updateMatrixWorld();
    cull(new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    ));
    assert.ok(meshes.every((m) => !m.visible));
    cull(f);
    assert.deepEqual([compact.version, wide.version], before);
  }
});

test('the shared horizontal terrain grid reconstructs all heights and bounds exactly', () => {
  const opts = { ...settings, shore: { ...settings.shore, width: 1.3 } };
  function build(shared) {
    const group = new T.Group();
    terrain(group, { paint: () => new T.ShaderMaterial() }, landscape(opts), opts, shared);
    return group.children;
  }
  const original = build(false),
    shared = build(true);
  const grids = new Set();
  for (let k = 0; k < original.length; k++) {
    const a = original[k].geometry,
      b = shared[k].geometry;
    assert.deepEqual(original[k].position, shared[k].position);
    assert.deepEqual(original[k].scale, shared[k].scale);
    assert.deepEqual(a.index.array, b.index.array);
    for (const name of ['normal', 'color'])
      assert.deepEqual(a.attributes[name].array, b.attributes[name].array);
    a.computeBoundingSphere();
    if (!b.boundingSphere) b.computeBoundingSphere();
    assert.deepEqual(a.boundingSphere, b.boundingSphere);
    const pos = a.attributes.position.array,
      p = b.attributes.position;
    const height = b.attributes.elevation?.array;
    if (!height) {
      assert.deepEqual(p.array, pos);
      continue;
    }
    grids.add(p);
    for (let j = 0; j < height.length; j++) {
      const plane = p.itemSize === 2;
      const x = p.array[p.itemSize * j];
      const y = plane ? height[j] - 32768 : p.array[3 * j + 1] + height[j];
      const z = p.array[p.itemSize * j + p.itemSize - 1];
      if ((plane && !height[j]) || x !== pos[3 * j] || y !== pos[3 * j + 1] || z !== pos[3 * j + 2])
        assert.fail('missing grid sample ' + k + ' ' + j);
    }
  }
  assert.ok(grids.size > 1 && grids.size < original.length / 2);
});
