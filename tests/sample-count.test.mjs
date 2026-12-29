import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
hooks.deregister();

test('colour and depth pick a shared sample count or fall back together', () => {
  for (const [color, depth, requested, expected] of [
    [[8, 4, 2], [8, 2], 4, 8],
    [[8, 2], [8, 4, 2], 4, 8],
    [[8, 4], [8, 4, 2], 2, 4],
    [[8, 4, 2], [8, 4], 4, 4],
    [[8, 4, 2], [8, 4, 2], 2, 2],
    [[4], [8], 4, 0],
    [[4, 2], [8, 2], 4, 2],
  ]) {
    const samples = [];
    const formats = (f) => (f === 'RGBA8' ? color : depth);
    const gl = mockGL({
      getParameter: (k) => (k === 'MAX_SAMPLES' ? Math.min(color[0], depth[0]) : 8192),
      getInternalformatParameter: (_, f) => new Int32Array(formats(f)),
      renderbufferStorage() {
        samples.push(0);
      },
      renderbufferStorageMultisample(_, s, f) {
        samples.push(Math.min(...formats(f).filter((n) => n >= s)));
      },
    }, () => ({}));
    const canvas = canvasFor(gl);
    const renderer = new WebGLRenderer({ canvas });
    const target = new T.WebGLRenderTarget(8, 8, {
      samples: requested,
      depthTexture: new T.DepthTexture(8, 8),
    });
    target.resolveToCanvas = true;
    renderer.setRenderTarget(target);
    assert.deepEqual(samples, [expected, expected]);
    renderer.setRenderTarget(null);
    target.dispose();
  }
});
