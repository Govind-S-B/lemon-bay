import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { buildTown } = await import('../atelier/workshops.js');
const { newCompany, act, advance, catalog } = await import('../atelier/simulation.js');
hooks.deregister();

test('samplers, winding and face marks track each draw across shared uniforms and a second pass', () => {
  let activeUnit = 0,
    id = 0,
    face,
    expression,
    current;
  const bound = [],
    frames = [];
  const uniforms = [
    { name: 'paper', type: 'SAMPLER_2D', size: 1 },
    { name: 'ink', type: 'SAMPLER_2D', size: 1 },
    { name: 'expression', type: 'FLOAT_VEC4', size: 1 },
  ];
  const gl = mockGL({
    getParameter: () => 4,
    createTexture: () => ++id,
    createProgram: () => ({}),
    getProgramParameter(p, field) {
      return field === 'LINK_STATUS' ? true : field === 'ACTIVE_UNIFORMS' ? uniforms.length : 0;
    },
    getActiveUniform: (p, i) => uniforms[i],
    getUniformLocation: (p, key) => key,
    useProgram: (p) => {
      current = p;
    },
    uniform1i(key, unit) {
      current[key] = unit;
    },
    uniform4f(key, x) {
      expression = x;
    },
    TEXTURE0: 10,
    activeTexture(i) {
      activeUnit = i - 10;
    },
    bindTexture(type, tex) {
      bound[activeUnit] = tex;
    },
    frontFace(f) {
      face = f;
    },
    drawElementsInstanced() {
      frames.push([bound[current.paper], bound[current.ink], face, expression]);
    },
  }, () => {});
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl) });
  const texture = () => new T.DataTexture(new Uint8Array(4), 1, 1);
  const a = texture(),
    b = texture(),
    c = texture();
  const mat = (paper, ink) =>
    new T.ShaderMaterial({
      uniforms: { paper: { value: paper }, ink: { value: ink }, expression: { value: new T.Vector4() } },
    });
  const same = mat(a, b),
    other = mat(c, b);
  const geo = new T.PlaneGeometry();
  const scene = new T.Scene(),
    camera = new T.Camera();
  const list = [same, same, other, same].map((m, i) => {
    const mesh = new T.Mesh(geo, m);
    mesh.scale.x = i === 1 ? -1 : 1;
    mesh.onBeforeRender = () => {
      m.uniforms.expression.value.x = i;
    };
    scene.add(mesh);
    return mesh;
  });
  scene.updateMatrixWorld();
  renderer.render(scene, camera, list);
  // Simulate another pass taking over the texture units and winding.
  bound.length = 0;
  face = null;
  same.uniforms.ink.value = c;
  renderer.render(scene, camera, list);
  assert.deepEqual(frames, [
    [1, 2, 'CCW', 0],
    [1, 2, 'CW', 1],
    [3, 2, 'CCW', 2],
    [1, 2, 'CCW', 3],
    [1, 3, 'CCW', 0],
    [1, 3, 'CW', 1],
    [3, 2, 'CCW', 2],
    [1, 3, 'CCW', 3],
  ]);
});

test('visible world transforms agree with a full refresh after a hire, move preview and landing', () => {
  const time = { value: 0 };
  const town = buildTown({ time, sun: { value: new T.Vector2(-0.18, -0.74) } });
  const state = newCompany(0);
  const renderer = {
    autoClear: true,
    getClearAlpha() {
      return 1;
    },
    getClearColor(c) {
      return c.set(0);
    },
    getRenderTarget() {
      return null;
    },
    setRenderTarget() {},
    setClearColor() {},
    releaseDepth() {},
    clear() {},
    render() {},
  };
  const frustum = { intersectsSphere: () => true };
  for (const i of [0, 1, 3, 4, 5, 6, 10, 13, 71, 241, 612, 786]) {
    time.value = i / 60;
    advance(state, Math.round(time.value * 1000));
    if (i === 3) {
      state.coins = 4000;
      assert(act(state, 'place', 'works', catalog.works.plot));
      for (const name of ['works', 'press', 'drill']) assert(act(state, 'hire', name));
    }
    const preview = i === 4 ? { id: 'mine', plot: [-8, -8] } : null;
    if (i === 5) {
      assert(act(state, 'place', 'mine', [-16, -18]));
      town.land('mine', time.value);
    }
    town.update(time.value, state, preview, true);
    assert(town.prepare(renderer, frustum));
    const visible = new Map(),
      palettes = new Map();
    town.scene.traverseVisible((o) => {
      visible.set(o, o.matrixWorld.elements.slice());
      if (o.skeleton) {
        o.skeleton.update();
        palettes.set(o.skeleton, o.skeleton.boneMatrices.slice());
      }
    });
    town.scene.updateMatrixWorld(true);
    for (const [o, matrix] of visible) assert.deepEqual(o.matrixWorld.elements, matrix, o.name);
    for (const [rig, bones] of palettes) {
      rig.update();
      assert.deepEqual(rig.boneMatrices, bones);
    }
  }
});
