import {
  test, equal, deepEqual, notEqual, ok, T, mockGL, ortho, sceneryFixture, aimCamera, resizeView,
  depthTarget, frameGL, trackedHandles, canvasFor, WebGLRenderer, sampleCaps, mapView, watchPass,
  bandCounts, bandStride, boxTown, cameraAt, viewFrustum, rendererFor,
} from './graphics.mjs';

const near = (a, b) => ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

for (const sheets of bandCounts)
  test(
    sheets +
      ' camera bands cover every destination once and retain terrain depth on both pan directions and resize',
    () => checkBands(sheets),
  );

const layerAt = (column, stride) => Math.max(0, Math.floor((column - 0.5) / stride));

test('live town bands keep the same frustum and repaint an opaque page before any partial update', () => {
  const town = boxTown(1), { scene, box } = town, camera = cameraAt(0, 0);
  for (let k = 0; k < 49; k++) {
    const part = new T.Mesh(box.geometry, box.material);
    part.position.set((k % 7 - 3) * 11, k % 5, Math.floor(k / 7) * 9 - 27);
    part.frustumCulled = k % 9 !== 0;
    part.userData.fixed = true;
    if (k === 24) part.userData.liveStart = 2;
    scene.add(part);
  }
  scene.drawn = scene.children;
  scene.matrixWorldAutoUpdate = false;
  let clipped = 0, shown = 0, alpha, writes;
  const { gl, state } = frameGL({
    clearColor(r, g, b, a) { alpha = a; },
    colorMask(r, g, b, a) { writes = a; },
    clear() {
      if (state.draw) state.draw.opaque = writes && alpha === 1;
    },
    drawElementsInstanced() {
      if (state.draw && writes) state.draw.opaque = false;
    },
    blitFramebuffer() {
      const { read, draw } = state;
      if (!draw) {
        ok(read.opaque && !state.clipped);
        shown++;
      } else {
        if (state.clipped && read.opaque) clipped++;
        draw.opaque = read.opaque && (!state.clipped || draw.opaque);
      }
    },
  }, () => ({}));
  const renderer = rendererFor(gl, { width: 1439, height: 903 }, { alpha: true });
  const paint = mapView(renderer, camera, { town });
  const render = renderer.render;
  renderer.render = (s, c, casters, clip, base, list) => {
    if (s === scene && !base) {
      const expected = [], frustum = renderer.clipBand(viewFrustum(c));
      scene.drawn.forEach((o, k) => {
        if (base === false && o.userData.fixed && !o.userData.liveStart) return;
        if (!o.frustumCulled || frustum.intersectsObject(o)) expected.push(k);
      });
      deepEqual(list, expected);
    }
    render(s, c, casters, clip, base, list);
  };
  for (const zoom of [25.5, 24, 31.35, 7, 25.5]) {
    resizeView(camera, zoom, 1439, 903);
    const before = shown;
    for (const x of [0, 0, 0, 0.4, -1.6, -1.6, -1.6, -1.6]) {
      aimCamera(camera, x);
      scene.userData.lightTick = (scene.userData.lightTick || 0) + 1;
      paint();
    }
    equal(shown > before, zoom >= 25.5);
  }
  ok(clipped > 0);
});

function checkBands(sheets) {
  let depth, color, rt, dx, dy, sceneDepth, shown, flat;
  let screens = 0,
    overlays = 0,
    positive = 0,
    negative = 0,
    partial = 0,
    staged = 0,
    arrays = 0;
  const buffers = new Set(),
    textures = new Set(),
    frames = new Set();
  function attach(k, slot, type, buffer) {
    state.draw[slot] = buffer;
  }
  function store(k, m, format, w, h, layers) {
    Object.assign(state.tex, { format, w, h, n: 1, layers });
  }
  const { gl, state } = frameGL({
    ...trackedHandles({ Texture: textures, Renderbuffer: buffers, Framebuffer: frames }),
    getInternalformatParameter: () => new Int32Array([4, 2]),
    texStorage2D: store,
    texStorage3D: store,
    renderbufferStorage(k, format, w, h) {
      gl.renderbufferStorageMultisample(k, 1, format, w, h);
    },
    renderbufferStorageMultisample(k, n, format, w, h) {
      ok(w > 0 && h > 0);
      Object.assign(state.store, { format, w, h, n });
    },
    framebufferTexture2D: attach,
    framebufferRenderbuffer: attach,
    checkLayer: (texture, i) => ok(i < texture.layers),
    blitFramebuffer(l, t, r, b, x, y, u, v, mask, filter) {
      const { read, draw } = state;
      ok(!state.clipped);
      equal(gl.NEAREST, filter);
      notEqual(read, draw);
      const { width: w, height: h } = canvas;
      if (!draw || read.layer != null) {
        equal(mask, gl.COLOR_BUFFER_BIT);
        if (draw) equal(draw.layer, 0);
        const stride = bandStride(w, sheets);
        equal(read[gl.COLOR_ATTACHMENT0].n, 1);
        equal(x, draw ? flat : shown);
        ok(x < u && u <= w && x - l === read.layer * stride);
        deepEqual([r - l, t, y, b, v], [u - x, 0, 0, h, h]);
        equal(layerAt(x, stride), read.layer);
        equal(layerAt(u - 1, stride), read.layer);
        if (draw) flat = u;
        else shown = u;
        return;
      }
      equal(mask, sceneDepth ? 3 : 1);
      for (const a of [gl.COLOR_ATTACHMENT0, ...(sceneDepth ? [gl.DEPTH_ATTACHMENT] : [])]) {
        const src = read[a],
          dst = draw[a];
        notEqual(src, dst);
        equal(dst.n, 1);
        equal(src.format, dst.format);
        ok(l >= 0 && r <= src.w && t === 0 && b === src.h);
        ok(x >= 0 && u <= dst.w && y === 0 && v === dst.h);
        ok(r - l === u - x && v === b && b === h);
        if (src.n > 1) deepEqual([l, t, r, b], [x, y, u, v]);
      }
      const target = draw[gl.COLOR_ATTACHMENT0];
      if (!textures.has(target)) {
        staged++;
        return;
      }
      const layer = draw.layer || 0,
        stride = target.w - 2;
      for (let i = x; i < u; i++) {
        const physical = i + layer * stride;
        if (target.layers) {
          if (physical >= w || layerAt(physical, stride) !== layer) continue;
          arrays++;
        }
        (sceneDepth ? depth : color)[physical]++;
      }
    },
  }, () => ({}));
  const canvas = canvasFor(gl, { width: 1, height: 1 });
  const renderer = new WebGLRenderer({ canvas, depth: false });
  renderer.sceneBands = sheets;
  const scene = new T.Scene(),
    meadow = sceneryFixture(true),
    camera = ortho(32, 24);
  scene.background = new T.Color(0x122117);
  const paint = mapView(renderer, camera, { scene, meadow });
  let restoreOrigin;
  watchPass(renderer, (s, camera, uniforms, active) => {
    if (!active?.samples) return;
    const { width: w, height: h } = canvas;
    const { clip, viewport, draw } = state;
    rt = active;
    const origin = rt.origin || 0;
    sceneDepth = rt.resolveDepthBuffer;
    if (s === scene && state.clipped) {
      partial++;
      deepEqual(clip, viewport);
      const [left, t, m, n] = clip,
        l = origin + left;
      ok(left >= 0 && t >= 0 && m > 0 && n > 0 && l + m <= w && t + n <= h);
      ok(l + m + dx <= 0 || l + dx >= w || t + n + dy <= 0 || t + dy >= h);
      return;
    }
    near(viewport[0], -origin);
    deepEqual(viewport.slice(1), [0, w, h]);
    if (!uniforms?.offset) {
      if (s.children[0] === meadow.air) {
        overlays++;
        equal(origin, restoreOrigin);
      }
      return;
    }
    if (!sceneDepth) {
      screens++;
      restoreOrigin = origin;
      return;
    }
    const o = uniforms.offset.value;
    dx = Math.round(o.x * w);
    dy = Math.round(o.y * h);
    near(dx, w * o.x);
    near(dy, h * o.y);
    near(o.z, 1);
    if (dx < 0) negative++;
    if (dx > 0) positive++;
    const stride = rt.band - 2;
    for (let i = origin; i < Math.min(w, origin + draw[gl.COLOR_ATTACHMENT0].w); i++) {
      if (layerAt(i, stride) * stride !== origin) continue;
      const old = i + dx;
      if (old < 0 || old >= w) continue;
      equal(depth[old], 0, `pan reads overwritten column ${old} for ${i} + ${dx}`);
    }
  });
  for (const [width, height] of [
    [1440, 903],
    [1439, 739],
    [1025, 777],
    [390, 844],
    [63, 47],
    [1, 1],
    [126, 82],
  ]) {
    renderer.setSize(width, height);
    for (const zoom of [31.35, 16, 15.99, 1.28]) {
      resizeView(camera, zoom, width, height);
      for (let i = 0; i < 55; i++) {
        shown = flat = 0;
        depth = new Uint8Array(width);
        color = new Uint8Array(width);
        const x = Math.sin(i * 0.72) * 0.15 * camera.right,
          z = Math.cos(i * 0.91) * 0.11 * zoom;
        aimCamera(camera, x, z);
        const p = camera.projectionMatrix.clone();
        renderer.sceneSamples = i % 19 < 9 ? 4 : 2;
        paint();
        equal(rt.samples, renderer.sceneSamples);
        equal(buffers.size, 2);
        for (const rb of buffers) equal(rb.n, renderer.sceneSamples);
        equal(renderer.getRenderTarget(), null);
        ok(!state.clipped && renderer.autoClear && p.equals(camera.projectionMatrix));
        deepEqual(state.viewport, [0, 0, width, height]);
        ok(color.every((n) => n === 1));
        equal(shown, zoom > 25 ? width : 0);
        ok(!flat || flat === width);
        if (zoom >= 16) equal(flat, depth[0] ? width : 0);
        if (zoom === 1.28) equal(flat, 0);
        ok(depth.every((n) => n === 1) || depth.every((n) => n === 0));
      }
    }
    ok(buffers.size <= 4 && frames.size === sheets + 2 && textures.size === 3);
  }
  equal(screens, overlays);
  ok(negative > 20 && positive > 20 && partial > 100 && screens > 2000);
  ok(staged > 100 || arrays > 100);
}

test('both band attachments accept the same sample count, including unsupported 2× and mobile resizes', () => {
  for (const [requested, max, depth, expected] of [
    [4, 4, [4, 2], 4],
    [2, 4, [4, 2], 2],
    [2, 4, [4], 4],
    [4, 2, [2], 2],
    [4, 0, [], 1],
  ]) {
    const storage = [],
      arrays = [],
      binds = [];
    const gl = mockGL({
      ...sampleCaps(max, (_, f) => new Int32Array(f === gl.RGBA8 ? [4, 2] : depth)),
      texStorage3D(k, m, f, w, h, n) {
        equal(k, gl.TEXTURE_2D_ARRAY);
        arrays.push([w, h, n]);
      },
      framebufferTextureLayer(k, a, t, m, i) {
        binds.push([a, i]);
      },
      renderbufferStorageMultisample(k, s, f, w, h) {
        storage.push([s, w, h]);
      },
      renderbufferStorage(k, f, w, h) {
        storage.push([1, w, h]);
      },
    }, () => ({}));
    const canvas = canvasFor(gl);
    const renderer = new WebGLRenderer({ canvas, depth: false });
    const target = depthTarget(1, 1, requested, 2);
    for (const [cssW, cssH, ratio] of [
      [1150, 723, 1.25],
      [393, 852, 1.5],
      [807, 390, 2],
      [431, 903, 1.75],
      [1439, 903, 1],
    ]) {
      const w = Math.floor(cssW * ratio),
        h = Math.floor(cssH * ratio),
        a = 2 * Math.ceil(w / 4) + 2;
      renderer.setSize(cssW, cssH, ratio);
      deepEqual([canvas.width, canvas.height], [w, h]);
      target.setSize(w, h);
      renderer.setRenderTarget(target);
      const buffer = [expected, a, h], texture = [a, h, 2];
      deepEqual(storage.splice(0), [buffer, buffer]);
      deepEqual(arrays.splice(0), [texture, texture]);
      deepEqual(
        binds.splice(0),
        [0, 1].flatMap((i) => [
          [gl.COLOR_ATTACHMENT0, i],
          [gl.DEPTH_ATTACHMENT, i],
        ]),
      );
      const camera = ortho(10, 10, 260, 1);
      camera.updateMatrixWorld();
      for (const x of [0, a - 2]) {
        renderer.nextBand(x);
        const frustum = renderer.clipBand(new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix));
        const [right, left] = frustum.planes;
        near(left.constant, 10 - (20 * x) / w);
        near(right.constant, 20 * Math.min(1, (x + a) / w) - 10);
      }
      renderer.setRenderTarget(null);
    }
    target.dispose();
  }
});

test('both taps of a linear lookup remain inside the selected layer across the seam and odd-width padding', () => {
  const f = Math.fround;
  for (const sheets of bandCounts)
    for (let w = 1; w <= 8192; w++) {
      const stride = bandStride(w, sheets),
        extent = stride + 2;
      for (let k = 0; k <= sheets; k++)
        for (const d of [-4, -1, -0.51, -0.5, -0.25, -0.001, 0, 0.001, 0.25, 0.5, 0.51, 1, 4]) {
          const u = f((Math.min(k * stride + 1, w - 0.5) + d) / w),
            x = Math.min(f(u * w), w - 0.5),
            layer = Math.max(0, Math.floor(f((x - 1) / stride)));
          ok(layer < sheets);
          const local = f((x - layer * stride) * f(1 / extent)) * extent;
          ok(Math.abs(local + layer * stride - x) < 0.001);
          if (layer) ok(local > 0.5);
          else ok(local < extent - 0.5);
          if (x >= 0.5 && x < w - 0.5) {
            const first = Math.floor(x - 0.5) - layer * stride;
            ok(first >= 0 && first + 1 < extent);
          }
        }
    }
});

test('large whole-texel pans retain every source row until read and resolve only the exposed MSAA strips', () => {
  const w = 3181, h = 1603, bands = 3;
  const frames = new Set(), stores = new Set();
  let dx, dy, copied, area, edge, shifts = 0;
  const { gl, state } = frameGL({
    ...trackedHandles({ Renderbuffer: stores, Framebuffer: frames }),
    renderbufferStorage(k, format, width, height) {
      Object.assign(state.store, { width, height, format });
    },
    framebufferRenderbuffer(k, slot, type, buffer) {
      state.draw[slot] = buffer;
    },
    blitFramebuffer(l, t, r, b, x, y, u, v, mask, filter) {
      if (mask !== 3 || !copied) return;
      const { read, draw, viewport, clipped, clip } = state;
      const src = read[gl.DEPTH_ATTACHMENT], dst = draw.layer;
      if (clipped) {
        deepEqual(clip, viewport);
        deepEqual([l, t, r, b], [x, y, u, v]);
        const [left, bottom, m, n] = clip;
        const leftWorld = left + dst * bandStride(w, bands);
        ok(leftWorld + m + dx <= 0 || leftWorld + dx >= w || bottom + n + dy <= 0 || bottom + dy >= h);
        edge += m * n;
        return;
      }
      if (!src?.height) return;
      equal(filter, gl.NEAREST);
      deepEqual([l, t, x, r, b], [0, 0, 0, u, v - y]);
      const stride = bandStride(w, bands);
      near(viewport[0], -dst * stride);
      near(viewport[1], -y);
      deepEqual(viewport.slice(2), [w, h]);
      ok(u === src.width && b <= src.height && y >= 0 && y < v && v <= h);
      const rows = copied[dst];
      for (let row = y; row < v; row++) {
        equal(rows[row], 0);
        if (row + dy >= 0 && row + dy < h) equal(rows[row + dy], 0);
      }
      rows.fill(1, y, v);
      area += (v - y) * Math.min(u, w - dst * stride);
    },
  }, () => ({}));
  const renderer = rendererFor(gl, { width: w, height: h });
  renderer.sceneBands = bands;
  const camera = ortho(24 * w / h, 24);
  const paint = mapView(renderer, camera, { meadow: sceneryFixture(true) });
  watchPass(renderer, (s, c, uniforms, rt) => {
    if (!rt?.resolveDepthBuffer || !uniforms?.offset) return;
    dx = Math.round(uniforms.offset.value.x * w);
    dy = Math.round(uniforms.offset.value.y * h);
  });
  for (let i = 0; i < 44; i++) {
    area = edge = 0;
    copied = Array.from({ length: bands }, () => new Uint8Array(h));
    aimCamera(camera, 4 * Math.sin(i * 0.73), 2 * Math.cos(i * 0.93));
    paint();
    if (!area) continue;
    shifts++;
    ok(copied.every(rows => rows.every(Boolean)));
    ok(edge >= Math.abs(dx) * h + Math.abs(dy) * (w - Math.abs(dx)));
    equal(stores.size, 4);
    deepEqual(state.viewport, [0, 0, w, h]);
    ok(!state.clipped && !state.read && !state.draw);
  }
  ok(shifts > 8);
  renderer.setSize(800, 600);
  paint();
  equal(stores.size, 2);
  equal(frames.size, bands + 2);
});
