import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { Scatter, Shape, visibleInstances, instanceSheet, visibleMeshes } = await import('../scenery/core.js');
const { buildTown } = await import('../atelier/workshops.js');
const { newCompany, act, advance, catalog } = await import('../atelier/simulation.js');
hooks.deregister();

function graphics(mock) {
  const gl = mockGL({ getParameter: () => 8192, ...mock });
  return new WebGLRenderer({ canvas: canvasFor(gl) });
}

test('a changed vector or camera reaches the program and a new pass restores constant attributes', () => {
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  const scene = new T.Scene();
  const tint = new T.Vector3(0.25, 0.5, 0.75);
  const mat = new T.ShaderMaterial({ uniforms: { tint: { value: tint } } });
  mat.defaultAttributeValues = { shade: [5] };
  for (let i = 0; i < 2; i++) {
    const mesh = new T.Mesh(new T.PlaneGeometry(), mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  const uniforms = [
    { name: 'projectionMatrix', type: 'FLOAT_MAT4', size: 1 },
    { name: 'tint', type: 'FLOAT_VEC3', size: 1 },
  ];
  let tone, scale, shade;
  const records = [],
    calls = [0, 0, 0];
  const renderer = graphics({
    getProgramParameter: (_, key) => (key === 'ACTIVE_UNIFORMS' ? 2 : 1),
    getActiveUniform: (_, i) => uniforms[i],
    getUniformLocation: (_, name) => name,
    getActiveAttrib: () => ({ name: 'shade', type: 'FLOAT' }),
    getAttribLocation: () => 2,
    uniform3f(_, x) {
      tone = x;
      calls[0]++;
    },
    uniformMatrix4fv(_, transpose, a) {
      scale = a[0];
      calls[1]++;
    },
    vertexAttrib4f(_, x) {
      shade = x;
      calls[2]++;
    },
    drawElementsInstanced() {
      records.push([tone, scale, shade]);
    },
  });
  renderer.render(scene, camera);
  shade = 17;
  renderer.render(scene, camera);
  camera.left = -2;
  camera.right = 2;
  camera.updateProjectionMatrix();
  tint.x = 0.9;
  renderer.render(scene, camera);
  assert.deepEqual(records, [
    [0.25, 1, 5],
    [0.25, 1, 5],
    [0.25, 1, 5],
    [0.25, 1, 5],
    [0.9, 0.5, 5],
    [0.9, 0.5, 5],
  ]);
  assert.deepEqual(calls, [2, 2, 3]);
});

test('frozen terrain keeps material order while a parent or a layer hides a mesh', () => {
  const renderer = graphics({
    getProgramParameter: (_, key) => key === 'LINK_STATUS',
  });
  const scene = new T.Scene(),
    group = new T.Group(),
    camera = new T.Camera(),
    seen = [];
  scene.add(group);
  const a = new T.ShaderMaterial(),
    b = new T.ShaderMaterial();
  for (const [id, parent, mat] of [
    [0, scene, b],
    [1, group, a],
    [2, scene, a],
  ]) {
    const mesh = new T.Mesh(new T.PlaneGeometry(), mat);
    mesh.frustumCulled = false;
    mesh.onBeforeRender = () => seen.push(id);
    parent.add(mesh);
  }
  renderer.orderTerrain(scene);
  renderer.render(scene, camera);
  assert.deepEqual(seen.splice(0), [1, 2, 0]);
  group.visible = false;
  scene.children[1].layers.set(2);
  renderer.render(scene, camera);
  assert.deepEqual(seen.splice(0), [2]);
  group.visible = true;
  a.visible = false;
  renderer.render(scene, camera);
  assert.deepEqual(seen, []);
});

test('a large sparse batch preserves the ordered prefix on both sides of an empty strip', () => {
  const scene = new T.Group();
  const shape = new Shape();
  shape.point(-0.1, 0, 0);
  shape.point(0.1, 0, 0);
  shape.point(0, 0.2, 0);
  shape.tri(0, 1, 2);
  const geo = shape.geometry();
  const scatter = new Scatter(scene, new T.ShaderMaterial(), 'field', true);
  for (let i = 0; i < 96; i++) scatter.put(geo, i % 2 ? 8 : -8, (i % 8) * 0.125, 0, 1, 1, 1, 0, undefined, 0);
  const meshes = scatter.build();
  assert.equal(meshes.length, 1);
  const cull = visibleInstances(meshes);
  const uploads = [];
  instanceSheet(scene, (a, count) => uploads.push([...a.array.subarray(0, count)]));
  const camera = new T.OrthographicCamera(-1, 1, 2, -2, 0.1, 100);
  const f = new T.Frustum(),
    view = new T.Matrix4();
  for (const x of [-8, -8, 0, 8, 8, 0, -8]) {
    camera.position.set(x, 0, 20);
    camera.updateMatrixWorld();
    cull(
      f.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)),
    );
    assert.equal(meshes[0].count, x ? 48 : 0);
    assert.equal(meshes[0].visible, !!x);
  }
  const evens = Array.from({ length: 48 }, (_, i) => i * 2);
  assert.deepEqual(uploads, [evens, evens.map((i) => i + 1), evens]);
});

test('prepared town meshes include the cargo and exclude hidden workshops in the original order', () => {
  const time = { value: 0 };
  const town = buildTown({ time, sun: { value: new T.Vector2(-0.18, -0.74) } });
  const state = newCompany(0);
  state.coins = 4000;
  assert(act(state, 'place', 'works', catalog.works.plot));
  for (const id of ['press', 'drill', 'works']) assert(act(state, 'hire', id));
  const renderer = {
    getClearAlpha: () => 1,
    getClearColor: (c) => c.set(0),
    getRenderTarget() {},
    setRenderTarget() {},
    releaseDepth() {},
    setClearColor() {},
    render() {},
  };
  let loads = 0;
  function compare(scene) {
    if (scene !== town.scene) return;
    const expected = [],
      actual = [];
    scene.traverseVisible((o) => {
      if (o.isMesh) {
        expected.push(o.id);
        if (o.parent.name === 'Delivery') loads++;
      }
    });
    visibleMeshes(scene, (o) => {
      if (o.isMesh) actual.push(o.id);
    });
    assert.deepEqual(actual, expected);
  }
  for (let i = 0; i < 40; i++) {
    time.value = i * 0.221;
    advance(state, Math.round(time.value * 1000));
    if (i === 28) assert(act(state, 'pack', 'works'));
    town.update(time.value, state, i === 22 ? { id: 'mine', plot: [-8, -8] } : null, true);
    assert(town.prepare(renderer, { intersectsSphere: () => true }));
    compare(town.scene);
    const focus = town.models.mine.root;
    town.drawFollowing({ render: compare }, { top: 1.28 }, focus);
  }
  assert(loads > 0);
});

test('a pass with no palette clears the previous sampler slot without binding a missing image', () => {
  const scene = new T.Scene(),
    mesh = new T.Mesh(new T.PlaneGeometry(), new T.ShaderMaterial()),
    camera = new T.OrthographicCamera();
  mesh.frustumCulled = false;
  scene.add(mesh);
  let bound = 0;
  const renderer = graphics({
    getProgramParameter: (_, key) => (key === 'ACTIVE_UNIFORMS' ? 1 : key === 'LINK_STATUS'),
    getActiveUniform: () => ({ name: 'paletteMap', type: 'SAMPLER_2D', size: 1 }),
    getUniformLocation: (_, name) => name,
    bindTexture() {
      bound++;
    },
  });
  const palette = new T.DataTexture(new Uint8Array(4), 1, 1);
  mesh.geometry.paletteMap = palette;
  renderer.render(scene, camera);
  delete mesh.geometry.paletteMap;
  renderer.render(scene, camera);
  mesh.geometry.paletteMap = palette;
  renderer.render(scene, camera);
  assert.equal(bound, 2);
});

test('raw matrix uploads invalidate an equal Matrix4 from an earlier material', () => {
  const camera = new T.Camera(),
    scene = new T.Scene(),
    first = new T.Matrix4(),
    second = Float32Array.from(new T.Matrix4().makeScale(2, 2, 2).elements),
    values = [];
  let scale;
  const renderer = graphics({
    getProgramParameter: (_, key) => (key === 'ACTIVE_UNIFORMS' ? 1 : key === 'LINK_STATUS'),
    getActiveUniform: () => ({ name: 'transform', type: 'FLOAT_MAT4', size: 1 }),
    getUniformLocation: (_, name) => name,
    uniformMatrix4fv(_, transpose, data) {
      scale = data[0];
    },
    drawElementsInstanced() {
      values.push(scale);
    },
  });
  for (const value of [first, second, first]) {
    const material = new T.ShaderMaterial({
      vertexShader: 'uniform mat4 transform;void main(){gl_Position=transform*vec4(position,1.);}',
      uniforms: { transform: { value } },
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(), material);
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  renderer.render(scene, camera);
  assert.deepEqual(values, [1, 2, 1]);
});
