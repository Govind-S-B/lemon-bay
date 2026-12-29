import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { palette } = await import('../scenery/materials.js');
const { Shape, Scatter, instanceSheet, visibleInstances } = await import('../scenery/core.js');
hooks.deregister();

test('light maps and fixed scenery need no ID buffer, moving views keep their own ordered prefixes', () => {
  let vao, buffer, sheet, streamed;
  const draws = [];
  const attrs = ['position', 'slot', 'sheetStart'];
  let allocations = 0;
  const gl = mockGL({
    getParameter: () => 4096,
    getProgramParameter: (_, k) => (k === 'ACTIVE_ATTRIBUTES' ? attrs.length : +(k === 'LINK_STATUS')),
    getActiveAttrib: (_, i) => ({ name: attrs[i] }),
    getAttribLocation: (_, name) => attrs.indexOf(name),
    bindVertexArray(v) {
      vao = v;
    },
    bindBuffer(_, b) {
      buffer = b;
    },
    bufferData(_, data) {
      buffer.ids = data.slice();
      allocations++;
    },
    bufferSubData(_, offset, data, start, n) {
      buffer.ids.set(data.subarray(start, start + n), offset / 2);
    },
    vertexAttribPointer(i) {
      if (i === 1) vao.list = buffer;
    },
    vertexAttrib4f(i, x, y) {
      if (i === 2) {
        sheet = x;
        streamed = y > 0;
      }
    },
    drawElementsInstanced(_, __, ___, ____, n) {
      assert.equal(streamed, !!vao.list);
      draws.push([sheet, streamed ? Array.from(vao.list.ids.subarray(0, n)) : n]);
    },
  });
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl) });
  const scene = new T.Scene();
  const pal = palette({ x: -0.25, z: 0.75, strength: 1 });
  const s = new Shape();
  s.point(-0.2, 0, 0);
  s.point(0.2, 0, 0);
  s.point(0, 0.4, 0);
  s.tri(0, 1, 2);
  const g = s.geometry();
  const builder = new Scatter(scene, pal.solid, 'field', true);
  for (const [i, row] of [
    [0, 1],
    [0, -5, 6],
    [6, -5, 0],
  ].entries()) {
    for (const x of row) builder.put(g, x, 0, 0, 1, 1, 1, 0, undefined, i);
  }
  const meshes = builder.build();
  const cull = visibleInstances(meshes.slice(1));
  pal.uniforms.records.value = instanceSheet(scene, renderer.stream);
  pal.bake(renderer, scene);
  const bake = [
    [1, 2],
    [3, 3],
    [6, 3],
  ];
  assert.deepEqual(draws.splice(0), [...bake, ...bake]);
  assert.equal(allocations, 2);
  renderer.seal(scene);
  const camera = new T.OrthographicCamera(-1.2, 1.2, 2, -2, 0.1, 50);
  for (const [x, a, b] of [
    [0, 0, 2],
    [6, 2, 0],
    [-5, 1, 1],
    [6, 2, 0],
  ]) {
    camera.position.set(x, 0, 10);
    camera.updateMatrixWorld();
    const vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    cull(new T.Frustum().setFromProjectionMatrix(vp));
    renderer.render(scene, camera, meshes);
    assert.deepEqual(draws.splice(0), [
      [1, 2],
      [3, [a]],
      [6, [b]],
    ]);
    assert.equal(allocations, 4);
  }
});
