import {
  test, equal, deepEqual, ok, doesNotMatch, throws, fail, T, install, canvasFor, frameGL, mockRenderer,
  villageLight, WebGLRenderer,
} from './graphics.mjs';
import { villageWith, buildTown } from './town.mjs';
import { icon, spriteSheet } from '../src/interface/art.js';
import { portraitCanvas } from '../src/rendering/portraits.js';

const town = buildTown(villageLight());
const pose = () =>
  [...Object.values(town.templates), ...Object.values(town.residents)].map(({ root: o }) => [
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
  let done, fallback = 0;
  const { gl, state } = frameGL({
    getParameter: (k) => (k === 'MAX_SAMPLES' ? maxSamples : 8192),
    getInternalformatParameter: () => [],
    createFramebuffer() {
      const handle = {};
      live.add(handle);
      return handle;
    },
    deleteFramebuffer: handle => live.delete(handle),
    blitFramebuffer(...args) {
      ok(state.read && live.has(state.read));
      equal(state.draw, null);
      deepEqual(args, [0, 0, 2048, 256, 0, 0, 2048, 256, 1, 'NEAREST']);
      copies.push(state.read);
    },
    texStorage2D(_, levels, type, w, h) {
      ok(w !== 2048 || h !== 256, 'portrait resolve should go directly to canvas');
    },
    readPixels() {
      fail('synchronous readback');
    },
  });
  const source = canvasFor(gl, { style: {} });
  const sheet = {
    getContext(kind) {
      equal(kind, '2d');
      return {
        drawImage(canvas, ...rect) {
          equal(canvas, source);
          const plan = [
            [0, 0, 1280, 256, 0, 0, 1280, 256],
            [1280, 0, 768, 256, 0, 256, 768, 256],
            [256, 0, 512, 256, 768, 256, 512, 256],
          ];
          deepEqual(rect, plan[rows.length]);
          equal(state.read, null);
          equal(state.draw, null);
          if (mode === 'draw') throw Error('forced');
          rows.push(rect[5]);
        },
      };
    },
    toDataURL() {
      deepEqual([sheet.width, sheet.height], [1280, 512]);
      fallback++;
      return 'data:mock';
    },
    toBlob(callback) {
      if (mode === 'throw') throw Error('encoder failed');
      done = callback;
    },
  };
  if (mode === 'absent') delete sheet.toBlob;
  const canvases = [source, sheet];
  install(t, { document: { createElement: () => canvases.shift() } });
  const renderer = new WebGLRenderer({ canvas: portraitCanvas(), alpha: true, depth: false });
  deepEqual([source.width, source.height], [2048, 256]);
  renderer.autoClear = false;
  const before = { ...new T.Color(0x123456), a: 0.25 };
  renderer.clearRGBA = { ...before };
  const prev = new T.WebGLRenderTarget(8, 8);
  renderer.setRenderTarget(prev);
  renderer.render = () => renderer.clear();
  const initial = pose();
  let result;
  try {
    result = town.portraits(renderer);
  } finally {
    deepEqual(pose(), initial);
    equal(renderer.getRenderTarget(), prev);
    equal(renderer.autoClear, false);
    equal(renderer.clearRGBA.a, 0.25);
    deepEqual(renderer.clearRGBA, before);
    ok(copies.every((o) => !live.has(o)));
  }
  equal(copies.length, 2);
  deepEqual(rows, [0, 256, 256]);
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
  equal(await (await fetch(url)).text(), 'sample');
  equal(m.fallback, 0);
});
for (const scenario of ['null', 'absent', 'throw']) {
  test('detached sheet survives resize after encoder failure (' + scenario + ')', async (t) => {
    const m = capture(t, scenario);
    m.done?.(null);
    equal(await m.result, 'data:mock');
    equal(m.fallback, 1);
  });
}
test('a failed copy still releases scratch buffers and restores renderer and poses', (t) => {
  throws(() => capture(t, 'draw'), /forced/);
});
test('currency and crest use their own art outside the sheet', () => {
  doesNotMatch(icon('coin'), /sprite/);
  doesNotMatch(icon('lemon'), /sprite/);
});
for (const max of [0, 2]) {
  test('the renderer produces complete rows with MAX_SAMPLES = ' + max, async (t) => {
    const m = capture(t, null, max);
    m.done(null);
    await m.result;
  });
}

test('all eight buildings and both Crew portraits occupy distinct atlas cells', () => {
  const names = [...Object.keys(town.templates), 'crew-mine', 'crew-drill'];
  const css = spriteSheet('test');
  const cells = new Set(names.map((name) => {
    ok(icon(name).includes(` ${name}"`));
    return css.split(`.sprite.${name}{background-position:`)[1].split('}')[0];
  }));
  equal(cells.size, 10);
  for (const y of [0, 100]) {
    for (const x of [0, 25, 50, 75, 100]) ok(cells.has(`${x}% ${y}%`));
  }
});

function roster(t, count, position) {
  const renderer = mockRenderer(4, { size: { width: 390, height: 844 } });
  const village = buildTown({}, renderer);
  village.update(0, villageWith());
  let draws = 0, copies = 0;
  renderer.render = () => draws++;
  function canvas() {
    return {
      cloneNode: canvas,
      getContext: () => ({ drawImage: () => copies++ }),
      remove() {
        this.parentNode.firstChild = null;
        this.parentNode = null;
      },
    };
  }
  install(t, { innerWidth: 800, innerHeight: 800, document: { createElement: canvas } });
  let scroll = 0, reads = 0;
  const rail = { getBoundingClientRect: () => ({ left: 0, right: innerWidth, width: innerWidth }) };
  const rows = Array.from({ length: count }, (_, i) => ({
    dataset: { employee: 'press-1' },
    y: position(i),
    closest: selector => selector === '.rail' && rail,
    getBoundingClientRect() {
      reads++;
      return { top: this.y - scroll, left: this.y - scroll };
    },
    append(photo) {
      ok(!photo.parentNode);
      this.firstChild = photo;
      photo.parentNode = this;
    },
  }));
  return {
    rows, renderer,
    fill(offset, ordered) {
      reads = 0;
      scroll = offset;
      village.fillPortraits(rows, ordered);
      return reads;
    },
    work: () => [draws, copies],
  };
}

test('Crew waits for a distinct face to approach the rail before rendering it', t => {
  const { rows, fill, work } = roster(t, 80, i => i * 100 + 310);
  innerWidth = 1440;
  rows[0].closest = () => ({ getBoundingClientRect: () => ({ left: 300, right: 700, width: 400 }) });
  rows[9].dataset.employee = 'news-2';
  rows[79].dataset.employee = 'pizza-3';
  fill(0, true);
  equal(work()[0], 1);
  equal(rows.filter(row => row.firstChild).length, 8);
  fill(800, true);
  equal(work()[0], 2);
  ok(rows[9].firstChild);
  fill(7600, true);
  equal(work()[0], 3);
  ok(rows[79].firstChild);
  fill(0, true);
  equal(work()[0], 3);
});

test('Crew reuses a portrait after a jump and copies it only for simultaneous wearers', (t) => {
  const { rows, fill, work } = roster(t, 16, i => i * 4000);
  fill(0);
  const first = rows[0].firstChild;
  ok(first);
  fill(15 * 4000);
  equal(rows[0].firstChild, null);
  equal(rows[15].firstChild, first);
  rows[1].getBoundingClientRect = () => ({ top: 42 });
  fill(15 * 4000);
  ok(rows[1].firstChild && rows[1].firstChild !== first);
  fill(15 * 4000);
  deepEqual(work(), [1, 2]);
});

test('Crew keeps the same buffered columns after jumps and resizes without another GPU pass', t => {
  const { rows, fill, work, renderer } = roster(t, 96, i => 84 * i + (i % 3) * 5);
  for (const [left, width] of [[0, 844], [3888, 540], [6666, 600], [0, 600], [600, 600], [0, 844]]) {
    innerWidth = width;
    const [before] = work();
    renderer.canvasCleared = false;
    ok(fill(left, true) < rows.length / 2);
    for (const row of rows) {
      const x = row.y - left;
      equal(!!row.firstChild, x >= -width && x <= 2 * width);
    }
    equal(work()[0], 1);
    equal(renderer.canvasCleared, !before);
  }
});
