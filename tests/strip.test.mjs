import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { sceneRenderer } = await import('../scenery/render.js');
hooks.deregister();

const near = (x, y) => assert.ok(Math.abs(x - y) < 2e-9, x + ' differs from ' + y);
function multiply(camera) {
  return new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements;
}

test('the pan cache redraws exactly the revealed edges and restores camera and GL state', () => {
  const scene = new T.Scene(),
    water = new T.Group(),
    feedback = new T.Group();
  const camera = new T.OrthographicCamera(-32, 32, 24, -24, 0.1, 260);
  const pitch = (48.6 * Math.PI) / 180,
    r = 130 * Math.cos(pitch) * Math.SQRT1_2;
  const bedDepth = { crop: {} };
  let w,
    h,
    scissor,
    viewport,
    clip,
    shifts = 0,
    copies = 0,
    full = 0,
    tile,
    integer,
    area,
    base;
  const gl = {
    enable() {
      scissor = true;
    },
    disable() {
      scissor = false;
    },
    viewport(...box) {
      viewport = box;
    },
    scissor(...box) {
      clip = box;
    },
  };
  const renderer = {
    getContext() {
      return gl;
    },
    setRenderTarget(rt) {
      tile = rt;
      viewport = [0, 0, w, h];
    },
    getDrawingBufferSize(v) {
      return v.set(w, h);
    },
    render(s, c) {
      if (s === scene) {
        assert.ok(tile.resolveDepthBuffer);
        const proj = multiply(c);
        if (!scissor) {
          full++;
          base = proj;
          return;
        }
        assert.deepEqual(clip, viewport);
        const [l, t, m, n] = viewport;
        assert.ok(
          viewport.every(Number.isInteger) && m > 0 && n > 0 && l >= 0 && t >= 0 && l + m <= w && t + n <= h,
        );
        const [dx, dy] = integer;
        // An exposed edge must not overwrite a single retained pixel.
        assert.ok(l + m + dx <= 0 || l + dx >= w || t + n + dy <= 0 || t + dy >= h);
        area += m * n;
        // Reproject local clip coordinates into the full destination.
        for (let k = 0; k < 16; k++) {
          let v = proj[k];
          if (k % 4 === 0) v = (v * m + (k === 12 ? 2 * l + m - w : 0)) / w;
          if (k % 4 === 1) v = (v * n + (k === 13 ? 2 * t + n - h : 0)) / h;
          near(v, base[k]);
        }
      } else if (s.children[0]?.material?.uniforms?.offset && tile.resolveDepthBuffer) {
        const o = bedDepth.crop.value;
        near(o.z, 1);
        const dx = Math.round(o.x * w),
          dy = Math.round(o.y * h);
        near(dx, o.x * w);
        near(dy, o.y * h);
        base[12] -= 2 * o.x;
        base[13] -= 2 * o.y;
        base[14] += 2 * o.w;
        integer = [dx, dy];
        shifts++;
      } else if (s.children[0]?.material?.uniforms?.offset) {
        const o = bedDepth.crop.value,
          live = multiply(c);
        near(base[12], live[12] * o.z + 2 * o.x + o.z - 1);
        near(base[13], live[13] * o.z + 2 * o.y + o.z - 1);
        near(base[14] + 2 * o.w, live[14]);
        copies++;
      }
    },
  };
  const draw = sceneRenderer(renderer, scene, camera, { water, cull() {}, bedDepth }, feedback);
  for (const [width, height] of [
    [1440, 903],
    [390, 844],
    [2880, 1806],
    [1023, 777],
    [16, 18],
  ]) {
    w = width;
    h = height;
    for (const y of [31.35, 20.614, 16, 15.99, 5.75]) {
      camera.top = y;
      camera.bottom = -y;
      camera.right = (y * w) / h;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      for (let i = 0; i <= 100; i++) {
        const j = Math.min(i, 99);
        // Reversals and exactly horizontal and vertical drags.
        const u = j < 33 ? 0 : Math.sin(j * 0.44) * 0.146;
        const v = j >= 33 && j < 66 ? 0 : Math.sin(j * 0.28) * 0.19;
        const x = (u * camera.right - (v * y) / Math.sin(pitch)) * Math.SQRT1_2;
        const z = (-u * camera.right - (v * y) / Math.sin(pitch)) * Math.SQRT1_2;
        camera.position.set(x + r, 130 * Math.sin(pitch), z + r);
        camera.lookAt(x, 0, z);
        camera.updateMatrixWorld();
        const p = camera.projectionMatrix.clone();
        area = 0;
        integer = null;
        draw();
        assert.ok(!scissor);
        assert.deepEqual(viewport, [0, 0, w, h]);
        assert.ok(p.equals(camera.projectionMatrix));
        if (integer) {
          assert.ok(y >= 16 && w > 20 && h > 20 && i < 100);
          const [dx, dy] = integer;
          assert.equal(area, w * h - (w - Math.abs(dx)) * (h - Math.abs(dy)));
        }
        if (i === 100) assert.equal(bedDepth.crop.value.z, 1);
      }
    }
  }
  assert.ok(shifts > 100 && copies > 500 && full > 100);
});
