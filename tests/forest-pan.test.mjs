import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { sceneRenderer } = await import('../scenery/render.js');
hooks.deregister();

const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-7, x + ' != ' + y);
function integer(x) {
  near(x, Math.round(x));
  return Math.round(x);
}
const matrix = (c) => new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements;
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

for (const [width, height, bands, top] of [
  [1440, 903, 3, 1.28],
  [1439, 905, 3, 5.75],
  [780, 1688, 3, 4.5],
  [2480, 903, 3, 1.28],
  [1600, 870, 4, 7.5],
  [390, 844, 2, 7.5],
]) {
  test('dry pan covers every sampled texel at ' + width + ' × ' + height + ' and half-height ' + top, () => {
    let clip,
      view,
      enabled = false;
    const gl = mockGL({
      getParameter: (k) => (k === gl.MAX_SAMPLES ? 4 : 8192),
      getInternalformatParameter: () => [4, 2],
      getProgramParameter: (p, k) => k === gl.LINK_STATUS,
      enable(k) {
        if (k === gl.SCISSOR_TEST) enabled = true;
      },
      disable(k) {
        if (k === gl.SCISSOR_TEST) enabled = false;
      },
      viewport(...v) {
        view = v;
      },
      scissor(...v) {
        clip = v;
      },
    });
    const renderer = new WebGLRenderer({ canvas: canvasFor(gl, { width, height }), depth: false });
    renderer.sceneBands = bands;
    renderer.setSize(width, height, false);
    const camera = new T.OrthographicCamera(-1, 1, top, -top, 0.1, 260);
    camera.right = (top * width) / height;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    const scene = new T.Scene(),
      water = new T.Group(),
      markers = new T.Group(),
      marker = new T.Group();
    markers.add(marker);
    marker.visible = false;
    const town = {
      scene: new T.Scene(),
      visible: false,
      prepare() {
        return this.visible;
      },
    };
    const bedDepth = { crop: {}, page: {} };
    const draw = sceneRenderer(renderer, scene, camera, { water, cull() {}, bedDepth }, markers, town);
    const stride = 2 * Math.ceil(width / (2 * bands)),
      full = [0, 0, width, height];
    let cells,
      anchor,
      current,
      piece,
      counts,
      wrapped = 0;
    const render = renderer.render;
    function finish() {
      if (piece) assert.equal(piece.written, piece.area);
      piece = null;
    }
    renderer.render = (root, lens, ...args) => {
      const target = renderer.getRenderTarget(),
        u = root.children[0]?.material?.uniforms;
      if (root === scene) {
        const p = matrix(lens);
        assert.ok(target.resolveDepthBuffer);
        if (!enabled) {
          counts.full++;
          anchor = p;
          cells = [{ box: full, dx: 0, dy: 0 }];
        } else {
          finish();
          counts.parts++;
          assert.deepEqual(clip, view);
          const [x, y, w, h] = clip;
          assert.ok(!x && !y && w <= stride && h <= height && w > 0 && h > 0);
          for (const k of [0, 4, 8]) near(p[k] * w, anchor[k] * width);
          for (const k of [1, 5, 9]) near(p[k] * h, anchor[k] * height);
          const left = integer(((anchor[12] + 1) * width - (p[12] + 1) * w) / 2);
          const bottom = integer(((anchor[13] + 1) * height - (p[13] + 1) * h) / 2);
          piece = { left, bottom, w, h, written: 0 };
        }
      } else if (enabled && u?.depth && target?.samples) {
        // Contact shading samples .047 + 11 * .0135 units away in camera space.
        const [x, y, w, h] = clip;
        assert.equal(target.origin, stride);
        assert.equal(x, y);
        assert.equal(w + 2 * x, piece.w);
        assert.equal(h + 2 * y, piece.h);
        assert.ok(x > (0.1955 * height) / u.span.value);
        piece.pad = x;
      } else if (enabled && u?.image) {
        // A quarter turn acts in UV space. Check both rotated reaches in physical texels.
        const [x, y, w, h] = clip;
        const halo = integer((piece.w - w) / 2);
        assert.equal(h + 2 * halo, piece.h);
        const radius = Math.min(2.46, Math.max(0.554, (0.0123 * height) / u.span.value));
        for (const reach of [2.12, (2.12 * height) / width, (1.196 * width) / height])
          assert.ok(halo - piece.pad > radius * reach);
        assert.deepEqual(view, [x - halo - stride, y - halo, width, height]);
        const dx = piece.left + halo - x,
          dy = piece.bottom + halo - y;
        near(dx % width, 0);
        near(dy % height, 0);
        const box = overlap(full, [x, y, x + w, y + h]);
        assert.ok(area(box));
        piece.area = w * h;
        piece.written += area(box);
        cells = overwrite(cells, box, dx, dy);
        if (x < 0 || y < 0) wrapped++;
      } else if (u?.layer?.value === -2) {
        finish();
        counts.direct++;
        assert.equal(target, null);
        assert.equal(u.image.value.wrapS, T.RepeatWrapping);
        assert.equal(u.image.value.wrapT, T.RepeatWrapping);
        const scale = u.offset.value.z;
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
        const [l, r] = limits(12, width, u.offset.value.x),
          [b, t] = limits(13, height, u.offset.value.y);
        const sample = [l, b, r, t];
        let covered = 0;
        for (const {
          box: [x, y, right, end],
          dx,
          dy,
        } of cells)
          covered += area(overlap(sample, [x + dx, y + dy, right + dx, end + dy]));
        assert.equal(covered, area(sample));
      } else if (root === town.scene || root.children.includes(markers)) counts.live++;
      render(root, lens, ...args);
    };
    const pitch = (48.6 * Math.PI) / 180,
      eye = 130 * Math.cos(pitch) * Math.SQRT1_2;
    let across = 0,
      down = 0;
    function move(dx, dy, drag = true, pinch = false) {
      const scale = ((2 * top) / height) * Math.SQRT1_2;
      across += dx * scale;
      down += (dy * scale) / Math.sin(pitch);
      const x = 29 + across - down,
        z = 5 - across - down;
      camera.position.set(x + eye, 130 * Math.sin(pitch), z + eye);
      camera.lookAt(x, 0, z);
      camera.updateMatrixWorld();
      current = matrix(camera);
      counts = { full: 0, parts: 0, direct: 0, live: 0 };
      draw(null, drag, pinch);
      assert.deepEqual(matrix(camera), current);
      assert.equal(renderer.getRenderTarget(), null);
      assert.ok(!enabled && renderer.autoClear);
      assert.deepEqual(view, full);
      return counts;
    }
    move(0, 0, false);
    for (let i = 0; i < 210; i++) {
      const speed = i < 150 ? 0.0085 : 0.078;
      assert.equal(move(Math.cos(0.34 * i) * width * speed, Math.sin(0.21 * i) * height * speed).direct, 1);
    }
    assert.ok(wrapped > 0);
    // A repeated input can arrive while a strip is unfinished. Live overlays need real depth.
    for (const kind of ['placement', 'town', 'pinch']) {
      move(0, 0, false);
      move(0.003 * width, 0);
      assert.equal(move(0.014 * width, 0).parts, 1);
      marker.visible = kind === 'placement';
      town.visible = kind === 'town';
      const next = move(0, 0, true, kind === 'pinch');
      assert.equal(next.full, bands);
      assert.equal(next.live, kind === 'pinch' ? 0 : bands);
      assert.equal(next.direct, 0);
      marker.visible = town.visible = false;
    }
    move(0, 0, false);
    near(bedDepth.crop.value.z, 1);
    // A slow change of focal scale must not build a new scrolling image on every step.
    for (let i = 1; i <= 20; i++) {
      camera.top = top * (1 + 0.001 * i);
      camera.bottom = -camera.top;
      camera.right = (camera.top * width) / height;
      camera.left = -camera.right;
      camera.updateProjectionMatrix();
      assert.equal(move(0.001 * width, 0).direct, 0);
    }
  });
}
