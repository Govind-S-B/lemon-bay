import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { lanes } = await import('../game/lanes.js');
hooks.deregister();

test('road uploads release their source and repaint equal-size masks after moves', () => {
  let allocated = 0,
    deleted = 0,
    uploads = 0,
    pixels;
  const gl = mockGL({
    getParameter: () => 4096,
    getProgramParameter: (_, k) =>
      ['LINK_STATUS', 'ACTIVE_UNIFORMS', 'ACTIVE_ATTRIBUTES'].includes(k) ? 1 : 0,
    getActiveUniform: () => ({ name: 'routes', type: 'SAMPLER_2D', size: 1 }),
    getActiveAttrib: () => ({ name: 'position' }),
    getAttribLocation: () => 0,
    texStorage2D(target, levels, fmt) {
      assert.equal(fmt, 'R8');
      allocated++;
    },
    texSubImage2D(target, level, x, y, w, h, fmt, type, data) {
      assert.equal(data.length, w * h);
      assert.equal(fmt, 'RED');
      pixels = data.slice();
      uploads++;
    },
    deleteTexture() {
      deleted++;
    },
  });
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl) });
  const scene = new T.Scene(),
    camera = new T.Camera();
  const draw = lanes(scene, { material: new T.ShaderMaterial({ uniforms: { grain: { value: null } } }) });
  const path = scene.children[0];
  function edit(size, side, skip) {
    const points = [
      [-size, -size * side],
      [size, size * side],
    ];
    draw({ trails: [{ line: { points, length: 0 }, width: 0.35 }], halls: [] });
    const tex = path.material.uniforms.routes.value;
    if (skip) return tex;
    const before = uploads,
      expected = tex.image.data.slice();
    for (let i = 0; i < 3; i++) renderer.render(scene, camera, [path]);
    assert.equal(uploads, before + 1);
    assert.equal(tex.image.data, null);
    assert.deepEqual(pixels, expected);
    assert.equal(allocated - deleted, 1);
    return tex;
  }
  const mask = edit(3, 1);
  const first = pixels;
  assert.equal(edit(3, -1), mask);
  assert.notDeepEqual(pixels, first);
  assert.equal(edit(3, 1), mask);
  assert.deepEqual(pixels, first);
  assert.notEqual(edit(9, 1, true), mask);
  edit(9, -1);
  edit(3, 1);
  assert.deepEqual(pixels, first);
  assert.equal(allocated, 3);
  assert.equal(deleted, 2);
});
