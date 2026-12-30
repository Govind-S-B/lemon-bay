import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
const three = new URL('../vendor/three.module.js', import.meta.url).href;
const hooks = registerHooks({
  resolve(name, context, next) {
    return name === 'three' ? { url: three, shortCircuit: true } : next(name, context);
  },
});
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { lanes } = await import('../game/lanes.js');
const { streets } = await import('../game/routes.js');
const { newCompany, catalog, ids } = await import('../atelier/simulation.js');
const { plot } = await import('../game/objects/details.js');
const { batch } = await import('../game/objects/kit.js');
hooks.deregister();

function fixture() {
  const draws = [];
  const noop = () => {};
  const gl = new Proxy(
    {
      getParameter: (k) => (k === gl.MAX_SAMPLES ? 4 : 8192),
      getInternalformatParameter: () => [4, 2],
      getProgramParameter: (p, k) => (k === gl.LINK_STATUS || k === gl.ACTIVE_ATTRIBUTES ? 1 : 0),
      getActiveAttrib: () => ({ name: 'position' }),
      getAttribLocation: () => 0,
      drawElementsInstanced(mode, n, type, offset, count) {
        assert.equal(count, 1);
        assert.equal(mode, gl.TRIANGLES);
        const first = offset / (type === gl.UNSIGNED_INT ? 4 : 2);
        assert(first >= (draws.at(-1)?.[1] || 0));
        draws.push([first, first + n]);
      },
    },
    { get: (o, k) => o[k] ?? (k.toUpperCase() === k ? k : k.startsWith('create') ? () => ({}) : noop) },
  );
  const renderer = new WebGLRenderer({
    canvas: { width: 1440, height: 903, addEventListener: noop, getContext: () => gl },
  });
  return { renderer, draws };
}

test('paving retains every visible stone in the original index order at every band', () => {
  const { renderer, draws } = fixture();
  let submits = 0,
    omitted = 0,
    checked = 0,
    layouts = 0,
    vertices = 0,
    maxBytes = 0;
  const parent = new T.Group();
  const draw = lanes(parent, { material: new T.ShaderMaterial({ uniforms: { grain: { value: null } } }) });
  const pitch = (48.6 * Math.PI) / 180,
    r = 130 * Math.cos(pitch) * Math.SQRT1_2;
  const camera = new T.OrthographicCamera(-32, 32, 24, -24, 0.1, 260);
  const vp = new T.Matrix4(),
    cuts = new T.Frustum();
  const state = newCompany(0);
  for (const layout of ['starter', 'full', 'wide', 'small']) {
    if (layout === 'full') state.sites.works.plot = [...catalog.works.plot];
    if (layout === 'wide') {
      for (const [k, id] of ids.entries())
        state.sites[id].plot = [
          [-19.5, -19.5],
          [-19, 19],
          [19.5, -19.5],
          [19, 19],
          [0, 0],
        ][k];
    }
    if (layout === 'small') {
      state.sites.vault.plot = [0, 0];
      state.sites.press.plot = [4.5, 0.5];
      for (const id of ['works', 'mine', 'drill']) state.sites[id].plot = null;
    }
    const stones = draw(streets(state));
    const mesh = stones.children[0],
      g = mesh.geometry;
    const runs = g.userData.pieces,
      index = g.index.array,
      pos = g.attributes.position.array;
    assert.equal(runs.at(-1), index.length);
    maxBytes = Math.max(maxBytes, runs.byteLength);
    layouts++;
    renderer.seal(stones);
    draws.length = 0;
    renderer.render(stones, camera, [mesh]);
    assert.deepEqual(draws, [[0, index.length]]);
    assert.equal(g.attributes.position.array, null);
    const frame = g.attributes.position.pointFrame;
    const packed = (i, j) =>
      frame ? frame[j] + Math.floor((pos[i + j] - frame[j]) / frame[3] + 0.5) * frame[3] : pos[i + j];
    // Validate bounds against the exact vertex payload after optional point packing.
    for (let b = 0, i = 0; b < runs.length; b += 5) {
      for (; i < runs[b + 4]; i++) {
        const j = 3 * index[i];
        const err =
          (packed(j, 0) - runs[b]) ** 2 +
          (packed(j, 1) - runs[b + 1]) ** 2 +
          (packed(j, 2) - runs[b + 2]) ** 2;
        if (err > runs[b + 3] ** 2) assert.fail('indexed point outside its stone bounds');
        vertices++;
      }
    }
    for (const [w, h, n] of [
      [1440, 903, 3],
      [1439, 905, 5],
      [589, 1278, 3],
      [780, 1700, 4],
    ]) {
      const target = new T.WebGLRenderTarget(w, h, { samples: 4, depthTexture: new T.DepthTexture(w, h) });
      target.texture.sheets = target.depthTexture.sheets = n;
      renderer.setRenderTarget(target);
      const s = target.band - 2;
      for (let i = 0; i < 8; i++) {
        const x = runs[5 * Math.floor((i * runs.length) / 40)],
          z = runs[5 * Math.floor((i * runs.length) / 40) + 2];
        const span = [1.28, 2.7, 3.5, 8.9, 9, 10.4, 17, 31.35][i];
        camera.position.set(x + r, 130 * Math.sin(pitch), z + r);
        camera.lookAt(x, 0, z);
        camera.top = span;
        camera.bottom = -span;
        camera.right = (span * w) / h;
        camera.left = -camera.right;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        for (let o = 0; o < w; o += s) {
          draws.length = 0;
          renderer.nextBand(o);
          renderer.render(stones, camera);
          vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
          const frustum = renderer.clipBand(cuts.setFromProjectionMatrix(vp));
          const sphere = new T.Sphere();
          let sent = 0;
          for (const [first, last] of draws) {
            assert(first === 0 || runs.some((v, j) => j % 5 === 4 && v === first));
            assert(runs.some((v, j) => j % 5 === 4 && v === last));
            sent += last - first;
          }
          assert.equal(sent, renderer.info.render.triangles * 3);
          assert.equal(draws.length, renderer.info.render.calls);
          for (let b = 0; b < runs.length; b += 5) {
            sphere.center.fromArray(runs, b);
            sphere.radius = runs[b + 3] - 0.0005;
            const end = runs[b + 4];
            const shown = draws.some(([l, r]) => l < end && end <= r);
            if (!shown) {
              omitted++;
              assert.ok(!frustum.intersectsSphere(sphere));
            }
            checked++;
          }
          submits++;
        }
      }
      renderer.setRenderTarget(null);
      target.dispose();
    }
    draws.length = 0;
    renderer.render(stones, camera, [mesh]);
    assert.deepEqual(draws, [[0, index.length]]);
  }
  assert(omitted > checked / 3);
  if (process.env.REPORT) console.log({ layouts, vertices, submits, checked, omitted, maxBytes });
});

test('flower and grass bounds retain packed points, original LOD and every intersecting patch', () => {
  let submits = 0,
    checked = 0,
    omitted = 0,
    points = 0,
    bytes = 0;
  const pitch = (48.6 * Math.PI) / 180,
    off = 130 * Math.cos(pitch) * Math.SQRT1_2;
  const material = new T.ShaderMaterial();
  for (let k = 0; k < 5; k++) {
    const { renderer, draws } = fixture();
    const group = new T.Group();
    plot(group, 317 + 424 * k, {});
    batch(group, material);
    const plotMesh = group.children.find((c) => c.userData.verge === undefined && c.userData.joint);
    const mesh = plotMesh.children[0],
      g = mesh.geometry;
    const bounds = g.userData.pieces,
      [l, d, n, m] = g.userData.vergeRange;
    const point = new T.Vector3();
    group.position.set(12 * k - 24, 0.08, -11);
    group.scale.setScalar(k % 2 ? 0.75 : 1);
    group.updateMatrixWorld(true);
    let i = l;
    for (let j = 0; j < bounds.length; j += 5) {
      while (i < bounds[j + 4]) {
        point.fromBufferAttribute(g.attributes.position, g.index.array[i++]).applyMatrix4(mesh.matrix);
        const r =
          (point.x - bounds[j]) ** 2 + (point.y - bounds[j + 1]) ** 2 + (point.z - bounds[j + 2]) ** 2;
        if (r > bounds[j + 3] ** 2) assert.fail('packed point outside its plot patch');
        points++;
      }
    }
    assert.equal(i, l + n);
    bytes += bounds.byteLength;
    for (const [w, h, columns] of [
      [1439, 905, 3],
      [780, 1700, 5],
    ]) {
      const target = new T.WebGLRenderTarget(w, h, { samples: 4, depthTexture: new T.DepthTexture(w, h) });
      target.texture.sheets = target.depthTexture.sheets = columns;
      renderer.setRenderTarget(target);
      for (const top of [1.28, 3.5, 8.99, 9, 31.35]) {
        const camera = new T.OrthographicCamera((-top * w) / h, (top * w) / h, top, -top, 0.1, 260);
        const x = group.position.x + 0.35,
          z = group.position.z - 0.85;
        camera.position.set(x + off, 130 * Math.sin(pitch), z + off);
        camera.lookAt(x, 0, z);
        camera.updateMatrixWorld();
        const vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        for (let origin = 0; origin < w; origin += target.band - 2) {
          draws.length = 0;
          renderer.nextBand(origin);
          renderer.render(plotMesh, camera);
          const cuts = renderer.clipBand(new T.Frustum().setFromProjectionMatrix(vp));
          const sphere = new T.Sphere();
          submits++;
          if (top >= 9) {
            if (cuts.intersectsObject(mesh)) assert.deepEqual(draws, [[d, d + m]]);
            continue;
          }
          for (const [a, b] of draws) assert(a >= l && b <= l + n && a < b);
          for (let j = 0; j < bounds.length; j += 5) {
            const end = bounds[j + 4];
            if (!draws.some(([a, b]) => a < end && end <= b)) {
              sphere.center.fromArray(bounds, j);
              sphere.radius = bounds[j + 3] - 0.0004;
              sphere.applyMatrix4(plotMesh.matrixWorld);
              assert(!cuts.intersectsSphere(sphere));
              omitted++;
            }
            checked++;
          }
        }
      }
      renderer.setRenderTarget(null);
      target.dispose();
    }
  }
  assert(omitted > 5000);
  if (process.env.REPORT) console.log({ submits, checked, omitted, points, bytes });
});
