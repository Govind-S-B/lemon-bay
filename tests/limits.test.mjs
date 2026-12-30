import { test, assert, sceneryFixture, mapThree, mockGL } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { sceneRenderer } = await import('../scenery/render.js');
hooks.deregister();

test('large screens and a constrained drawing buffer keep every viewport and layer inside hardware limits', () => {
  for (const [tex, rb, cap] of [
    [8192, 2048, 2048],
    [2048, 8192, 2048],
    [4096, 4096, 1600],
  ]) {
    let viewport;
    const canvas = {
      width: 1,
      height: 1,
      style: {},
      addEventListener() {},
      getContext() {
        return gl;
      },
    };
    const gl = mockGL({
      getParameter: (k) => (k === 'MAX_SAMPLES' ? 4 : k === 'MAX_RENDERBUFFER_SIZE' ? rb : tex),
      get drawingBufferWidth() {
        return Math.min(canvas.width, cap);
      },
      get drawingBufferHeight() {
        return Math.min(canvas.height, cap);
      },
      getProgramParameter: (_, k) => k === 'LINK_STATUS',
      texStorage3D(_, levels, format, w, h, layers) {
        assert.ok(w > 0 && h > 0 && w <= tex && h <= tex && layers <= 3);
      },
      renderbufferStorageMultisample(_, samples, format, w, h) {
        assert.ok(w > 0 && h > 0 && w <= rb && h <= rb);
      },
      viewport(x, y, w, h) {
        viewport = [x, y, w, h];
      },
    }, () => ({}));
    const renderer = new WebGLRenderer({ canvas });
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    camera.updateMatrixWorld();
    let pageWidth;
    const render = renderer.render;
    renderer.render = (scene, ...args) => {
      const page = scene.children[0]?.material?.uniforms?.page;
      if (page && page.value.x > 1) pageWidth = page.value.x;
      render(scene, ...args);
    };
    const draw = sceneRenderer(
      renderer,
      new T.Scene(),
      camera,
      sceneryFixture(T),
      new T.Group(),
    );
    renderer.setPixelRatio(2);
    for (const [w, h] of [
      [1536, 1152],
      [1152, 1536],
      [390, 844],
      [2160, 1],
      [1536, 1152],
    ]) {
      renderer.setSize(w, h);
      assert.deepEqual([canvas.style.width, canvas.style.height], [w + 'px', h + 'px']);
      const scale = Math.min(2, Math.min(tex, rb) / Math.max(w, h));
      assert.deepEqual(
        [canvas.width, canvas.height],
        [w, h].map((x) => Math.max(1, Math.floor(x * scale))),
      );
      const actual = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const size = renderer.getDrawingBufferSize(new T.Vector2());
      assert.deepEqual([size.x, size.y], actual);
      assert.deepEqual(viewport, [0, 0, ...actual]);
      draw();
      assert.deepEqual(viewport, [0, 0, ...actual]);
      assert.equal(pageWidth, actual[0]);
    }
  }
});
