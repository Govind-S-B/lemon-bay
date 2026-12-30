import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hook = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { buildTown } = await import('../atelier/workshops.js');
const { newCompany, catalog, act, advance } = await import('../atelier/simulation.js');
const { packPoints } = await import('../game/pack.js');
hook.deregister();

test('all weighted bone transforms cover each packed vertex across poses and narrow camera bands', () => {
  const town = buildTown({ time: { value: 0 }, sun: { value: new T.Vector2(0.43, 0.39) } }),
    state = newCompany(0);
  state.coins = 4000;
  assert.ok(act(state, 'place', 'works', catalog.works.plot));
  for (const id of ['press', 'drill', 'works']) assert.ok(act(state, 'hire', id));
  const gl = mockGL({ getParameter: () => 4 }, () => ({}));
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl, { width: 1440, height: 903 }) });
  const target = new T.WebGLRenderTarget(1440, 903, { samples: 4, depthTexture: new T.DepthTexture(1, 1) });
  target.texture.sheets = target.depthTexture.sheets = 5;
  renderer.setRenderTarget(target);
  renderer.autoClear = false;
  const camera = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 260);
  const n = new T.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2),
    sentinel = {};
  let actor;
  const scene = {
    matrixWorldAutoUpdate: false,
    traverseVisible(cb) {
      cb(actor);
    },
  };
  function included(lo, hi) {
    const clip = { planes: [{ constant: hi }, { normal: n, constant: -lo }], intersectsObject: () => true };
    const fn = actor.onBeforeRender;
    actor.onBeforeRender = () => {
      throw sentinel;
    };
    try {
      renderer.render(scene, camera, null, clip);
      return false;
    } catch (e) {
      if (e !== sentinel) throw e;
      return true;
    } finally {
      actor.onBeforeRender = fn;
    }
  }
  const skins = Object.values(town.residents).map(({ root }) => {
    const skin = root.children.find((m) => m.isSkinnedMesh),
      g = skin.geometry;
    g.computeBoundingSphere();
    const { position, skinIndex, skinWeight } = g.attributes;
    const { center: c, radius: r } = g.boundingSphere;
    assert.ok(r > 0 && r < 4);
    position.pointFrame = [c.x, c.y, c.z, r / 32767];
    const p = packPoints(position),
      ids = skinIndex.array,
      weights = skinWeight.array;
    const points = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++) points[i] = p[i] * position.pointFrame[3] + position.pointFrame[i % 3];
    for (let v = 0; v < position.count; v++) {
      let sum = 0;
      for (let i = 4 * v; i < 4 * v + 4; i++) {
        if (!weights[i]) continue;
        sum += weights[i];
        const m = skin.skeleton.boneInverses[ids[i]].elements;
        const d = Math.hypot(points[v * 3] + m[12], points[v * 3 + 1] + m[13], points[v * 3 + 2] + m[14]);
        assert.ok(d < skin.reach[ids[i]]);
      }
      assert.equal(sum, 65535);
    }
    return { skin, points, ids, weights };
  });
  assert.equal(skins.length, 7);
  let visited = 0;
  for (let j = 0; j < 60; j++) {
    const t = j * 0.813;
    advance(state, Math.round(t * 1000));
    if (j % 10 === 0) town.residents.mine.greet();
    town.update(t, state, null);
    town.scene.updateMatrixWorld();
    for (const { skin, points: p, ids, weights } of skins) {
      actor = skin;
      if (!skin.parent.visible) continue;
      skin.skeleton.update();
      const a = skin.skeleton.boneMatrices;
      let lo = Infinity,
        hi = -Infinity;
      for (let i = 0, k = 0; i < p.length; i += 3, k += 4) {
        let x = 0;
        for (let r = k; r < k + 3; r++) {
          const w = weights[r];
          if (!w) continue;
          const q = 16 * ids[r];
          x +=
            w *
            ((a[q] - a[q + 2]) * p[i] +
              (a[q + 4] - a[q + 6]) * p[i + 1] +
              (a[q + 8] - a[q + 10]) * p[i + 2] +
              a[q + 12] -
              a[q + 14]);
        }
        x *= Math.SQRT1_2 / 65535;
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
        visited++;
      }
      // The test asks the real engine's extra clip check directly, after
      // bypassing the broader sphere test. Centroid and extreme slivers.
      for (const x of [lo, (lo + hi) / 2, hi]) assert.ok(included(x - 0.00001, x + 0.00001));
      assert.ok(!included(hi + 4, hi + 5) && !included(lo - 5, lo - 4));
    }
  }
  assert.ok(visited > 4_000_000);
});
