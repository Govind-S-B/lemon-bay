import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
hooks.deregister();

test('each mesh uploads its own normal and view matrices when the camera changes', () => {
  const uploads = [];
  const gl = mockGL({
    getParameter: () => 4,
    getProgramParameter: (_, key) => (key === 'ACTIVE_UNIFORMS' ? 2 : key === 'LINK_STATUS'),
    getActiveUniform: (_, i) =>
      i
        ? { name: 'modelViewMatrix', type: 'FLOAT_MAT4', size: 1 }
        : { name: 'normalMatrix', type: 'FLOAT_MAT3', size: 1 },
    getUniformLocation: (_, name) => name,
    uniformMatrix4fv: (name, transpose, values) => uploads.push([name, transpose, [...values]]),
    uniformMatrix3fv: (name, transpose, values) => uploads.push([name, transpose, [...values]]),
  }, () => ({}));
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl) });
  const camera = new T.OrthographicCamera(-6, 6, 4, -4, 0.1, 80);
  const scene = new T.Scene();
  const mat = new T.ShaderMaterial();
  for (const x of [-1, 1]) {
    const m = new T.Mesh(new T.BoxGeometry(), mat);
    m.position.set(x, 0.1, 0.2);
    m.rotation.y = x * 0.37;
    m.scale.set(1 + x * 0.4, 0.6, 1.8);
    m.frustumCulled = false;
    scene.add(m);
  }
  const expected = [];
  for (const x of [2, -4]) {
    camera.position.set(x, 3, 4);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    for (const mesh of scene.children) {
      const mv = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
      expected.push(['normalMatrix', false, new T.Matrix3().getNormalMatrix(mv).elements]);
      expected.push(['modelViewMatrix', false, mv.elements]);
    }
  }
  assert.deepEqual(uploads, expected);
});
