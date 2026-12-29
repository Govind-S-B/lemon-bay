import { test, assert, mapThree } from './fixtures.mjs';

const hooks = mapThree();
const T = await import('three');
const { buildTown } = await import('../game/town.js');
const { WebGLRenderer } = await import('../engine.js');
const { icon } = await import('../game/art.js');
const { portraitCanvas } = await import('../game/portraits.js');
hooks.deregister();

const town = buildTown({ time: { value: 0 }, sun: { value: new T.Vector2(-0.18, -0.74) } });
const pose = () =>
  [...Object.values(town.models), ...Object.values(town.residents)].map(({ root: o }) => [
    o.visible,
    ...o.position.toArray(),
    o.rotation.x,
    o.rotation.y,
    o.rotation.z,
    ...o.scale.toArray(),
  ]);

// Exercise the actual target allocator and resolve. Only mesh rasterization
// and the browser's PNG encoder are stubbed.
function capture(t, mode, maxSamples = 4) {
  const rows = [],
    copies = [],
    live = new Set();
  let done,
    read,
    draw,
    fallback = 0;
  const gl = new Proxy(
    {
      getParameter: (k) => (k === 'MAX_SAMPLES' ? maxSamples : 8192),
      bindFramebuffer(key, value) {
        if (key !== 'DRAW_FRAMEBUFFER') read = value;
        if (key !== 'READ_FRAMEBUFFER') draw = value;
      },
      blitFramebuffer(...args) {
        assert.ok(read && live.has(read));
        assert.equal(draw, null);
        assert.deepEqual(args, [0, 0, 1280, 256, 0, 0, 1280, 256, 1, 'NEAREST']);
        copies.push(read);
      },
      texStorage2D(_, levels, type, w, h) {
        assert.ok(w !== 1280 || h !== 256, 'portrait resolve should go directly to canvas');
      },
      readPixels() {
        assert.fail('synchronous readback');
      },
    },
    {
      get(target, name) {
        if (name in target) return target[name];
        if (/^[A-Z]/.test(name)) return name === 'COLOR_BUFFER_BIT' ? 1 : name;
        if (name.startsWith('create'))
          return () => {
            const resource = {};
            live.add(resource);
            return resource;
          };
        if (name.startsWith('delete')) return (resource) => live.delete(resource);
        return () => {};
      },
    },
  );
  const source = { style: {}, getContext: () => gl, addEventListener() {} };
  const sheet = {
    getContext(kind) {
      assert.equal(kind, '2d');
      return {
        drawImage(canvas, ...rect) {
          assert.equal(canvas, source);
          const width = rows.length ? 1024 : 1280;
          assert.deepEqual(rect, [0, 0, width, 256, 0, rows.length * 256, width, 256]);
          assert.equal(read, null);
          assert.equal(draw, null);
          if (mode === 'draw') throw Error('forced');
          rows.push(rect[5]);
        },
      };
    },
    toDataURL() {
      assert.deepEqual([sheet.width, sheet.height], [1280, 768]);
      fallback++;
      return 'data:mock';
    },
    toBlob(callback) {
      if (mode === 'throw') throw Error('encoder failed');
      done = callback;
    },
  };
  if (mode === 'absent') delete sheet.toBlob;
  const old = globalThis.document;
  t.after(() => {
    if (old) globalThis.document = old;
    else delete globalThis.document;
  });
  const canvases = [source, sheet];
  globalThis.document = { createElement: () => canvases.shift() };
  const renderer = new WebGLRenderer({ canvas: portraitCanvas(), alpha: true, depth: false });
  assert.deepEqual([source.width, source.height], [1280, 256]);
  renderer.autoClear = false;
  renderer.setClearColor(0x123456, 0.25);
  const prev = new T.WebGLRenderTarget(8, 8);
  renderer.setRenderTarget(prev);
  renderer.render = () => renderer.clear();
  const initial = pose();
  const before = renderer.getClearColor(new T.Color());
  let result;
  try {
    result = town.portraits(renderer);
  } finally {
    assert.deepEqual(pose(), initial);
    assert.equal(renderer.getRenderTarget(), prev);
    assert.equal(renderer.autoClear, false);
    assert.equal(renderer.getClearAlpha(), 0.25);
    assert.deepEqual(renderer.getClearColor(new T.Color()), before);
    assert.ok(copies.every((o) => !live.has(o)));
  }
  assert.equal(copies.length, 3);
  assert.deepEqual(rows, [0, 256, 512]);
  renderer.setSize(432, 768);
  return {
    result,
    done,
    get fallback() {
      return fallback;
    },
  };
}

test('GPU rows resolve directly and the renderer is restored before PNG completion', async (t) => {
  const m = capture(t);
  m.done(new Blob(['sample'], { type: 'image/png' }));
  const url = await m.result;
  t.after(() => URL.revokeObjectURL(url));
  assert.equal(await (await fetch(url)).text(), 'sample');
  assert.equal(m.fallback, 0);
});
for (const scenario of ['null', 'absent', 'throw']) {
  test('detached sheet survives resize after encoder failure (' + scenario + ')', async (t) => {
    const m = capture(t, scenario);
    m.done?.(null);
    assert.equal(await m.result, 'data:mock');
    assert.equal(m.fallback, 1);
  });
}
test('a failed copy still releases scratch buffers and restores renderer and poses', (t) => {
  assert.throws(() => capture(t, 'draw'), /forced/);
});
test('currency and crest use their own art outside the sheet', () => {
  assert.doesNotMatch(icon('coin'), /sprite/);
  assert.doesNotMatch(icon('lemon'), /sprite/);
});
for (const max of [0, 2]) {
  test('the renderer produces complete rows with MAX_SAMPLES = ' + max, async (t) => {
    const m = capture(t, null, max);
    m.done(null);
    await m.result;
  });
}
