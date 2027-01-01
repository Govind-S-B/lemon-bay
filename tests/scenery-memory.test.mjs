import {
  test, equal, deepEqual, notEqual, notDeepEqual, ok, fail, T, ortho, bandView, viewFrustum, triangleGeometry,
  mockRenderer, uniform, shader, villageLight, viewRay, passRenderer,
} from './graphics.mjs';
import { villageWith, newCompany, act, starterLot, buildTown } from './town.mjs';
import { weldPicks } from '../src/rendering/pack.js';
import { lanes } from '../src/rendering/lanes.js';
import { roofHeight, roofOpacity } from '../src/rendering/sight.js';
import { Scatter, instanceSheet, visibleInstances, Shape } from '../src/rendering/meshes.js';
import { paintGrass, paintAwns, sparse, span } from '../src/scenery/meadow/brushes.js';
import { ribbonTexture, unfold } from '../src/scenery/meadow/tussocks.js';

test('the grass sheets retain exact RGBA in one bit per texel plus occupied words until first upload', () => {
  const pixels = new Uint32Array(span * span);
  for (const i of [0, 30, 31, 32, 63, 65, pixels.length - 1]) pixels[i] = 0x80000001 + i;
  pixels.fill(0xff123456, 128, 160);
  const original = new Uint8Array(pixels.buffer);
  const packed = sparse(original.slice());
  equal(packed.length, pixels.length / 32 + 39);
  deepEqual(unfold(packed), original);
  for (const paint of [paintGrass, paintAwns]) {
    const data = paint();
    ok(data.byteLength < .8 * original.length);
    const { image } = ribbonTexture(data);
    equal(typeof image.data, 'function');
    const rgba = image.data();
    equal(rgba.length, original.length);
    deepEqual(sparse(rgba), data);
  }
});

const scatter = (name, parent = new T.Group()) => new Scatter(parent, shader(), name);
const low = word => (word << 16) >> 16;

function sheet(scene, upload) {
  const data = instanceSheet(scene, (a, n) => upload?.(a, [...a.array.subarray(0, n)])).image.data;
  return { data, floats: new Float32Array(data.buffer) };
}

test('the wind keeps the clock awake beyond the last visible blade', () => {
  const scene = new T.Group(), grass = scatter('edge', scene), g = triangleGeometry(0.25);
  g.userData.fieldBound = { x: 0, y: 0.25, w: 0.26, h: 0, u: 0, v: 0.26, pad: 0 };
  grass.plant(g, 41.75, 0, 0, 1, 1, 0, [1, 1, 1], 0);
  const [m] = grass.build(0.81);
  let edge;
  const cull = visibleInstances([m], (center, r) => (edge = center.x - r));
  instanceSheet(scene, () => {});
  const camera = ortho(1, 2, 100);
  cull(bandView(camera, 40));
  ok(edge < 41 && edge > 40);
  equal(m.count, 0);
  cull(bandView(camera, 41));
  equal(m.count, 1);
});

test('shared upload staging keeps both instance formats and independent visible prefixes', () => {
  const scene = new T.Group();
  const g = triangleGeometry(0.2);
  const grass = scatter('grass', scene);
  const tree = scatter('tree', scene);
  for (const x of [0, 6, -5]) grass.plant(g, x, -0.25, 0, 0.25, 0.35, -2.6, [0.3, 0.4, 0.5], 'packed');
  for (const x of [6, -5, 0, -14]) tree.put(g, x, 0.5, 0, 2.3, 1, 1.6, 2.3, [1.1, 0.25, 0.5], 'wide');
  const meshes = [...grass.build(), ...tree.build()];
  const originals = meshes.map((m) => ({ ...m.userData.instances }));
  const cull = visibleInstances(meshes);
  const child = new T.Mesh(g, meshes[0].material);
  child.userData.instances = meshes[0].userData.instances;
  meshes[0].add(child);
  const sent = new Map();
  const { data, floats } = sheet(scene, (a, ids) => sent.set(a, ids));
  const [compact, wide] = meshes.map((m) => m.userData.instances.slot);
  equal(child.userData.instances.slot, compact);
  equal(compact.array.buffer, wide.array.buffer);
  ok(wide.array instanceof Float32Array);
  equal(wide.array.buffer.byteLength, 16);
  equal(compact.sheetStart, 1);
  equal(wide.sheetStart, -4);
  const row = (attr, i, stride, n = stride) => attr.array.subarray(i * stride, i * stride + n);
  for (let i = 0; i < compact.count; i++) {
    const k = 4 * (compact.sheetStart - 1 + i);
    const [xz, yh, angle, rgb] = data.subarray(k, k + 4);
    const { rootPos, turn, hue } = originals[0];
    deepEqual([low(xz), low(yh), xz >> 16, yh >> 16], [...row(rootPos, i, 4)]);
    deepEqual([low(angle), angle >> 16], [...row(turn, i, 2)]);
    deepEqual([0, 8, 16].map(b => (rgb >> b) & 255), [...row(hue, i, 4, 3)]);
  }
  for (let i = 0; i < wide.count; i++) {
    let k = 4 * (-wide.sheetStart - 1) + 10 * i;
    const { rootPos, turn, hue } = originals[1];
    for (const [attr, n] of [[rootPos, 4], [turn, 3], [hue, 3]]) {
      deepEqual(floats.subarray(k, k + n), row(attr, i, n));
      k += n;
    }
  }
  const camera = ortho(1.2, 2, 50);
  const versions = () => [compact.version, wide.version];
  for (const [x, a, b] of [
    [0, 0, 2],
    [6, 1, 0],
    [-5, 2, 1],
    [30, null, null],
    [6, 1, 0],
  ]) {
    const f = bandView(camera, x);
    cull(f);
    for (const [mesh, slot, id] of [
      [meshes[0], compact, a],
      [meshes[1], wide, b],
    ]) {
      equal(mesh.visible, id !== null);
      if (id !== null) deepEqual(sent.get(slot), [id]);
    }
    const before = versions();
    cull(f);
    deepEqual(versions(), before);
    // A neighbouring viewport band can miss both meshes completely.
    // Returning to this band should reuse its already uploaded lists.
    cull(bandView(camera, 100));
    ok(meshes.every((m) => !m.visible));
    cull(f);
    deepEqual(versions(), before);
  }
});

test('grass patches retain each origin, draw order and culling after growth', () => {
  const scene = new T.Group();
  const g = triangleGeometry(0.25);
  const field = scatter('grass', scene);
  const origins = [-38.125, 42.75];
  // Alternate two distant patches. Both outgrow their initial buffers.
  for (let i = 0; i < 70; i++) {
    for (const origin of origins) {
      field.plant(g, origin + i / 1024, 0, 0, 1, 1, 0, [1, 0, 0], origin);
    }
  }
  const meshes = field.build();
  deepEqual(meshes.map(m => m.position.x), origins);
  const cull = visibleInstances(meshes);
  let ids;
  const { data } = sheet(scene, (_, list) => { ids = list; });
  const camera = ortho(1, 2, 100);
  for (const [group, x] of origins.entries()) {
    cull(bandView(camera, x));
    const mesh = meshes[group];
    equal(mesh.count, 70);
    equal(meshes[1 - group].count, 0);
    const first = mesh.userData.instances.slot.sheetStart - 1;
    equal(ids.length, 70);
    for (const [i, id] of ids.entries()) {
      equal(id, i);
      const k = 4 * (first + id);
      equal(mesh.position.x + low(data[k]) / 2048, x + i / 1024);
    }
  }
});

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
  const pan = shape(64).add(parent, shader(), 'detail');
  const { position, color, normal, uv } = pan.geometry.attributes;
  equal(uv, undefined);
  equal(pan.material.defines.PACKED, 1);
  ok(position.array instanceof Int16Array);
  ok(color.array instanceof Uint8Array);
  ok(normal.array instanceof Int8Array);
  ok(normal.normalized);
  equal(normal.getZ(1), 1);
  ok(Math.abs(color.getX(0) / 204 - 1.2) < 1 / 408);
  ok(Math.abs(position.getX(1) * pan.scale.x + pan.position.x - 65) < 0.0001);
  const raw = shape(64).add(parent, shader(), 'unpacked', false, false);
  equal(raw.geometry.attributes.position.getX(1), 65);
  equal(raw.material.defines.PACKED, undefined);
});
test('compact equal-scale tiles use 16 bytes, wider tiles preserve floating-point roots', () => {
  const compact = scatter('patch');
  const broad = scatter('tile');
  const g = shape().geometry();
  for (const x of [-80, -74]) compact.plant(g, x, 3, 4, 0.2, 0.25, 0.5, [0.3, 0.6, 0.9], 0);
  for (const x of [-80, 80]) broad.put(g, x, 3, 4, 0.2, 0.25, 0.2, 0.5, [0.3, 0.6, 0.9], 1);
  const [small] = compact.build();
  const [wide] = broad.build();
  const attrs = small.userData.instances;
  equal(
    Object.values(attrs).reduce((n, a) => n + a.array.byteLength, 0),
    2 * 16,
  );
  equal(small.position.x + attrs.rootPos.getX(1) / 2048, -74);
  equal(attrs.turn.itemSize, 2);
  ok(attrs.hue.normalized);
  equal(wide.userData.instances.rootPos.getX(1) / 2048, 80);
  equal(wide.userData.instances.turn.itemSize, 3);
  equal(wide.geometry, small.geometry);
});
test('ordered prefixes remain valid when pan and zoom hide, reorder, and reveal instances', () => {
  const s = scatter('tile');
  const g = shape().geometry();
  for (const x of [0, 18, 9, -9, 27]) s.put(g, x, 0, 0, 1, 1, 1, 0, [x, 1, 1]);
  const [m] = s.build();
  const cull = visibleInstances([m]);
  const camera = ortho(1, 2, 100);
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
    cull(viewFrustum(camera, frustum, view));
    const read = (attr, scale = 1) => Array.from({ length: m.count }, (_, i) => attr.getX(i) / scale);
    deepEqual(read(rootPos, 2048), expected);
    deepEqual(read(hue), expected);
    equal(m.visible, expected.length > 0);
    if (m.visible && rootPos.version !== lastVersion) {
      upload = read(rootPos, 2048);
      lastVersion = rootPos.version;
    }
    deepEqual(upload.slice(0, m.count), expected);
    const version = rootPos.version;
    cull(frustum);
    equal(rootPos.version, version);
  }
  pan(0, 40, [0, 18, 9, -9, 27]);
  pan(14, 6, [18, 9]);
  pan(-9, 1, [-9]);
  pan(90, 5, []);
  pan(18, 11, [18, 9, 27]);
  pan(0, 40, [0, 18, 9, -9, 27]);
});

test('road uploads release their source and repaint equal-size masks after moves', () => {
  let allocated = 0,
    deleted = 0,
    uploads = 0,
    pixels;
  const { render } = mockRenderer(4096, {
    attrs: ['position'],
    uniforms: [uniform('routes')],
    texStorage2D(target, levels, fmt) {
      equal(fmt, 'R8');
      allocated++;
    },
    texSubImage2D(target, level, x, y, w, h, fmt, type, data) {
      equal(data.length, w * h);
      equal(fmt, 'RED');
      pixels = data.slice();
      uploads++;
    },
    deleteTexture() {
      deleted++;
    },
  });
  const scene = new T.Scene(),
    camera = new T.Camera();
  const draw = lanes(scene, { material: shader({ grain: null }) });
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
    for (let i = 0; i < 3; i++) render(scene, camera, [path]);
    equal(uploads, before + 1);
    equal(tex.image.data, null);
    deepEqual(pixels, expected);
    equal(allocated - deleted, 1);
    return tex;
  }
  const mask = edit(3, 1);
  const first = pixels;
  equal(edit(3, -1), mask);
  notDeepEqual(pixels, first);
  equal(edit(3, 1), mask);
  deepEqual(pixels, first);
  notEqual(edit(9, 1, true), mask);
  edit(9, -1);
  edit(3, 1);
  deepEqual(pixels, first);
  equal(allocated, 3);
  equal(deleted, 2);
});

// Use the real layout, upload and release paths. Only GL calls are stubbed.
function renderer() {
  return mockRenderer(4, {
    attrs: ['position', 'normal', 'fiber'],
    bufferData(k, a) {
      ok(a?.byteLength > 0);
    },
    readPixels() {
      fail('synchronous readback');
    },
  });
}

test('packed ray boxes keep grazing hits beyond point 32767 and skip disjoint triangles', () => {
  const n = 33120;
  const points = new Float32Array(3 * (n + 3));
  for (let i = 0; i < n; i++) points[3 * i] = 2 + i / 65536;
  points.set([-0.5003, -0.5, 0, 0.5, -0.5, 0, 0, 0.5, 0], 3 * n);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(points, 3));
  g.setIndex(new T.BufferAttribute(Uint16Array.from({ length: n + 3 }, (_, i) => i), 1));
  g.computeBoundingSphere();
  const mesh = new T.Mesh(g, shader());
  const ray = new T.Raycaster(new T.Vector3(points[3 * n], -0.5, 4), new T.Vector3(0, 0, -1));
  const before = ray.intersectObject(mesh);
  equal(before[0].faceIndex, n / 3);
  weldPicks(g);
  let reads = 0;
  const get = mesh.getVertexPosition;
  mesh.getVertexPosition = (...args) => { reads++; return get.apply(mesh, args); };
  deepEqual(ray.intersectObject(mesh), before);
  equal(reads, 3);
  ray.ray.origin.x = 0.75;
  equal(ray.intersectObject(mesh).length, 0);
  equal(reads, 3);
});

test('manual and staffed copies share packed geometry through drags, fades and landings', () => {
  const state = villageWith([['press', -3.5, -3.5], ['press', 10.5, 10.5]], { staffed: false });
  ok(act(state, 'hire', 'press-2'));
  const town = buildTown({});
  town.update(0, state);
  const a = town.models['press-1'], b = town.models['press-2'];
  const r = renderer();
  r.seal(town.scene);
  r.render(town.scene, new T.Camera(), a.parts);
  equal(a.parts[0].geometry, b.parts[0].geometry);
  ok(b.parts[0].geometry.raycast);
  const move = { id: 'press-2', kind: 'press', plot: [-16.5, 12.5] };
  for (const [at, preview] of [[1, move], [1.5, { ...move, blocked: true }], [2.1, null]]) {
    if (!preview) town.land(move.id, 2);
    town.update(at, state, preview);
    town.scene.updateMatrixWorld(true);
    town.drawFollowing(passRenderer(), { top: 2 }, b.root);
    ok(b.root.userData.seeThrough);
    for (const id of ['press-1', 'press-2']) {
      const { x, y, z } = town.models[id].root.position;
      equal(town.hit(viewRay(new T.Vector3(x, y + 1, z))), id);
    }
  }
});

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
    const { attributes: { position }, index } = o.geometry;
    for (let i = 0; i < 3; i++) {
      const at = index.array[Math.floor(i * index.count / 3)];
      const p = new T.Vector3().fromBufferAttribute(position, at).applyMatrix4(o.matrixWorld);
      probes.push(i === 2 ? viewRay(p, 100, 99.75, 100.25) : viewRay(p));
    }
  });
  for (const { root } of Object.values(town.residents))
    if (root.visible) probes.push(viewRay(root.position.clone().add(new T.Vector3(0, 0.55, 0))));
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
      r.intersectObjects(meshes, false).map(({ object, distance, faceIndex, point, face }) => [
        meshes.indexOf(object), distance, faceIndex, ...point.toArray(), ...face.normal.toArray(),
      ]),
    ]);
    return { profiles, hits };
  }
  const original = results(),
    initial = bytes();
  const r = renderer(),
    camera = new T.Camera();
  // As in the ambient-light study, another mesh may upload a workshop first.
  const study = shader();
  const proxy = meshes.map((o) => new T.Mesh(o.geometry, study));
  r.render(town.scene, camera, proxy);
  r.render(town.scene, camera, meshes);
  r.seal(town.scene);
  const compact = bytes();
  ok(compact < initial / 2);
  deepEqual(results(), original);
  town.scene.overrideMaterial = shader();
  r.render(town.scene, camera, meshes);
  equal(bytes(), compact);
  deepEqual(results(), original);
  for (const o of meshes) {
    equal(o.geometry.drawRange.start, 0);
    equal(o.geometry.drawRange.count, Infinity);
  }
});

test('late road uploads release their CPU copies and a reset revives the sign exactly once', () => {
  const time = { value: 0 };
  const town = buildTown(villageLight(time));
  const r = renderer();
  r.seal(town.scene);
  const s = newCompany(0);
  const plot = starterLot(s);
  const sign = viewRay(new T.Vector3(plot[0], 1, plot[1]));
  function place(expected) {
    town.update(++time.value, s, null, true);
    equal(town.prepare(r, { intersectsSphere: () => false }), false);
    ok(town.prepare(r, { intersectsSphere: () => true }));
    const stones = town.scene.getObjectByName('Village lanes').children.at(-1);
    const mesh = stones.children.find((o) => o.geometry);
    ok(mesh);
    equal(mesh.geometry.index.array, null);
    equal(mesh.geometry.attributes.position.array, null);
    equal(town.hit(sign), expected);
  }
  const first = act(s, 'build', 'press', plot);
  place(first);
  ok(act(s, 'place', first, [8.5, 8.5]));
  place(undefined);
  ok(act(s, 'demolish', first));
  place('lot');
  const original = town.lot.children.slice();
  ok(original.length);
  for (let i = 0; i < 3; i++) {
    const id = act(s, 'build', 'press', plot);
    ok(id);
    place(id);
    ok(act(s, 'demolish', id));
    place('lot');
    deepEqual(town.lot.children, original);
  }
});

test('attached pieces read the right crown transform and keep independent paint and visible slots', () => {
  const scene = new T.Group();
  const g = triangleGeometry(0.2);
  const trees = scatter('crowns', scene), wood = scatter('wood', scene), buds = scatter('buds', scene);
  for (const x of [0, 6, -5, 3]) {
    const tree = trees.put(g, x, 0.5, 0, 1.2, 1, 0.9, 1);
    wood.follow(g, tree, [0, 0, 0]);
    if (x === 6 || x === -5) buds.follow(g, tree, [x, 0.25, 1]);
  }
  const meshes = [...trees.build(), ...wood.build(), ...buds.build()];
  const cull = visibleInstances(meshes);
  const { data, floats } = sheet(scene);
  const [tree, bark, leaf] = meshes.map((m) => m.userData.instances.slot);
  notEqual(bark, tree);
  equal(tree.sheetStart, -1);
  equal(bark.sheetStart, tree.sheetStart);
  equal(bark.recordStride, -1);
  for (const [i, x] of [6, -5].entries()) {
    const k = 4 * (-leaf.sheetStart - 1 + i);
    equal(data[k], 10 * (i + 1));
    equal(floats[data[k]], x * 2048);
    deepEqual([...floats.subarray(k + 1, k + 4)], [x, 0.25, 1]);
  }
  cull(bandView(ortho(1.2, 2, 50), -5));
  equal(meshes[2].count, 1);
  equal(leaf.array[0], 1);
});
