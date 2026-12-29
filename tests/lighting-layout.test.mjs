import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { palette } = await import('../scenery/materials.js');
hooks.deregister();

test('light projections share bindings and release them before the main pass', () => {
  const live = new Set(),
    draws = [];
  let bound,
    shear,
    allocations = 0;
  const gl = mockGL({
    getParameter: () => 4096,
    getProgramParameter: (_, k) =>
      ['LINK_STATUS', 'ACTIVE_UNIFORMS', 'ACTIVE_ATTRIBUTES'].includes(k) ? 1 : 0,
    getActiveUniform: () => ({ name: 'sun', type: 'FLOAT_VEC2', size: 1 }),
    getActiveAttrib: () => ({ name: 'position' }),
    getAttribLocation: () => 0,
    uniform2f: (_, x, z) => {
      shear = [x, z];
    },
    createVertexArray() {
      const v = {};
      live.add(v);
      return v;
    },
    deleteVertexArray(v) {
      assert.ok(live.delete(v));
    },
    bindVertexArray(v) {
      bound = v;
    },
    bufferData() {
      allocations++;
    },
    drawElementsInstanced() {
      assert.ok(live.has(bound));
      draws.push([bound, shear]);
    },
  });
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl) });
  const pal = palette({ x: -0.25, z: 0.75, strength: 1 });
  const scene = new T.Scene();
  const geo = new T.PlaneGeometry(1, 1);
  scene.add(new T.Mesh(geo, pal.solid));
  for (let pass = 0; pass < 2; pass++) {
    pal.bake(renderer, scene);
    const [a, b] = draws.splice(0);
    assert.equal(a[0], b[0]);
    assert.deepEqual(a[1], [0, 0]);
    assert.deepEqual(b[1], [-0.25, 0.75]);
    assert.equal(live.size, 0);
    assert.equal(allocations, 2);
  }
  renderer.render(scene, new T.Camera(), scene.children);
  assert.equal(live.size, 1);
  assert.equal(allocations, 2);
  geo.dispose();
  assert.equal(live.size, 0);
});
