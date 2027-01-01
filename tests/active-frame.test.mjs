import {
  test, equal, deepEqual, ok, T, mockGL, rendererFor, ortho, mockRenderer, passRenderer, villageLight,
  triangleGeometry, bandView, sceneryFixture, cameraAt, staticMaps, msaa, mapView, uniform, shader, pixel,
  unculled, watchPass, bandCounts, bandStride, trackedHandles,
} from './graphics.mjs';
import { villageWith, act, advance, buildTown } from './town.mjs';
import { Scatter, visibleInstances, instanceSheet, visibleMeshes } from '../src/rendering/meshes.js';

test('a changed vector or camera reaches the program and a new pass restores constant attributes', () => {
  const camera = ortho(1, 1, 10);
  const scene = new T.Scene();
  const tint = new T.Vector3(0.25, 0.5, 0.75);
  const mat = shader({ tint });
  mat.defaultAttributeValues = { shade: [5] };
  for (let i = 0; i < 2; i++) unculled(scene, mat);
  let tone, scale, shade;
  const records = [],
    calls = [0, 0, 0];
  const { render } = mockRenderer(8192, {
    attrs: ['shade'],
    getAttribLocation: () => 2,
    uniforms: [uniform('projectionMatrix', 'FLOAT_MAT4'), uniform('tint', 'FLOAT_VEC3')],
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
  render(scene, camera);
  shade = 17;
  render(scene, camera);
  camera.left = -2;
  camera.right = 2;
  camera.updateProjectionMatrix();
  tint.x = 0.9;
  render(scene, camera);
  const frames = [[0.25, 1, 5], [0.25, 1, 5], [0.9, 0.5, 5]];
  deepEqual(records, frames.flatMap(row => [row, row]));
  deepEqual(calls, [2, 2, 3]);
});

test('queued programs share stages and release each attachment after linking', () => {
  const scene = new T.Scene(), camera = ortho(1, 1, 10);
  for (const color of [0, 1]) unculled(scene, shader({}, { fragmentShader: `void main(){frag=vec4(${color}.);}` }));
  const active = new Set(), released = new Set(), links = [];
  const renderer = mockRenderer(8192, {
    createShader() { const s = {}; active.add(s); return s; },
    attachShader(p, s) { ok(!released.has(s)); links.push([p, s]); },
    deleteShader(s) { ok(active.delete(s)); released.add(s); },
    detachShader(p, s) {
      ok(released.has(s));
      const i = links.findIndex(([a, b]) => a === p && b === s);
      ok(i >= 0);
      links.splice(i, 1);
    },
  });
  renderer.warm(scene);
  equal(active.size, 3);
  equal(links.length, 4);
  renderer.render(scene, camera);
  renderer.render(scene, camera);
  equal(released.size, 3);
  equal(links.length, 0);
});

test('a temporary projection releases all modes without deleting matching live programs', () => {
  const scene = new T.Scene(), camera = new T.Camera();
  const programs = new Set(), arrays = new Set();
  const renderer = mockRenderer(4096, {
    ...trackedHandles({ Program: programs, VertexArray: arrays }),
    useProgram(p) { ok(!p || programs.has(p)); },
  });
  const first = unculled(scene, shader());
  unculled(scene, shader(), first.geometry);
  const copy = unculled(scene, shader());
  copy.userData.instances = {};
  copy.count = 1;
  const temporary = shader({}, { transient: true });
  renderer.render(scene, camera);
  const saved = [...programs];
  equal(saved.length, 2);
  for (let i = 0; i < 2; i++) {
    scene.overrideMaterial = temporary;
    renderer.render(scene, camera);
    deepEqual([programs.size, arrays.size], [4, 4]);
    temporary.dispose();
    temporary.dispose();
    scene.overrideMaterial = null;
    renderer.render(scene, camera);
    deepEqual([...programs], saved);
    equal(arrays.size, 2);
  }
});

test('frozen terrain keeps material order while a parent or a layer hides a mesh', () => {
  const { render, orderTerrain } = mockRenderer(8192);
  const scene = new T.Scene(),
    group = new T.Group(),
    camera = new T.Camera(),
    seen = [];
  scene.add(group);
  const a = shader(),
    b = shader();
  for (const [id, parent, mat] of [
    [0, scene, b],
    [1, group, a],
    [2, scene, a],
  ]) {
    unculled(parent, mat).onBeforeRender = () => seen.push(id);
  }
  function order(expected) {
    render(scene, camera);
    deepEqual(seen.splice(0), expected);
  }
  orderTerrain(scene);
  order([1, 2, 0]);
  group.visible = false;
  scene.children[1].layers.set(2);
  order([2]);
  group.visible = true;
  a.visible = false;
  order([]);
});

test('a large sparse batch preserves the ordered prefix on both sides of an empty strip', () => {
  const scene = new T.Group();
  const geo = triangleGeometry(0.1);
  const scatter = new Scatter(scene, shader(), 'field');
  // Two whole blocks, mixed blocks and a partial tail. The two visible
  // lists have equal counts, so swapping them must trigger an upload.
  const left = [], right = [];
  for (let i = 0; i < 642; i++) {
    const side = i < 128 ? i >= 64 : i % 2;
    scatter.put(geo, side ? 8 : -8, (i % 8) * 0.125, 0, 1, 1, 1, 0);
    (side ? right : left).push(i);
  }
  const meshes = scatter.build();
  equal(meshes.length, 1);
  const cull = visibleInstances(meshes);
  const uploads = [];
  instanceSheet(scene, (a, count) => uploads.push([...a.array.subarray(0, count)]));
  const camera = ortho(1, 2, 100);
  const f = new T.Frustum(),
    view = new T.Matrix4();
  // A small pan leaves the ordered indices intact in each strip.
  for (const [x, band] of [
    [-8], [-8], [0], [8], [8], [0], [-8],
    [-8, 0], [8, 1], [-8.01, 0], [8.01, 1], [8, 0], [-8, 1],
  ]) {
    cull(bandView(camera, x, 20, f, view), band);
    equal(meshes[0].count, x ? left.length : 0);
    equal(meshes[0].visible, !!x);
  }
  deepEqual(uploads, [left, right, left, left, right, right, left]);
});

test('prepared town meshes include employees and exclude hidden buildings in the original order', () => {
  const time = { value: 0 };
  const town = buildTown(villageLight(time));
  const state = villageWith();
  const renderer = passRenderer();
  let workers = 0;
  function compare(scene) {
    if (scene !== town.scene) return;
    const expected = [],
      actual = [];
    scene.traverseVisible((o) => {
      if (o.isMesh) {
        expected.push(o.id);
        if (o.isSkinnedMesh && o.geometry.userData.skySlot === 16) workers++;
      }
    });
    visibleMeshes(scene, (o) => {
      if (o.isMesh) actual.push(o.id);
    });
    deepEqual(actual, expected);
  }
  for (let i = 0; i < 40; i++) {
    time.value = i * 0.221;
    advance(state, Math.round(time.value * 1000));
    if (i === 28) ok(act(state, 'demolish', 'pizza-3'));
    town.update(time.value, state, i === 22 ? { id: 'factory-6', kind: 'factory', plot: [-8.5, -8.5] } : null, true);
    ok(town.prepare(renderer, { intersectsSphere: () => true }));
    compare(town.scene);
    const focus = town.models['factory-6'].root;
    town.drawFollowing({ render: compare }, { top: 1.28 }, focus);
  }
  ok(workers > 0);
});

test('a pass with no palette clears the previous sampler slot without binding a missing image', () => {
  const scene = new T.Scene(),
    mesh = unculled(scene, shader()),
    camera = new T.OrthographicCamera();
  let bound = 0;
  const { render } = mockRenderer(8192, {
    uniforms: [uniform('paletteMap')],
    bindTexture() {
      bound++;
    },
  });
  const palette = pixel();
  for (const map of [palette, null, palette]) {
    if (map) mesh.geometry.paletteMap = map;
    else delete mesh.geometry.paletteMap;
    render(scene, camera);
  }
  equal(bound, 2);
});

test('raw matrix uploads invalidate an equal Matrix4 from an earlier material', () => {
  const camera = new T.Camera(),
    scene = new T.Scene(),
    first = new T.Matrix4(),
    second = Float32Array.from(new T.Matrix4().makeScale(2, 2, 2).elements),
    values = [];
  let scale;
  const { render } = mockRenderer(8192, {
    uniforms: [uniform('transform', 'FLOAT_MAT4')],
    uniformMatrix4fv(_, transpose, data) {
      scale = data[0];
    },
    drawElementsInstanced() {
      values.push(scale);
    },
  });
  for (const value of [first, second, first]) {
    const material = shader({ transform: value }, {
      vertexShader: 'uniform mat4 transform;void main(){gl_Position=transform*vec4(position,1.);}',
    });
    unculled(scene, material);
  }
  render(scene, camera);
  deepEqual(values, [1, 2, 1]);
});

const noop = () => {};

test('each stationary and moving colour pass partitions the original draw, including all animated finishes', () => {
  // Use the actual renderer against a GL command ledger. No shader compilation.
  let current, draws;
  const renderer = mockRenderer(4, {
    fallback: noop,
    drawElementsInstanced(mode, n, type, offset) {
      equal(mode, current.isSkinnedMesh ? 'TRIANGLE_STRIP' : 'TRIANGLES');
      ok(!draws.has(current));
      draws.set(current, [offset / (type === 'UNSIGNED_INT' ? 4 : 2), n]);
    },
    drawArraysInstanced(mode, start, n) {
      draws.set(current, [start, n]);
    },
  });
  const clocked = new Set([5, 6, 16, 17, 18, 19, 20, 21, 22, 23, 24, 27, 29]);
  for (const staffed of [false, true]) {
    const town = buildTown(villageLight());
    const state = villageWith(undefined, { staffed });
    town.update(1.2, state);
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
      function render(part, list) {
        draws = new Map();
        renderer.render(town.scene, c, null, null, part, list);
        return draws;
      }
      const whole = render(),
        stable = render(true),
        live = render(false);
      ok(stable.size && live.size);
      // Reversing a prepared band still yields the original draw order.
      town.scene.drawn = [...whole.keys()].reverse();
      const band = render(false, town.scene.drawn.map((_, i) => i));
      const ids = draws => Array.from(draws.keys(), o => o.id);
      deepEqual(ids(band), ids(live));
      town.scene.drawn = null;
      equal(new Set([...stable.keys(), ...live.keys()]).size, whole.size);
      for (const [o, [start, n]] of whole) {
        const a = stable.get(o),
          b = live.get(o);
        equal((a?.[1] || 0) + (b?.[1] || 0), n);
        if (a) equal(a[0], start);
        if (b) equal(b[0], start + (a?.[1] || 0));
        if (o.isSkinnedMesh || (o.parent.userData.joint && !o.parent.userData.decor) || o.renderOrder >= 5)
          equal(a, undefined);
        const g = o.geometry;
        if (!a || !g.attributes.pigment) continue;
        for (let k = start; k < start + n; k += 3) {
          const type = g.attributes.pigment.getW(g.index.getX(k));
          equal(clocked.has(type), k >= a[0] + a[1]);
        }
      }
    }
  }
});

test('stationary shadows, live movement, plot edits, zoom, following, markers and moving grass use the correct backdrop', () => {
  const palette = villageLight(),
    town = buildTown(palette),
    state = villageWith();
  const environment = new T.Scene(),
    markers = new T.Group(),
    meadow = sceneryFixture();
  const c = cameraAt(-14, -15);
  let mode,
    bakes = 0,
    terrain = 0,
    shadows = 0;
  const renderer = passRenderer({
    bufferSize: { x: 1440, y: 903 },
    autoClear: true,
    clear: noop,
    render(scene, camera, list, clip, pass) {
      if (scene === environment) terrain++;
      if (scene.overrideMaterial?.uniforms?.direction) shadows++;
      if (scene !== town.scene || list) return;
      const { skyMap, stillSky, shadeMap, stillShade } = scene.userData.staticLight;
      equal(skyMap.value === stillSky.value, pass === true);
      equal(shadeMap.value === stillShade.value, pass === true);
      if (pass === true) bakes++;
      else mode = pass === false ? 'live' : 'all';
    },
  });
  const render = mapView(renderer, c, { scene: environment, meadow, markers, town });
  let t = 0;
  function frame(expected, preview = null, focus) {
    mode = null;
    palette.time.value = t;
    advance(state, Math.round(t * 1000));
    town.update(t, state, preview, true);
    render(focus);
    t += 1 / 60;
    equal(renderer.getRenderTarget(), null);
    equal(renderer.autoClear, true);
    if (expected) equal(mode, expected);
  }
  function checkRefresh(focus) {
    frame('all', null, focus);
    frame('live');
  }
  frame('all');
  for (let k = 0; k < 60; k++) frame('live');
  ok(shadows > 20);
  deepEqual([terrain, bakes], [1, 1]);
  markers.add(new T.Mesh(new T.PlaneGeometry(), shader()));
  frame('live');
  for (const plot of [[-12.5, -12.5], [3.5, 2.5]]) frame('all', { id: 'press-1', kind: 'press', plot });
  ok(act(state, 'place', 'press-1', [3.5, 2.5]));
  town.land('press-1', t);
  for (let k = 0; k < 28; k++) frame('all');
  for (let k = 0; k < 5; k++) frame();
  frame('live');
  ok(act(state, 'demolish', 'press-1'));
  checkRefresh();
  ok(act(state, 'build', 'press', [-17.5, -11.5]));
  checkRefresh();
  checkRefresh(town.residents.moss.root);
  renderer.bufferSize.x = 1100;
  checkRefresh();
  c.top = 8;
  c.bottom = -8;
  c.updateProjectionMatrix();
  checkRefresh();
  meadow.sway();
  c.position.x += 10;
  c.updateMatrixWorld();
  checkRefresh();
});

test('moving hinges match sphere tests and skipped windows lie entirely outside the band', () => {
  const palette = villageLight(), town = buildTown(palette), state = villageWith();
  const renderer = rendererFor(mockGL(msaa, () => ({})));
  renderer.setSize(1439, 903);
  renderer.sceneBands = 7;
  const camera = cameraAt(-17.5, -11.5, 2), draw = mapView(renderer, camera, { town });
  const render = renderer.render;
  let live = 0, skipped = 0;
  // Compare the split assembly against every live vertex, independently
  // of the cached rectangle used to select the lamps, windows and water.
  function outside({ geometry: g, userData, matrixWorld }, planes) {
    const point = new T.Vector3(), positions = g.attributes.position.array;
    return planes.some(plane => {
      for (let j = userData.liveStart; j < g.index.count; j++) {
        const i = g.index.array[j] * 3;
        point.set(positions[i], positions[i + 1], positions[i + 2]).applyMatrix4(matrixWorld);
        if (plane.distanceToPoint(point) >= 0) return false;
      }
      return true;
    });
  }
  renderer.render = (scene, c, casters, clip, base, list) => {
    if (list && base === false) {
      const expected = [];
      scene.drawn.forEach((o, k) => {
        if (o.userData.fixed && !o.userData.liveStart) return;
        if (o.userData.liveStart && o.geometry.liveBounds && !list.includes(k) && clip.intersectsObject(o)) {
          ok(outside(o, clip.planes));
          skipped++;
          return;
        }
        if (!o.frustumCulled || clip.intersectsObject(o)) expected.push(k);
      });
      deepEqual(list, expected);
      live++;
    }
    render(scene, c, casters, clip, base, list);
  };
  for (let i = 0; i < 48; i++) {
    const t = i * 0.17;
    palette.time.value = t;
    advance(state, Math.round(t * 1000));
    if (i === 19) renderer.setSize(1351, 741);
    if (i === 31) {
      camera.position.x += 0.6;
      camera.updateMatrixWorld();
    }
    town.update(t, state, null, true);
    draw();
  }
  ok(live > 48);
  ok(skipped > 0);
});

test('overlapping bands retain their own depth layer through bake, replay and MSAA changes', () => {
  const renderer = rendererFor(mockGL(msaa, () => ({})));
  const camera = cameraAt(-14, -15),
    scene = new T.Scene();
  scene.userData.staticLight = staticMaps();
  const town = { scene, prepare: () => true };
  const marks = [];
  watchPass(renderer, (scene, camera, uniforms, rt) => {
    const layer = uniforms?.layer?.value;
    if (layer >= 0) {
      equal(rt.origin, layer * (rt.band - 2));
      marks.push((rt.resolveDepthBuffer ? 'b' : 'r') + layer);
    }
  });
  for (const sheets of bandCounts) {
    renderer.sceneBands = sheets;
    const draw = mapView(renderer, camera, { town });
    for (const w of [1440, 1439, 1025, 390, 63, 7, 1]) {
      renderer.setSize(w, 793);
      const length = Math.ceil(w / bandStride(w, sheets));
      const layers = pass => Array.from({ length }, (_, i) => pass + i);
      const bake = layers('b'), replay = layers('r');
      for (const samples of [4, 2, 4]) {
        renderer.sceneSamples = samples;
        for (const expected of [[], [...bake, ...replay], replay]) {
          marks.length = 0;
          draw();
          deepEqual(marks, expected);
        }
        equal(renderer.getRenderTarget(), null);
      }
    }
  }
});
