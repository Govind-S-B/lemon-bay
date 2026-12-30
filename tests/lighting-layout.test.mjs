import {
  test, equal, deepEqual, ok, T, ortho, mockGL, rendererFor, mockRenderer, trackedHandles, bandView,
  triangleGeometry, unculled, uniform,
} from './graphics.mjs';
import { Scatter, instanceSheet, visibleInstances } from '../src/rendering/meshes.js';
import { palette } from '../src/scenery/materials.js';

const lighting = () => palette({ x: -0.25, z: 0.75, strength: 1 });

test('light projections share bindings and release them before the main pass', () => {
  const live = new Set(),
    draws = [];
  let bound,
    shear,
    allocations = 0;
  const renderer = mockRenderer(4096, {
    attrs: ['position'],
    uniforms: [uniform('sun', 'FLOAT_VEC2')],
    uniform2f: (_, x, z) => {
      shear = [x, z];
    },
    ...trackedHandles({ VertexArray: live }),
    bindVertexArray(v) {
      bound = v;
    },
    bufferData() {
      allocations++;
    },
    drawElementsInstanced() {
      ok(live.has(bound));
      draws.push([bound, shear]);
    },
  });
  const pal = lighting();
  const scene = new T.Scene();
  const geo = new T.PlaneGeometry(1, 1);
  scene.add(new T.Mesh(geo, pal.solid));
  for (let pass = 0; pass < 2; pass++) {
    pal.bake(renderer, scene);
    const [a, b] = draws.splice(0);
    equal(a[0], b[0]);
    deepEqual(a[1], [0, 0]);
    deepEqual(b[1], [-0.25, 0.75]);
    equal(live.size, 0);
    equal(allocations, 2);
  }
  renderer.render(scene, new T.Camera(), scene.children);
  equal(live.size, 1);
  equal(allocations, 2);
  geo.dispose();
  equal(live.size, 0);
});

test('light maps and fixed scenery need no ID buffer, moving views keep their own ordered prefixes', () => {
  let vao, buffer, sheet, streamed;
  const draws = [];
  let allocations = 0;
  const renderer = mockRenderer(4096, {
    attrs: ['position', 'slot', 'sheetStart'],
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
      equal(streamed, !!vao.list);
      draws.push([sheet, streamed ? Array.from(vao.list.ids.subarray(0, n)) : n]);
    },
  });
  const scene = new T.Scene();
  const pal = lighting();
  const g = triangleGeometry(0.2);
  const builder = new Scatter(scene, pal.solid, 'field');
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
    [-1, 2],
    [-5, 3],
    [-11, 3],
  ];
  deepEqual(draws.splice(0), [...bake, ...bake]);
  equal(allocations, 2);
  renderer.seal(scene);
  const camera = ortho(1.2, 2, 50);
  for (const [x, a, b] of [
    [0, 0, 2],
    [6, 2, 0],
    [-5, 1, 1],
    [6, 2, 0],
  ]) {
    cull(bandView(camera, x));
    renderer.render(scene, camera, meshes);
    deepEqual(draws.splice(0), [
      [-1, 2],
      [-5, [a]],
      [-11, [b]],
    ]);
    equal(allocations, 4);
  }
});

test('the GPU keeps a growing prefix for each visible instance list', () => {
  let bound, length;
  const writes = [];
  const renderer = rendererFor(mockGL({
    bindBuffer(_, b) {
      bound = b;
    },
    bufferData(_, data, usage, start, n) {
      length = n;
      writes.push([bound, n]);
    },
    bufferSubData(_, offset, data, start, n) {
      equal(bound, writes[0][0]);
      equal(n <= length, true);
    },
  }));
  const ids = new T.BufferAttribute(new Uint16Array(12000), 1).setUsage(T.DynamicDrawUsage);
  ids.stream = renderer.stream;
  for (const n of [20, 21, 4096, 4040, 12000]) {
    ids.needsUpdate = true;
    ids.stream(ids, n);
    equal(length >= n && length <= ids.count, true);
  }
  equal(writes.length, 3);
  equal(writes[0][0], writes[2][0]);
  equal(writes[0][1] < 4096, true);
});

test('only startup lighting paces a large opaque submission, even with cumulative frame statistics', () => {
  const calls = [];
  let waits = 0;
  const renderer = mockRenderer(4096, {
    size: { width: 1440, height: 903 },
    drawElementsInstanced: (mode, count, type, start, instances) => {
      equal(mode, 'TRIANGLES');
      calls.push((count * instances) / 3);
    },
    flush() { calls.push('submit'); },
    finish() { waits++; },
  });
  renderer.info.autoReset = false;
  renderer.info.render.triangles = 500001;
  const pal = lighting();
  const scene = new T.Scene();
  const camera = ortho(84, 84, 50, 1);
  camera.position.z = 30;
  const counts = [250000, 1, 100000, 150001, 2];
  const draws = counts.map((n) => 2 * n);
  for (const count of counts) {
    const m = unculled(scene, pal.solid);
    m.count = count;
    m.userData.instances = {};
  }
  function draw(list) {
    renderer.render(scene, camera, list);
    deepEqual(calls.splice(0), draws);
  }
  draw();
  scene.overrideMaterial = pal.solid;
  draw();
  scene.overrideMaterial = null;
  const pass = [500000, 2, 'submit', 200000, 300002, 'submit', 4];
  for (let i = 0; i < 2; i++) {
    pal.bake(renderer, scene);
    deepEqual(calls.splice(0), [...pass, ...pass]);
    equal(scene.overrideMaterial, null);
    equal(renderer.getRenderTarget(), null);
    draw();
    draw(scene.children);
  }
  renderer.orderTerrain(scene);
  draw();
  equal(renderer.info.render.triangles, 500001 + 11 * draws.reduce((s, v) => s + v, 0));
  equal(waits, 0);
});
