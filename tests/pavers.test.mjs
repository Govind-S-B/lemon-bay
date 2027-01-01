import { villageWith, newCompany, ids, shops, funded, build } from './villages.mjs';
import {
  test, equal, deepEqual, ok, fail, T, shader, mockGL, rendererFor, ortho, aimCamera, cameraAt, resizeView,
  viewProjection, depthTarget, msaa,
} from './graphics.mjs';
import { lanes } from '../src/rendering/lanes.js';
import { streets } from '../src/characters/routes.js';
import { plot } from '../src/buildings/details.js';
import { batch } from '../src/rendering/geometry.js';

function checkPoints(bounds, index, read, failure) {
  const center = new T.Vector3(), point = new T.Vector3();
  for (let j = 0; j < bounds.length; j += 5) {
    center.fromArray(bounds, j);
    while (index < bounds[j + 4]) {
      read(point, index++);
      if (point.distanceToSquared(center) > bounds[j + 3] ** 2) fail(failure);
    }
  }
  return index;
}

test('a large village restarts 16-bit indices only between whole paving stones', () => {
  const state = funded({ coins: 10n ** 12n });
  state.sites.vault.plot = [0, 0];
  for (let i = 0; i < 56; i++) build(state, shops[i % shops.length]);
  const draw = lanes(new T.Group(), { material: shader({ grain: null }) });
  const { children } = draw(streets(state));
  ok(children.length > 1);
  let vertices = 0;
  for (const { geometry: g } of children) {
    const { position, fiber } = g.attributes, { pieces } = g.userData;
    ok(position.count <= 65535);
    ok(g.index.array instanceof Uint16Array);
    equal(pieces.at(-1), g.index.count);
    equal(fiber.array.constructor, children[0].geometry.attributes.fiber.array.constructor);
    vertices += position.count;
    const n = checkPoints(pieces, 0, (point, i) => {
      const index = g.index.array[i];
      ok(index < position.count);
      point.fromArray(position.array, 3 * index);
    }, 'a stone crossed a batch boundary or referred to an earlier vertex');
    equal(n, g.index.count);
  }
  ok(vertices > 65535);
});

function fixture(stats) {
  const draws = [];
  const gl = mockGL({
    ...msaa,
    attrs: ['position'],
    drawElementsInstanced(mode, n, type, offset, count) {
      equal(count, 1);
      equal(mode, gl.TRIANGLES);
      const first = offset / (type === gl.UNSIGNED_INT ? 4 : 2);
      ok(first >= (draws.at(-1)?.[1] || 0));
      draws.push([first, first + n]);
    },
  });
  const renderer = rendererFor(gl, { width: 1440, height: 903 });
  function* bands(root, sizes, views) {
    for (const [w, h, sheets] of sizes) {
      const target = depthTarget(w, h, 4, sheets);
      renderer.setRenderTarget(target);
      for (const camera of views(w, h)) {
        const vp = viewProjection(camera);
        for (let origin = 0; origin < w; origin += target.band - 2) {
          draws.length = 0;
          renderer.nextBand(origin);
          renderer.render(root, camera);
          stats.submits++;
          yield { top: camera.top, cuts: renderer.clipBand(new T.Frustum().setFromProjectionMatrix(vp)) };
        }
      }
      renderer.setRenderTarget(null);
      target.dispose();
    }
  }
  function checkOmitted(cuts, bounds, pad, matrix) {
    const sphere = new T.Sphere();
    for (let j = 0; j < bounds.length; j += 5) {
      const end = bounds[j + 4];
      if (!draws.some(([a, b]) => a < end && end <= b)) {
        sphere.center.fromArray(bounds, j);
        sphere.radius = bounds[j + 3] - pad;
        if (matrix) sphere.applyMatrix4(matrix);
        ok(!cuts.intersectsSphere(sphere));
        stats.omitted++;
      }
      stats.checked++;
    }
  }
  return { renderer, draws, bands, checkOmitted };
}

test('paving retains every visible stone in the original index order at every band', () => {
  const stats = { submits: 0, checked: 0, omitted: 0 };
  const { renderer, draws, bands, checkOmitted } = fixture(stats);
  let layouts = 0,
    vertices = 0,
    maxBytes = 0;
  const parent = new T.Group();
  const draw = lanes(parent, { material: shader({ grain: null }) });
  const camera = ortho(32, 24);
  const sizes = [
    [1440, 903, 3],
    [1439, 905, 5],
    [589, 1278, 3],
    [780, 1700, 4],
  ];
  for (const state of [
    newCompany(0),
    villageWith(),
    villageWith([
      ['press', -19.5, -19.5],
      ['pizza', -19, 19],
      ['market', 19, 19],
      ['news', 19.5, -19.5],
    ], { vault: [0, 0] }),
    villageWith([['press', 4.5, 0.5]], { vault: [0, 0] }),
  ]) {
    const stones = draw(streets(state));
    const mesh = stones.children[0],
      g = mesh.geometry;
    const runs = g.userData.pieces,
      index = g.index.array,
      pos = g.attributes.position.array;
    equal(runs.at(-1), index.length);
    maxBytes = Math.max(maxBytes, runs.byteLength);
    layouts++;
    function checkFullDraw() {
      draws.length = 0;
      renderer.render(stones, camera, [mesh]);
      deepEqual(draws, [[0, index.length]]);
    }
    renderer.seal(stones);
    checkFullDraw();
    equal(g.attributes.position.array, null);
    const frame = g.attributes.position.pointFrame;
    const packed = (i, j) =>
      frame ? frame[j] + Math.floor((pos[i + j] - frame[j]) / frame[3] + 0.5) * frame[3] : pos[i + j];
    // Validate bounds against the exact vertex payload after optional point packing.
    vertices += checkPoints(runs, 0, (point, i) => {
      const j = 3 * index[i];
      point.set(packed(j, 0), packed(j, 1), packed(j, 2));
    }, 'indexed point outside its stone bounds');
    function* views(w, h) {
      const spans = [1.28, 2.7, 3.5, 8.9, 9, 10.4, 17, 31.35];
      for (const [i, span] of spans.entries()) {
        const j = 5 * Math.floor((i * runs.length) / (5 * spans.length));
        resizeView(camera, span, w, h);
        yield aimCamera(camera, runs[j], runs[j + 2]);
      }
    }
    const isEnd = (end) => runs.some((v, j) => j % 5 === 4 && v === end);
    for (const { cuts } of bands(stones, sizes, views)) {
      let sent = 0;
      for (const [first, last] of draws) {
        ok(first === 0 || isEnd(first));
        ok(isEnd(last));
        sent += last - first;
      }
      equal(sent, renderer.info.render.triangles * 3);
      equal(draws.length, renderer.info.render.calls);
      checkOmitted(cuts, runs, 0.0005);
    }
    checkFullDraw();
  }
  ok(stats.omitted > stats.checked / 3);
  if (process.env.REPORT) console.log({ layouts, vertices, ...stats, maxBytes });
});

test('flower and grass bounds retain packed points, original LOD and every intersecting patch', () => {
  const stats = { submits: 0, checked: 0, omitted: 0 };
  let points = 0, bytes = 0;
  const material = shader();
  for (let k = 0; k < ids.length; k++) {
    const { draws, bands, checkOmitted } = fixture(stats);
    const group = new T.Group();
    plot(group, 317 + 424 * k, {});
    batch(group, material);
    const plotMesh = group.children.find((c) => c.userData.verge === undefined && c.userData.joint);
    const mesh = plotMesh.children[0],
      g = mesh.geometry;
    const bounds = g.userData.pieces,
      [l, d, n, m] = g.userData.vergeRange;
    group.position.set(12 * k - 24, 0.08, -11);
    group.scale.setScalar(k % 2 ? 0.75 : 1);
    group.updateMatrixWorld(true);
    const end = checkPoints(bounds, l, (point, i) => {
      point.fromBufferAttribute(g.attributes.position, g.index.array[i]).applyMatrix4(mesh.matrix);
    }, 'packed point outside its plot patch');
    equal(end, l + n);
    points += end - l;
    bytes += bounds.byteLength;
    function* views(w, h) {
      for (const top of [1.28, 3.5, 8.99, 9, 31.35])
        yield cameraAt(group.position.x + 0.35, group.position.z - 0.85, top, (top * w) / h);
    }
    const sizes = [[1439, 905, 3], [780, 1700, 5]];
    for (const { top, cuts } of bands(plotMesh, sizes, views)) {
      if (top >= 9) {
        if (cuts.intersectsObject(mesh)) deepEqual(draws, [[d, d + m]]);
        continue;
      }
      for (const [a, b] of draws) ok(a >= l && b <= l + n && a < b);
      checkOmitted(cuts, bounds, 0.0004, plotMesh.matrixWorld);
    }
  }
  ok(stats.omitted > 5000);
  if (process.env.REPORT) console.log({ ...stats, points, bytes });
});
