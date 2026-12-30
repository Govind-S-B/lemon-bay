import {
  test, equal, deepEqual, ok, T, rendererFor, ortho, pitch, aimCamera, resizeView,
  viewProjection, markerFixture, frameGL, mapView, watchPass, bandStride,
} from './graphics.mjs';

const near = (x, y) => ok(Math.abs(x - y) < 1e-7, x + ' != ' + y);
function integer(x) {
  near(x, Math.round(x));
  return Math.round(x);
}
const area = ([x, y, r, t]) => Math.max(0, r - x) * Math.max(0, t - y);
const overlap = (a, b) => [
  Math.max(a[0], b[0]),
  Math.max(a[1], b[1]),
  Math.min(a[2], b[2]),
  Math.min(a[3], b[3]),
];

// Each rectangle owns a physical texture region and its translation into the original camera grid.
// Split only at actual writes. No knowledge of the renderer's scheduling or cache indices is needed.
function overwrite(cells, box, dx, dy) {
  const next = [{ box, dx, dy }];
  for (const cell of cells) {
    const [x, y, r, t] = cell.box,
      cut = overlap(box, cell.box);
    if (!area(cut)) {
      next.push(cell);
      continue;
    }
    const [a, b, c, d] = cut;
    for (const piece of [
      [x, y, r, b],
      [x, d, r, t],
      [x, b, a, d],
      [c, b, r, d],
    ])
      if (area(piece)) next.push({ ...cell, box: piece });
  }
  return next;
}

function panRig(width, height, bands, top) {
  let storeWidth, storeHeight, painted, raw;
  const { gl, state } = frameGL({
    texStorage3D(k, m, format, w, h, layers) { state.tex.layers = layers; },
    checkLayer(tex, i) { ok(i < tex.layers); },
    framebufferRenderbuffer(k, slot, type, buffer) { state.draw[slot] = buffer; },
    blitFramebuffer(l, t, r, b, x, y, u, v, mask) {
      if (!state.clipped) return;
      const tex = state.draw[gl.COLOR_ATTACHMENT0];
      equal(tex.layers, 1);
      if (mask === 3) raw = tex;
      else equal(tex, raw);
    },
    texParameteri(_, key, value) { state.tex[key] = value; },
    renderbufferStorageMultisample(k, samples, format, w, h) {
      storeWidth = w;
      storeHeight = h;
    },
  });
  const renderer = rendererFor(gl, { width, height }, { depth: false });
  renderer.sceneBands = bands;
  renderer.setSize(width, height);
  const camera = ortho(1, top);
  resizeView(camera, top, width, height);
  const scene = new T.Scene();
  const { markers, mark } = markerFixture();
  const town = {
    scene: new T.Scene(),
    visible: false,
    prepare() { return this.visible; },
  };
  const stats = { wrapped: 0 };
  const draw = mapView(renderer, camera, { scene, markers, town });
  const stride = bandStride(width, bands),
    full = [0, 0, width, height];
  let cells,
    anchor,
    current,
    piece,
    counts;
  function finish() {
    if (piece) equal(piece.written, piece.area);
    piece = null;
  }
  watchPass(renderer, (root, lens, u, target) => {
    const { clip, viewport, clipped } = state;
    const [x, y, w, h] = clip ?? [];
    if (u?.offset) stats.crop = u.offset.value;
    if (target?.texture.tileable) painted = state.draw[gl.COLOR_ATTACHMENT0];
    if (root === scene) {
      const p = viewProjection(lens).elements;
      ok(target.resolveDepthBuffer);
      if (!clipped) {
        equal(storeHeight, height);
        equal(target.texture.sheets, bands);
        equal(target.depthTexture.sheets, bands);
        counts.full++;
        anchor = p;
        cells = [{ box: full, dx: 0, dy: 0 }];
      } else {
        finish();
        counts.parts++;
        deepEqual(clip, viewport);
        equal(target.texture.sheets, 2);
        equal(target.depthTexture.sheets, 1);
        ok(storeHeight < height && (height - storeHeight) % 2 === 0);
        ok(!x && !y && w <= storeWidth && storeWidth <= stride && h <= storeHeight && w > 0 && h > 0);
        for (const k of [0, 4, 8]) near(p[k] * w, anchor[k] * width);
        for (const k of [1, 5, 9]) near(p[k] * h, anchor[k] * height);
        const left = integer(((anchor[12] + 1) * width - (p[12] + 1) * w) / 2);
        const bottom = integer(((anchor[13] + 1) * height - (p[13] + 1) * h) / 2);
        piece = { left, bottom, w, h, written: 0 };
      }
    } else if (clipped && u?.depth && target?.samples) {
      // Contact shading samples .047 + 11 * .0135 units away in camera space.
      // The raw layer must not be attached while the shader reads it.
      ok(raw && state.draw[gl.COLOR_ATTACHMENT0] !== raw);
      equal(target.origin, stride);
      equal(x, y);
      equal(w + 2 * x, piece.w);
      equal(h + 2 * y, piece.h);
      ok(x > (0.1955 * height) / u.span.value);
      piece.pad = x;
    } else if (clipped && u?.image) {
      // A quarter turn acts in UV space. Check both rotated reaches in physical texels.
      const halo = integer((piece.w - w) / 2);
      equal(h + 2 * halo, piece.h);
      const radius = Math.min(2.46, Math.max(0.554, (0.0123 * height) / u.span.value));
      for (const reach of [2.12, (2.12 * height) / width, (1.196 * width) / height])
        ok(halo - piece.pad > radius * reach);
      deepEqual(viewport, [x - halo - stride, y - halo, width, height]);
      const dx = piece.left + halo - x,
        dy = piece.bottom + halo - y;
      near(dx % width, 0);
      near(dy % height, 0);
      const box = overlap(full, [x, y, x + w, y + h]);
      ok(area(box));
      piece.area = w * h;
      piece.written += area(box);
      cells = overwrite(cells, box, dx, dy);
      if (x < 0 || y < 0) stats.wrapped++;
    } else if (u?.layer?.value === -2) {
      finish();
      counts.direct++;
      equal(target, null);
      ok(u.image.value.tileable);
      equal(painted.TEXTURE_WRAP_S, gl.REPEAT);
      equal(painted.TEXTURE_WRAP_T, gl.REPEAT);
      equal(painted.TEXTURE_MAG_FILTER, gl.LINEAR);
      const { x: u0, y: v0, z: scale } = u.offset.value;
      near(scale, 0.945);
      // Include both bilinear neighbours of the outer correction taps.
      function limits(k, n, offset) {
        const origin = ((1 - scale + anchor[k] - current[k] * scale) * n) / 2;
        integer(offset - origin / n);
        return [
          Math.floor(origin + 0.5 * scale - 0.5) - 1,
          Math.floor(origin + (n - 0.5) * scale - 0.5) + 3,
        ];
      }
      const [l, r] = limits(12, width, u0), [b, t] = limits(13, height, v0);
      const sample = [l, b, r, t];
      let covered = 0;
      for (const { box: [x, y, right, end], dx, dy } of cells)
        covered += area(overlap(sample, [x + dx, y + dy, right + dx, end + dy]));
      equal(covered, area(sample));
    } else if (root === town.scene || root.children.includes(markers)) counts.live++;
  });
  const worldPerPixel = 2 * top / height * Math.SQRT1_2;
  let across = 0, down = 0;
  function move(dx, dy, drag = true, pinch = false) {
    across += dx * worldPerPixel;
    down += dy * worldPerPixel / Math.sin(pitch);
    aimCamera(camera, 29 + across - down, 5 - across - down);
    current = viewProjection(camera).elements;
    counts = { full: 0, parts: 0, direct: 0, live: 0 };
    draw(null, drag, pinch);
    deepEqual(viewProjection(camera).elements, current);
    equal(renderer.getRenderTarget(), null);
    ok(!state.clipped && renderer.autoClear);
    deepEqual(state.viewport, full);
    return counts;
  }
  return { camera, mark, town, move, stats };
}

for (const [width, height, bands, top] of [
  [1440, 903, 3, 1.28],
  [1439, 905, 3, 5.75],
  [780, 1688, 3, 4.5],
  [2480, 903, 3, 1.28],
  [1600, 870, 4, 7.5],
  [390, 844, 2, 7.5],
]) {
  test(`dry pan covers every sampled texel at ${width} × ${height} and half-height ${top}`, () => {
    const { camera, mark, town, move, stats } = panRig(width, height, bands, top);
    move(0, 0, false);
    for (let i = 0; i < 210; i++) {
      const speed = i < 150 ? 0.0085 : 0.078;
      equal(move(Math.cos(0.34 * i) * width * speed, Math.sin(0.21 * i) * height * speed).direct, 1);
    }
    ok(stats.wrapped > 0);
    // A repeated input can arrive while a strip is unfinished. Live overlays need real depth.
    for (const kind of ['placement', 'town', 'pinch']) {
      move(0, 0, false);
      move(0.003 * width, 0);
      equal(move(0.014 * width, 0).parts, 1);
      mark.visible = kind === 'placement';
      town.visible = kind === 'town';
      const next = move(0, 0, true, kind === 'pinch');
      equal(next.full, bands);
      equal(next.live, kind === 'pinch' ? 0 : bands);
      equal(next.direct, 0);
      mark.visible = town.visible = false;
    }
    move(0, 0, false);
    near(stats.crop.z, 1);
    // A slow change of focal scale must not build a new scrolling image on every step.
    for (let i = 1; i <= 20; i++) {
      resizeView(camera, top * (1 + 0.001 * i), width, height);
      equal(move(0.001 * width, 0).direct, 0);
    }
  });
}
