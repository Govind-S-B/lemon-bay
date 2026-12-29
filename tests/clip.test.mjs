import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { sceneRenderer } = await import('../scenery/render.js');
hooks.deregister();

test('locked colour restores both old and new extents, including delayed shadows and the seam', () => {
  let active = false,
    box,
    draw,
    clips;
  const noop = () => {};
  const gl = mockGL({
    COLOR_BUFFER_BIT: 1,
    DEPTH_BUFFER_BIT: 2,
    getParameter: (k) => (k === gl.MAX_SAMPLES ? 4 : 8192),
    getProgramParameter: (p, k) => k === gl.LINK_STATUS,
    getInternalformatParameter: () => [4, 2],
    enable(key) {
      if (key === gl.SCISSOR_TEST) active = true;
    },
    disable(key) {
      if (key === gl.SCISSOR_TEST) active = false;
    },
    scissor(...args) {
      assert(active);
      box = args;
    },
    bindFramebuffer(k, b) {
      if (k !== gl.READ_FRAMEBUFFER) draw = b;
    },
    framebufferTextureLayer(k, a, tex, level, layer) {
      draw.layer = layer;
    },
    blitFramebuffer(l, t, w, h, x, y, u, v, mask) {
      if (mask === 3) {
        assert(!active);
        return;
      }
      assert.equal(mask, 1);
      const [left, bottom, width, height] = active ? box : [0, 0, w, h];
      assert(left >= 0 && width > 0 && left + width <= w);
      assert(bottom >= 0 && height > 0 && bottom + height <= h);
      clips.push({ x: left + draw.layer * (w - 2), y: bottom, width, height, active });
    },
  });

  for (const bands of [2, 3, 4]) {
    const width = 1439,
      height = 905;
    const canvas = canvasFor(gl, { width, height });
    const renderer = new WebGLRenderer({ canvas });
    renderer.sceneBands = bands;
    const pitch = (48.6 * Math.PI) / 180;
    const off = 130 * Math.cos(pitch) * Math.SQRT1_2;
    const camera = new T.OrthographicCamera(-12, 12, 7.5, -7.5, 0.1, 260);
    camera.position.set(off, 130 * Math.sin(pitch), off);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const scene = new T.Scene(),
      markers = new T.Group();
    const fixture = new T.Mesh(new T.BoxGeometry(0.4, 0.4, 0.4), new T.MeshBasicMaterial());
    fixture.layers.enable(1);
    scene.add(fixture);
    const flag = new T.Group();
    flag.visible = false;
    markers.add(flag);
    const slot = () => ({ value: {} });
    scene.userData.staticLight = {
      skyMap: slot(),
      shadeMap: slot(),
      stillSky: slot(),
      stillShade: slot(),
      sun: { value: new T.Vector2(-0.18, -0.74) },
    };
    const town = {
      scene,
      prepare() {
        scene.updateMatrixWorld();
        return true;
      },
    };
    const paint = sceneRenderer(
      renderer,
      new T.Scene(),
      camera,
      { water: new T.Group(), cull: noop, bedDepth: { crop: {} } },
      markers,
      town,
    );
    const point = new T.Vector3();
    function at(x, y, z) {
      point.set(x, y, z).project(camera);
      return [((point.x + 1) * width) / 2, ((point.y + 1) * height) / 2];
    }
    function covers([u, v]) {
      return clips.some((c) => c.x <= u && c.y <= v && c.x + c.width >= u && c.y + c.height >= v);
    }
    const all = () => assert(clips.length === bands && clips.every((c) => !c.active));
    function frame(tick, x) {
      scene.userData.lightTick = tick;
      fixture.position.set(x, 3, -x);
      clips = [];
      paint();
      assert.equal(active, false);
      assert.equal(renderer.getRenderTarget(), null);
    }
    frame(1, -5);
    all();
    frame(1, -5);
    all();
    frame(2, -5);
    all();
    const start = at(-5, 3, 5),
      shadow = at(-5 + 0.54, 0, 5 + 2.22);
    frame(2, 0);
    assert(clips.length && clips.every((c) => c.active));
    assert(covers(start) && covers(at(0, 3, 0)) && covers(shadow));
    if (bands % 2 === 0) {
      assert(clips.filter((c) => c.x < width / 2 + 2 && c.x + c.width > width / 2).length >= 2);
    }
    frame(2, 5);
    assert(covers(at(0, 3, 0)) && covers(at(5, 3, -5)) && covers(shadow));
    frame(3, 5);
    assert(covers(shadow));
    frame(3, 5);
    assert(!covers(shadow));
    fixture.visible = false;
    frame(4, 5);
    assert(covers(at(5, 3, -5)));
    frame(4, 5);
    assert.equal(clips.length, 0);
    flag.visible = true;
    frame(4, 0);
    all();
    flag.visible = false;
    frame(4, 0);
    all();
    frame(5, 0);
    all();
    camera.position.x += 0.15;
    camera.updateMatrixWorld();
    frame(5, 0);
    all();
  }
});
