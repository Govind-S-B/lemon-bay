import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { sceneRenderer } = await import('../scenery/render.js');
hooks.deregister();

function rig() {
  let draw,
    read,
    store,
    tex,
    clipped = false;
  const noop = () => {};
  const known = new Set();
  const slots = new Set();
  const stats = { presented: 0, colors: 0, depths: 0, disabled: 0, bytes: 0, clears: 0, clipped: 0 };
  const allocate = () => {
    const id = { size: 0 };
    slots.add(id);
    return id;
  };
  const remove = (object) => {
    assert(slots.delete(object));
    stats.bytes -= object.size;
  };
  const gl = new Proxy(
    {
      COLOR_BUFFER_BIT: 1,
      DEPTH_BUFFER_BIT: 2,
      getParameter: (k) => (k === gl.MAX_SAMPLES ? 4 : 8192),
      getInternalformatParameter: () => [4, 2],
      getProgramParameter: (p, k) => k === gl.LINK_STATUS,
      createTexture: allocate,
      deleteTexture: remove,
      createRenderbuffer: allocate,
      deleteRenderbuffer: remove,
      createFramebuffer: allocate,
      deleteFramebuffer: remove,
      bindTexture(k, id) {
        tex = id;
      },
      bindRenderbuffer(k, id) {
        store = id;
      },
      texStorage3D(k, m, format, w, h, layers) {
        assert(slots.has(tex));
        stats.bytes += tex.size = 4 * w * h * layers;
      },
      renderbufferStorageMultisample(k, samples, format, w, h) {
        assert(slots.has(store));
        stats.bytes += store.size = 4 * samples * w * h;
      },
      bindFramebuffer(k, id) {
        assert(!id || slots.has(id));
        if (k !== gl.DRAW_FRAMEBUFFER) read = id;
        if (k !== gl.READ_FRAMEBUFFER) draw = id;
      },
      enable(k) {
        if (k === gl.SCISSOR_TEST) clipped = true;
      },
      disable(k) {
        if (k === gl.SCISSOR_TEST) clipped = false;
      },
      framebufferTextureLayer(k, a, id, m, i) {
        draw[a] = id;
      },
      framebufferRenderbuffer(k, a, t, id) {
        draw[a] = id;
        known.add(draw);
      },
      drawElementsInstanced() {
        if (!draw) stats.presented++;
      },
      clear() {
        if (known.has(draw)) {
          known.add(draw);
          draw.depth = draw.color = true;
          stats.clears++;
        }
      },
      invalidateFramebuffer(k, attachments) {
        const target = k === gl.READ_FRAMEBUFFER ? read : draw;
        assert(slots.has(target) && known.has(target));
        if (attachments.includes(gl.DEPTH_ATTACHMENT)) target.depth = false;
        if (attachments.includes(gl.COLOR_ATTACHMENT0)) target.color = false;
        if (k !== gl.READ_FRAMEBUFFER) {
          assert.equal(draw, read);
          assert(target.color && !target.depth);
          stats.disabled++;
        }
      },
      blitFramebuffer(l, t, w, h, x, y, u, v, mask) {
        assert(read && read !== draw && slots.has(read) && read.color);
        assert(slots.has(draw) && !known.has(draw));
        assert.deepEqual([l, t, w, h], [x, y, u, v]);
        if (mask & 2) {
          assert(read.depth && !clipped);
          stats.depths++;
        } else {
          stats.colors++;
          if (clipped) stats.clipped++;
        }
      },
    },
    { get: (o, k) => o[k] ?? (k.toUpperCase() === k ? k : k.startsWith('create') ? () => ({}) : noop) },
  );
  const renderer = new WebGLRenderer({
    canvas: { width: 1440, height: 903, addEventListener: noop, getContext: () => gl },
  });
  const camera = new T.OrthographicCamera(-12, 12, 7.5, -7.5, 0.1, 260);
  const markers = new T.Group(),
    mark = new T.Group();
  markers.add(mark);
  mark.visible = false;
  const water = new T.Group(),
    river = new T.Group();
  water.add(river);
  river.visible = false;
  const town = {
    scene: new T.Scene(),
    visible: false,
    villageBounds: new T.Sphere(new T.Vector3(120, 0, 120), 1),
    prepare() {
      this.scene.updateMatrixWorld();
      return this.visible;
    },
  };
  const prop = new T.Mesh(new T.BoxGeometry(0.1, 0.1, 0.1), new T.MeshBasicMaterial());
  town.scene.add(prop);
  const uniform = () => ({ value: {} });
  town.scene.userData.staticLight = {
    skyMap: uniform(),
    shadeMap: uniform(),
    stillSky: uniform(),
    stillShade: uniform(),
    sun: { value: new T.Vector2(-0.18, -0.74) },
  };
  const pitch = (48.6 * Math.PI) / 180,
    r = 130 * Math.cos(pitch) * Math.SQRT1_2;
  function aim(x) {
    camera.position.set(x + r, 130 * Math.sin(pitch), r);
    camera.lookAt(x, 0, 0);
    camera.updateMatrixWorld();
  }
  aim(0);
  const paint = sceneRenderer(
    renderer,
    new T.Scene(),
    camera,
    { water, cull: noop, bedDepth: { crop: {}, page: {} } },
    markers,
    town,
  );
  const frame = () => {
    town.scene.userData.lightTick = (town.scene.userData.lightTick || 0) + 1;
    const ret = paint();
    assert(renderer.autoClear && !draw && !read && !clipped);
    return ret;
  };
  return { renderer, camera, paint, frame, mark, river, town, stats, slots, aim };
}

test('dry sleep or a hidden tab can retire every scene target and rebuild it on demand', () => {
  const { renderer, paint, frame, mark, river, town, stats, slots, aim } = rig();
  function empty() {
    assert.equal(stats.bytes, 0);
    assert.equal(slots.size, 0);
  }
  function retire() {
    assert.equal(slots.size, 10);
    paint.park();
    paint.park();
    empty();
  }
  paint.park();
  empty();
  frame();
  assert.equal(frame(), true);
  assert.equal(stats.bytes, 29575056);
  retire();
  for (let k = 0; k < 25; k++) {
    assert.equal(frame(), true);
    empty();
  }
  mark.visible = true;
  frame();
  assert.equal(stats.bytes, 29575056);
  mark.visible = false;
  frame();
  assert.equal(frame(), true);
  retire();
  aim(0.02);
  frame();
  assert.equal(stats.bytes, 29575056);
  retire();
  for (const [w, h] of [
    [2480, 1548],
    [589, 1278],
    [780, 1700],
    [1439, 907],
    [1440, 903],
  ]) {
    renderer.setSize(w, h, false);
    frame();
    assert.equal(stats.bytes, h * (4 * w + 56 * (2 * Math.ceil(w / 6) + 2)));
    retire();
  }
  renderer.sceneSamples = 2;
  frame();
  assert.equal(stats.bytes, 903 * (4 * 1440 + 40 * 482));
  retire();
  town.visible = true;
  for (let i = 0; i < 20; i++) {
    frame();
    frame();
    frame();
    assert(stats.clipped);
    const { depths, colors, clipped } = stats;
    retire();
    frame();
    assert.equal(stats.depths, depths + 6);
    assert.equal(stats.colors, colors + 3);
    assert.equal(stats.clipped, clipped);
  }
  retire();
  river.visible = true;
  for (let i = 0; i < 10; i++) {
    const { depths, colors } = stats;
    frame();
    assert.equal(stats.depths, depths + 3);
    assert.equal(stats.colors, colors + 3);
    retire();
  }
  empty();
});

test('early depth discard touches only the multisample store before colour resolves', () => {
  const { frame, town, stats, aim } = rig();
  town.visible = true;
  for (let t = 0; t < 72; t++) {
    if (!(t % 9)) aim(0.1 * Math.sin(t * 0.4));
    frame();
  }
  assert(stats.clipped > 36 && stats.depths > 9);
  assert.equal(stats.disabled, stats.colors);
  assert.equal(stats.depths + stats.colors, stats.clears);
});

test('a dry view repaints once after a hidden canvas changes size and returns', () => {
  for (const parked of [false, true]) {
    const { renderer, paint, frame, stats } = rig();
    frame();
    assert.equal(frame(), true);
    assert.equal(stats.presented, 1);
    if (parked) paint.park();
    renderer.setSize(1440, 903, false);
    assert.equal(frame(), true);
    assert.equal(stats.presented, 1);
    renderer.setSize(903, 1440, false);
    renderer.setSize(1440, 903, false);
    frame();
    assert.equal(stats.presented, 2);
    assert.equal(frame(), true);
    assert.equal(stats.presented, 2);
  }
});

for (const top of [5.75, 1.28])
  test('a parked press prepares an offscreen pan and retires unused storage at half-height ' + top, () => {
    for (const mode of ['drag', 'tap', 'held', 'hidden', 'marker', 'pinch', 'resize']) {
      const { renderer, camera, paint, frame, mark, stats, slots, aim } = rig();
      camera.top = top;
      camera.bottom = -top;
      camera.right = (top * 1440) / 903;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      frame();
      assert.equal(frame(), true);
      const bytes = stats.bytes;
      paint.park();
      assert.equal(stats.bytes, 0);
      const projection = camera.projectionMatrix.clone();
      const { presented, depths } = stats;
      paint.prime();
      paint.prime();
      assert.equal(stats.depths, depths + 3);
      assert.equal(stats.bytes, bytes);
      assert.equal(stats.presented, presented);
      assert.equal(renderer.getRenderTarget(), null);
      assert.ok(projection.equals(camera.projectionMatrix));
      for (let i = 0; i < (mode === 'held' ? 8 : 3); i++) assert.equal(frame(), true);
      assert.equal(stats.presented, presented);
      if (mode === 'tap' || mode === 'hidden') paint.park();
      if (mode === 'held' || mode === 'tap' || mode === 'hidden') {
        assert.equal(stats.bytes, 0);
        assert.equal(slots.size, 0);
        assert.equal(frame(), true);
        assert.equal(stats.presented, presented);
        if (mode !== 'hidden') continue;
      }
      if (mode === 'resize') renderer.setSize(1120, 903, false);
      else if (mode === 'marker') mark.visible = true;
      else aim((8 * 2 * top * Math.SQRT2) / 903);
      paint(null, mode === 'drag', mode === 'pinch');
      assert.equal(stats.presented, presented + 1);
      // A small drag can immediately use the prepared depth and colour.
      // A marker, resize, pinch or hidden tab must instead refresh them.
      assert.equal(stats.depths, depths + (mode === 'drag' ? 3 : 6));
      paint.park();
      assert.equal(stats.bytes, 0);
      assert.equal(slots.size, 0);
    }
  });
