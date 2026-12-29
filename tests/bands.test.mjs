import { test, assert, mapThree, mockGL, canvasFor } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { WebGLRenderer } = await import('../engine.js');
const { sceneRenderer } = await import('../scenery/render.js');
hooks.deregister();

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);

for (const sheets of [2, 3, 4, 5, 6, 7, 8])
  test(
    sheets +
      ' camera bands cover every destination once and retain bed depth on both pan directions and resize',
    () => {
      let draw, read, tex, store, viewport, scissor, clip, depth, color, rt, dx, dy, sceneDepth;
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
      const allocate = (set) => {
        const o = {};
        set.add(o);
        return o;
      };
      const remove = (set, o) => assert.ok(set.delete(o));
      const canvas = {
        width: 1,
        height: 1,
        addEventListener() {},
        getContext() {
          return gl;
        },
      };
      const gl = mockGL({
        COLOR_BUFFER_BIT: 1,
        DEPTH_BUFFER_BIT: 2,
        getParameter: (k) => (k === gl.MAX_SAMPLES ? 4 : 8192),
        getInternalformatParameter: () => new Int32Array([4, 2]),
        getProgramParameter: (p, k) => (k === gl.LINK_STATUS ? 1 : 0),
        createTexture: () => allocate(textures),
        deleteTexture: (t) => remove(textures, t),
        createRenderbuffer: () => allocate(buffers),
        deleteRenderbuffer: (t) => remove(buffers, t),
        createFramebuffer: () => allocate(frames),
        deleteFramebuffer: (t) => remove(frames, t),
        bindFramebuffer(k, b) {
          if (k !== gl.DRAW_FRAMEBUFFER) read = b;
          if (k !== gl.READ_FRAMEBUFFER) draw = b;
        },
        bindTexture(k, b) {
          tex = b;
        },
        bindRenderbuffer(k, b) {
          store = b;
        },
        texStorage2D(k, m, format, w, h) {
          Object.assign(tex, { format, w, h, n: 1 });
        },
        texStorage3D(k, m, format, w, h, layers) {
          Object.assign(tex, { format, w, h, n: 1, layers });
        },
        renderbufferStorage(k, format, w, h) {
          gl.renderbufferStorageMultisample(k, 1, format, w, h);
        },
        renderbufferStorageMultisample(k, n, format, w, h) {
          assert.ok(w > 0 && h > 0);
          Object.assign(store, { format, w, h, n });
        },
        framebufferTexture2D(k, a, t, b) {
          draw[a] = b;
        },
        framebufferTextureLayer(k, a, b, level, i) {
          assert.ok(i < b.layers);
          draw[a] = b;
          draw.layer = i;
        },
        framebufferRenderbuffer(k, a, t, b) {
          draw[a] = b;
        },
        viewport(...r) {
          viewport = r;
        },
        enable(k) {
          if (k === gl.SCISSOR_TEST) scissor = true;
        },
        disable(k) {
          if (k === gl.SCISSOR_TEST) scissor = false;
        },
        scissor(...r) {
          clip = r;
        },
        blitFramebuffer(l, t, r, b, x, y, u, v, mask, filter) {
          assert.ok(!scissor);
          assert.equal(gl.NEAREST, filter);
          assert.notEqual(read, draw);
          const w = canvas.width,
            h = canvas.height;
          assert.equal(mask, sceneDepth ? 3 : 1);
          for (const a of [gl.COLOR_ATTACHMENT0, ...(sceneDepth ? [gl.DEPTH_ATTACHMENT] : [])]) {
            const src = read[a],
              dst = draw[a];
            assert.notEqual(src, dst);
            assert.equal(dst.n, 1);
            assert.equal(src.format, dst.format);
            assert.ok(l >= 0 && r <= src.w && t === 0 && b === src.h);
            assert.ok(x >= 0 && u <= dst.w && y === 0 && v === dst.h);
            assert.ok(r - l === u - x && v === b && b === h);
            if (src.n > 1) assert.deepEqual([l, t, r, b], [x, y, u, v]);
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
              if (physical >= w || Math.max(0, Math.floor((physical - 0.5) / stride)) !== layer) continue;
              arrays++;
            }
            (sceneDepth ? depth : color)[physical]++;
          }
        },
      }, () => ({}));
      const renderer = new WebGLRenderer({ canvas, depth: false });
      renderer.sceneBands = sheets;
      const scene = new T.Scene(),
        water = new T.Group(),
        camera = new T.OrthographicCamera(-32, 32, 24, -24, 0.1, 260);
      scene.background = new T.Color(0x122117);
      water.add(new T.Group()); // The overlay stays active even when no workshop fills that band.
      const bedDepth = { crop: {}, page: {} };
      const paint = sceneRenderer(renderer, scene, camera, { water, cull() {}, bedDepth }, new T.Group());
      const pitch = (48.6 * Math.PI) / 180,
        r = 130 * Math.cos(pitch) * Math.SQRT1_2,
        render = renderer.render;
      let originalCrop;
      renderer.render = (s, c, ...rest) => {
        const active = renderer.getRenderTarget(),
          w = canvas.width,
          h = canvas.height;
        if (active?.samples) {
          rt = active;
          const origin = rt.origin || 0;
          sceneDepth = rt.resolveDepthBuffer;
          if (s === scene && scissor) {
            partial++;
            assert.deepEqual(clip, viewport);
            const [left, t, m, n] = clip,
              l = origin + left;
            assert.ok(left >= 0 && t >= 0 && m > 0 && n > 0 && l + m <= w && t + n <= h);
            assert.ok(l + m + dx <= 0 || l + dx >= w || t + n + dy <= 0 || t + dy >= h);
          } else {
            near(viewport[0], -origin);
            assert.deepEqual(viewport.slice(1), [0, w, h]);
            if (s.children[0]?.material?.uniforms?.offset) {
              const o = bedDepth.crop.value;
              if (sceneDepth) {
                dx = Math.round(o.x * w);
                dy = Math.round(o.y * h);
                near(dx, w * o.x);
                near(dy, h * o.y);
                near(o.z, 1);
                if (dx < 0) negative++;
                if (dx > 0) positive++;
                for (let i = origin; i < Math.min(w, origin + draw[gl.COLOR_ATTACHMENT0].w); i++) {
                  if (Math.max(0, Math.floor((i - 0.5) / (rt.band - 2))) * (rt.band - 2) !== origin) continue;
                  const old = Math.max(0, Math.min(w - 1, i + dx));
                  if (i + dx < 0 || i + dx >= w) continue;
                  assert.equal(depth[old], 0, `pan reads overwritten column ${old} for ${i} + ${dx}`);
                }
              } else {
                screens++;
                originalCrop = o.clone();
              }
            } else if (s.children[0] === water) {
              overlays++;
              near(bedDepth.crop.value.x, originalCrop.x + (origin * originalCrop.z) / w);
            }
          }
        }
        render(s, c, ...rest);
      };
      for (const [width, height] of [
        [1440, 903],
        [1439, 739],
        [1025, 777],
        [390, 844],
        [63, 47],
        [1, 1],
        [126, 82],
      ]) {
        renderer.setSize(width, height, false);
        for (const zoom of [31.35, 16, 15.99, 1.28]) {
          camera.top = zoom;
          camera.bottom = -zoom;
          camera.right = (zoom * width) / height;
          camera.left = -camera.right;
          camera.updateProjectionMatrix();
          for (let i = 0; i < 55; i++) {
            depth = new Uint8Array(width);
            color = new Uint8Array(width);
            const x = Math.sin(i * 0.72) * 0.15 * camera.right,
              z = Math.cos(i * 0.91) * 0.11 * zoom;
            camera.position.set(x + r, 130 * Math.sin(pitch), z + r);
            camera.lookAt(x, 0, z);
            camera.updateMatrixWorld();
            const p = camera.projectionMatrix.clone();
            renderer.sceneSamples = i % 19 < 9 ? 4 : 2;
            paint();
            assert.equal(rt.samples, renderer.sceneSamples);
            assert.equal(buffers.size, 2);
            for (const rb of buffers) assert.equal(rb.n, renderer.sceneSamples);
            assert.equal(renderer.getRenderTarget(), null);
            assert.ok(!scissor && renderer.autoClear && p.equals(camera.projectionMatrix));
            assert.deepEqual(viewport, [0, 0, width, height]);
            assert.ok(color.every((n) => n === 1));
            assert.ok(depth.every((n) => n === 1) || depth.every((n) => n === 0));
          }
        }
        assert.ok(buffers.size <= 4 && frames.size === sheets + 2 && textures.size === 3);
      }
      assert.equal(screens, overlays);
      assert.ok(negative > 20 && positive > 20 && partial > 100 && screens > 2000);
      assert.ok(staged > 100 || arrays > 100);
    },
  );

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
      getParameter: (k) => (k === gl.MAX_SAMPLES ? max : 8192),
      getInternalformatParameter: (k, f) => new Int32Array(f === gl.RGBA8 ? [4, 2] : depth),
      texStorage3D(k, m, f, w, h, n) {
        assert.equal(k, gl.TEXTURE_2D_ARRAY);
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
    const target = new T.WebGLRenderTarget(1, 1, {
      samples: requested,
      depthTexture: new T.DepthTexture(1, 1),
    });
    target.texture.sheets = target.depthTexture.sheets = 2;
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
      renderer.setPixelRatio(ratio);
      renderer.setSize(cssW, cssH, false);
      assert.deepEqual([canvas.width, canvas.height], [w, h]);
      target.setSize(w, h);
      renderer.setRenderTarget(target);
      assert.deepEqual(storage.splice(0), [
        [expected, a, h],
        [expected, a, h],
      ]);
      assert.deepEqual(arrays.splice(0), [
        [a, h, 2],
        [a, h, 2],
      ]);
      assert.deepEqual(
        binds.splice(0),
        [0, 1].flatMap((i) => [
          [gl.COLOR_ATTACHMENT0, i],
          [gl.DEPTH_ATTACHMENT, i],
        ]),
      );
      const camera = new T.OrthographicCamera(-10, 10, 10, -10, 1, 260);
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
  for (const sheets of [2, 3, 4, 5, 6, 7, 8])
    for (let w = 1; w <= 8192; w++) {
      const stride = 2 * Math.ceil(w / (2 * sheets)),
        extent = stride + 2;
      for (let k = 0; k <= sheets; k++)
        for (const d of [-4, -1, -0.51, -0.5, -0.25, -0.001, 0, 0.001, 0.25, 0.5, 0.51, 1, 4]) {
          const u = f((Math.min(k * stride + 1, w - 0.5) + d) / w),
            x = Math.min(f(u * w), w - 0.5),
            layer = Math.max(0, Math.floor(f((x - 1) / stride)));
          assert.ok(layer < sheets);
          const local = f((x - layer * stride) * f(1 / extent)) * extent;
          assert.ok(Math.abs(local + layer * stride - x) < 0.001);
          if (layer) assert.ok(local > 0.5);
          else assert.ok(local < extent - 0.5);
          if (x >= 0.5 && x < w - 0.5) {
            const first = Math.floor(x - 0.5) - layer * stride;
            assert.ok(first >= 0 && first + 1 < extent);
          }
        }
    }
});
