import {
  test, equal, deepEqual, ok, T, mockGL, rendererFor, ortho, sceneryFixture, aimCamera, cameraAt,
  resizeView, markerFixture, boxTown, frameGL, trackedHandles, WebGLRenderer, canvasFor, depthTarget, sampleCaps,
  mapView, watchPass,
} from './graphics.mjs';

function rig({ highlight } = {}) {
  const known = new Set();
  const slots = new Set();
  const stats = { presented: 0, colors: 0, depths: 0, disabled: 0, bytes: 0, clears: 0, clipped: 0 };
  const pools = { Texture: slots, Renderbuffer: slots, Framebuffer: slots };
  const { gl, state } = frameGL({
    ...trackedHandles(pools, ({ size = 0 }) => { stats.bytes -= size; }),
    texStorage3D(k, m, format, w, h, layers) {
      ok(slots.has(state.tex));
      stats.bytes += state.tex.size = 4 * w * h * layers;
    },
    renderbufferStorageMultisample(k, samples, format, w, h) {
      ok(slots.has(state.store));
      stats.bytes += state.store.size = 4 * samples * w * h;
    },
    checkBind: id => ok(!id || slots.has(id)),
    framebufferRenderbuffer(k, a, t, id) {
      state.draw[a] = id;
      known.add(state.draw);
    },
    drawElementsInstanced() {
      if (!state.draw) stats.presented++;
    },
    clear() {
      const { draw } = state;
      if (known.has(draw)) {
        draw.depth = draw.color = true;
        stats.clears++;
      }
    },
    invalidateFramebuffer(k, attachments) {
      const { read, draw } = state;
      const target = k === gl.READ_FRAMEBUFFER ? read : draw;
      ok(slots.has(target) && known.has(target));
      if (attachments.includes(gl.DEPTH_ATTACHMENT)) target.depth = false;
      if (attachments.includes(gl.COLOR_ATTACHMENT0)) target.color = false;
      if (k !== gl.READ_FRAMEBUFFER) {
        equal(draw, read);
        ok(target.color && !target.depth);
        stats.disabled++;
      }
    },
    blitFramebuffer(l, t, w, h, x, y, u, v, mask) {
      const { read, draw, clipped } = state;
      ok(read && read !== draw && slots.has(read));
      if (read.layer != null) {
        ok(!known.has(read) && slots.has(draw) && draw.layer === 0 && !clipped);
        equal(mask, 1);
        deepEqual([w - l, t, h], [u - x, y, v]);
        return;
      }
      ok(read.color);
      ok(slots.has(draw) && !known.has(draw));
      deepEqual([l, t, w, h], [x, y, u, v]);
      if (mask & 2) {
        ok(read.depth && !clipped);
        stats.depths++;
      } else {
        stats.colors++;
        if (clipped) stats.clipped++;
      }
    },
  });
  const renderer = rendererFor(gl, { width: 1440, height: 903 });
  const camera = cameraAt(0, 0, 7.5);
  const { markers, mark } = markerFixture();
  const meadow = sceneryFixture();
  const town = boxTown(0.1, false);
  town.villageBounds = new T.Sphere(new T.Vector3(120, 0, 120), 1);
  const aim = (x) => aimCamera(camera, x);
  const paint = mapView(renderer, camera, { town, markers, meadow });
  function frame(presented, resting) {
    const data = town.scene.userData;
    data.lightTick = (data.lightTick || 0) + 1;
    const ret = paint();
    ok(renderer.autoClear && !state.draw && !state.read && !state.clipped);
    if (resting) equal(ret, true);
    if (presented !== undefined) equal(stats.presented, presented);
    return ret;
  }
  const idle = presented => frame(presented, true);
  function empty() {
    equal(stats.bytes, 0);
    equal(slots.size, 0);
  }
  if (highlight) {
    mark.userData.markerRadius = 0.94 * Math.SQRT1_2;
    mark.visible = true;
    frame();
  }
  return { renderer, camera, paint, frame, mark, meadow, town, stats, slots, aim, empty, idle };
}

test('an idle view or a hidden tab can retire every scene target and rebuild it on demand', () => {
  const { renderer, paint, frame, mark, meadow, town, stats, slots, aim, empty, idle } = rig();
  function allocate(bytes = 29575056) {
    frame();
    equal(stats.bytes, bytes);
  }
  function retire() {
    equal(slots.size, 10);
    paint.park();
    paint.park();
    empty();
  }
  paint.park();
  empty();
  frame();
  idle();
  equal(stats.bytes, 29575056);
  retire();
  for (let k = 0; k < 25; k++) {
    idle();
    empty();
  }
  mark.visible = true;
  allocate();
  mark.visible = false;
  frame();
  idle();
  retire();
  aim(0.02);
  allocate();
  retire();
  for (const [w, h] of [
    [2480, 1548],
    [589, 1278],
    [780, 1700],
    [1439, 907],
    [1440, 903],
  ]) {
    renderer.setSize(w, h);
    allocate(h * (4 * w + 56 * (2 * Math.ceil(w / 6) + 2)));
    retire();
  }
  renderer.sceneSamples = 2;
  allocate(903 * (4 * 1440 + 40 * 482));
  retire();
  town.visible = true;
  for (let i = 0; i < 20; i++) {
    frame();
    frame();
    frame();
    ok(stats.clipped);
    const { depths, colors, clipped } = stats;
    retire();
    frame();
    equal(stats.depths, depths + 6);
    equal(stats.colors, colors + 3);
    equal(stats.clipped, clipped);
  }
  retire();
  town.visible = false;
  meadow.sway();
  for (let i = 0; i < 10; i++) {
    const { depths, colors } = stats;
    frame();
    equal(stats.depths, depths + 3);
    equal(stats.colors, colors + 3);
    retire();
  }
  empty();
});

test('invisible meadow motion leaves the completed frame intact until a pan reveals it', () => {
  const { frame, stats, meadow, aim } = rig();
  meadow.motion.patches.push([-30, 30, 12, 24, 0, 2, 15, 21]);
  frame();
  frame();
  const first = stats.presented;
  ok(first > 0);
  frame(first);
  frame(first);
  aim(6);
  frame();
  const second = stats.presented;
  ok(second > first);
  frame();
  ok(stats.presented > second);
});

test('early depth discard touches only the multisample store before colour resolves', () => {
  const { frame, town, stats, aim } = rig();
  town.visible = true;
  for (let t = 0; t < 72; t++) {
    if (!(t % 9)) aim(0.1 * Math.sin(t * 0.4));
    frame();
  }
  ok(stats.clipped > 36 && stats.depths > 9);
  equal(stats.disabled, stats.colors);
  equal(stats.depths + stats.colors, stats.clears);
});

test('a stationary highlighted cell reuses the last frame until its position or canvas changes', () => {
  const { renderer, frame, mark, stats, idle } = rig({ highlight: true });
  frame(1);
  mark.position.x = -2;
  frame();
  ok(stats.clipped > 0 && stats.presented === 2);
  frame(2);
  renderer.canvasCleared = true;
  frame(3);
  mark.visible = false;
  frame(4);
  idle();
});

test('dormant highlights retain their exact cells across payouts and wake on change', () => {
  const { renderer, frame, paint, mark, stats, town, idle } = rig({ highlight: true });
  for (let i = 0; i < 29; i++) ok(!frame());
  idle();
  paint.park();
  idle();
  equal(stats.bytes, 0);
  mark.position.z++;
  ok(!frame());
  ok(stats.bytes > 0);
  equal(stats.presented, 2);
  paint.park();
  renderer.canvasCleared = true;
  frame(3);
  paint.park();
  mark.visible = false;
  frame(4);
  mark.visible = true;
  town.villageBounds.center.set(0, 0, 0);
  for (let i = 0; i < 45; i++) ok(!frame());
});

test('a dry view repaints once after a hidden canvas changes size and returns', () => {
  for (const parked of [false, true]) {
    const { renderer, paint, frame, idle } = rig();
    frame();
    idle(1);
    if (parked) paint.park();
    renderer.setSize(1440, 903);
    idle(1);
    renderer.setSize(903, 1440);
    renderer.setSize(1440, 903);
    frame(2);
    idle(2);
  }
});

for (const top of [5.75, 1.28])
  test('a parked press prepares an offscreen pan and retires unused storage at half-height ' + top, () => {
    for (const mode of ['drag', 'tap', 'held', 'hidden', 'marker', 'pinch', 'resize']) {
      const { renderer, camera, paint, frame, mark, stats, empty, aim, idle } = rig();
      resizeView(camera, top, 1440, 903);
      frame();
      idle();
      const bytes = stats.bytes;
      paint.park();
      equal(stats.bytes, 0);
      const projection = camera.projectionMatrix.clone();
      const { presented, depths } = stats;
      paint.prime();
      paint.prime();
      equal(stats.depths, depths + 3);
      equal(stats.bytes, bytes);
      equal(stats.presented, presented);
      equal(renderer.getRenderTarget(), null);
      ok(projection.equals(camera.projectionMatrix));
      for (let i = 0; i < (mode === 'held' ? 8 : 3); i++) idle();
      equal(stats.presented, presented);
      const parked = mode === 'tap' || mode === 'hidden';
      if (parked) paint.park();
      if (mode === 'held' || parked) {
        empty();
        idle(presented);
        if (mode !== 'hidden') continue;
      }
      if (mode === 'resize') renderer.setSize(1120, 903);
      else if (mode === 'marker') mark.visible = true;
      else aim((8 * 2 * top * Math.SQRT2) / 903);
      paint(null, mode === 'drag', mode === 'pinch');
      equal(stats.presented, presented + 1);
      // A small drag can immediately use the prepared depth and colour.
      // A marker, resize, pinch or hidden tab must instead refresh them.
      equal(stats.depths, depths + (mode === 'drag' ? 3 : 6));
      paint.park();
      empty();
    }
  });

test('large screens and a constrained drawing buffer keep every viewport and layer inside hardware limits', () => {
  for (const [tex, rb, cap] of [
    [8192, 2048, 2048],
    [2048, 8192, 2048],
    [4096, 4096, 1600],
  ]) {
    let viewport;
    const gl = mockGL({
      getParameter: (k) => (k === 'MAX_SAMPLES' ? 4 : k === 'MAX_RENDERBUFFER_SIZE' ? rb : tex),
      get drawingBufferWidth() {
        return Math.min(canvas.width, cap);
      },
      get drawingBufferHeight() {
        return Math.min(canvas.height, cap);
      },
      texStorage3D(_, levels, format, w, h, layers) {
        ok(w > 0 && h > 0 && w <= tex && h <= tex && layers <= 3);
      },
      renderbufferStorageMultisample(_, samples, format, w, h) {
        ok(w > 0 && h > 0 && w <= rb && h <= rb);
      },
      viewport(x, y, w, h) {
        viewport = [x, y, w, h];
      },
    }, () => ({}));
    const canvas = canvasFor(gl, { width: 1, height: 1, style: {} });
    const renderer = new WebGLRenderer({ canvas });
    const camera = ortho(1, 1, 100);
    camera.updateMatrixWorld();
    let pageWidth;
    watchPass(renderer, (scene, camera, uniforms) => {
      const page = uniforms?.page;
      if (page && page.value.x > 1) pageWidth = page.value.x;
    });
    const draw = mapView(renderer, camera);
    for (const [w, h] of [
      [1536, 1152],
      [1152, 1536],
      [390, 844],
      [2160, 1],
      [1536, 1152],
    ]) {
      renderer.setSize(w, h, 2);
      deepEqual([canvas.style.width, canvas.style.height], [w + 'px', h + 'px']);
      const scale = Math.min(2, Math.min(tex, rb) / Math.max(w, h));
      deepEqual(
        [canvas.width, canvas.height],
        [w, h].map((x) => Math.max(1, Math.floor(x * scale))),
      );
      const actual = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const size = renderer.bufferSize;
      deepEqual([size.x, size.y], actual);
      deepEqual(viewport, [0, 0, ...actual]);
      draw();
      deepEqual(viewport, [0, 0, ...actual]);
      equal(pageWidth, actual[0]);
    }
  }
});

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
      ...sampleCaps(Math.min(color[0], depth[0]), (_, f) => new Int32Array(formats(f))),
      renderbufferStorage() {
        samples.push(0);
      },
      renderbufferStorageMultisample(_, s, f) {
        samples.push(Math.min(...formats(f).filter((n) => n >= s)));
      },
    }, () => ({}));
    const renderer = rendererFor(gl);
    const target = depthTarget(8, 8, requested);
    target.resolveToCanvas = true;
    renderer.setRenderTarget(target);
    deepEqual(samples, [expected, expected]);
    renderer.setRenderTarget(null);
    target.dispose();
  }
});
