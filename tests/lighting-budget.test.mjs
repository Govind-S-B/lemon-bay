import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { palette } = await import('../scenery/materials.js');
hooks.deregister();

test('only startup lighting paces a large opaque submission, even with cumulative frame statistics', () => {
  const calls = [];
  let waits = 0;
  const gl = mockGL({
    getParameter: () => 4096,
    getProgramParameter: (_, k) => Number(k === 'LINK_STATUS'),
    drawElementsInstanced: (mode, count, type, start, instances) => {
      assert.equal(mode, 'TRIANGLES');
      calls.push((count * instances) / 3);
    },
    flush() { calls.push('submit'); },
    finish() { waits++; },
  });
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl, { width: 1440, height: 903 }) });
  renderer.info.autoReset = false;
  renderer.info.render.triangles = 500001;
  const pal = palette({ x: -0.25, z: 0.75, strength: 1 });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-84, 84, 84, -84, 1, 50);
  camera.position.z = 30;
  const counts = [250000, 1, 100000, 150001, 2];
  const draws = counts.map((n) => 2 * n);
  for (const count of counts) {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), pal.solid);
    m.count = count;
    m.userData.instances = {};
    m.frustumCulled = false;
    scene.add(m);
  }
  renderer.render(scene, camera);
  assert.deepEqual(calls.splice(0), draws);
  scene.overrideMaterial = pal.solid;
  renderer.render(scene, camera);
  assert.deepEqual(calls.splice(0), draws);
  scene.overrideMaterial = null;
  const pass = [500000, 2, 'submit', 200000, 300002, 'submit', 4];
  for (let i = 0; i < 2; i++) {
    pal.bake(renderer, scene);
    assert.deepEqual(calls.splice(0), [...pass, ...pass]);
    assert.equal(scene.overrideMaterial, null);
    assert.equal(renderer.getRenderTarget(), null);
    renderer.render(scene, camera);
    assert.deepEqual(calls.splice(0), draws);
    renderer.render(scene, camera, scene.children);
    assert.deepEqual(calls.splice(0), draws);
  }
  renderer.orderTerrain(scene);
  renderer.render(scene, camera);
  assert.deepEqual(calls.splice(0), draws);
  assert.equal(renderer.info.render.triangles, 500001 + 11 * draws.reduce((s, v) => s + v, 0));
  assert.equal(waits, 0);
});
