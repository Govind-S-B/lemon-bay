import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { Shape, Scatter, visibleInstances } = await import('../scenery/core.js');
hooks.deregister();

function shape(x = 0) {
  const s = new Shape();
  for (const [u, v] of [
    [0, 0],
    [1, 0],
    [0, 1],
  ])
    s.point(x + u, v, 0, [1.2, 0.35, 0.04]);
  s.tri(0, 1, 2);
  return s;
}
test('static geometry retains local detail and pigment highlights', () => {
  const parent = new T.Group();
  const pan = shape(64).add(parent, new T.ShaderMaterial(), 'detail');
  const { position, color, normal, uv } = pan.geometry.attributes;
  assert.equal(uv, undefined);
  assert.equal(pan.material.defines.PACKED, 1);
  assert.ok(position.array instanceof Int16Array);
  assert.ok(color.array instanceof Uint8Array);
  assert.ok(normal.array instanceof Int8Array);
  assert.ok(normal.normalized);
  assert.equal(normal.getZ(1), 1);
  assert.ok(Math.abs(color.getX(0) / 204 - 1.2) < 1 / 408);
  assert.ok(Math.abs(position.getX(1) * pan.scale.x + pan.position.x - 65) < 0.0001);
  const raw = shape(64).add(parent, new T.ShaderMaterial(), 'unpacked', false, false);
  assert.equal(raw.geometry.attributes.position.getX(1), 65);
  assert.equal(raw.material.defines.PACKED, undefined);
});
test('compact equal-scale tiles use 16 bytes, wider tiles preserve floating-point roots', () => {
  const s = new Scatter(new T.Group(), new T.ShaderMaterial(), 'tile', true);
  const g = shape().geometry();
  for (const x of [-80, -74]) s.put(g, x, 3, 4, 0.2, 0.25, 0.2, 0.5, [0.3, 0.6, 0.9], 0);
  for (const x of [-80, 80]) s.put(g, x, 3, 4, 0.2, 0.25, 0.2, 0.5, [0.3, 0.6, 0.9], 1);
  const [small, wide] = s.build();
  const attrs = small.userData.instances;
  assert.equal(
    Object.values(attrs).reduce((n, a) => n + a.array.byteLength, 0),
    2 * 16,
  );
  assert.equal(small.position.x + attrs.rootPos.getX(1) / 2048, -74);
  assert.equal(attrs.turn.itemSize, 2);
  assert.ok(attrs.hue.normalized);
  assert.equal(wide.userData.instances.rootPos.getX(1) / 2048, 80);
  assert.equal(wide.userData.instances.turn.itemSize, 3);
  assert.equal(wide.geometry, small.geometry);
});
test('ordered prefixes remain valid when pan and zoom hide, reorder, and reveal instances', () => {
  const parent = new T.Group();
  const s = new Scatter(parent, new T.ShaderMaterial(), 'tile');
  const g = shape().geometry();
  for (const x of [0, 18, 9, -9, 27]) s.put(g, x, 0, 0, 1, 1, 1, 0, [x, 1, 1]);
  const [m] = s.build();
  const cull = visibleInstances([m]);
  const camera = new T.OrthographicCamera(-1, 1, 2, -2, 0.1, 100);
  const frustum = new T.Frustum();
  const view = new T.Matrix4();
  const { rootPos, hue } = m.userData.instances;
  let lastVersion = -1;
  let upload = [];
  function pan(x, half, expected) {
    camera.left = -half;
    camera.right = half;
    camera.position.set(x, 0, 10);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    cull(
      frustum.setFromProjectionMatrix(
        view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      ),
    );
    const read = () => Array.from({ length: m.count }, (_, i) => rootPos.getX(i) / 2048);
    assert.deepEqual(read(), expected);
    assert.deepEqual(
      Array.from({ length: m.count }, (_, i) => hue.getX(i)),
      expected,
    );
    assert.equal(m.visible, expected.length > 0);
    if (m.visible && rootPos.version !== lastVersion) {
      upload = read();
      lastVersion = rootPos.version;
    }
    assert.deepEqual(upload.slice(0, m.count), expected);
    const version = rootPos.version;
    cull(frustum);
    assert.equal(rootPos.version, version);
  }
  pan(0, 40, [0, 18, 9, -9, 27]);
  pan(14, 6, [18, 9]);
  pan(-9, 1, [-9]);
  pan(90, 5, []);
  pan(18, 11, [18, 9, 27]);
  pan(0, 40, [0, 18, 9, -9, 27]);
});
