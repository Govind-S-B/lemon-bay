import { villageWith } from './villages.mjs';
import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { buildTown } = await import('../game/town.js');
const { roofHeight, roofOpacity } = await import('../game/sight.js');
const { newCompany, act, starterLot } = await import('../game/economy.js');
const { WebGLRenderer } = await import('../engine.js');
hooks.deregister();

// Use the real layout, upload and release paths. Only GL calls are stubbed.
function renderer() {
  const attrs = ['position', 'normal', 'pigment', 'fiber', 'rig'];
  const gl = mockGL({
    getParameter: () => 4,
    getProgramParameter: (p, k) =>
      k === 'LINK_STATUS' ? true : k === 'ACTIVE_ATTRIBUTES' ? attrs.length : 0,
    getActiveAttrib: (p, i) => ({ name: attrs[i] }),
    getAttribLocation: (p, name) => attrs.indexOf(name),
    bufferData(k, a) {
      assert.ok(a?.byteLength > 0);
    },
    readPixels() {
      assert.fail('synchronous readback');
    },
  });
  return new WebGLRenderer({ canvas: canvasFor(gl) });
}

const direction = new T.Vector3(-0.4676, -0.7501, -0.4676).normalize();
const ray = (v, near, far) =>
  new T.Raycaster(v.clone().addScaledVector(direction, -100), direction, near, far);

test('uploaded workshops retain exact triangles, roof profiles and resident occlusion', () => {
  const town = buildTown({});
  town.update(0, villageWith());
  town.scene.updateMatrixWorld();
  const models = [...Object.values(town.models).map(({ root }) => root), town.lot];
  const meshes = [],
    probes = [];
  town.scene.traverse((o) => {
    if (!o.userData.site) return;
    meshes.push(o);
    const {
      attributes: { position },
      index,
    } = o.geometry;
    for (let i = 0; i < 3; i++) {
      const p = new T.Vector3().fromBufferAttribute(position, index.array[Math.floor((i * index.count) / 3)]);
      p.applyMatrix4(o.matrixWorld);
      probes.push(i === 2 ? ray(p, 99.75, 100.25) : ray(p));
    }
  });
  for (const { root } of Object.values(town.residents))
    if (root.visible) probes.push(ray(root.position.clone().add(new T.Vector3(0, 0.55, 0))));
  const bytes = () =>
    meshes.reduce(
      (total, { geometry: g }) =>
        total + g.index.array.buffer.byteLength + g.attributes.position.array.buffer.byteLength,
      0,
    );
  function results() {
    const profiles = models.map((root) => {
      // A distinct key forces the roof cache to read the current points.
      const item = { children: root.children, scale: root.scale, position: root.position };
      return [roofHeight(item), ...models.map((o) => roofOpacity(item, o, 1.5))];
    });
    const hits = probes.map((r) => [
      town.hit(r),
      town.personAt(r),
      r
        .intersectObjects(meshes, false)
        .map((h) => [
          meshes.indexOf(h.object),
          h.distance,
          h.faceIndex,
          ...h.point.toArray(),
          ...h.face.normal.toArray(),
        ]),
    ]);
    return { profiles, hits };
  }
  const original = results(),
    initial = bytes();
  const r = renderer(),
    camera = new T.Camera();
  // As in the ambient-light study, another mesh may upload a workshop first.
  const study = new T.ShaderMaterial();
  const proxy = meshes.map((o) => new T.Mesh(o.geometry, study));
  r.render(town.scene, camera, proxy);
  r.render(town.scene, camera, meshes);
  r.seal(town.scene);
  const compact = bytes();
  assert.ok(compact < initial / 2);
  assert.deepEqual(results(), original);
  town.scene.overrideMaterial = new T.ShaderMaterial();
  r.render(town.scene, camera, meshes);
  assert.equal(bytes(), compact);
  assert.deepEqual(results(), original);
  for (const o of meshes) {
    assert.equal(o.geometry.drawRange.start, 0);
    assert.equal(o.geometry.drawRange.count, Infinity);
  }
});

test('late road uploads release their CPU copies and a reset revives the sign exactly once', () => {
  const time = { value: 0 };
  const town = buildTown({ time, sun: { value: new T.Vector2(-0.18, -0.74) } });
  const r = renderer();
  r.seal(town.scene);
  const s = newCompany(0);
  const plot = starterLot(s);
  const sign = ray(new T.Vector3(plot[0], 1, plot[1]));
  function place(expected) {
    town.update(++time.value, s, null, true);
    assert.equal(town.prepare(r, { intersectsSphere: () => false }), false);
    assert.ok(town.prepare(r, { intersectsSphere: () => true }));
    const stones = town.scene.getObjectByName('Village lanes').children.at(-1);
    const mesh = stones.children.find((o) => o.geometry);
    assert.ok(mesh);
    assert.equal(mesh.geometry.index.array, null);
    assert.equal(mesh.geometry.attributes.position.array, null);
    assert.equal(town.hit(sign), expected);
  }
  const first = act(s, 'build', 'press', plot);
  place(first);
  assert.ok(act(s, 'place', first, [8.5, 8.5]));
  place(undefined);
  assert.ok(act(s, 'demolish', first));
  place('lot');
  const original = town.lot.children.slice();
  assert.ok(original.length);
  for (let i = 0; i < 3; i++) {
    const id = act(s, 'build', 'press', plot);
    assert.ok(id);
    place(id);
    assert.ok(act(s, 'demolish', id));
    place('lot');
    assert.deepEqual(town.lot.children, original);
  }
});
