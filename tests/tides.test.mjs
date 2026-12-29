import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { sceneRenderer } = await import('../scenery/render.js');
const { sea, stream } = await import('../scenery/water.js');
const { settings } = await import('../scenery/settings.js');
const { palette } = await import('../scenery/materials.js');
const { landscape } = await import('../scenery/ground.js');
const { cascade } = await import('../scenery/ravine.js');
hooks.deregister();

test('the moving stream and town share clipped bands only while the camera is locked', () => {
  let active = false,
    scissor,
    target,
    clips;
  const noop = () => {};
  const gl = mockGL({
    COLOR_BUFFER_BIT: 1,
    DEPTH_BUFFER_BIT: 2,
    getParameter: (k) => (k === gl.MAX_SAMPLES ? 4 : 8192),
    getProgramParameter: (p, k) => k === gl.LINK_STATUS,
    getInternalformatParameter: () => [4, 2],
    enable(k) {
      if (k === gl.SCISSOR_TEST) active = true;
    },
    disable(k) {
      if (k === gl.SCISSOR_TEST) active = false;
    },
    scissor(...box) {
      assert(active);
      scissor = box;
    },
    bindFramebuffer(k, b) {
      if (k !== gl.READ_FRAMEBUFFER) target = b;
    },
    framebufferTextureLayer(k, a, t, level, layer) {
      target.layer = layer;
    },
    blitFramebuffer(l, t, w, h, x, y, u, v, mask) {
      if (mask === 3) {
        assert(!active);
        return;
      }
      const [left, bottom, width, height] = active ? scissor : [0, 0, w, h];
      assert(left >= 0 && bottom >= 0 && width > 0 && height > 0);
      assert(left + width <= w && bottom + height <= h);
      clips.push({ left: left + target.layer * (w - 2), bottom, width, height, active });
    },
  });

  const water = new T.Group(),
    pal = palette(settings.light),
    river = cascade(settings.falls);
  sea(water, pal, landscape(settings, river), settings.shore);
  const bedDepth = stream(water, pal, river, settings.falls);
  const markers = new T.Group(),
    mark = new T.Group();
  markers.add(mark);
  mark.visible = false;
  const scene = new T.Scene();
  scene.userData.staticLight = { sun: pal.uniforms.sun };
  const prop = new T.Mesh(new T.BoxGeometry(0.2, 0.2, 0.2), new T.MeshBasicMaterial());
  prop.userData.fixed = true;
  scene.add(prop);
  const town = {
    scene,
    prepare() {
      scene.updateMatrixWorld();
      return prop.visible;
    },
  };

  for (const bands of [2, 3, 4]) {
    const canvas = canvasFor(gl, { width: 1439, height: 905 });
    const renderer = new WebGLRenderer({ canvas });
    renderer.sceneBands = bands;
    const camera = new T.OrthographicCamera(-5.565, 5.565, 3.5, -3.5, 0.1, 260);
    const pitch = (48.6 * Math.PI) / 180,
      r = 130 * Math.cos(pitch) * Math.SQRT1_2;
    function aim(x, offset = 0) {
      camera.position.set(x + r + offset, 130 * Math.sin(pitch), -59.1 + r);
      camera.lookAt(x, 0, -59.1);
      camera.updateMatrixWorld();
    }
    aim(-8.42);
    prop.visible = false;
    const draw = sceneRenderer(
      renderer,
      new T.Scene(),
      camera,
      { water, cull: noop, bedDepth },
      markers,
      town,
    );
    function frame(partial) {
      clips = [];
      pal.uniforms.time.value += 0.02;
      scene.userData.lightTick = pal.uniforms.time.value;
      draw();
      assert(!active && renderer.autoClear);
      assert.equal(renderer.getRenderTarget(), null);
      assert(clips.length > 0 && clips.every((c) => c.active === partial));
      if (!partial) assert.equal(clips.length, bands);
      else assert(clips.reduce((a, c) => a + c.width * c.height, 0) < 0.8 * canvas.width * canvas.height);
    }
    frame(false);
    frame(true);
    frame(true);
    mark.visible = true;
    frame(false);
    mark.visible = false;
    frame(false);
    frame(true);
    renderer.sceneSamples = 2;
    frame(false);
    frame(true);
    aim(-8.3);
    frame(false);
    frame(false);
    frame(true);
    // Even a stationary prop remains in a live water pass.
    prop.position.set(-5.3, 0.5, -62.1);
    prop.visible = true;
    frame(false);
    frame(true);
    const point = prop.position.clone().project(camera);
    const u = ((point.x + 1) * canvas.width) / 2,
      v = ((point.y + 1) * canvas.height) / 2;
    assert(
      clips.some((c) => c.left <= u && c.left + c.width >= u && c.bottom <= v && c.bottom + c.height >= v),
    );
    prop.visible = false;
    frame(false);
    frame(true);
    aim(-8.3, 1);
    frame(false);
    frame(false);
    frame(false);
  }
});

test('a wide ocean tile beyond the grove does not keep a settled view awake', () => {
  const noop = () => {};
  const gl = mockGL({
    getParameter: (k) => (k === gl.MAX_SAMPLES ? 4 : 8192),
    getProgramParameter: (p, k) => k === gl.LINK_STATUS,
    getInternalformatParameter: () => [4, 2],
  });
  const renderer = new WebGLRenderer({ canvas: canvasFor(gl, { width: 1440, height: 903 }) });
  renderer.info.autoReset = false;
  const water = new T.Group(),
    pal = palette(settings.light),
    river = cascade(settings.falls);
  sea(water, pal, landscape(settings, river), settings.shore);
  const bedDepth = stream(water, pal, river, settings.falls);
  const markers = new T.Group(),
    pointer = new T.Group();
  pointer.visible = false;
  markers.add(pointer);
  const zoom = 11.8,
    span = (zoom * 1440) / 903;
  const camera = new T.OrthographicCamera(-span, span, zoom, -zoom, 0.1, 260);
  function aim(x, z) {
    const pitch = (48.6 * Math.PI) / 180,
      r = 130 * Math.cos(pitch) * Math.SQRT1_2;
    camera.position.set(x + r, 130 * Math.sin(pitch), z + r);
    camera.lookAt(x, 0, z);
    camera.updateMatrixWorld();
  }
  aim(35, 3);
  const draw = sceneRenderer(renderer, new T.Scene(), camera, { water, bedDepth, cull: noop }, markers);
  const frustum = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  assert(water.children.some((o) => frustum.intersectsObject(o)));
  function frame(expected) {
    renderer.info.reset();
    pal.uniforms.time.value += 1 / 60;
    draw();
    assert.equal(renderer.info.render.calls > 0, expected);
    assert.equal(renderer.getRenderTarget(), null);
  }
  frame(true);
  frame(false);
  pointer.visible = true;
  frame(true);
  pointer.visible = false;
  frame(true);
  frame(false);
  aim(-9, 28);
  frame(true);
  frame(true);
  frame(true);
  aim(35, 3);
  frame(true);
  frame(false);
});
