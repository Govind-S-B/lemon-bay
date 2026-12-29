import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { sea, stream } = await import('../scenery/water.js');
const { settings } = await import('../scenery/settings.js');
const { palette } = await import('../scenery/materials.js');
const { landscape } = await import('../scenery/ground.js');
const { cascade } = await import('../scenery/ravine.js');
hooks.deregister();

test('water bands trim only whole offscreen rows and restore the original index range', () => {
  const water = new T.Group(),
    pal = palette(settings.light),
    river = cascade(settings.falls);
  sea(water, pal, landscape(settings, river), settings.shore);
  stream(water, pal, river, settings.falls);
  water.updateMatrixWorld();
  const pitch = (48.6 * Math.PI) / 180,
    off = 130 * Math.cos(pitch) * Math.SQRT1_2;
  let examined = 0;
  for (const [width, height, sheets] of [
    [1440, 903, 3],
    [1439, 905, 4],
    [529, 1098, 2],
  ]) {
    const stride = 2 * Math.ceil(width / (2 * sheets)),
      band = stride + 2;
    for (const [x, z, zoom] of [
      [-4.15, 29.16, 1.28],
      [7.36, -48.3, 1.28],
      [-9.2, 27.9, 8.99],
      [3, 29, 9],
      [4.64, -48.77, 15.65],
      [1.44, 2.84, 31.35],
    ]) {
      const span = (zoom * width) / height;
      const camera = new T.OrthographicCamera(-span, span, zoom, -zoom, 0.1, 260);
      camera.position.set(x + off, 130 * Math.sin(pitch), z + off);
      camera.lookAt(x, 0, z);
      camera.updateMatrixWorld();
      const vp = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      let original = 0,
        trimmed = 0;
      for (let origin = 0; origin < width; origin += stride) {
        const renderer = { getRenderTarget: () => ({ width, height, band, origin }) };
        const frustum = new T.Frustum().setFromProjectionMatrix(vp);
        const [right, left] = frustum.planes,
          px = (left.constant + right.constant) / width;
        left.constant -= origin * px;
        right.constant -= Math.max(0, width - origin - band) * px;
        for (const o of water.children) {
          const g = o.geometry;
          if (!g.userData.slabs || !frustum.intersectsObject(o)) continue;
          o.onBeforeRender(null, water, camera);
          const full = { ...g.drawRange };
          o.onBeforeRender(renderer, water, camera);
          const { start, count } = g.drawRange;
          const step = (full.count * 6) / g.userData.slabs.length;
          assert(start >= full.start && count >= 0 && start + count <= full.start + full.count);
          assert.equal((start - full.start) % step, 0);
          assert.equal(count % step, 0);
          original += full.count;
          trimmed += count;
          o.onBeforeRender(null, water, camera);
          assert.deepEqual(g.drawRange, full);
          const beach = o.material.uniforms.beach?.value.image;
          if (!beach) continue;
          // Project both tide extremes for every vertex of every omitted
          // ocean triangle. These positions come directly from the grid.
          const p = g.attributes.position.array,
            m = vp.elements;
          for (let i = full.start; i < full.start + full.count; i += 3) {
            if (i >= start && i < start + count) continue;
            let l = Infinity,
              r = -Infinity,
              low = Infinity,
              high = -Infinity;
            for (let j = 0; j < 3; j++) {
              const k = 2 * g.index.array[i + j];
              const col = o.position.x + p[k],
                row = o.position.y + p[k + 1];
              const u = col * 0.125 - 84;
              const v = beach.data[4 * col] + beach.data[4 * (7 * beach.width + row) + 2];
              const a = ((m[0] * u + m[8] * v + m[12] + 1) * width) / 2;
              const b = m[1] * u + m[9] * v + m[13] + 1;
              l = Math.min(l, a);
              r = Math.max(r, a);
              low = Math.min(low, ((b - 0.143 * m[5]) * height) / 2);
              high = Math.max(high, ((b - 0.069 * m[5]) * height) / 2);
            }
            assert(l >= origin + band || r <= origin || low >= height || high <= 0);
            examined++;
          }
        }
      }
      if (zoom === 1.28 && width === 1440) assert(trimmed < original / 2);
    }
  }
  assert(examined > 100000);
});
