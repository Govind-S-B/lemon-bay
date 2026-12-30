import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';
import { act, advance, catalog } from '../atelier/simulation.js';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { sceneRenderer } = await import('../scenery/render.js');
const { buildTown } = await import('../atelier/workshops.js');
const { buildingsFor, galleryCompany, letters } = await import('../atelier/sets.js');
hooks.deregister();

function cameraAt(x, z, top = 10) {
  const c = new T.OrthographicCamera(-1.6 * top, 1.6 * top, top, -top, 0.1, 260);
  const pitch = (48.6 * Math.PI) / 180,
    r = 130 * Math.cos(pitch) * Math.SQRT1_2;
  c.position.set(x + r, 130 * Math.sin(pitch), z + r);
  c.lookAt(x, 0, z);
  c.updateMatrixWorld();
  return c;
}
const light = () => ({ time: { value: 0 }, sun: { value: new T.Vector2(-0.18, -0.74) } });
const noop = () => {};

test('each stationary and moving colour pass partitions the original draw, including all animated finishes', () => {
  // Use the actual renderer against a GL command ledger. No shader compilation.
  let current, draws;
  const gl = mockGL({
    getParameter: () => 4,
    getProgramParameter: (p, key) => key === 'LINK_STATUS',
    drawElementsInstanced(mode, n, type, offset) {
      assert.equal(mode, 'TRIANGLES');
      assert.ok(!draws.has(current));
      draws.set(current, [offset / (type === 'UNSIGNED_INT' ? 4 : 2), n]);
    },
    drawArraysInstanced(mode, start, n) {
      draws.set(current, [start, n]);
    },
  }, noop);
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl) });
  const clocked = new Set([5, 6, 16, 17, 18, 19, 20, 21, 22, 23, 24, 27, 29]);
  for (const code of letters) {
    const town = buildTown(light(), buildingsFor(code.repeat(5)));
    const demo = galleryCompany();
    town.update(1.2, demo);
    town.scene.traverse((o) => {
      if (!o.isMesh) return;
      const before = o.onBeforeRender;
      o.onBeforeRender = function (...args) {
        current = this;
        before.apply(this, args);
      };
    });
    for (const top of [8.9, 11.5]) {
      const c = cameraAt(-14, -15, top);
      function render(part) {
        draws = new Map();
        renderer.render(town.scene, c, null, null, part);
        return draws;
      }
      const whole = render(),
        stable = render(true),
        live = render(false);
      assert.ok(stable.size && live.size);
      assert.equal(new Set([...stable.keys(), ...live.keys()]).size, whole.size);
      for (const [o, [start, n]] of whole) {
        const a = stable.get(o),
          b = live.get(o);
        assert.equal((a?.[1] || 0) + (b?.[1] || 0), n);
        if (a) assert.equal(a[0], start);
        if (b) assert.equal(b[0], start + (a?.[1] || 0));
        if (o.isSkinnedMesh || (o.parent.userData.joint && !o.parent.userData.decor) || o.renderOrder >= 5)
          assert.equal(a, undefined);
        const g = o.geometry;
        if (!a || !g.attributes.pigment) continue;
        for (let k = start; k < start + n; k += 3) {
          const type = g.attributes.pigment.getW(g.index.getX(k));
          assert.equal(clocked.has(type), k >= a[0] + a[1]);
        }
      }
    }
  }
});

test('stationary shadows, live movement, plot edits, zoom, following, markers and water use the correct backdrop', () => {
  const palette = light(),
    town = buildTown(palette),
    demo = galleryCompany();
  const environment = new T.Scene(),
    feedback = new T.Group(),
    water = new T.Group();
  const c = cameraAt(-14, -15);
  let width = 1440,
    target,
    mode,
    bakes = 0,
    terrain = 0,
    shadows = 0;
  const renderer = {
    getDrawingBufferSize: (v) => v.set(width, 903),
    autoClear: true,
    getClearColor: (c) => c.set(0),
    getClearAlpha: () => 1,
    getRenderTarget: () => target,
    setRenderTarget(t) {
      target = t;
    },
    setClearColor: noop,
    clear: noop,
    releaseDepth: noop,
    render(scene, camera, list, clip, pass) {
      if (scene === environment) terrain++;
      if (scene.overrideMaterial?.uniforms?.direction) shadows++;
      if (scene !== town.scene || list) return;
      const { skyMap, stillSky, shadeMap, stillShade } = scene.userData.staticLight;
      assert.equal(skyMap.value === stillSky.value, pass === true);
      assert.equal(shadeMap.value === stillShade.value, pass === true);
      if (pass === true) bakes++;
      else mode = pass === false ? 'live' : 'all';
    },
  };
  const render = sceneRenderer(
    renderer,
    environment,
    c,
    { water, bedDepth: { crop: {} }, cull: noop },
    feedback,
    town,
  );
  let t = 0;
  function frame(preview = null, focus) {
    mode = null;
    palette.time.value = t;
    advance(demo, Math.round(t * 1000));
    town.update(t, demo, preview, true);
    render(focus);
    t += 1 / 60;
    assert.equal(target, null);
    assert.equal(renderer.autoClear, true);
    return mode;
  }
  assert.equal(frame(), 'all');
  for (let k = 0; k < 60; k++) assert.equal(frame(), 'live');
  assert.ok(shadows > 20);
  assert.deepEqual([terrain, bakes], [1, 1]);
  feedback.add(new T.Mesh(new T.PlaneGeometry()));
  assert.equal(frame(), 'live');
  assert.equal(frame({ id: 'press', plot: [-12.5, -12.5] }), 'all');
  assert.equal(frame({ id: 'press', plot: [3.5, 2.5] }), 'all');
  assert.ok(act(demo, 'place', 'press', [3.5, 2.5]));
  town.land('press', t);
  for (let k = 0; k < 28; k++) assert.equal(frame(), 'all');
  for (let k = 0; k < 5; k++) frame();
  assert.equal(frame(), 'live');
  assert.ok(act(demo, 'pack', 'press'));
  assert.equal(frame(), 'all');
  assert.equal(frame(), 'live');
  assert.ok(act(demo, 'place', 'press', catalog.press.plot));
  assert.equal(frame(), 'all');
  assert.equal(frame(), 'live');
  assert.equal(frame(null, town.residents.mine.root), 'all');
  assert.equal(frame(), 'live');
  width = 1100;
  assert.equal(frame(), 'all');
  assert.equal(frame(), 'live');
  c.top = 8;
  c.bottom = -8;
  c.updateProjectionMatrix();
  assert.equal(frame(), 'all');
  assert.equal(frame(), 'live');
  water.add(new T.Mesh(new T.PlaneGeometry(200, 200)));
  c.position.x += 10;
  c.updateMatrixWorld();
  assert.equal(frame(), 'all');
  assert.equal(frame(), 'all');
});

test('overlapping bands retain their own depth layer through bake, replay and MSAA changes', () => {
  const gl = mockGL({
    getParameter: (k) => (k === 'MAX_SAMPLES' ? 4 : 8192),
    getProgramParameter: (p, key) => key === 'LINK_STATUS',
    getInternalformatParameter: () => [4, 2],
  }, () => ({}));
  const canvas = canvasFor(gl);
  const renderer = new WebGLRenderer({ canvas });
  const camera = cameraAt(-14, -15),
    scene = new T.Scene();
  const light = () => ({ value: {} });
  scene.userData.staticLight = {
    skyMap: light(),
    shadeMap: light(),
    stillSky: light(),
    stillShade: light(),
  };
  const town = { scene, prepare: () => true };
  const bedDepth = { crop: {}, page: {} };
  const marks = [],
    render = renderer.render;
  renderer.render = (s, c, list, clip, baseOnly) => {
    const rt = renderer.getRenderTarget();
    const layer = s.children[0]?.material?.uniforms?.layer?.value;
    if (layer >= 0) {
      assert.equal(rt.origin, layer * (rt.band - 2));
      marks.push((rt.resolveDepthBuffer ? 'b' : 'r') + layer);
    }
    render(s, c, list, clip, baseOnly);
  };
  for (const sheets of [2, 3, 4, 5, 6, 7, 8]) {
    renderer.sceneBands = sheets;
    const draw = sceneRenderer(
      renderer,
      new T.Scene(),
      camera,
      { water: new T.Group(), cull: noop, bedDepth },
      new T.Group(),
      town,
    );
    for (const w of [1440, 1439, 1025, 390, 63, 7, 1]) {
      renderer.setSize(w, 793, false);
      const stride = 2 * Math.ceil(w / (2 * sheets));
      const layers = Array.from({ length: Math.ceil(w / stride) }, (_, i) => i);
      const bake = layers.map((i) => 'b' + i),
        replay = layers.map((i) => 'r' + i);
      for (const samples of [4, 2, 4]) {
        renderer.sceneSamples = samples;
        marks.length = 0;
        draw();
        assert.deepEqual(marks, []);
        draw();
        assert.deepEqual(marks, [...bake, ...replay]);
        marks.length = 0;
        draw();
        assert.deepEqual(marks, replay);
        assert.equal(renderer.getRenderTarget(), null);
      }
    }
  }
});
